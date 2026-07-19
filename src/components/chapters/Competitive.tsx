"use client";

import { useEffect, useRef, useState } from "react";
import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";

interface CfContest {
  id: number;
  name: string;
  rating: number;
  oldRating?: number;
  rank?: number;
  at: number;
}

interface CfData {
  live: boolean;
  handle: string;
  rating: number;
  maxRating: number;
  rank: string;
  contests: number;
  history: CfContest[];
  activity?: Activity;
}

interface Activity {
  questions: number | null;
  activeDays: number | null;
  calendar: Record<string, number>;
}

interface LcData {
  live: boolean;
  total: number | null;
  easy: number | null;
  medium: number | null;
  hard: number | null;
  activity?: Activity;
}

const CM = "#b48be0"; // candidate-master violet, softened for the palette

const TRAINING = [
  { name: "my template library", url: "https://github.com/pulk17/Templates", note: "battle-tested CP templates" },
  { name: "YouKnowWho Academy", url: "https://youkn0wwho.academy", note: "the topic tree" },
  { name: "CP-31 sheet", url: "https://www.tle-eliminators.com/cp-sheet", note: "TLE Eliminators" },
  { name: "CSES", url: "https://cses.fi/problemset/", note: "the classics" },
  { name: "AtCoder", url: "https://atcoder.jp", note: "clean thinking" },
  { name: "Codolio", url: "https://codolio.com/profile/pulk1t", note: "everything, one profile" },
];

