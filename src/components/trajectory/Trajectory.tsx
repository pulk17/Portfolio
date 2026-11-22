"use client";

import { useEffect, useRef, useState } from "react";

/**
 * THE TRAJECTORY — the connective tissue of the whole page.
 *
 * A fixed 2D canvas behind the content draws one line: Pulkit's price series.
 * Time flows down the page, "value" is horizontal drift in the left margin.
 * Each chapter anchors a marker; the drawing head follows the visitor's
 * scrollbar, so the line is literally scrubbed by scrolling. A year readout
 * and a clickable minimap rail ride along.
 *
 * Chapters stay ordinary DOM — the canvas only ever draws the line.
 */

interface Ev {
  id: string; // section id to anchor to ("" = hero bottom)
  v: number; // 0..1 "value" → horizontal drift
  short: string; // current-chapter readout
  stamp: string; // marker label, drawn on canvas once passed
}

const EVENTS: Ev[] = [
  { id: "", v: 0.05, short: "origin", stamp: "origin · first segfault" },
  { id: "competitive", v: 0.3, short: "algorithms", stamp: "algorithms · ranked top ~2%" },
  { id: "production", v: 0.48, short: "open source", stamp: "gsoc · trusted with production" },
  { id: "projects", v: 0.58, short: "shipped work", stamp: "projects · out the door" },
  { id: "agents", v: 0.7, short: "agent fleets", stamp: "agents · held to proof" },
  { id: "upstream", v: 0.8, short: "upstream c++", stamp: "upstream · clickhouse, stl" },
  { id: "pitchfork", v: 0.88, short: "nanoseconds", stamp: "pitchfork · 8.91M msg/s" },
  { id: "universe", v: 0.94, short: "the universe", stamp: "the universe map" },
  { id: "contact", v: 1.0, short: "now", stamp: "now · still compounding" },
];

/** px width of the drawn strip: x ≤ ~140 + stamps (~200) + tendrils (~150) */
const GUTTER = 480;

/** deterministic hash noise for tendrils */
const wob = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** ghost strands braided around the spine — asymmetric, biological */
const STRANDS = [
  { amp: 3.2, freq: 0.006, ph: 0.4, a: 0.3, w: 0.8, col: "74,124,140" },
  { amp: 6.4, freq: 0.0037, ph: 2.1, a: 0.2, w: 0.7, col: "143,232,255" },
  { amp: 2.1, freq: 0.012, ph: 4.4, a: 0.16, w: 0.6, col: "143,232,255" },
  { amp: 9.5, freq: 0.0023, ph: 1.2, a: 0.11, w: 0.6, col: "180,139,224" },
  { amp: 4.8, freq: 0.008, ph: 5.6, a: 0.13, w: 0.5, col: "63,220,151" },
  { amp: 12.5, freq: 0.0018, ph: 3.1, a: 0.1, w: 0.45, col: "143,232,255" },
  { amp: 7.8, freq: 0.0049, ph: 0.9, a: 0.12, w: 0.45, col: "255,180,84" },
  { amp: 15.5, freq: 0.00135, ph: 4.7, a: 0.08, w: 0.4, col: "74,124,140" },
  { amp: 5.7, freq: 0.0104, ph: 2.8, a: 0.1, w: 0.42, col: "63,220,151" },
  { amp: 18, freq: 0.0011, ph: 5.2, a: 0.06, w: 0.35, col: "180,139,224" },
  { amp: 10.2, freq: 0.0031, ph: 1.7, a: 0.09, w: 0.4, col: "143,232,255" },
];

interface Pt {
  x: number;
  y: number;
}

