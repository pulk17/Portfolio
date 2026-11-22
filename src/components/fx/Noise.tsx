"use client";

/**
 * Film-grain overlay (after react-bits Noise, MIT). The grain tile is
 * generated ONCE into a data URL; the "flicker" is a stepped CSS transform
 * jumping the oversized layer around, which runs on the compositor — no
 * per-frame Math.random, no putImageData, no main-thread work at all.
 */

import { useEffect, useRef } from "react";

// grain only ever adds light, so its alpha is how much the blacks lift toward grey —
// keep it low; fine grain (1.5x) reads as texture, coarse grain reads as a grey film
export default function Noise({ patternAlpha = 6 }: { patternAlpha?: number }) {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const SIZE = 160;
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(SIZE, SIZE);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = d[i + 1] = d[i + 2] = Math.random() * 255;
      d[i + 3] = patternAlpha;
    }
    ctx.putImageData(img, 0, 0);
    if (layer.current) layer.current.style.backgroundImage = `url(${c.toDataURL()})`;
  }, [patternAlpha]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <div
        ref={layer}
        className="absolute -inset-[160px]"
        style={{
          backgroundSize: "240px 240px",
          imageRendering: "pixelated",
          animation: "grain 0.4s steps(1) infinite",
          willChange: "transform",
        }}
      />
    </div>
  );
}
