import { ImageResponse } from "next/og";

export const alt = "Pulkit Chauhan — Proof over promises.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STATS = [
  ["8.91M", "msg/s order book"],
  ["825ns", "p99.9, hunted from 2,646"],
  ["CM", "Codeforces"],
  ["ClickHouse · STL", "upstream C++"],
];

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#060809",
          backgroundImage:
            "linear-gradient(to right, rgba(26,33,38,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(26,33,38,0.6) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          color: "#e7eaea",
          fontFamily: "monospace",
        }}
      >
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 4, color: "#8a959c" }}>
          SYSTEMS · LOW-LATENCY · FULLSTACK
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>Pulkit Chauhan</div>
          <div style={{ fontSize: 48, color: "#8fe8ff", marginTop: 8 }}>Proof over promises.</div>
        </div>
        <div style={{ display: "flex", gap: 48, borderTop: "1px solid #232c33", paddingTop: 28 }}>
          {STATS.map(([v, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 34, color: "#3fdc97" }}>{v}</div>
              <div style={{ fontSize: 18, color: "#8a959c", marginTop: 4 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
