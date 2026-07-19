import type { ReactNode } from "react";
import DecryptedText from "@/components/fx/DecryptedText";
import Reveal from "@/components/ui/Reveal";

export default function Chapter({
  hex,
  name,
  title,
  signature,
  why,
  annotation,
  id,
  children,
}: {
  hex: string;
  name: string;
  /** plain-English headline — readable by anyone; hover it for the why */
  title: string;
  /** C++-declaration-styled flavor line, rendered small in mono */
  signature?: string;
  /** hover context for non-technical readers: how rare, why shown */
  why?: string;
  annotation?: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="relative border-t rule px-5 py-24 md:px-[8vw] md:py-32 scroll-mt-8">
      <header className="mb-14 md:mb-20">
        <Reveal>
          <div className="hud-label mb-5 flex items-center gap-4">
            <span className="text-signal">{hex}</span>
            <span className="h-px w-14 bg-line-2" aria-hidden />
            <span>{name}</span>
            {why && <span className="text-graphite normal-case">· hover the headline</span>}
          </div>
          <div className="group relative inline-block" {...(why ? { "data-cursor": true } : {})}>
            <h2
              className="max-w-[24ch] cursor-default text-[clamp(1.7rem,4vw,2.9rem)] leading-[1.08] font-semibold tracking-tight text-bone transition-colors duration-300 group-hover:text-signal"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {title}
            </h2>
            {why && (
              <div className="pointer-events-none absolute top-full left-0 z-30 mt-4 w-[min(480px,86vw)] translate-y-1 border border-signal/30 bg-panel/95 opacity-0 backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                <div className="border-b border-signal/20 px-5 py-2.5">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-signal uppercase">
                    why this matters
                  </span>
                </div>
                <p className="px-5 py-4 text-[13.5px] leading-relaxed text-dim">{why}</p>
              </div>
            )}
          </div>
          {signature && (
            <div className="mt-4 font-mono text-[13px] text-signal-dim md:text-sm">
              <DecryptedText text={signature} speed={20} className="text-signal-dim" />
            </div>
          )}
          {annotation && <p className="annotation mt-4">{annotation}</p>}
        </Reveal>
      </header>
      {children}
    </section>
  );
}
