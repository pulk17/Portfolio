---
title: "The quadrant ARM got wrong: two bugs under one geodesic"
date: "2026-10-30"
summary: "A ClickHouse test passed on x86 and failed on Graviton by 175 km. The cause was undefined behaviour in Boost that x86 had been getting right by luck."
status: "bug hunt"
---

> **TL;DR** — `lengthSpheroid` (ClickHouse#127764) measured London → Paris → Berlin as
> **1,398,247 m** on ARM and **1,223,596 m** on x86. Boost's `sin_cos_degrees` converted a
> negative `double` to `unsigned`, which is undefined behaviour. x86 happens to wrap to the
> right quadrant; AArch64 saturates to 0, the wrong one. While fixing that, a second bug
> turned up: Newton's method in Boost's Karney solver had never run at all.

## The symptom

The PR was approved. Then the fast test, which runs on Graviton, failed on one row: London
→ Paris → Berlin came out 175 km too long. Every other row passed. On my x86 machine the same
row was correct to the millimetre.

When the same code gives different answers on two architectures, look for undefined behaviour
before blaming the maths.

## Bug 1: a cast that only worked by luck

`sin_cos_degrees` reduces an angle to [−45°, 45°] and picks the quadrant with:

```cpp
switch (unsigned(quotient) & 3U)  // quotient = floor(fmod(x, 360) / 90 + 0.5)
```

`fmod` keeps the sign, so for any angle below −45° the quotient is negative, and converting
a negative floating-point value to `unsigned` is UB. On x86-64 the SSE conversion wraps:
`-1.0 → 0xFFFFFFFF`, and `& 3` gives quadrant 3, which happens to be correct. AArch64
saturates to `0`, giving quadrant 0, so sine and cosine come out for the wrong angle.

Karney's formulas reorder the points so that the first latitude is negative. As a result,
**every geodesic reaching beyond 45° N or S was wrong on ARM**. Ushuaia → Santiago came out at
19,991 km instead of 2,379.

The fix converts to `int` first. For a finite angle the quotient is within [−4, 4], so the
conversion is well defined, and NaN or infinity goes to quadrant 0 explicitly. I didn't trust
"looks right", so I checked:

- **4.17 million angles** are bit-identical to the old code on x86: every multiple of 0.001 in
  ±1080°, 64 neighbours on each side of every multiple of 45°, 2M random angles, and the
  special values.
- I reproduced the ARM failure **on x86** by swapping in a saturating conversion. UBSan
  (`-fsanitize=float-cast-overflow`) flags the original line directly.

ClickHouse merged it into their Boost fork the same day (ClickHouse/boost#53). Upstream
Boost.Geometry already had an earlier PR open for the same line, so mine was closed in favour
of that one. The maintainer asked for my NaN/infinity guard to be folded into it.

## Bug 2: Newton's method that never ran

To check the results independently, I wrote a separate geodesic solver: bisection on the exact
integrals. Comparing against it turned up a second issue. From (0, −45) to (1e−10, 45) the
distance should be 9,969,888.756 m. Boost returned **NaN**, and a debug build asserted.

The cause: `lambda12` takes its Newton derivative from `meridian_length`, but the
distance-only instantiation never computes the reduced length that the derivative needs. The
derivative was always zero, so **every** iteration fell back to bisection. The first
bisection step lands on azimuth 90°, where a value that should be zero comes out as a tiny
negative number, gets square-rooted, and produces the NaN.

Requesting the reduced length for the derivative, as GeographicLib does, fixes it
(ClickHouse/boost#54, in review):

| | before | after |
|---|---|---|
| NaN results, 9.6M near-antipodal segments | 186,902 | 0 |
| worst error vs. independent solver | 1.3 mm | < 1 µm |
| `length` on those segments | 1× | ~4× faster |

## What I kept

- When the same code behaves differently on two platforms, look for UB first. CI on only one
  architecture can't catch this kind of bug.
- **An independent implementation is the best test oracle.** Both bugs were found by comparing
  against a solver that shares no code with the library.
- You can try the merged function on the [home page](/#upstream): pick two cities and compare
  the sphere and the spheroid.
