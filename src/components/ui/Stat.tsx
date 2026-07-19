"use client";

import { useEffect, useRef, useState } from "react";

/** A measured number that counts up when it enters the viewport. */
export default function Stat({
  value,
  label,
  unit,
  precision = 0,
  glow = false,
  note,
}: {
  value: number;
  label: string;
  unit?: string;
  precision?: number;
  glow?: boolean;
  note?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started.current) return;
        started.current = true;
        const t0 = performance.now();
        const dur = 1200;
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / dur);
          const e = 1 - Math.pow(1 - t, 4);
          setShown(value * e);
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value]);

  return (
    <div ref={ref} className="border border-line bg-panel/50 p-5 md:p-6">
      <div
        className={`font-mono text-[clamp(1.6rem,3.4vw,2.6rem)] font-medium tabular ${glow ? "text-signal glow-signal" : "text-bone"}`}
      >
        {shown.toLocaleString(undefined, {
          minimumFractionDigits: precision,
          maximumFractionDigits: precision,
        })}
        {unit && <span className="ml-1 text-[0.55em] text-dim">{unit}</span>}
      </div>
      <div className="hud-label mt-2">{label}</div>
      {note && <div className="mt-2 font-mono text-[11px] text-graphite">{note}</div>}
    </div>
  );
}
