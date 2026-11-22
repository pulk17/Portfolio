import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/fx/SpotlightCard";
import data from "@/content/projects.json";

const STACKS = [
  {
    name: "this site",
    detail:
      "Next.js 16 · canvas-rendered order-book terrain · edge API routes · scroll-driven canvas — the trajectory line you're following is drawn per-frame from your scrollbar",
  },
  {
    name: "sample-platform (GSoC)",
    detail:
      "Flask REST with auth, RBAC, rate limiting, OpenAPI · CI runners on GCP VMs · artifact pipelines through GCS",
  },
  {
    name: "ops",
    detail: "Kubernetes · Docker · GCP · CMake — one tree builds every PitchFork variant plus the WASM target",
  },
];

export default function Fullstack() {
  return (
    <Chapter
      hex="0x03"
      name="shipped work"
      title="Projects that made it out the door."
      signature="template <typename Anything> auto ship(Anything&&) -> production;"
      why="A portfolio of finished things beats a résumé of familiar words. Each card links to something real — deployed, documented, or runnable — across web, infrastructure, and tooling. Range matters: the same person who tunes nanoseconds also ships full products."
      annotation="depth is the headline — breadth is the default setting"
      id="projects"
    >
      {/* three stacks I run end-to-end */}
      <div className="grid gap-px bg-line md:grid-cols-3">
        {STACKS.map((s, i) => (
          <Reveal key={s.name} delay={i * 0.06} className="h-full">
            <div className="h-full bg-void p-6 transition-colors hover:bg-panel/60 md:p-7">
              <div className="font-mono text-sm text-signal">{s.name}</div>
              <p className="mt-3 text-[13px] leading-relaxed text-dim">{s.detail}</p>
            </div>
          </Reveal>
        ))}
      </div>

      {/* shipped projects */}
      <Reveal className="mt-16">
        <p className="hud-label mb-5">shipped under real constraints</p>
      </Reveal>
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {data.projects.map((p, i) => (
          <Reveal
            key={p.name}
            delay={i * 0.06}
            className={`h-full ${i === data.projects.length - 1 && data.projects.length % 2 ? "sm:col-span-2" : ""}`}
          >
            <SpotlightCard className="h-full">
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="group flex h-full flex-col bg-void p-6 transition-all duration-300 hover:bg-panel md:p-8"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span
                    className="text-xl font-medium tracking-tight transition-transform duration-300 group-hover:translate-x-1 group-hover:text-signal"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {p.name}
                  </span>
                  <span className="font-mono text-[10px] tracking-widest text-graphite uppercase">
                    {p.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-dim">{p.spec}</p>
                <p className="mt-2 font-mono text-[12px] text-graphite">{p.evidence}</p>
                {/* the recruiter cut — expands on hover */}
                <div className="grid grid-rows-[0fr] transition-all duration-500 ease-out group-hover:mt-3 group-hover:grid-rows-[1fr]">
                  <div className="overflow-hidden">
                    <p className="border-l-2 border-signal/50 pl-3 text-[13px] leading-relaxed text-dim">
                      {p.pitch}
                    </p>
                  </div>
                </div>
                <div className="mt-auto flex gap-3 pt-4 font-mono text-[11px] text-signal-dim">
                  {p.stack.map((s) => (
                    <span key={s}>{s}</span>
                  ))}
                </div>
              </a>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
    </Chapter>
  );
}
