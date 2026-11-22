import Link from "next/link";
import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import GeoDemo from "./GeoDemo";
import { loadUpstream, rigor, type UpPr } from "@/lib/upstream";

/** 0x05 — upstream C++, live (data: lib/upstream.ts). The list is server-rendered; only the globe ships JS. */

export default async function UpstreamCpp() {
  const { prs, live } = await loadUpstream();
  const stats = await Promise.all(prs.map(rigor));
  const rig = new Map(prs.map((p, i) => [p.url, stats[i]]));
  const merged = prs.filter((p) => p.merged).length;
  const reviewTotal = stats.reduce((s, r) => s + (r?.reviews ?? 0), 0);

  // group by repo, biggest repo first; inside: merged (newest first), then in review
  const repos = new Map<string, UpPr[]>();
  for (const p of prs) repos.set(p.repo, [...(repos.get(p.repo) ?? []), p]);
  const groups = [...repos.entries()]
    .map(([repo, list]) => ({
      repo,
      list: list.sort((a, b) => Number(b.merged) - Number(a.merged) || b.at.localeCompare(a.at)),
    }))
    .sort((a, b) => b.list.length - a.list.length);

  return (
    <Chapter
      hex="0x05"
      name="upstream c++"
      title="Merged where review is famously unforgiving."
      signature={`static_assert(reviewed_by<maintainers>, "or it doesn't ship");`}
      why="ClickHouse is a production database used at massive scale; microsoft/STL is the C++ standard library that ships with Visual Studio; OpenCV and Boost are the libraries half the industry builds on. Their maintainers don't know Pulkit and owe him nothing — every merge here was earned on the code alone."
      annotation="live from github · any new C++ merge or review appears without a redeploy"
      id="upstream"
    >
      <Reveal>
        <div className="mb-8 flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono text-[12px]">
          <span className="text-bid">{merged} merged</span>
          <span className="text-amber">{prs.length - merged} in review</span>
          {reviewTotal > 0 && <span className="text-dim">{reviewTotal} review comments worked through</span>}
          <span className="text-graphite">
            {live ? "live · refreshed hourly" : "snapshot · github unreachable"}
          </span>
        </div>
      </Reveal>
      <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
        {groups.map((g, gi) => (
          <Reveal key={g.repo} delay={gi * 0.05}>
            <a
              href={`https://github.com/${g.repo}`}
              target="_blank"
              rel="noreferrer"
              className="hud-label mb-3 block text-signal hover:text-bone"
            >
              {g.repo} · {g.list.length}
            </a>
            <ul className="flex flex-col border-l border-line">
              {g.list.map((p) => {
                const r = rig.get(p.url);
                return (
                  <li key={p.url}>
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex gap-3 py-2 pl-4 font-mono text-[12.5px] leading-snug transition-colors hover:bg-panel/60"
                    >
                      <span className={p.merged ? "text-bid" : "text-amber"} title={p.merged ? "merged" : "in review"}>
                        {p.merged ? "✓" : "◌"}
                      </span>
                      <span className="flex flex-col gap-1">
                        <span>
                          <span className="text-bone group-hover:text-signal">#{p.number}</span>{" "}
                          <span className="text-dim">{p.title}</span>
                        </span>
                        {r && (
                          <span className="text-[11px] text-graphite">
                            <span className="text-bid/80">+{r.add}</span> <span className="text-ask/80">−{r.del}</span>
                            {" · "}
                            {r.reviews} review comment{r.reviews === 1 ? "" : "s"}
                            {" · "}
                            {p.merged ? `merged in ${r.days}d` : `in review ${r.days}d`}
                          </span>
                        )}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        ))}
      </div>

      {/* the merged code, running in the visitor's browser */}
      <Reveal className="mt-20">
        <p className="hud-label mb-2">the function I merged — running in your browser</p>
        <p className="mb-6 max-w-[62ch] text-[14px] leading-relaxed text-dim">
          ClickHouse#127764 added <span className="font-mono text-bone">lengthSpherical</span> and{" "}
          <span className="font-mono text-bone">lengthSpheroid</span>. The Earth isn&apos;t a sphere,
          so the two disagree — by kilometres on long routes. Getting the spheroid right on ARM took two
          Boost fixes first (
          <Link href="/notes/the-quadrant-arm-got-wrong" className="text-signal underline-offset-4 hover:underline">
            the write-up
          </Link>
          ). Click two cities.
        </p>
        <GeoDemo />
      </Reveal>
    </Chapter>
  );
}
