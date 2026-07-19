import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import FleetLog from "./FleetLog";

const RESULTS = [
  { n: "−6.50 GB", d: "reclaimed from the first verified migration cohort (7.24 → 0.74 GB)" },
  { n: "−96%", d: "single-sample record: strip video from a teletext sample, captions byte-identical" },
  { n: "+39%", d: "line coverage added back by coverage-selected replacement samples" },
  { n: "1", d: "real upstream bug found by the fleet and confirmed by hand — filed, not vibed" },
];

export default function Agents() {
  return (
    <Chapter
      hex="0x04"
      name="force multiplier"
      title="AI agents that have to prove their work."
      signature="for (auto& a : agents) trust += harness.verify(a.propose());"
      why="Anyone can prompt an AI. The rare skill is building the verification systems that make AI output trustworthy enough to ship. Here, agent fleets optimized a 161 GB production test library — and a harness Pulkit designed rejected every change it couldn't prove byte-identical. Zero regressions shipped."
      annotation="CCExtractor's 161 GB regression library, optimized by AI agents — under a harness that refuses anything unproven"
      id="agents"
    >
      <div className="grid gap-10 md:grid-cols-[1fr_1.1fr]">
        <Reveal>
          <p className="max-w-[52ch] text-[15px] leading-relaxed text-dim md:text-base">
            Agents generate proposals fast and wrong. The engineering is the{" "}
            <span className="text-bone">verification harness</span>: every proposed optimization
            of the sample library re-runs the real decoder on two production-faithful builds, and
            ships only if the caption output is <span className="text-bone">byte-identical</span>{" "}
            on both. No diff, no merge — the agent&apos;s confidence is not an input.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-px bg-line">
            {RESULTS.map((r) => (
              <div key={r.n} className="bg-void p-5">
                <div className="font-mono text-2xl font-medium text-signal md:text-3xl">{r.n}</div>
                <p className="mt-2 text-[13px] leading-relaxed text-dim">{r.d}</p>
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <FleetLog />
        </Reveal>
      </div>
    </Chapter>
  );
}
