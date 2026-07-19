"use client";

/**
 * Scramble-reveal text. Ported from react-bits (DavidHDev/react-bits, MIT)
 * — DecryptedText — trimmed to the modes this site uses (view / hover,
 * sequential reveal) and stripped of the motion dependency.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const CHARS = "ABCDEFXKQZ0123456789<>_/\\|=+*#$&%!?;:~^";

export default function DecryptedText({
  text,
  speed = 28,
  animateOn = "view",
  revealDirection = "start",
  characters = CHARS,
  className = "",
  encryptedClassName = "text-graphite",
  parentClassName = "",
}: {
  text: string;
  speed?: number;
  animateOn?: "view" | "hover";
  revealDirection?: "start" | "center";
  characters?: string;
  className?: string;
  encryptedClassName?: string;
  parentClassName?: string;
}) {
  const [displayText, setDisplayText] = useState(text);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const [animating, setAnimating] = useState(false);
  const [done, setDone] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasAnimated = useRef(false);

  const pool = useMemo(() => characters.split(""), [characters]);

  const shuffle = useCallback(
    (rev: Set<number>) =>
      text
        .split("")
        .map((ch, i) => {
          if (ch === " ") return " ";
          if (rev.has(i)) return text[i];
          return pool[Math.floor(Math.random() * pool.length)];
        })
        .join(""),
    [text, pool],
  );

  const trigger = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayText(text);
      setDone(true);
      return;
    }
    setRevealed(new Set());
    setDone(false);
    setAnimating(true);
  }, [text]);

  /* reveal loop */
  useEffect(() => {
    if (!animating) return;
    const nextIndex = (rev: Set<number>) => {
      if (revealDirection === "center") {
        const mid = Math.floor(text.length / 2);
        const off = Math.floor(rev.size / 2);
        const idx = rev.size % 2 === 0 ? mid + off : mid - off - 1;
        if (idx >= 0 && idx < text.length && !rev.has(idx)) return idx;
        for (let i = 0; i < text.length; i++) if (!rev.has(i)) return i;
        return 0;
      }
      return rev.size;
    };
    intervalRef.current = setInterval(() => {
      setRevealed((prev) => {
        if (prev.size >= text.length) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setAnimating(false);
          setDone(true);
          setDisplayText(text);
          return prev;
        }
        const next = new Set(prev);
        next.add(nextIndex(prev));
        setDisplayText(shuffle(next));
        return next;
      });
    }, speed);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [animating, text, speed, revealDirection, shuffle]);

  /* view observer */
  useEffect(() => {
    if (animateOn !== "view") return;
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && !hasAnimated.current) {
            hasAnimated.current = true;
            trigger();
          }
        }
      },
      { threshold: 0.1 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [animateOn, trigger]);

  const hoverProps =
    animateOn === "hover"
      ? {
          onMouseEnter: () => {
            if (!animating) trigger();
          },
        }
      : {};

  return (
    <span
      ref={containerRef}
      className={parentClassName}
      style={{ display: "inline-block", whiteSpace: "pre-wrap" }}
      {...hoverProps}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {displayText.split("").map((ch, i) => (
          <span key={i} className={revealed.has(i) || done ? className : encryptedClassName}>
            {ch}
          </span>
        ))}
      </span>
    </span>
  );
}
