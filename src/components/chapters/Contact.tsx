"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import Reveal from "@/components/ui/Reveal";

/* The closing line is scrubbed by scroll rather than fired once, so it moves
   with the spine on the left: each word is thrown clear of the final impact
   and settles into place as you scroll down — and rewinds if you scroll back. */
const CLOSING = [
  { t: "Ready", hot: false },
  { t: "for", hot: false },
  { t: "a", hot: false },
  { t: "suspiciously", hot: true },
  { t: "competent", hot: true },
  { t: "summer", hot: false },
  { t: "intern?", hot: false },
];

function OutroWord({
  word,
  i,
  p,
}: {
  word: { t: string; hot: boolean };
  i: number;
  p: MotionValue<number>;
}) {
  const start = i * 0.06;
  const t = useTransform(p, [start, start + 0.5], [0, 1], { clamp: true });
  const opacity = useTransform(t, [0, 1], [0, 1]);
  // launched from the impact: out of the spine, upward, settling back down
  const x = useTransform(t, [0, 1], [-72, 0]);
  const y = useTransform(t, [0, 1], [30, 0]);
  const scale = useTransform(t, [0, 1], [0.93, 1]);
  const filter = useTransform(t, (v) => `blur(${((1 - v) * 12).toFixed(2)}px)`);
  return (
    <motion.span
      className={word.hot ? "text-signal glow-signal" : undefined}
      style={{ display: "inline-block", opacity, x, y, scale, filter }}
    >
      {word.t}
    </motion.span>
  );
}

/** footer frame-time ticker — the site measuring itself, forever */
function FrameTicker() {
  const [line, setLine] = useState("frame —");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ema = 16.7;
    let last = performance.now();
    let raf = 0;
    let tick = 0;
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      ema += (dt - ema) * 0.05;
      if (++tick % 30 === 0) {
        setLine(`frame ${ema.toFixed(1)}ms · ${Math.round(1000 / ema)}fps · this ticker is live`);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span className="font-mono text-[11px] text-graphite">{line}</span>;
}

export default function Contact() {
  const outroRef = useRef<HTMLElement>(null);
  // 0 as the section's top reaches the viewport bottom → 1 by the time it has
  // risen to a third of the way up: the same scroll run the finale blooms over
  const { scrollYProgress } = useScroll({
    target: outroRef,
    offset: ["start end", "start 0.33"],
  });
  const bodyOpacity = useTransform(scrollYProgress, [0.45, 0.85], [0, 1]);
  const bodyX = useTransform(scrollYProgress, [0.45, 0.85], [-34, 0]);

  // SSR and no-JS get the plain, fully visible headline
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section
      ref={outroRef}
      id="contact"
      className="border-t rule px-5 py-24 md:px-[8vw] md:py-32"
    >
      <Reveal>
        <div className="hud-label mb-6">0x08 · now — the line is still drawing</div>
        <h2
          className="flex max-w-[18ch] flex-wrap gap-x-[0.28em] text-[clamp(2rem,5.4vw,4.2rem)] leading-[1.05] font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {CLOSING.map((w, i) =>
            mounted ? (
              <OutroWord key={w.t} word={w} i={i} p={scrollYProgress} />
            ) : (
              <span key={w.t} className={w.hot ? "text-signal glow-signal" : undefined}>
                {w.t}
              </span>
            ),
          )}
        </h2>
        <motion.p
          style={mounted ? { opacity: bodyOpacity, x: bodyX } : undefined}
          className="mt-6 max-w-[52ch] text-[15px] leading-relaxed text-dim"
        >
          Summer 2027. I bring the nanoseconds, the receipts, and an unreasonable amount of
          enthusiasm — you bring the hard problems. Benchmarks you think I got wrong also get
          replies, usually with a counter-benchmark.
        </motion.p>
        <motion.div
          style={mounted ? { opacity: bodyOpacity, x: bodyX } : undefined}
          className="mt-10 flex flex-wrap items-center gap-6 font-mono text-[13px]"
        >
          <a
            href="mailto:chauhanpulkit1708@gmail.com"
            className="border border-line-2 bg-panel/70 px-5 py-3 text-signal transition-colors hover:border-signal hover:bg-signal/10"
          >
            chauhanpulkit1708@gmail.com
          </a>
          <a href="https://github.com/pulk17" target="_blank" rel="noreferrer" className="text-dim hover:text-bone">github</a>
          <a href="https://www.linkedin.com/in/pulk1t/" target="_blank" rel="noreferrer" className="text-dim hover:text-bone">linkedin</a>
          <a href="https://codeforces.com/profile/pulk1t" target="_blank" rel="noreferrer" className="text-dim hover:text-bone">codeforces</a>
          <Link href="/resume" className="text-dim hover:text-bone">resume</Link>
        </motion.div>
      </Reveal>

      <Reveal className="mt-20">
        <div className="border border-line bg-panel/30 p-5">
          <div className="hud-label mb-3">for the curious — this site has instruments</div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-[12px] text-dim">
            <span><span className="text-signal">~</span> opens a terminal (try <span className="text-bone">sudo hire pulkit</span>)</span>
            <span><span className="text-signal">ctrl+K</span> command palette</span>
            <span><span className="text-signal">j / k</span> scroll like vim</span>
            <span>type <span className="text-signal">latency</span> anywhere</span>
            <span><span className="text-signal">↑↑↓↓←→←→BA</span> for the CP archives</span>
          </div>
        </div>
      </Reveal>

      <footer className="mt-10 flex flex-col gap-3 border-t rule pt-6 md:flex-row md:items-center md:justify-between">
        <div className="font-mono text-[11px] text-graphite">
          © {new Date().getFullYear()} Pulkit Chauhan ·{" "}
          <Link href="/colophon" className="underline decoration-line underline-offset-4 hover:text-dim">
            how this site measures itself
          </Link>{" "}
          ·{" "}
          <Link href="/notes" className="underline decoration-line underline-offset-4 hover:text-dim">
            lab notes
          </Link>
        </div>
        <FrameTicker />
      </footer>
    </section>
  );
}
