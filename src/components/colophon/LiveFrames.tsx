"use client";

import { useEffect, useRef, useState } from "react";

/** Live frame-time histogram — the site benchmarking itself while you watch. */
export default function LiveFrames() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState({ median: 0, p99: 0, fps: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const samples: number[] = [];
    let last = performance.now();
    let raf = 0;
    let frame = 0;

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (dt > 0 && dt < 250) {
        samples.push(dt);
        if (samples.length > 600) samples.shift();
      }

      if (++frame % 15 === 0 && samples.length > 30) {
        const sorted = [...samples].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length * 0.5)];
        const p99 = sorted[Math.floor(sorted.length * 0.99)];
        setStats({ median, p99, fps: Math.round(1000 / median) });

        // draw histogram 0–50ms
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== w * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const BINS = 50;
        const counts = new Array(BINS).fill(0);
        for (const s of samples) counts[Math.min(BINS - 1, Math.floor(s))]++;
        const maxC = Math.max(...counts, 1);
        const bw = w / BINS;
        for (let i = 0; i < BINS; i++) {
          const bh = (counts[i] / maxC) * (h - 24);
          const bad = i > 20;
          ctx.fillStyle = bad ? "rgba(255, 87, 87, 0.8)" : "rgba(143, 232, 255, 0.7)";
          ctx.fillRect(i * bw + 0.5, h - 18 - bh, bw - 1, bh);
        }
        ctx.fillStyle = "rgba(138, 149, 156, 0.9)";
        ctx.font = "10px monospace";
        ctx.fillText("0ms", 2, h - 5);
        ctx.fillText("16.7ms (60fps)", w * 0.33, h - 5);
        ctx.fillText("50ms", w - 32, h - 5);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="border border-line bg-panel/40 p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <span className="hud-label">frame time, last 600 frames — live, right now, on your machine</span>
        <span className="font-mono text-[13px] text-bone">
          median {stats.median.toFixed(1)}ms · p99 {stats.p99.toFixed(1)}ms ·{" "}
          <span className="text-signal">{stats.fps}fps</span>
        </span>
      </div>
      <canvas ref={canvasRef} className="h-[160px] w-full" aria-hidden />
    </div>
  );
}
