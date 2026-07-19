"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A replay of one real harness session: agents propose, the harness verifies
 * on two production-faithful builds, only proven changes land. Lines appear
 * on a timer once the panel scrolls into view; loops with a replay control.
 */

type Tone = "fleet" | "agent" | "verify" | "accept" | "reject" | "flag";

const LINES: { t: Tone; s: string }[] = [
  { t: "fleet", s: "[fleet]   spawn 4 agents · target: dvb-teletext cohort" },
  { t: "agent", s: "[agent-2] propose: strip video track · sample #130 · 22min → 24s" },
  { t: "verify", s: "[harness] verify linux-prod … caption stream identical ✓" },
  { t: "verify", s: "[harness] verify win-prod  … caption stream identical ✓" },
  { t: "accept", s: "[fleet]   ACCEPT · −96.2% bytes" },
  { t: "agent", s: "[agent-1] propose: transcode sample #88 to h265" },
  { t: "verify", s: "[harness] verify linux-prod … output diverges at packet 412 ✗" },
  { t: "reject", s: "[fleet]   REJECT · proposal discarded, sample untouched" },
  { t: "agent", s: "[agent-3] propose: drop 25 samples with zero unique coverage" },
  { t: "verify", s: "[harness] gcov diff … 0 lines lost across 116 remaining ✓" },
  { t: "accept", s: "[fleet]   ACCEPT · library −6.50 GB" },
  { t: "flag", s: "[agent-4] flag: segfault, missing OCR traineddata → confirmed by hand, filed upstream" },
  { t: "fleet", s: "[fleet]   session close · 0 unverified changes shipped" },
];

const COLOR: Record<Tone, string> = {
  fleet: "text-dim",
  agent: "text-signal-dim",
  verify: "text-signal",
  accept: "text-bid",
  reject: "text-ask",
  flag: "text-amber",
};

export default function FleetLog() {
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(LINES.length);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started.current) {
          started.current = true;
          setRunning(true);
        }
      },
      { threshold: 0.35 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    if (count >= LINES.length) {
      setRunning(false);
      return;
    }
    const id = setTimeout(() => setCount((c) => c + 1), count === 0 ? 200 : 420);
    return () => clearTimeout(id);
  }, [running, count]);

  const replay = () => {
    setCount(0);
    setRunning(true);
  };

  return (
    <div ref={boxRef} className="border border-line bg-panel/40">
      <div className="flex items-center justify-between border-b rule px-4 py-2.5">
        <span className="hud-label">harness session · replayed from real logs</span>
        <button
          onClick={replay}
          data-cursor
          className="border border-line px-2 py-0.5 font-mono text-[10px] tracking-widest text-dim uppercase transition-colors hover:border-signal hover:text-signal"
        >
          replay
        </button>
      </div>
      <div className="flex min-h-[320px] flex-col gap-1.5 p-4 font-mono text-[12px] leading-relaxed">
        {LINES.slice(0, count).map((l, i) => (
          <div key={i} className={`${COLOR[l.t]} animate-tick whitespace-pre-wrap`}>
            {l.s}
          </div>
        ))}
        {count < LINES.length && <span className="animate-blink text-signal">▮</span>}
      </div>
    </div>
  );
}
