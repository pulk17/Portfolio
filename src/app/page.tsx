import Hero from "@/components/hero/Hero";
import Competitive from "@/components/chapters/Competitive";
import Production from "@/components/chapters/Production";
import Fullstack from "@/components/chapters/Fullstack";
import Agents from "@/components/chapters/Agents";
import Pitchfork from "@/components/chapters/Pitchfork";
import UniverseChapter from "@/components/chapters/UniverseChapter";
import Contact from "@/components/chapters/Contact";
import Trajectory from "@/components/trajectory/Trajectory";
import LenisProvider from "@/components/providers/LenisProvider";

/**
 * THE TRAJECTORY — one line, drawn by your scrollbar.
 * The reading order is a story anyone can follow:
 * ranked thinking → trusted with production → shipped work →
 * agents held to proof → nanosecond craft → the depth map → now.
 */
export default function Home() {
  return (
    <LenisProvider>
      <Trajectory />
      <main className="relative z-10">
        <Hero />
        <Competitive />
        <Production />
        <Fullstack />
        <Agents />
        <Pitchfork />
        <UniverseChapter />
        <Contact />
      </main>
    </LenisProvider>
  );
}
