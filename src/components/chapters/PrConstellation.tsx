"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import prs from "@/content/prs.json";

/**
 * Merged PRs as a two-sided constellation around the repo core: the API
 * series fans out to the left, the web console to the right, and the core
 * braids down into production. Rendered from prs.json.
 *
 * Perf: strands are static (drawn once); only the small node labels drift,
 * so each frame repaints a few tiny rects instead of the whole SVG.
 */

const W = 940;
const ROW = 40;
const PAD_Y = 40;
const CORE_X = 470;
const LX = 300; // left column dots — labels right-aligned before them
const RX = 640; // right column dots — labels extend rightward
const PROD_DROP = 110; // core → production, straight down

interface Pr {
  repo: string;
  number: number;
  title: string;
  url: string;
}

/** deterministic wobble per index — same constellation every visit */
const wob = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

function strand(x1: number, y1: number, x2: number, y2: number, i: number, k: number) {
  const mx1 = x1 + (x2 - x1) * 0.38 + wob(i, k) * 20;
  const my1 = y1 + (y2 - y1) * 0.15 + wob(i, k + 3) * 24;
  const mx2 = x1 + (x2 - x1) * 0.72 + wob(i, k + 7) * 18;
  const my2 = y2 + wob(i, k + 11) * 18;
  return `M${x1},${y1} C${mx1},${my1} ${mx2},${my2} ${x2},${y2}`;
}

