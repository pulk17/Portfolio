"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface Item {
  label: string;
  hint: string;
  target: string;
}

const ITEMS: Item[] = [
  { label: "0x00 · the tape", hint: "hero", target: "#top" },
  { label: "0x01 · algorithmic thinking", hint: "codeforces, live", target: "#competitive" },
  { label: "0x02 · open source · gsoc", hint: "ccextractor, in production", target: "#production" },
  { label: "0x03 · shipped work", hint: "projects", target: "#projects" },
  { label: "0x04 · force multiplier", hint: "agent fleets + harness", target: "#agents" },
  { label: "0x05 · upstream c++", hint: "clickhouse, boost, stl, opencv — live", target: "#upstream" },
  { label: "0x06 · c++ / pitchfork", hint: "the deep exhibit", target: "#pitchfork" },
  { label: "0x07 · the universe map", hint: "skills, by depth", target: "#universe" },
  { label: "0x08 · now", hint: "contact", target: "#contact" },
  { label: "lab notes", hint: "write-ups", target: "/notes" },
  { label: "resume", hint: "view / download", target: "/resume" },
  { label: "colophon", hint: "the site measuring itself", target: "/colophon" },
  { label: "github", hint: "pulk17", target: "https://github.com/pulk17" },
  { label: "codeforces", hint: "pulk1t", target: "https://codeforces.com/profile/pulk1t" },
  { label: "linkedin", hint: "pulk1t", target: "https://www.linkedin.com/in/pulk1t/" },
  { label: "email", hint: "chauhanpulkit1708@gmail.com", target: "mailto:chauhanpulkit1708@gmail.com" },
];

export default function Palette({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const needle = q.toLowerCase();
    return ITEMS.filter((i) => (i.label + " " + i.hint).toLowerCase().includes(needle));
  }, [q]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    setIdx(0);
  }, [q]);

  return (
    <div className="fixed inset-0 z-[94] flex items-start justify-center bg-void/80 pt-[18vh] backdrop-blur-sm" onClick={onClose} role="dialog" aria-label="command palette">
      <div className="mx-5 w-full max-w-lg border border-line-2 bg-panel shadow-2xl shadow-black/60" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b rule px-4">
          <span className="font-mono text-[13px] text-signal">›</span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[idx]) {
                go(results[idx].target);
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
            className="w-full bg-transparent py-3.5 font-mono text-[14px] text-bone outline-none placeholder:text-graphite"
            placeholder="jump anywhere…"
            spellCheck={false}
            aria-label="palette search"
          />
          <span className="font-mono text-[10px] text-graphite">esc</span>
        </div>
        <ul className="max-h-[46vh] overflow-y-auto py-2" data-lenis-prevent>
          {results.map((r, i) => (
            <li key={r.label}>
              <button
                ref={(el) => {
                  if (i === idx && el) el.scrollIntoView({ block: "nearest" });
                }}
                className={`flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left font-mono text-[13px] transition-colors ${
                  i === idx ? "bg-signal/10 text-signal" : "text-dim hover:bg-panel-2"
                }`}
                onMouseEnter={() => setIdx(i)}
                onClick={() => go(r.target)}
              >
                <span>{r.label}</span>
                <span className="text-[11px] text-graphite">{r.hint}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-4 py-3 font-mono text-[12px] text-graphite">no fills at this price</li>
          )}
        </ul>
      </div>
    </div>
  );
}
