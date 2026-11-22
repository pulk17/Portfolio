"use client";

import { useEffect, useRef } from "react";
import { LEVELS, Tape } from "@/lib/market";

/**
 * Mobile / reduced-motion fallback: the same Tape engine rendered as a 2D
 * canvas depth ladder. Same data, same soul, no WebGL heat.
 */
export default function TapeMobile({
  tape,
  speedRef,
  paused,
  active,
}: {
  tape: Tape;
  speedRef: React.RefObject<number>;
  paused: React.RefObject<boolean>;
  active: React.RefObject<boolean>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    const shown = new Float32Array(LEVELS * 2);
    const flash = new Float32Array(LEVELS * 2);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!active.current) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (!paused.current) {
        const events = tape.step(Math.min(dt * 1000 * (speedRef.current ?? 1), 900_000));
        for (const e of events) {
          const loc = tape.locate(e.tick);
          if (loc) {
            const idx = loc.side * LEVELS + loc.level;
            flash[idx] = Math.min(1.4, flash[idx] + (e.type === "exec" ? 1 : 0.25));
          }
        }
      }

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const show = Math.min(LEVELS, 26);
      const mid = w / 2;
      const gap = Math.max(5, (mid - 24) / show);
      const barW = Math.max(2.5, gap * 0.62);
      const decay = Math.exp(-dt * 3.2);
      const maxH = h * 0.62;

      for (let side = 0 as 0 | 1; side <= 1; side++) {
        for (let i = 0; i < show; i++) {
          const idx = side * LEVELS + i;
          flash[idx] *= decay;
          const target = Math.max(4, tape.depthAt(side, i));
          shown[idx] += (target - shown[idx]) * Math.min(1, dt * 9);
          const bh = Math.min(maxH, (shown[idx] / 220) * maxH);
          const x = side === 0 ? mid - 14 - (i + 1) * gap : mid + 14 + i * gap;
          const near = Math.exp(-i / 6);
          const a = 0.25 + 0.55 * near + flash[idx] * 0.5;
          ctx.fillStyle =
            side === 0
              ? `rgba(63, 220, 151, ${Math.min(1, a)})`
              : `rgba(255, 87, 87, ${Math.min(1, a)})`;
          ctx.fillRect(x, h * 0.82 - bh, barW, bh);
        }
      }

      // spread canyon marker
      ctx.fillStyle = "rgba(143, 232, 255, 0.55)";
      ctx.fillRect(mid - 0.5, h * 0.2, 1, h * 0.62);

      raf = reduced ? 0 : requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [tape, speedRef, paused, active]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />;
}
