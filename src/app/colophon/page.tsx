import Link from "next/link";
import type { Metadata } from "next";
import LiveFrames from "@/components/colophon/LiveFrames";

export const metadata: Metadata = {
  title: "Colophon",
  description: "How this site is built, and its own performance numbers.",
};

const DECISIONS: [string, string][] = [
  ["Next.js 16 + TypeScript", "server components everywhere text lives; client islands only where pixels move"],
  ["the trajectory", "one fixed 2D canvas draws the 2023→now line from your scroll position — chapters stay ordinary DOM, the canvas only ever draws the connective tissue"],
  ["Canvas 2D", "the hero terrain: the live book frozen into a ridgeline every 120ms, ~480 wind particles bucketed between ridges so nearer ones occlude them — no WebGL"],
  ["custom GLSL", "order flights animate entirely in the vertex shader — the CPU only writes spawn attributes"],
  ["GSAP ScrollTrigger + Lenis", "scroll chapters and the latency story; killed on prefers-reduced-motion"],
  ["react-bits (MIT)", "target cursor, film grain, decrypt-reveal and spotlight cards are ported from David Haz's open-source collection — good instruments get borrowed, then credited"],
  ["deterministic replay core", "seeded RNG, Hawkes-style burst arrivals — same tape every visit, engineered to swap for the real PitchFork WASM build"],
  ["self-hosted variable fonts", "Clash Display 29KB + General Sans 38KB woff2 — no font CDN round-trips"],
  ["no analytics, no trackers", "the only thing measured here is the site itself"],
];

export default function ColophonPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-20 md:py-28">
      <Link href="/" className="font-mono text-[12px] text-graphite hover:text-dim">
        ← back to the tape
      </Link>
      <h1
        className="mt-8 text-4xl font-semibold tracking-tight md:text-5xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Colophon
      </h1>
      <p className="annotation mt-4">a site about measurement should survive being measured</p>

      <section className="mt-14">
        <LiveFrames />
      </section>

      <section className="mt-14">
        <div className="hud-label mb-5">decisions</div>
        <div className="flex flex-col gap-px bg-line">
          {DECISIONS.map(([k, v]) => (
            <div key={k} className="grid gap-1 bg-void p-5 md:grid-cols-[220px_1fr] md:gap-6">
              <span className="font-mono text-[13px] text-bone">{k}</span>
              <span className="text-sm leading-relaxed text-dim">{v}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <div className="hud-label mb-5">honesty ledger</div>
        <ul className="flex flex-col gap-3 text-sm leading-relaxed text-dim">
          <li>
            <span className="text-graphite">▸ </span>The hero replays{" "}
            <em className="text-bone not-italic">synthetic</em> order flow — seeded, deterministic,
            calibrated to look like ITCH. It says so in its HUD. Real-tape WASM replay is the
            declared next step, and the interface is already shaped for it.
          </li>
          <li>
            <span className="text-graphite">▸ </span>The latency histogram in chapter 0x01 is
            illustrative; its endpoints (2,646ns → 825ns) are the measured runs.
          </li>
          <li>
            <span className="text-graphite">▸ </span>Codeforces numbers are pulled live from the
            official API, cached one hour. If the API is down you get a labelled snapshot, not a
            silent stale number.
          </li>
        </ul>
      </section>

      <p className="mt-16 font-mono text-[11px] text-graphite">
        source-visible the honest way: view-source works, the console has a note for you, and{" "}
        <span className="text-dim">~</span> opens a terminal.
      </p>
    </main>
  );
}
