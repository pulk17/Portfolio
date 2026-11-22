"use client";

import { useEffect, useRef, useState } from "react";
import { R_MEAN, sphereDist, spheroidDist } from "@/lib/geo";
import { blip } from "@/lib/sound";

/**
 * Wireframe globe: pick two cities, compare the sphere and WGS84-spheroid
 * distances. Drawn on demand only (drag, pick, resize) — no idle rAF loop.
 */

const CITIES: [string, number, number][] = [
  ["Delhi", 28.61, 77.21],
  ["Mumbai", 19.08, 72.88],
  ["Singapore", 1.35, 103.82],
  ["Tokyo", 35.68, 139.69],
  ["Sydney", -33.87, 151.21],
  ["Dubai", 25.2, 55.27],
  ["Moscow", 55.76, 37.62],
  ["Amsterdam", 52.37, 4.9],
  ["London", 51.51, -0.13],
  ["Reykjavík", 64.15, -21.94],
  ["Cape Town", -33.92, 18.42],
  ["São Paulo", -23.55, -46.63],
  ["New York", 40.71, -74.01],
  ["San Francisco", 37.77, -122.42],
];

const RAD = Math.PI / 180;
type View = { lon: number; lat: number };

function project(lat: number, lon: number, v: View, cx: number, cy: number, R: number) {
  const φ = lat * RAD, λ = (lon - v.lon) * RAD, φ0 = v.lat * RAD;
  const cosc = Math.sin(φ0) * Math.sin(φ) + Math.cos(φ0) * Math.cos(φ) * Math.cos(λ);
  return {
    x: cx + R * Math.cos(φ) * Math.sin(λ),
    y: cy - R * (Math.cos(φ0) * Math.sin(φ) - Math.sin(φ0) * Math.cos(φ) * Math.cos(λ)),
    v: cosc > 0,
  };
}

const vec = (lat: number, lon: number) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const toLL = (p: number[]) => [Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, Math.atan2(p[1], p[0]) / RAD];

/** points along the great circle a→b (slerp on the unit sphere) */
function arc(a: number, b: number, n = 96) {
  const p = vec(CITIES[a][1], CITIES[a][2]), q = vec(CITIES[b][1], CITIES[b][2]);
  const ω = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = Math.sin(ω) || 1;
    const k1 = Math.sin((1 - t) * ω) / s, k2 = Math.sin(t * ω) / s;
    out.push(toLL([k1 * p[0] + k2 * q[0], k1 * p[1] + k2 * q[1], k1 * p[2] + k2 * q[2]]));
  }
  return out;
}

