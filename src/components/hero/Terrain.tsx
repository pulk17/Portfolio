"use client";

import { useEffect, useRef } from "react";
import { LEVELS, Tape, type Side } from "@/lib/market";

/**
 * THE TERRAIN — the live order book as a landscape.
 *
 * Every ~120ms the book's depth profile (bids left, asks right, the spread a
 * valley in the middle) is frozen into a ridgeline at the front; older ones
 * roll back into the dark, so the walls you see are the last few seconds of
 * real liquidity. Wind particles ride a flow field across the ridges, bucketed
 * per ridge so nearer ridges occlude them; order-flow imbalance bends the
 * wind, and every execution throws amber spray off the front ridge.
 *
 * One 2D canvas, no WebGL. Each ridge fills itself with the page colour
 * before stroking, which is all the occlusion the 3D look needs.
 */

export interface HoverInfo {
  side: Side;
  tick: number;
  depth: number;
  x: number;
  y: number;
}

const GAP = 0.05; // half-width of the spread valley, in u
const SNAP_MS = 240; // real ms between ridgelines
const TRAIL = 18;
const L2 = LEVELS * 2;
const BG = "#060809";

interface Particle {
  u: number;
  t: number;
  h: number;
  seed: number;
  life: number; // < 0: wind (immortal); 0..1: spray
  vh: number;
  side: Side;
  trail: Float32Array;
  n: number;
}

/** sample j → (side, level, u): bids run far→best left of centre, asks best→far right */
const sideOf = (j: number): Side => (j < LEVELS ? 0 : 1);
const levelOf = (j: number) => (j < LEVELS ? LEVELS - 1 - j : j - LEVELS);
const uOf = (side: Side, lvl: number) => (side === 0 ? -1 : 1) * (GAP + ((lvl + 0.5) / LEVELS) * (1 - GAP));
const sampleAt = (u: number) => {
  const a = Math.abs(u);
  if (a < GAP || a > 1) return -1;
  const lvl = Math.min(LEVELS - 1, Math.floor(((a - GAP) / (1 - GAP)) * LEVELS));
  return u < 0 ? LEVELS - 1 - lvl : LEVELS + lvl;
};

