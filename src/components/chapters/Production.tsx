import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import PrConstellation from "./PrConstellation";
import prs from "@/content/prs.json";

const PIPELINE = [
  { name: "github webhook", detail: "a PR or sample upload lands; signature-verified, rate-limited at the edge" },
  { name: "flask api", detail: "auth + RBAC decide who may trigger what; OpenAPI-documented, SonarQube-clean" },
  { name: "job queue", detail: "work is fanned out per-platform; idempotent, so a dead worker costs a retry, not a corrupt run" },
  { name: "gcp vm workers", detail: "Linux and Windows runners execute the real decoder against the regression library" },
  { name: "gcs artifacts", detail: "outputs and diffs persist to object storage — every verdict is reproducible from its artifacts" },
  { name: "status → pr", detail: "results post back to the PR as checks; humans see a verdict, not a log dump" },
];

const TIMELINE = [
  { t: "before selection", what: "security audit of the existing platform — found rate-limit bypasses and IP-spoofing vectors, reported with fixes" },
  { t: "may", what: "selected · one of the year's ~1,200 contributors worldwide" },
  { t: "jun", what: "REST API stack lands: auth, RBAC, rate limiting, OpenAPI docs" },
  { t: "jul", what: "midterm passed · artifact pipeline + platform-aware binaries merged" },
  { t: "aug →", what: "more merges landing — the constellation below grows on its own" },
];

export default function Production() {
  return (
    <Chapter
      hex="0x02"
      name="open source · gsoc"
      title="Google Summer of Code — paid, reviewed, in production."
      signature="namespace gsoc::ccextractor { /* code with reviewers */ }"
      why="Google Summer of Code accepts roughly 1,200 contributors a year from 40,000+ applicants — under 3%. It means an established open-source organization trusted Pulkit with production infrastructure, and Google paid for it. Every merge below survived real code review."
      annotation="CCExtractor sample-platform · midterm passed · SonarQube clean on every merge"
      id="production"
    >
      {/* season timeline */}
      <Reveal className="mb-14">
        <p className="hud-label mb-5">the season so far</p>
        <div className="flex flex-col gap-0 md:flex-row md:gap-0">
          {TIMELINE.map((s, i) => (
            <div key={s.t} className="group relative flex-1 border-l-2 border-line py-3 pr-4 pl-4 transition-colors hover:border-signal/70 md:border-t-2 md:border-l-0 md:pt-4 md:pl-0 md:pr-6">
              <div className="font-mono text-[11px] tracking-widest text-signal uppercase">{s.t}</div>
              <p className="mt-2 max-w-[34ch] text-[12.5px] leading-relaxed text-dim">{s.what}</p>
              <span className="absolute top-[-5px] left-[-5px] hidden h-2 w-2 rounded-full bg-line transition-colors group-hover:bg-signal md:block" />
            </div>
          ))}
        </div>
      </Reveal>

      {/* the pipeline I ship into — hover a stage */}
      <Reveal className="mb-14">
        <p className="hud-label mb-5">the system I own pieces of — hover a stage</p>
        <div className="flex flex-wrap items-stretch gap-2 font-mono text-[12px]">
          {PIPELINE.map((n, i) => (
            <div key={n.name} className="group relative flex items-center gap-2">
              <div
                data-cursor
                className="cursor-help border border-line bg-panel/40 px-3.5 py-2.5 text-dim transition-colors group-hover:border-signal/60 group-hover:text-bone"
              >
                {n.name}
              </div>
              {i < PIPELINE.length - 1 && <span className="text-graphite">→</span>}
              <div className="pointer-events-none absolute top-full left-0 z-20 mt-2 w-[280px] border border-line-2 bg-panel/95 p-3 text-[11px] leading-relaxed text-dim opacity-0 backdrop-blur transition-opacity duration-200 group-hover:opacity-100">
                <span className="text-signal">{n.name}</span> — {n.detail}
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr]">
        <Reveal>
          <p className="max-w-[58ch] text-[15px] leading-relaxed text-dim md:text-base">
            Benchmarks prove speed; production proves judgment. For CCExtractor&apos;s CI platform
            I shipped a REST API stack — auth, RBAC, rate limiting, OpenAPI docs, its CI
            pipeline — through real review. Before writing a line, I audited what was already
            there and reported what I found, with fixes.
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <ul className="flex flex-col gap-3">
            {prs.stack.map((s) => (
              <li key={s} className="flex gap-3 font-mono text-[13px] text-dim">
                <span className="text-signal">▸</span>
                {s}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      {/* merged work, as a constellation — each node is the real PR */}
      <Reveal className="mt-16">
        <p className="hud-label mb-2">merged upstream — every node is clickable, every line is a review survived</p>
        <PrConstellation />
      </Reveal>
    </Chapter>
  );
}