function catmullRom(pts: Pt[], per = 26): Pt[] {
  if (pts.length < 2) return pts;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export default function Trajectory() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stampRef = useRef<HTMLDivElement | null>(null);
  const mapDotRef = useRef<SVGCircleElement | null>(null);
  const [active, setActive] = useState(false);
  const [mapPaths, setMapPaths] = useState<string[]>([]);
  const [mapDots, setMapDots] = useState<{ x: number; y: number }[]>([]);
  const docH = useRef(1);
  const anchorRange = useRef({ y0: 0, y1: 1 });

  useEffect(() => {
    const enable = window.setTimeout(() => setActive(window.matchMedia("(min-width: 768px)").matches), 0);
    return () => window.clearTimeout(enable);
  }, []);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mono =
      getComputedStyle(document.documentElement).getPropertyValue("--font-jbmono").trim() ||
      "ui-monospace, monospace";

    let anchors: (Pt & Ev)[] = [];
    let samples: Pt[] = [];
    let raf = 0;
    let lastScroll = -1;
    let lastDraw = 0;

    const X0 = 30;
    const xr = () => Math.max(80, Math.min(window.innerWidth * 0.055, 110));
    const vx = (v: number) => X0 + v * xr();

    const measure = () => {
      const pts: (Pt & Ev)[] = [];
      for (const ev of EVENTS) {
        let y: number;
        if (ev.id === "") {
          const hero = document.getElementById("top");
          y = hero ? hero.getBoundingClientRect().bottom + window.scrollY - 24 : 0;
        } else {
          const el = document.getElementById(ev.id);
          if (!el) continue;
          y = el.getBoundingClientRect().top + window.scrollY + (ev.id === "contact" ? 330 : 10);
        }
        pts.push({ ...ev, x: vx(ev.v), y });
      }
      pts.sort((a, b) => a.y - b.y);
      anchors = pts;

      // small pullback before each leg up — trajectories breathe
      const withDips: Pt[] = [];
      for (let i = 0; i < pts.length; i++) {
        withDips.push({ x: pts[i].x, y: pts[i].y });
        if (i < pts.length - 1) {
          const a = pts[i];
          const b = pts[i + 1];
          withDips.push({
            x: vx(Math.max(0, (a.v + b.v) / 2 - 0.045)),
            y: (a.y + b.y) / 2,
          });
        }
      }
      samples = catmullRom(withDips);
      docH.current = document.documentElement.scrollHeight;

      // minimap braid (viewBox 0 0 48 160): dense samples of the real spline,
      // plus two wobbling sister strands — the same organism, in miniature
      const y0 = pts[0].y;
      const y1 = pts[pts.length - 1].y;
      anchorRange.current = { y0, y1 };
      const mx = (x: number) => 6 + ((x - X0) / xr()) * 36;
      const my = (y: number) => ((y - y0) / Math.max(1, y1 - y0)) * 148 + 6;
      const stepN = Math.max(1, Math.floor(samples.length / 70));
      const paths: string[] = [];
      for (const [amp, freq, ph] of [
        [0, 0, 0],
        [1.4, 0.19, 1.2],
        [2.2, 0.11, 4.1],
      ]) {
        let d = "";
        for (let i = 0; i < samples.length; i += stepN) {
          const s = samples[i];
          const yy = my(s.y);
          const xx = mx(s.x) + amp * Math.sin(yy * freq + ph);
          d += `${d === "" ? "M" : "L"}${xx.toFixed(1)},${yy.toFixed(1)} `;
        }
        paths.push(d.trim());
      }
      setMapPaths(paths);
      setMapDots(pts.map((p) => ({ x: mx(p.x), y: my(p.y) })));
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (samples.length < 2) return;
      // idle (no scroll): the sway is slow, 30fps is indistinguishable
      if (window.scrollY === lastScroll && now - lastDraw < 32) return;
      lastScroll = window.scrollY;
      lastDraw = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      // the line, stamps and tendrils all live in the left gutter — only
      // allocate/clear/composite that strip, not the whole viewport
      const w = Math.min(window.innerWidth, GUTTER);
      const h = window.innerHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scrollY = window.scrollY;
      const headDocY = reduced
        ? samples[samples.length - 1].y
        : Math.max(samples[0].y, Math.min(scrollY + h * 0.55, samples[samples.length - 1].y));

      // visible, revealed portion
      let head: Pt = samples[0];
      ctx.beginPath();
      let begun = false;
      for (const s of samples) {
        if (s.y > headDocY) break;
        head = s;
        const sy = s.y - scrollY;
        if (sy < -40 || sy > h + 40) {
          begun = false;
          continue;
        }
        if (!begun) {
          ctx.moveTo(s.x, sy);
          begun = true;
        } else {
          ctx.lineTo(s.x, sy);
        }
      }
      ctx.strokeStyle = "rgba(143, 232, 255, 0.3)";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(143, 232, 255, 1)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // organic strands braided around the spine — two-frequency wobble plus
      // a slow time drift, so the bundle keeps breathing after the scroll ends
      const drift = reduced ? 0 : now * 0.00045;
      for (const st of STRANDS) {
        ctx.beginPath();
        let on = false;
        for (const s of samples) {
          if (s.y > headDocY) break;
          const sy = s.y - scrollY;
          if (sy < -40 || sy > h + 40) {
            on = false;
            continue;
          }
          const ox =
            st.amp * Math.sin(s.y * st.freq + st.ph + drift) +
            st.amp * 0.45 * Math.sin(s.y * st.freq * 2.63 + st.ph * 1.7 - drift * 1.6);
          if (!on) {
            ctx.moveTo(s.x + ox, sy);
            on = true;
          } else {
            ctx.lineTo(s.x + ox, sy);
          }
        }
        ctx.strokeStyle = `rgba(${st.col}, ${Math.min(0.75, st.a * 2.5)})`;
        ctx.lineWidth = st.w + 0.25;
        ctx.stroke();
      }

      // the un-drawn future: faint ghost
      ctx.beginPath();
      begun = false;
      for (const s of samples) {
        if (s.y <= headDocY) continue;
        const sy = s.y - scrollY;
        if (sy < -40 || sy > h + 40) continue;
        if (!begun) {
          ctx.moveTo(s.x, sy);
          begun = true;
        } else {
          ctx.lineTo(s.x, sy);
        }
      }
      ctx.strokeStyle = "rgba(138, 149, 156, 0.24)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // markers + stamps
      ctx.font = `10px ${mono}`;
      for (const a of anchors) {
        const ay = a.y - scrollY;
        if (ay < -30 || ay > h + 30) continue;
        const passed = a.y <= headDocY + 2;
        ctx.beginPath();
        ctx.arc(a.x, ay, 3.5, 0, Math.PI * 2);
        if (passed) {
          ctx.fillStyle = "#e7eaea";
          ctx.fill();
          if (!reduced) {
            const pk = 0.5 + 0.5 * Math.sin(now * 0.0016 + a.v * 20);
            ctx.beginPath();
            ctx.arc(a.x, ay, 6 + pk * 3, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(143, 232, 255, ${0.3 - pk * 0.18})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = "rgba(138, 149, 156, 0.6)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        if (passed) {
          // how far the drawing head has travelled past this marker, 0..1 —
          // every impact blooms with scroll instead of popping in at full size
          const grow = reduced ? 1 : Math.max(0, Math.min(1, (headDocY - a.y) / 300));
          const ease = grow * grow * (3 - 2 * grow);
          const [stampPart, ...rest] = a.stamp.split(" · ");
          ctx.fillStyle = "rgba(255, 180, 84, 0.9)";
          ctx.fillText(stampPart, a.x + 12, ay + 3);
          if (rest.length) {
            const wStamp = ctx.measureText(stampPart).width;
            ctx.fillStyle = "rgba(138, 149, 156, 0.85)";
            ctx.fillText(` · ${rest.join(" · ")}`, a.x + 12 + wStamp, ay + 3);
          }
          // tendrils — organic offshoots that keep swaying after the scroll ends
          const sd = a.v * 97;
          for (let t = 0; t < 10; t++) {
            const sway = reduced ? 0 : Math.sin(now * 0.00055 + sd + t * 1.63) * (3.5 + (t % 3));
            // stagger: outer tendrils finish reaching later than inner ones
            const reach = Math.max(0, Math.min(1, ease * 1.6 - t * 0.05));
            if (reach <= 0.001) continue;
            const len = (62 + Math.abs(wob(sd, t)) * 76) * reach;
            const dir = wob(sd, t + 4) > 0.15 ? 1 : -1;
            const ex = a.x + len * (0.55 + 0.45 * Math.abs(wob(sd, t + 8))) + sway;
            const ey = ay + dir * (18 + Math.abs(wob(sd, t + 12)) * 54) * reach + sway * 0.5;
            const cx1 = a.x + len * (0.22 + Math.abs(wob(sd, t + 20)) * 0.2);
            const cy1 = ay + dir * (8 + 12 * wob(sd, t + 16)) - sway * 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x, ay);
            ctx.quadraticCurveTo(cx1, cy1, ex, ey);
            ctx.strokeStyle = `rgba(${t % 4 === 0 ? "255,180,84" : "143,232,255"}, ${Math.max(0.16, 0.6 - t * 0.04) * reach})`;
            ctx.lineWidth = Math.max(0.5, 1.1 - t * 0.05);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(ex, ey, (1.1 + (t % 3) * 0.22) * reach, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${t % 4 === 0 ? "255,180,84" : "143,232,255"}, ${0.82 * reach})`;
            ctx.fill();
          }
          // the last point of the line gets a proper send-off: expanding
          // ripples and a breathing core — the trajectory is still alive
          if (a === anchors[anchors.length - 1] && !reduced) {
            // the send-off earns its scale over a longer scroll run than the
            // other markers, so it arrives rather than appears. Ramp against
            // the page bottom, not the anchor, so it always reaches full bloom
            // however close the final marker sits to the end of the spline.
            const run = h * 0.9;
            const fin = Math.max(0, Math.min(1, (scrollY - (docH.current - h - run)) / run));
            const fe = fin * fin * (3 - 2 * fin);
            for (let r = 0; r < 3; r++) {
              const t01 = (now * 0.00045 + r / 3) % 1;
              ctx.beginPath();
              ctx.arc(a.x, ay, 6 + t01 * 38 * fe, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(143, 232, 255, ${(1 - t01) * 0.45 * fe})`;
              ctx.lineWidth = 1.3 * (1 - t01) + 0.3;
              ctx.stroke();
            }
            const corePk = 0.5 + 0.5 * Math.sin(now * 0.002);
            // halo instead of shadowBlur — shadowBlur is a per-frame
            // gaussian on the CPU in Firefox/Safari canvas
            ctx.fillStyle = `rgba(143, 232, 255, ${0.12 * fe})`;
            ctx.beginPath();
            ctx.arc(a.x, ay, 9 + 7 * fe, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(a.x, ay, 3.5 + corePk * 1.8 * fe, 0, Math.PI * 2);
            ctx.fillStyle = "#8fe8ff";
            ctx.fill();
          }
        }
      }

      // head: glowing tip of the line
      const hy = head.y - scrollY;
      if (hy > -20 && hy < h + 20 && !reduced) {
        const pulse = 0.5 + 0.5 * Math.sin(now / 420);
        ctx.beginPath();
        ctx.arc(head.x, hy, 8, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(143, 232, 255, 0.14)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(head.x, hy, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#8fe8ff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(head.x, hy, 7 + pulse * 3, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(143, 232, 255, ${0.35 - pulse * 0.2})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // year readout + minimap dot (DOM, updated by ref — no re-renders)
      const past = anchors.filter((a) => a.y <= headDocY);
      const next = anchors.find((a) => a.y > headDocY);
      const label = past.length ? past[past.length - 1].short : "";
      if (stampRef.current) {
        const show = scrollY > h * 0.6;
        stampRef.current.style.opacity = show ? "1" : "0";
        if (label && stampRef.current.dataset.v !== label) {
          stampRef.current.dataset.v = label;
          stampRef.current.textContent = `≈ ${label}`;
        }
      }
      if (mapDotRef.current && anchors.length) {
        const y0 = anchors[0].y;
        const y1 = anchors[anchors.length - 1].y;
        const t = Math.max(0, Math.min(1, (headDocY - y0) / Math.max(1, y1 - y0)));
        mapDotRef.current.setAttribute("cy", String(6 + t * 148));
        const px = past.length ? past[past.length - 1] : anchors[0];
        const nx = next ?? anchors[anchors.length - 1];
        const tt = (headDocY - px.y) / Math.max(1, nx.y - px.y);
        mapDotRef.current.setAttribute("cx", String(6 + (px.v + (nx.v - px.v) * Math.max(0, Math.min(1, tt))) * 36));
      }
    };

    measure();
    const t1 = setTimeout(measure, 400); // after fonts settle
    const t2 = setTimeout(measure, 1600);
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener("resize", measure);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [active]);

  const jump = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // the braid is drawn in viewBox units (0..160, occupying 6..154) but the
    // rail is taller in CSS pixels — convert before inverting, or the click
    // lands 1.5x too far down and the bottom of the rail goes dead
    const vy = ((e.clientY - rect.top) / rect.height) * 160;
    const t = Math.max(0, Math.min(1, (vy - 6) / 148));
    const { y0, y1 } = anchorRange.current;
    const target = Math.max(0, Math.min(docH.current - window.innerHeight, y0 + t * (y1 - y0) - window.innerHeight * 0.55));
    const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else window.scrollTo({ top: target, behavior: "smooth" });
  };

  if (!active) return null;

  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed top-0 left-0 z-[1] h-full"
        style={{ width: `min(100vw, ${GUTTER}px)` }} />
      {/* year readout */}
      <div
        ref={stampRef}
        aria-hidden
        className="hud-label pointer-events-none fixed top-6 right-6 z-[40] text-signal transition-opacity duration-500"
        style={{ opacity: 0 }}
      />
      {/* minimap rail — click to time-travel */}
      <svg
        viewBox="0 0 48 160"
        onClick={jump}
        data-cursor
        aria-label="Trajectory minimap — click to jump"
        className="fixed top-1/2 right-3 z-[40] hidden h-[240px] w-[68px] -translate-y-1/2 cursor-pointer opacity-80 transition-opacity hover:opacity-100 md:block"
      >
        {mapPaths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={i === 0 ? "rgba(143,232,255,0.75)" : i === 1 ? "rgba(74,124,140,0.55)" : "rgba(180,139,224,0.35)"}
            strokeWidth={i === 0 ? 1.2 : 0.7}
          />
        ))}
        {mapDots.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="1.3" fill="rgba(231,234,234,0.6)" />
        ))}
        <circle ref={mapDotRef} cx="6" cy="6" r="2.9" fill="#8fe8ff">
          <animate attributeName="r" values="2.6;3.3;2.6" dur="2.4s" repeatCount="indefinite" />
        </circle>
      </svg>
    </>
  );
}
