import Hero from "@/components/hero/Hero";
import Competitive from "@/components/chapters/Competitive";
import Production from "@/components/chapters/Production";
import Fullstack from "@/components/chapters/Fullstack";
import Agents from "@/components/chapters/Agents";
import Pitchfork from "@/components/chapters/Pitchfork";
import UpstreamCpp from "@/components/chapters/UpstreamCpp";
import UniverseChapter from "@/components/chapters/UniverseChapter";
import Contact from "@/components/chapters/Contact";
import Trajectory from "@/components/trajectory/Trajectory";
import LenisProvider from "@/components/providers/LenisProvider";
import { loadUpstream } from "@/lib/upstream";

/**
 * THE TRAJECTORY — one line, drawn by your scrollbar.
 * The reading order is a story anyone can follow:
 * ranked thinking → trusted with production → shipped work →
 * agents held to proof → upstream C++ → nanosecond craft → the depth map → now.
 */
export default async function Home() {
  const { prs } = await loadUpstream(); // same cached fetch the chapter uses
  const merges = prs.filter((p) => p.merged).map((p) => `${p.repo}#${p.number}`);
  return (
    <LenisProvider>
      <Trajectory />
      <main className="relative z-10">
        <Hero merges={merges} />
        <Competitive />
        <Production />
        <Fullstack />
        <Agents />
        <UpstreamCpp />
        <Pitchfork />
        <UniverseChapter />
        <Contact />
      </main>
    </LenisProvider>
  );
}