const km = (m: number) => (m / 1000).toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export default function GeoDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pair, setPair] = useState<number[]>([1, 7]); // Mumbai → Amsterdam
  const view = useRef<View>({ lon: 40, lat: 30 });
  const drawRef = useRef<() => void>(() => {});
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);

  const geom = () => {
    const c = canvasRef.current!;
    const w = c.clientWidth, h = c.clientHeight;
    return { w, h, cx: w / 2, cy: h / 2, R: Math.min(w, h) / 2 - 14 };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-jbmono").trim() || "monospace";

    const draw = () => {
      const { w, h, cx, cy, R } = geom();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const v = view.current;
      const P = (lat: number, lon: number) => project(lat, lon, v, cx, cy, R);
      const poly = (pts: { x: number; y: number; v: boolean }[]) => {
        let on = false;
        for (const p of pts) {
          if (!p.v) { on = false; continue; }
          if (on) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
          on = true;
        }
      };

      // disc + rim glow
      const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.08);
      g.addColorStop(0, "rgba(143,232,255,0)");
      g.addColorStop(1, "rgba(143,232,255,0.08)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0b0f12";
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#31404b"; ctx.lineWidth = 1; ctx.stroke();

      // graticule
      ctx.beginPath();
      for (let lon = -180; lon < 180; lon += 20) {
        const pts = [];
        for (let lat = -90; lat <= 90; lat += 3) pts.push(P(lat, lon));
        poly(pts);
      }
      for (let lat = -60; lat <= 60; lat += 20) {
        const pts = [];
        for (let lon = -180; lon <= 180; lon += 3) pts.push(P(lat, lon));
        poly(pts);
      }
      ctx.strokeStyle = "rgba(74,124,140,0.28)"; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.beginPath();
      { const pts = []; for (let lon = -180; lon <= 180; lon += 3) pts.push(P(0, lon)); poly(pts); }
      ctx.strokeStyle = "rgba(74,124,140,0.55)"; ctx.stroke();

      // the geodesic
      if (pair.length === 2) {
        const pts = arc(pair[0], pair[1]).map(([la, lo]) => P(la, lo));
        ctx.beginPath(); poly(pts);
        ctx.strokeStyle = "rgba(255,180,84,0.22)"; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = "#ffb454"; ctx.lineWidth = 1.6; ctx.stroke();
      }

      // cities
      ctx.font = `10.5px ${mono}`;
      CITIES.forEach(([name, la, lo], i) => {
        const p = P(la, lo);
        if (!p.v) return;
        const on = pair.includes(i);
        ctx.beginPath(); ctx.arc(p.x, p.y, on ? 4.5 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = on ? "#ffb454" : "#8fe8ff"; ctx.fill();
        ctx.fillStyle = on ? "#e7eaea" : "rgba(138,149,156,0.9)";
        ctx.fillText(name, p.x + 8, p.y + 3.5);
      });
    };
    drawRef.current = draw;
    draw();
  }, [pair]);

  useEffect(() => {
    const ro = new ResizeObserver(() => drawRef.current());
    if (canvasRef.current) ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, []);

  // glide the camera to the route's midpoint
  const glideTo = (a: number, b: number) => {
    const [mla, mlo] = arc(a, b, 2)[1];
    const from = { ...view.current };
    let dLon = mlo - from.lon;
    dLon = ((dLon + 540) % 360) - 180;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 700);
      const e = t * t * (3 - 2 * t);
      view.current = { lon: from.lon + dLon * e, lat: from.lat + (Math.max(-60, Math.min(60, mla)) - from.lat) * e };
      drawRef.current();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const pick = (i: number) => {
    blip(660);
    if (pair.length === 2 || pair[0] === i) return setPair([i]);
    setPair([pair[0], i]);
    glideTo(pair[0], i);
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved > 5) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { cx, cy, R } = geom();
    let best = -1, bestD = 18;
    CITIES.forEach(([, la, lo], i) => {
      const p = project(la, lo, view.current, cx, cy, R);
      const dist = Math.hypot(p.x - (e.clientX - rect.left), p.y - (e.clientY - rect.top));
      if (p.v && dist < bestD) { best = i; bestD = dist; }
    });
    if (best >= 0) pick(best);
  };

  const done = pair.length === 2;
  const [a, b] = pair;
  const s = done ? sphereDist(CITIES[a][1], CITIES[a][2], CITIES[b][1], CITIES[b][2]) : 0;
  const e = done ? spheroidDist(CITIES[a][1], CITIES[a][2], CITIES[b][1], CITIES[b][2]) : 0;

  return (
    <div className="grid items-center gap-8 md:grid-cols-[1.25fr_1fr]">
      <canvas
        ref={canvasRef}
        data-cursor
        aria-label="Globe — drag to rotate, click two cities"
        className="h-[340px] w-full cursor-grab active:cursor-grabbing md:h-[440px]"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(ev) => {
          drag.current = { x: ev.clientX, y: ev.clientY, moved: 0 };
          ev.currentTarget.setPointerCapture(ev.pointerId);
        }}
        onPointerMove={(ev) => {
          const d = drag.current;
          if (!d) return;
          const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
          d.x = ev.clientX; d.y = ev.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
          const v = view.current;
          view.current = { lon: v.lon - dx * 0.4, lat: Math.max(-80, Math.min(80, v.lat + dy * 0.4)) };
          drawRef.current();
        }}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
      />
      <div className="font-mono">
        <div className="hud-label mb-3">{done ? `${CITIES[a][0]} → ${CITIES[b][0]}` : `${CITIES[a][0]} → pick a second city`}</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
          <dt className="text-dim">lengthSpherical</dt>
          <dd className="text-right text-bone tabular">{done ? `${(s / R_MEAN).toFixed(5)} rad` : "—"}</dd>
          <dt className="text-dim">× mean radius</dt>
          <dd className="text-right text-bone tabular">{done ? `${km(s)} km` : "—"}</dd>
          <dt className="text-dim">lengthSpheroid</dt>
          <dd className="text-right text-bone tabular">{done ? (Number.isNaN(e) ? "antipodal — n/a" : `${km(e)} km`) : "—"}</dd>
          <dt className="text-amber">the Earth&apos;s bulge</dt>
          <dd className="text-right text-amber tabular">
            {done && !Number.isNaN(e) ? `${e > s ? "+" : "−"}${km(Math.abs(e - s))} km · ${((Math.abs(e - s) / s) * 100).toFixed(2)}%` : "—"}
          </dd>
        </dl>
        <p className="mt-4 text-[11px] leading-relaxed text-graphite">
          lengthSpherical is radians on a unit sphere (shown × 6,371.0088 km) · lengthSpheroid is metres
          on WGS84 — ClickHouse uses Karney&apos;s method, this page uses Vincenty&apos;s (same answer to the
          millimetre away from antipodes). Drag the globe, or pick here:
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CITIES.map(([name], i) => (
            <button
              key={name}
              type="button"
              onClick={() => pick(i)}
              className={`border px-2 py-1 text-[11px] transition-colors ${
                pair.includes(i) ? "border-amber/70 text-amber" : "border-line text-dim hover:border-line-2 hover:text-bone"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
