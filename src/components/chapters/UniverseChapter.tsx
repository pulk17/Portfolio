import Chapter from "@/components/ui/Chapter";
import Reveal from "@/components/ui/Reveal";
import SkillUniverse from "./SkillUniverse";

export default function UniverseChapter() {
  return (
    <Chapter
      hex="0x07"
      name="the universe map"
      title="How deep does each discipline actually go?"
      signature="static_assert(depth_of(skill) > resume_bullet);"
      why="A skills list says 'C++'. This map shows what living inside a discipline looks like: the core ideas in bold are whiteboard-defensible, the outer orbit is the long tail of real experience. Click anything for a plain-language explanation and where it was used."
      annotation="hover a discipline · click any topic for the plain-language version"
      id="universe"
    >
      <Reveal>
        <SkillUniverse />
      </Reveal>
    </Chapter>
  );
}