function RatingChart({ history }: { history: CfContest[] }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const W = 720;
  const H = 280;
  const PAD = 34;
  const min = 0;
  const max = Math.max(...history.map((h) => h.rating)) + 140;
  const x = (i: number) => PAD + (i / (history.length - 1)) * (W - PAD * 2);
  const y = (r: number) => H - PAD - ((r - min) / (max - min)) * (H - PAD * 2);
  const path = history
    .map((h, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(h.rating).toFixed(1)}`)
    .join(" ");
  const area = `${path} L${x(history.length - 1).toFixed(1)},${H - PAD} L${PAD},${H - PAD} Z`;
  const bands = [
    { r: 1400, label: "specialist · 1400" },
    { r: 1600, label: "expert · 1600" },
    { r: 1900, label: "candidate master · 1900" },
  ];

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD) / (W - PAD * 2)) * (history.length - 1));
    setHover(Math.max(0, Math.min(history.length - 1, i)));
  };

  const h = hover !== null ? history[hover] : null;
  const delta = h && h.oldRating !== undefined ? h.rating - h.oldRating : null;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full cursor-crosshair"
        role="img"
        aria-label="Codeforces rating graph, 0 to candidate master — hover for per-contest detail"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="cfArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CM} stopOpacity="0.35" />
            <stop offset="100%" stopColor={CM} stopOpacity="0" />
          </linearGradient>
        </defs>
        {bands.map((b) => (
          <g key={b.r}>
            <line x1={PAD} x2={W - PAD} y1={y(b.r)} y2={y(b.r)} stroke="#31404b" strokeDasharray="4 5" />
            <text
              x={PAD + 2}
              y={y(b.r) - 6}
              textAnchor="start"
              fontSize="10.5"
              fill="#9fb0b9"
              fontFamily="var(--font-jbmono), monospace"
            >
              {b.label}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#cfArea)" />
        <path d={path} fill="none" stroke={CM} strokeWidth="2" strokeLinejoin="round" />
        {h && (
          <line
            x1={x(hover!)}
            x2={x(hover!)}
            y1={16}
            y2={H - PAD}
            stroke="#8fe8ff"
            strokeOpacity="0.35"
            strokeDasharray="2 4"
          />
        )}
        {history.map((c, i) => (
          <circle
            key={c.id + "-" + i}
            cx={x(i)}
            cy={y(c.rating)}
            r={hover === i ? 5 : 2.6}
            fill={hover === i ? "#8fe8ff" : c.rating >= 1900 ? CM : "#4a5560"}
          />
        ))}
      </svg>

      {h && (
        <div
          className="pointer-events-none absolute z-20 w-[240px] border border-line-2 bg-panel/95 p-3 font-mono text-[11px] backdrop-blur"
          style={{
            left: `${Math.min(78, Math.max(2, (x(hover!) / W) * 100))}%`,
            top: 8,
            transform: "translateX(-50%)",
          }}
        >
          <div className="truncate text-bone">{h.name}</div>
          <div className="mt-1 text-graphite">
            {new Date(h.at * 1000).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            {h.rank !== undefined && <> · rank {h.rank.toLocaleString()}</>}
          </div>
          <div className="mt-1">
            <span className="text-dim">{h.oldRating ?? "—"}</span>
            <span className="text-graphite"> → </span>
            <span style={{ color: CM }}>{h.rating}</span>
            {delta !== null && (
              <span className={delta >= 0 ? "text-bid" : "text-ask"}>
                {" "}
                {delta >= 0 ? "+" : ""}
                {delta}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CombinedActivity({ lc, cf }: { lc?: Activity; cf?: Activity }) {
  const [hover, setHover] = useState<{ key: string; lc: number; cf: number; pct: number } | null>(null);
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 371 }, (_, index) => {
    const date = new Date(end);
    date.setDate(end.getDate() - (370 - index));
    const key = date.toISOString().slice(0, 10);
    return { key, lc: lc?.calendar?.[key] ?? 0, cf: cf?.calendar?.[key] ?? 0, pct: index / 370 };
  });
  const max = Math.max(1, ...days.map((d) => d.lc + d.cf));

  const cellColor = (d: { lc: number; cf: number }) => {
    const total = d.lc + d.cf;
    if (total === 0) return { backgroundColor: "#182027", opacity: 1 };
    const color = d.lc > 0 && d.cf > 0 ? "#8fe8ff" : d.lc > 0 ? "#52d273" : CM;
    return { backgroundColor: color, opacity: 0.3 + Math.sqrt(total / max) * 0.7 };
  };

  return (
    <div className="relative border border-line bg-panel/30 p-4 md:p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="font-mono text-[13px] text-bone">
          one heatmap, both arenas <span className="text-graphite">· hover any day</span>
        </div>
        <div className="font-mono text-[11px] text-dim">last 53 weeks</div>
      </div>
      <div
        className="grid h-[78px] grid-flow-col grid-rows-7 gap-[3px] md:h-[96px] md:gap-1"
        style={{ gridAutoColumns: "minmax(0, 1fr)" }}
        aria-label="Combined LeetCode and Codeforces submissions over the last 53 weeks"
      >
        {days.map((day) => (
          <span
            key={day.key}
            onMouseEnter={() => setHover(day)}
            onMouseLeave={() => setHover(null)}
            className="min-w-0 cursor-crosshair rounded-[1px] transition-transform duration-150 hover:scale-[1.6]"
            style={cellColor(day)}
          />
        ))}
      </div>
      {hover && (
        <div
          className="pointer-events-none absolute -top-3 z-20 w-[210px] -translate-y-full border border-line-2 bg-panel/95 p-3 font-mono text-[11px] backdrop-blur"
          style={{ left: `clamp(0%, ${hover.pct * 100}%, calc(100% - 220px))` }}
        >
          <div className="text-bone">
            {new Date(hover.key).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </div>
          <div className="mt-1 flex gap-4">
            <span style={{ color: "#52d273" }}>LC {hover.lc}</span>
            <span style={{ color: CM }}>CF {hover.cf}</span>
            <span className="text-dim">{hover.lc + hover.cf} total</span>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px]">
        <span style={{ color: "#52d273" }}>■ leetcode</span>
        <span style={{ color: CM }}>■ codeforces</span>
        <span className="text-signal">■ both</span>
        <span className="text-graphite">heat = submissions that day</span>
      </div>
    </div>
  );
}

export default function Competitive() {
  const [cf, setCf] = useState<CfData | null>(null);
  const [lc, setLc] = useState<LcData | null>(null);
  useEffect(() => {
    fetch("/api/cf").then((r) => r.json()).then(setCf).catch(() => setCf(null));
    fetch("/api/lc").then((r) => r.json()).then(setLc).catch(() => setLc(null));
  }, []);

  const rating = cf?.rating ?? 1980;
  const peak = cf?.maxRating ?? 1985;
  const contests = cf?.contests ?? 19;
  const lcQuestions = lc?.activity?.questions ?? lc?.total ?? 0;
  const cfQuestions = cf?.activity?.questions ?? 0;
  const totalQuestions = lcQuestions + cfQuestions;
  const activeDays = new Set([
    ...Object.keys(lc?.activity?.calendar ?? {}),
    ...Object.keys(cf?.activity?.calendar ?? {}),
  ]).size;

  return (
    <Chapter
      hex="0x01"
      name="algorithmic thinking"
      title="Competitive programming, ranked against the world."
      signature="while (rating < target) solve(); // no base case yet"
      why="Codeforces is the global arena for algorithmic problem-solving — timed contests against tens of thousands of programmers. Candidate Master puts Pulkit in roughly the top 2% of all rated competitors worldwide, and every number here is pulled live from the official API. It can't be faked."
      annotation={
        cf?.live
          ? "numbers below are live from the Codeforces API, cached hourly"
          : "snapshot numbers — live feed reconnects on next visit"
      }
      id="competitive"
    >
      <div className="grid gap-10 md:grid-cols-[300px_1fr]">
        <Reveal>
          <div className="flex flex-col gap-6">
            <div>
              <div className="hud-label mb-2">codeforces · pulk1t</div>
              <div className="font-mono text-6xl font-medium tabular" style={{ color: CM }}>
                {rating.toLocaleString()}
              </div>
              <div
                className="mt-2 inline-block border px-2.5 py-1 font-mono text-[11px] tracking-widest uppercase"
                style={{ borderColor: `${CM}66`, color: CM }}
              >
                candidate master
              </div>
            </div>
            <dl className="flex flex-col gap-2 font-mono text-[13px] text-dim">
              <div className="flex justify-between border-b rule pb-2">
                <dt>peak</dt>
                <dd className="text-bone">{peak.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between border-b rule pb-2">
                <dt>rated contests</dt>
                <dd className="text-bone">{contests}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2 font-mono text-[13px]">
              <a
                href="https://codeforces.com/profile/pulk1t"
                target="_blank"
                rel="noreferrer"
                className="text-dim underline decoration-graphite underline-offset-4 transition-colors hover:text-bone"
              >
                verify on codeforces →
              </a>
              <a
                href="https://leetcode.com/u/pulk1tt/"
                target="_blank"
                rel="noreferrer"
                className="text-dim underline decoration-graphite underline-offset-4 transition-colors hover:text-bone"
              >
                leetcode · pulk1tt →
              </a>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="border border-line bg-panel/40 p-4 md:p-6">
            <div className="hud-label mb-4">rating tape · hover any point</div>
            {cf && cf.history.length > 1 ? (
              <RatingChart history={cf.history} />
            ) : (
              <div className="flex h-[220px] items-center justify-center font-mono text-[12px] text-graphite">
                {cf ? "chart offline — numbers above still verified" : "loading tape…"}
              </div>
            )}
          </div>
        </Reveal>
      </div>

      <Reveal className="mt-12">
        <div className="border border-line-2 bg-panel/40 p-5 md:p-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="hud-label">accepted work, not a streak badge</div>
              <div className="mt-2 text-xl font-medium text-bone" style={{ fontFamily: "var(--font-display)" }}>
                Submission signal across both arenas.
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6 font-mono text-right">
              <div>
                <div className="text-3xl text-signal tabular">{totalQuestions.toLocaleString()}</div>
                <div className="mt-1 text-[10px] tracking-widest text-graphite uppercase">questions solved</div>
              </div>
              <div>
                <div className="text-3xl text-bone tabular">{activeDays.toLocaleString()}</div>
                <div className="mt-1 text-[10px] tracking-widest text-graphite uppercase">active days</div>
              </div>
            </div>
          </div>
          <div className="mt-6">
            <CombinedActivity lc={lc?.activity} cf={cf?.activity} />
          </div>
          {lc?.total != null && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px]">
              <span className="text-bid">{lc.easy} easy</span>
              <span className="text-amber">{lc.medium} medium</span>
              <span className="text-ask">{lc.hard} hard</span>
              <span className="text-graphite">· {cfQuestions.toLocaleString()} unique problems on codeforces</span>
            </div>
          )}
        </div>
      </Reveal>

      {/* the training ground */}
      <Reveal className="mt-14">
        <p className="hud-label mb-4">the training ground — where this was forged</p>
        <div className="flex flex-wrap gap-2">
          {TRAINING.map((t) => (
            <a
              key={t.name}
              href={t.url}
              target="_blank"
              rel="noreferrer"
              data-cursor
              className="group border border-line bg-panel/30 px-3.5 py-2 font-mono text-[12px] text-dim transition-colors hover:border-signal/60 hover:text-bone"
            >
              {t.name}
              <span className="ml-2 text-[10px] text-graphite group-hover:text-signal-dim">{t.note}</span>
            </a>
          ))}
        </div>
      </Reveal>
    </Chapter>
  );
}
