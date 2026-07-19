"use client";

/**
 * Animated film-grain overlay. Ported from react-bits (DavidHDev/react-bits,
 * MIT) — Noise — with a smaller pattern buffer (512² vs 1024²), a slower
 * refresh, a document.hidden pause, and a static frame under reduced motion,
 * so it stays invisible on the profiler next to the WebGL hero.
 */

import { useEffect, useRef } from "react";

export default function Noise({
  patternRefreshInterval = 3,
  patternAlpha = 11,
}: {
  patternRefreshInterval?: number;
  patternAlpha?: number;
}) {
  const grainRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = grainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const SIZE = 512;
    canvas.width = SIZE;
    canvas.height = SIZE;

    let frame = 0;
    let raf = 0;

    const drawGrain = () => {
      const imageData = ctx.createImageData(SIZE, SIZE);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = patternAlpha;
      }
      ctx.putImageData(imageData, 0, 0);
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      drawGrain();
      return;
    }

    const loop = () => {
      if (!document.hidden && frame % patternRefreshInterval === 0) drawGrain();
      frame++;
      raf = window.requestAnimationFrame(loop);
    };
    loop();
    return () => window.cancelAnimationFrame(raf);
  }, [patternRefreshInterval, patternAlpha]);

  return (
    <canvas
      ref={grainRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