export default function Terrain({
  tape,
  speedRef,
  paused,
  active,
  onHover,
  onPick,
}: {
  tape: Tape;
  speedRef: React.RefObject<number>;
  paused: React.RefObject<boolean>;
  active: React.RefObject<boolean>;
  onHover: (h: HoverInfo | null) => void;
  onPick: (side: Side, tick: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 768;
    const N = small ? 26 : 40; // ridges
    const M = small ? 200 : 480; // wind particles

    const U = new Float32Array(L2);
    const taper = new Float32Array(L2);
    for (let j = 0; j < L2; j++) {
      U[j] = uOf(sideOf(j), levelOf(j));
      const e = Math.min(1, (1 - Math.abs(U[j])) / 0.2);
      taper[j] = e * e * (3 - 2 * e); // ridge tails settle to the baseline
    }
    const flash = new Float32Array(L2);
    let snaps = 0;

    const snapshot = () => {
      snaps++;
      const r = new Float32Array(L2);
      for (let j = 0; j < L2; j++) {
        const side = sideOf(j), lvl = levelOf(j);
        let s = 0, w = 0;
        for (let k = -2; k <= 2; k++) {
          const l = lvl + k;
          if (l < 0 || l >= LEVELS) continue;
          const wk = 3 - Math.abs(k);
          s += tape.depthAt(side, l) * wk;
          w += wk;
        }
        // soft-saturate (no clipped plateaus) + a slow decorative swell so a calm
        // book still reads as terrain rather than an extrusion
        const raw = s / w / 150 + flash[j] * 0.3;
        const swell = 0.82 + 0.13 * Math.sin(U[j] * 9 + snaps * 0.31) + 0.07 * Math.sin(U[j] * 23 - snaps * 0.53);
        r[j] = 1.15 * (1 - Math.exp(-raw * 1.2)) * swell * taper[j];
        flash[j] *= 0.55;
      }
      return r;
    };

    // warm up: a landscape from the first few seconds of session, not a flat stack
    const rows: Float32Array[] = [];
    for (let i = 0; i < N; i++) {
      tape.step(260);
      rows.push(snapshot());
    }

    const mkParticle = (wind: boolean): Particle => ({
      u: Math.random() * 2 - 1,
      t: 0.08 + Math.random() * 0.92,
      h: 4 + Math.random() * 40,
      seed: Math.random() * 100,
      life: wind ? -1 : 1,
      vh: 0,
      side: 0,
      trail: new Float32Array(TRAIL * 2),
      n: 0,
    });
    const wind = Array.from({ length: M }, () => mkParticle(true));
    const spray: Particle[] = [];

    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    /* ── projection: t ∈ (0, 1] back → front, u ∈ [-1, 1] bid → ask ── */
    const g = () => ({
      cx: W * (small ? 0.5 : 0.63),
      half: W * (small ? 0.62 : 0.42),
      top: H * (small ? 0.5 : 0.4),
      bot: H * 0.95,
    });
    let G = g();
    const y0 = (t: number) => G.top + (G.bot - G.top) * Math.pow(t, 1.35);
    const sc = (t: number) => 0.42 + 0.58 * t;
    const amp = (t: number) => H * (0.03 + 0.12 * t);
    const X = (t: number, u: number) => G.cx + u * G.half * sc(t);

    let frac = 0; // 0..1 progress toward the next ridgeline
    const RECEDE = 1000 / (N * SNAP_MS); // terrain speed in t per second
    const tOf = (k: number) => (k + 1 - frac) / N;
    const vAt = (k: number, u: number) => {
      const j = sampleAt(u);
      return j < 0 ? 0 : rows[k][j];
    };

    let hoverU: number | null = null;
    let imbalance = 0; // ema of aggressor side: + = buyers lifting asks

    const ridgePath = (k: number) => {
      const t = tOf(k), base = y0(t), a = amp(t), r = rows[k];
      ctx.beginPath();
      ctx.moveTo(X(t, -1), base);
      let px = X(t, -1), py = base;
      const to = (x: number, y: number) => {
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x;
        py = y;
      };
      for (let j = 0; j < LEVELS; j++) to(X(t, U[j]), base - r[j] * a);
      to(X(t, 0), base); // the spread: a valley
      for (let j = LEVELS; j < L2; j++) to(X(t, U[j]), base - r[j] * a);
      to(X(t, 1), base);
      ctx.lineTo(X(t, 1), base);
      return { t, base };
    };

    const drawParticle = (p: Particle) => {
      // height from the nearest ridge (draw order still uses the one behind)
      const kn = Math.max(0, Math.min(N - 1, Math.round(p.t * N - 1 + frac)));
      const t = p.t, x = X(t, p.u), y = y0(t) - vAt(kn, p.u) * amp(t) - p.h;
      // shift trail, append head
      p.trail.copyWithin(0, 2);
      p.trail[TRAIL * 2 - 2] = x;
      p.trail[TRAIL * 2 - 1] = y;
      p.n = Math.min(TRAIL, p.n + 1);
      if (p.n < 2) return;
      ctx.beginPath();
      const start = TRAIL - p.n;
      ctx.moveTo(p.trail[start * 2], p.trail[start * 2 + 1]);
      for (let i = start + 1; i < TRAIL; i++) ctx.lineTo(p.trail[i * 2], p.trail[i * 2 + 1]);
      const fade = Math.min(1, t * 1.6);
      if (p.life >= 0) {
        ctx.strokeStyle = `rgba(255,180,84,${0.85 * p.life})`;
        ctx.lineWidth = 1.3;
      } else {
        ctx.strokeStyle = p.u < 0 ? `rgba(63,220,151,${0.45 * fade})` : `rgba(255,120,120,${0.34 * fade})`;
        ctx.lineWidth = 0.8 + 0.9 * t;
      }
      ctx.stroke();
    };

    let last = performance.now();
    let acc = 0;
    let raf = 0;
    let time = 0;

    const frame = (now: number) => {
      raf = reduced ? 0 : requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!active.current && !reduced) return;
      time += dt;
      G = g();

      /* simulate */
      if (!paused.current) {
        const events = tape.step(Math.min(dt * 1000 * (speedRef.current ?? 1), 900_000));
        let n = 0;
        for (const e of events) {
          if (e.type !== "exec") continue;
          imbalance += ((e.side === 1 ? 1 : -1) - imbalance) * 0.02;
          const loc = tape.locate(e.tick);
          if (!loc) continue;
          const j = loc.side === 0 ? LEVELS - 1 - loc.level : LEVELS + loc.level;
          // soft swell over neighbouring levels — a single-sample spike reads as a glitch
          for (let d = -2; d <= 2; d++) {
            const jj = j + d;
            if (jj >= 0 && jj < L2) flash[jj] = Math.min(1, flash[jj] + 0.22 * (1 - Math.abs(d) / 3));
          }
          if (n++ % 3 === 0 && spray.length < 90) {
            for (let s = 0; s < 4; s++) {
              const p = mkParticle(false);
              p.u = uOf(loc.side, loc.level) + (Math.random() - 0.5) * 0.04;
              p.t = 0.985;
              p.h = 0;
              p.vh = 40 + Math.random() * 70;
              p.side = loc.side;
              spray.push(p);
            }
          }
        }
        acc += dt * 1000;
        while (acc >= SNAP_MS) {
          acc -= SNAP_MS;
          rows.shift();
          rows.push(snapshot());
        }
        frac = acc / SNAP_MS;
      }

      /* wind: a slow curl-ish field, bent by who is aggressing */
      for (const p of wind) {
        const th = Math.sin(p.u * 3.1 + time * 0.35) * 1.3 + Math.cos(p.t * 7 - time * 0.5) * 0.9;
        p.u += (Math.cos(th) * 0.34 + imbalance * 0.12) * dt;
        p.t += (Math.sin(th) * 0.012 - RECEDE) * dt; // ride back with the terrain: motion stays along the ridges
        p.h = 8 + 16 * (0.5 + 0.5 * Math.sin(time * 0.3 + p.seed)) + (1 - p.t) * 24;
        // the field has sinks; a slow random respawn keeps the wind from clumping
        if (p.t < 0.05 || Math.abs(p.u) > 1 || Math.random() < dt * 0.15) {
          p.t = 0.1 + Math.random() * 0.9;
          p.u = Math.random() * 2 - 1;
          p.n = 0;
        }
      }
      for (const p of spray) {
        p.h += p.vh * dt;
        p.vh -= 120 * dt;
        p.u += (p.side === 0 ? -1 : 1) * 0.05 * dt + imbalance * 0.05 * dt;
        p.t -= RECEDE * dt;
        p.life -= dt * 0.9;
      }
      for (let i = spray.length - 1; i >= 0; i--) if (spray[i].life <= 0 || spray[i].h < -2) spray.splice(i, 1);

      /* bucket particles by the ridge just behind them */
      const buckets: Particle[][] = Array.from({ length: N }, () => []);
      const bucket = (p: Particle) => {
        const k = Math.max(0, Math.min(N - 1, Math.floor(p.t * N - 1 + frac)));
        buckets[k].push(p);
      };
      wind.forEach(bucket);
      spray.forEach(bucket);

      /* draw back → front */
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      for (let k = 0; k < N; k++) {
        const { t, base } = ridgePath(k);
        ctx.fillStyle = BG;
        ctx.fill();
        // newest ridge fades in as it arrives; back ridges dissolve into fog
        const fadeIn = k === N - 1 ? Math.min(1, frac * 1.4 + 0.05) : 1;
        const a = (0.06 + 0.8 * Math.pow(t, 1.6)) * fadeIn;
        const grad = ctx.createLinearGradient(X(t, -1), 0, X(t, 1), 0);
        grad.addColorStop(0, `rgba(63,220,151,${a * 0.55})`);
        grad.addColorStop(0.4, `rgba(143,232,255,${a})`);
        grad.addColorStop(0.6, `rgba(143,232,255,${a})`);
        grad.addColorStop(1, `rgba(255,87,87,${a * 0.55})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.5 + 1.2 * t;
        ctx.stroke();
        if (hoverU !== null) {
          const hy = base - vAt(k, hoverU) * amp(t);
          ctx.fillStyle = `rgba(255,180,84,${0.15 + 0.7 * t})`;
          ctx.fillRect(X(t, hoverU) - 1, hy - 1, 2, 2);
        }
        for (const p of buckets[k]) drawParticle(p);
      }

      /* resting orders you placed: amber pins on the front ridge */
      const tf = tOf(N - 1);
      ctx.font = "10px ui-monospace, monospace";
      for (const ph of tape.phantoms) {
        if (ph.filled) continue;
        const loc = tape.locate(ph.tick);
        if (!loc) continue;
        const u = uOf(loc.side, loc.level);
        const x = X(tf, u), y = y0(tf) - vAt(N - 1, u) * amp(tf);
        ctx.strokeStyle = "rgba(255,180,84,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y - 34);
        ctx.stroke();
        ctx.fillStyle = "#ffb454";
        ctx.beginPath();
        ctx.moveTo(x, y - 40);
        ctx.lineTo(x + 4, y - 36);
        ctx.lineTo(x, y - 32);
        ctx.lineTo(x - 4, y - 36);
        ctx.fill();
        ctx.fillText(`#${ph.id}`, x + 7, y - 33);
      }
    };
    raf = requestAnimationFrame(frame);

    /* hover / pick read the front ridge — "now" */
    const pickAt = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const u = (clientX - rect.left - G.cx) / (G.half * sc(1));
      const j = sampleAt(u);
      if (j < 0) return null;
      const side = sideOf(j), lvl = levelOf(j);
      const tick = side === 0 ? tape.bestBidTick() - lvl : tape.bestAskTick() + lvl;
      return { u, side, tick, depth: Math.round(tape.depthAt(side, lvl)) };
    };
    const onMove = (e: PointerEvent) => {
      const hit = pickAt(e.clientX);
      hoverU = hit ? uOf(hit.side, levelOf(sampleAt(hit.u))) : null;
      onHover(hit ? { side: hit.side, tick: hit.tick, depth: hit.depth, x: e.clientX, y: e.clientY } : null);
    };
    const onLeave = () => {
      hoverU = null;
      onHover(null);
    };
    const onClick = (e: MouseEvent) => {
      const hit = pickAt(e.clientX);
      if (hit) onPick(hit.side, hit.tick);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, [tape, speedRef, paused, active, onHover, onPick]);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />;
}