export default function PrConstellation() {
  const all = prs.merged as Pr[];
  const web = all.filter((p) => p.title.startsWith("Web"));
  const api = all.filter((p) => !p.title.startsWith("Web"));
  const rows = Math.max(api.length, web.length + 1); // +1 reserved slot on the right
  const coreY = PAD_Y + (rows * ROW) / 2;
  const prodY = coreY + PROD_DROP;
  const H = Math.max(PAD_Y * 2 + rows * ROW, prodY + 50);
  const [hot, setHot] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef);

  // center each column vertically on the core
  const colY = (i: number, n: number) => coreY + (i - (n - 1) / 2) * ROW;


  const side = (list: Pr[], left: boolean, n: number, offset: number) =>
    list.map((pr, i) => {
      const y = colY(i, n);
      const x = left ? LX : RX;
      const lit = hot === pr.url;
      const seed = offset + i;
      return (
        <g key={pr.url}>
          {[0, 1].map((k) => (
            <motion.path
              key={k}
              d={strand(x + (left ? 8 : -8), y, CORE_X + (left ? -26 : 26), coreY + wob(seed, 20) * 14, seed, k)}
              fill="none"
              stroke={lit ? "#8fe8ff" : k === 0 ? "#4a7c8c" : "#31404b"}
              strokeWidth={k === 0 ? 1.2 : 0.7}
              strokeOpacity={lit ? 0.95 : k === 0 ? 0.7 : 0.45}
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 1.2, delay: 0.1 + i * 0.05 + k * 0.08, ease: "easeOut" }}
            />
          ))}
          <a
            href={pr.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`${pr.repo}#${pr.number}: ${pr.title}`}
            onMouseEnter={() => setHot(pr.url)}
            onMouseLeave={() => setHot(null)}
            style={{
              cursor: "pointer",
              animation: `drift ${(6 + (wob(seed, 5) + 1) * 2).toFixed(2)}s ease-in-out ${(wob(seed, 9) * -5).toFixed(2)}s infinite`,
            }}
          >
            <rect x={left ? 0 : x - 14} y={y - ROW / 2} width={left ? x + 14 : W - x + 14} height={ROW} fill="transparent" />
            <circle cx={x} cy={y} r={lit ? 5.5 : 4} fill={lit ? "#8fe8ff" : "#0b0f12"} stroke="#8fe8ff" strokeOpacity={lit ? 1 : 0.55} strokeWidth="1.2" />
            <text
              x={left ? x - 16 : x + 16}
              y={y + 4}
              textAnchor={left ? "end" : "start"}
              fontSize="12"
              fontFamily="var(--font-jbmono), monospace"
            >
              <tspan fill={lit ? "#8fe8ff" : "#e7eaea"}>#{pr.number}</tspan>
              <tspan fill="#8a959c" dx="9">{pr.title.replace(/^(API|Web) · /, "")}</tspan>
              <tspan fill="#3fdc97" dx="7">✓</tspan>
            </text>
          </a>
        </g>
      );
    });

  const reservedY = colY(web.length, web.length + 1);

  return (
    <div ref={boxRef} className={`relative overflow-x-auto ${inView ? "" : "anim-paused"}`}>
      {!mounted ? <div style={{ height: H * 0.6 }} aria-hidden /> : <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[720px]"
        role="img"
        aria-label="Merged pull requests flowing into the CCExtractor repository and on to production"
      >
        <defs>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8fe8ff" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#8fe8ff" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#8fe8ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* column headers */}
        <text x={LX - 16} y={colY(0, api.length) - 26} textAnchor="end" fontSize="9.5" letterSpacing="2" fill="#3a4147" fontFamily="var(--font-jbmono), monospace">
          REST API · {api.length}
        </text>
        <text x={RX + 16} y={colY(0, web.length + 1) - 26} fontSize="9.5" letterSpacing="2" fill="#3a4147" fontFamily="var(--font-jbmono), monospace">
          WEB CONSOLE · {web.length}
        </text>

        {side(api, true, api.length, 0)}
        {side(web, false, web.length + 1, 100)}

        {/* reserved slot — dashed, waiting */}
        <path
          d={strand(RX - 8, reservedY, CORE_X + 26, coreY + 10, 999, 1)}
          fill="none"
          stroke="#3a4147"
          strokeWidth="0.8"
          strokeDasharray="3 7"
          strokeOpacity="0.6"
        />
        <g opacity="0.55">
          <circle cx={RX} cy={reservedY} r="4" fill="none" stroke="#3a4147" strokeDasharray="2 3" strokeWidth="1.2" />
          <text x={RX + 16} y={reservedY + 4} fontSize="11" fill="#3a4147" fontFamily="var(--font-jbmono), monospace">
            next merge · reserved
          </text>
        </g>

        {/* core → production: one braid flowing down */}
        {[0, 1, 2].map((k) => (
          <motion.path
            key={k}
            d={`M${CORE_X},${coreY + 28} C${CORE_X + (k - 1) * 14},${coreY + 55} ${CORE_X - (k - 1) * 14},${prodY - 40} ${CORE_X},${prodY - 12}`}
            fill="none"
            stroke={k === 1 ? "#3fdc97" : "#2b4a3d"}
            strokeWidth={k === 1 ? 1.6 : 0.8}
            strokeOpacity={k === 1 ? 0.9 : 0.5}
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, margin: "-10%" }}
            transition={{ duration: 1, delay: 0.9 + k * 0.1, ease: "easeOut" }}
          />
        ))}

        {/* repo core */}
        <circle cx={CORE_X} cy={coreY} r="64" fill="url(#coreGlow)" />
        <circle cx={CORE_X} cy={coreY} r="26" fill="none" stroke="#31404b" strokeWidth="1" />
        <circle cx={CORE_X} cy={coreY} r="18" fill="#0b0f12" stroke="#8fe8ff" strokeOpacity="0.6" strokeWidth="1.2" />
        <circle cx={CORE_X} cy={coreY} r="4" fill="#8fe8ff">
          <animate attributeName="opacity" values="1;0.45;1" dur="2.6s" repeatCount="indefinite" />
        </circle>
        <text x={CORE_X} y={coreY - 40} textAnchor="middle" fontSize="11" fill="#8a959c" fontFamily="var(--font-jbmono), monospace">
          ccextractor / sample-platform
        </text>

        {/* production node */}
        <circle cx={CORE_X} cy={prodY} r="11" fill="none" stroke="#3fdc97" strokeOpacity="0.7" strokeWidth="1.2" />
        <circle cx={CORE_X} cy={prodY} r="3.5" fill="#3fdc97" />
        <text x={CORE_X} y={prodY + 30} textAnchor="middle" fontSize="10.5" fill="#3fdc97" fontFamily="var(--font-jbmono), monospace">
          production
        </text>
      </svg>}
    </div>
  );
}
