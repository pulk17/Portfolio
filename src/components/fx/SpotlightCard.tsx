"use client";

/**
 * Cursor-following radial spotlight on hover. Ported from react-bits
 * (DavidHDev/react-bits, MIT) — SpotlightCard.
 */

import { useRef, type ReactNode } from "react";

export default function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(143, 232, 255, 0.10)",
}: {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const divRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    divRef.current.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    divRef.current.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
    divRef.current.style.setProperty("--spotlight-color", spotlightColor);
  };

  return (
    <div ref={divRef} onMouseMove={handleMouseMove} className={`card-spotlight ${className}`}>
      {children}
    </div>
  );
}
