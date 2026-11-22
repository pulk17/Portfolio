import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import SpotlightCard from "@/components/fx/SpotlightCard";
import Stat from "@/components/ui/Stat";

const WINS = [
  {
    delta: "1.90×",
    what: "one order registry, not two",
    how: "merged the order→price and order→qty maps into a single registry; one lookup, one cache line",
  },
  {
    delta: "1.40×",
    what: "tick-indexed ladder",
    how: "price levels addressed by array index, not tree walk — O(1) top-of-book, always",
  },
  {
    delta: "1.20×",
    what: "dense hash map",
    how: "ankerl::unordered_dense over std::unordered_map — fewer misses where it hurts",
  },
  {
    delta: "1.06×",
    what: "pre-sized order map",
    how: "capacity reserved for the whole session; zero rehashes during peak volume",
  },
];

const EXPERIMENTS = [
  {
    name: "io_uring vs mmap",
    hypothesis: "Kernel-bypass-ish async reads should beat a mapped file for tape ingest.",
    result: "It didn't. mmap + madvise stayed ahead on this workload. Weeks of understanding the ring, honestly spent.",
    verdict: "NEGATIVE",
  },
  {
    name: "profile-guided optimization",
    hypothesis: "PGO on the hot parse loop should buy a free single-digit win.",
    result: "No measurable delta outside noise. The branch predictor had already learned everything PGO could teach it.",
    verdict: "NULL",
  },
  {
    name: "order-flow-imbalance signal",
    hypothesis: "OFI predicts short-horizon direction — and it does: 55.28% over 5.9M samples.",
    result: "Median net after spread: −6,199 bps. Real predictive power, still unprofitable. Both facts reported.",
    verdict: "TRUE BUT BROKE",
  },
];

const NOTES = [
  {
    slug: "anatomy-of-1821-nanoseconds",
    title: "Anatomy of 1,821 nanoseconds",
    blurb: "hunting a tail-latency cliff from 2,646ns down to 825ns — the full investigation",
  },
  {
    slug: "io-uring-a-null-result",
    title: "io_uring: a null result",
    blurb: "weeks inside the ring, honestly reported",
  },
  {
    slug: "the-32-sigma-study",
    title: "The 3.2σ study",
    blurb: "when a benchmark improvement is real and when it's noise",
  },
];

