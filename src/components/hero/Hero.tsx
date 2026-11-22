"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LEVELS, Tape, tickToPrice, type Side } from "@/lib/market";
import type { HoverInfo } from "./TapeScene";
import { blip } from "@/lib/sound";

const TapeScene = dynamic(() => import("./TapeScene"), { ssr: false });
const TapeMobile = dynamic(() => import("./TapeMobile"), { ssr: false });

const ENGINE_BUDGET = 8_910_000; // PitchFork's measured msg/s

// 1x is intentionally a calm, legible replay rather than a stress test.
// sim-ms consumed per real-ms at the ×1.0 detent — slow enough to read a level.
const REPLAY_BASE_RATE = 0.1;
const SPEED_MAX = 16;

interface LogLine {
  id: number;
  text: string;
  tone: "rest" | "fill" | "merge";
}

export default function Hero({ merges = [] }: { merges?: string[] }) {
  const tape = useMemo(() => new Tape(0x17c0ffee), []);
  const speedRef = useRef(REPLAY_BASE_RATE);
  const pausedRef = useRef(false);
  const [speedSlider, setSpeedSlider] = useState(0); // 0..100 log scale
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<"3d" | "2d" | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [coldStart, setColdStart] = useState<number | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const seenFills = useRef(new Set<number>());
  // offscreen → stop the WebGL loop, the 2D loop and the HUD ticker entirely
  const sectionRef = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const onScreenRef = useRef(true);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      onScreenRef.current = e.isIntersecting;
      setOnScreen(e.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [stats, setStats] = useState({
    msgs: 0,
    rate: 0,
    session: "09:30:00",
    spread: "—",
    mid: "—",
    bid: "—",
    bidQty: 0,
    ask: "—",
    askQty: 0,
  });

  const pushLog = useCallback((text: string, tone: LogLine["tone"]) => {
    setLog((lines) => [...lines.slice(-3), { id: Date.now() + Math.random(), text, tone }]);
  }, []);

  /* choose renderer once, client-side */
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 768px)").matches;
    let gl = false;
    try {
      const c = document.createElement("canvas");
      gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      gl = false;
    }
    // ≤2 cores or ≤2 GB: the 2D tape, no WebGL at all
    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
    const go = () => {
      setMode(wide && gl && !reduced && !weak ? "3d" : "2d");
      setColdStart(Math.round(performance.now()));
    };
    // let the copy paint first; the three.js chunk downloads when the main thread is idle
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(go, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const setup = window.setTimeout(go, 200);
    return () => window.clearTimeout(setup);
  }, []);

  useEffect(() => {
    speedRef.current = REPLAY_BASE_RATE * Math.pow(SPEED_MAX, speedSlider / 100);
  }, [speedSlider]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  /* Top of book. The touch level can momentarily hold no resting size after a
     sweep, and a BBO quoting 0 is meaningless — so report the first level that
     actually has size behind it. */
  const topOfBook = useCallback(() => {
    const best = (side: Side) => {
      for (let l = 0; l < LEVELS; l++) {
        const qty = Math.round(tape.depthAt(side, l));
        if (qty > 0) {
          const tick = side === 0 ? tape.bestBidTick() - l : tape.bestAskTick() + l;
          return { price: tickToPrice(tick), qty };
        }
      }
      return { price: "—", qty: 0 };
    };
    const b = best(0);
    const a = best(1);
    return { bid: b.price, bidQty: b.qty, ask: a.price, askQty: a.qty };
  }, [tape]);

  /* HUD stats loop — 5Hz, cheap */
  useEffect(() => {
    const id = setInterval(() => {
      if (!onScreenRef.current) return;
      const totalSec = 9.5 * 3600 + tape.simTime / 1000;
      const h = Math.floor(totalSec / 3600) % 24;
      const m = Math.floor((totalSec % 3600) / 60);
      const s = Math.floor(totalSec % 60);
      setStats({
        msgs: tape.totalMsgs,
        rate: Math.round(tape.msgRate * (speedRef.current || REPLAY_BASE_RATE)),
        session: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
        spread: ((tape.bestAskTick() - tape.bestBidTick()) / 100).toFixed(2),
        mid: tickToPrice(Math.round(tape.mid)),
        ...topOfBook(),
      });
      for (const p of tape.phantoms) {
        if (p.filled && !seenFills.current.has(p.id)) {
          seenFills.current.add(p.id);
          const waited = (((p.filledAt ?? 0) - p.placedAt) / 1000).toFixed(1);
          pushLog(`FILL  #${p.id} @ $${tickToPrice(p.tick)} · waited ${waited}s`, "fill");
          blip(990);
        }
      }
    }, 200);
    return () => clearInterval(id);
  }, [tape, pushLog, topOfBook]);

  /* real upstream merges print on the tape as fills — one every ~9s */
  useEffect(() => {
    if (!merges.length) return;
    let i = 0;
    const id = setInterval(() => {
      if (!onScreenRef.current) return;
      pushLog(`MERGE ${merges[i++ % merges.length]} · filled upstream`, "merge");
      blip(1320, 0.09);
    }, 9000);
    return () => clearInterval(id);
  }, [merges, pushLog]);

  const onPick = useCallback(
    (side: Side, tick: number) => {
      const p = tape.injectPhantom(side, tick);
      pushLog(
        `REST  #${p.id} ${side === 0 ? "BID" : "ASK"} 100 @ $${tickToPrice(tick)}`,
        "rest",
      );
    },
    [tape, pushLog],
  );

  const speed = Math.pow(SPEED_MAX, speedSlider / 100);
  const budgetPct = ((stats.rate / ENGINE_BUDGET) * 100).toFixed(4);

  return (
    <section ref={sectionRef} className="relative h-[100svh] min-h-[640px] overflow-hidden" id="top">
      {/* scene */}
      <div className="absolute inset-0 cursor-crosshair">
        {mode === "3d" && (
          <TapeScene
            tape={tape}
            speedRef={speedRef}
            paused={pausedRef}
            onHover={setHover}
            onPick={onPick}
            quality="high"
            active={onScreen}
          />
        )}
        {mode === "2d" && <TapeMobile tape={tape} speedRef={speedRef} paused={pausedRef} active={onScreenRef} />}
      </div>
      <div className="pointer-events-none absolute inset-0 vignette" />
      {/* scrim: the copy must read no matter what the tape is doing */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[64%]"
        style={{
          background:
            "linear-gradient(to right, rgba(6,8,9,0.92) 0%, rgba(6,8,9,0.72) 42%, rgba(6,8,9,0.28) 72%, transparent 100%)",
        }}
      />

      {/* ── HUD: top bar ── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-end p-5 md:p-7">
        <div className="hidden text-right font-mono text-[11px] leading-relaxed text-dim md:block">
          <div>
            SIM CLOCK <span className="text-bone">{stats.session}</span>
          </div>
          <div>
            MSGS <span className="text-bone">{stats.msgs.toLocaleString()}</span>
          </div>
          <div>
            TAPE <span className="text-signal">{stats.rate.toLocaleString()}</span> msg/s
          </div>
        </div>
      </div>

      {/* ── name + one-liner ── */}
      <div className="pointer-events-none absolute inset-x-0 top-[14%] px-5 md:top-[16%] md:px-[8vw]">
        <p className="hud-label mb-4 animate-tick">
          systems · low-latency · fullstack — Dehradun, IN
        </p>
        <h1
          className="text-[clamp(2.8rem,7.4vw,6.4rem)] leading-[0.98] font-semibold tracking-[-0.02em]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Pulkit Chauhan
          <br />
          <span className="text-signal glow-signal text-[0.52em] leading-[1.2] font-medium">
            Proof over promises.
          </span>
        </h1>
        <p className="mt-6 max-w-[58ch] text-[15px] leading-relaxed text-dim md:text-base">
          I build the invisible machinery that has to be fast — and measure every claim.{" "}
          <span className="text-bone">C++</span> where nanoseconds matter ·{" "}
          <span className="text-bone">merged upstream</span> into ClickHouse, Boost &amp; OpenCV ·{" "}
          <span className="text-bone">distributed CI</span> shipped for GSoC ·{" "}
          <span className="text-bone">AI agent fleets</span> under verification harnesses ·{" "}
          <span className="text-bone">Candidate Master</span> on Codeforces ·{" "}
          <span className="text-bone">fullstack</span> when it needs to ship.
        </p>
        <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-5 font-mono text-[13px]">
          <a
            href="#competitive"
            className="border border-line-2 bg-panel/90 px-4 py-2.5 text-signal transition-colors hover:border-signal hover:bg-signal/10"
          >
            follow the trajectory ↓
          </a>
          <a href="https://github.com/pulk17" target="_blank" rel="noreferrer" className="text-dim transition-colors hover:text-bone">
            github
          </a>
          <a href="https://codeforces.com/profile/pulk1t" target="_blank" rel="noreferrer" className="text-dim transition-colors hover:text-bone">
            codeforces
          </a>
          <Link href="/resume" className="text-dim transition-colors hover:text-bone">
            resume
          </Link>
          <Link href="/notes" className="text-dim transition-colors hover:text-bone">
            lab notes
          </Link>
        </div>
      </div>

      {/* ── throttle + log: bottom right ── */}
      <div className="pointer-events-auto absolute right-5 bottom-16 hidden w-[300px] flex-col gap-2 font-mono text-[11px] text-dim md:flex md:right-7">
        {log.map((l) => (
          <div key={l.id} className={`animate-tick ${l.tone === "fill" ? "text-amber" : l.tone === "merge" ? "text-bid" : "text-signal-dim"}`}>
            {l.text}
          </div>
        ))}
        <div className="mt-1 border border-line bg-panel/90 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="hud-label">replay throttle</span>
            <span className="text-bone">×{speed < 10 ? speed.toFixed(1) : Math.round(speed)}</span>
          </div>
          <input
            aria-label="Replay speed"
            type="range"
            min={0}
            max={100}
            value={speedSlider}
            onChange={(e) => setSpeedSlider(Number(e.target.value))}
            className="w-full accent-[#8fe8ff]"
          />
          <div className="mt-2 flex items-center justify-between">
            <button
              onClick={() => setPaused((p) => !p)}
              className="border border-line px-2 py-1 text-[10px] tracking-widest uppercase transition-colors hover:border-signal hover:text-signal"
            >
              {paused ? "resume" : "halt"}
            </button>
            <span className="max-w-[150px] text-right text-[10px] leading-tight text-graphite">
              {budgetPct}% of the real engine
            </span>
          </div>
        </div>
      </div>

      {/* ── bottom bar: hint + cold start + scroll cue ── */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-5 font-mono text-[11px] text-graphite md:p-7">
        <div className="hidden md:block">
          hover a level → depth · click → rest an order · <span className="text-dim">[~]</span> terminal
        </div>
        <div className="absolute left-1/2 -translate-x-1/2 text-center">
          {coldStart !== null && (
            <div className="mb-2 text-dim animate-tick">
              cold start: <span className="text-signal">{(coldStart / 1000).toFixed(2)}s</span> · measured, not claimed
            </div>
          )}
          <a href="#competitive" className="pointer-events-auto inline-block text-dim transition-colors hover:text-signal">
            ▼ 2023 → now
          </a>
        </div>
        {/* top of book: what the two walls are actually converging on */}
        <div className="hidden items-center gap-3 md:flex">
          <span className="text-graphite">bbo</span>
          <span style={{ color: "#3fdc97" }}>
            {stats.bidQty.toLocaleString()} <span className="text-graphite">@</span> ${stats.bid}
          </span>
          <span className="text-graphite">|</span>
          <span style={{ color: "#ff5757" }}>
            ${stats.ask} <span className="text-graphite">@</span> {stats.askQty.toLocaleString()}
          </span>
          <span className="text-graphite">·</span>
          <span className="text-dim">
            spread ${stats.spread}
          </span>
        </div>
      </div>

      {/* ── hover tooltip ── */}
      {hover && (
        <div
          className="pointer-events-none fixed z-50 border border-line-2 bg-panel/95 px-3 py-2 font-mono text-[11px]"
          style={{ left: hover.x + 16, top: hover.y - 8 }}
        >
          <div className={hover.side === 0 ? "text-bid" : "text-ask"}>
            {hover.side === 0 ? "BID" : "ASK"} ${tickToPrice(hover.tick)}
          </div>
          <div className="text-dim">{hover.depth.toLocaleString()} resting</div>
          <div className="text-graphite">click to rest an order</div>
        </div>
      )}
    </section>
  );
}