export default function Pitchfork() {
  return (
    <Chapter
      hex="0x06"
      name="c++ · low latency"
      title="PitchFork — a market engine measured in nanoseconds."
      signature="[[nodiscard]] auto pitchfork() -> order_book;"
      why="High-frequency trading firms compete on billionths of a second. PitchFork parses NASDAQ's real data feed at 8.91 million messages per second — an entire trading day replayed in 51.6 seconds, on a laptop. Every number is measured, and the failures are published next to the wins."
      annotation="NASDAQ ITCH 5.0 · C++ · every number below is measured, -O3 +LTO, full-tape runs"
      id="pitchfork"
    >
      <Reveal className="mb-12">
        <p className="max-w-[64ch] text-[15px] leading-relaxed text-dim md:text-base">
          Plain words first: an <span className="text-bone">order book</span> is the live list of
          everyone waiting to buy or sell a stock, and exchanges broadcast every change to it as
          a firehose of tiny messages. PitchFork drinks NASDAQ&apos;s entire firehose and keeps
          that book provably correct — at speeds where the unit of failure is a{" "}
          <span className="text-bone">billionth of a second</span>. Hover any number for the
          human translation.
        </p>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {(
          [
            {
              v: 8.91, p: 2, unit: "M msg/s", label: "parse throughput", glow: true,
              plain: "8.91 million exchange messages understood per second — the engine parses the market faster than the market can talk.",
            },
            {
              v: 153, p: 0, unit: "ns", label: "median dispatch", glow: false,
              plain: "153 nanoseconds to handle a typical message. For scale: light itself only travels about 46 meters in that time.",
            },
            {
              v: 459.8, p: 1, unit: "M msgs", label: "full tape, 51.6s", glow: false,
              plain: "One entire real NASDAQ trading day — 459.8 million events — replayed start to finish in under a minute, on a laptop.",
            },
            {
              v: 46, p: 0, unit: "KB", label: "WASM build", glow: false,
              plain: "The whole engine compiles to 46 kilobytes for the browser — smaller than this page's fonts — and outran the native build on a 22.8M-message slice.",
            },
          ] as const
        ).map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08}>
            <div className="group relative" data-cursor>
              <Stat value={s.v} precision={s.p} unit={s.unit} label={s.label} glow={s.glow} />
              <div className="pointer-events-none absolute top-full left-0 z-20 mt-2 w-[min(300px,80vw)] border border-signal/30 bg-panel/95 opacity-0 backdrop-blur transition-all duration-300 group-hover:opacity-100">
                <div className="border-b border-signal/20 px-4 py-2">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-signal uppercase">in human terms</span>
                </div>
                <p className="px-4 py-3 text-[12.5px] leading-relaxed text-dim">{s.plain}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-16 md:mt-24">
        <p className="hud-label mb-6">measured wins — each delta from an A/B run, same tape</p>
        <div className="grid gap-px bg-line md:grid-cols-2">
          {WINS.map((w) => (
            <SpotlightCard key={w.what} className="bg-void p-6 md:p-8">
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-3xl font-medium text-signal md:text-4xl">{w.delta}</span>
                <span className="font-mono text-sm text-bone">{w.what}</span>
              </div>
              <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-dim">{w.how}</p>
            </SpotlightCard>
          ))}
        </div>
      </Reveal>

      {/* what didn't work — reported anyway */}
      <Reveal className="mt-16">
        <p className="hud-label mb-6">
          what didn&apos;t work — <span className="text-amber">reported anyway</span> · most portfolios only show the wins
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {EXPERIMENTS.map((e) => (
            <article key={e.name} className="flex h-full flex-col border border-line bg-panel/40 p-6 transition-colors hover:border-amber/40">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-sm text-bone">{e.name}</span>
                <span className="border border-amber/40 px-2 py-0.5 font-mono text-[10px] tracking-widest text-amber">
                  {e.verdict}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-dim">
                <span className="text-graphite">hypothesis · </span>
                {e.hypothesis}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-dim">
                <span className="text-graphite">measured · </span>
                {e.result}
              </p>
            </article>
          ))}
        </div>
      </Reveal>

      {/* the lab — full write-ups */}
      <Reveal className="mt-16">
        <p className="hud-label mb-6">the lab — full write-ups, for readers who want the gory details</p>
        <div className="grid gap-px bg-line md:grid-cols-3">
          {NOTES.map((n) => (
            <SpotlightCard key={n.slug} className="h-full">
              <a
                href={`/notes/${n.slug}`}
                className="group flex h-full flex-col bg-void p-6 transition-colors hover:bg-panel"
              >
                <span className="font-mono text-[13px] text-bone group-hover:text-signal">{n.title}</span>
                <p className="mt-2 text-[13px] leading-relaxed text-dim">{n.blurb}</p>
                <span className="mt-auto pt-4 font-mono text-[11px] text-signal-dim">read the note →</span>
              </a>
            </SpotlightCard>
          ))}
        </div>
      </Reveal>

      <Reveal className="mt-12 flex flex-wrap items-center gap-6 font-mono text-[13px]">
        <a
          href="https://github.com/pulk17/NASDAQ-ITCH-OrderBook"
          target="_blank"
          rel="noreferrer"
          className="border border-line-2 bg-panel/70 px-4 py-2.5 text-signal transition-colors hover:border-signal hover:bg-signal/10"
        >
          source + full benchmark report →
        </a>
        <span className="text-graphite">
          incl. live replay, 6,307-symbol backtest, strategy lab — all in-browser
        </span>
      </Reveal>
    </Chapter>
  );
}
