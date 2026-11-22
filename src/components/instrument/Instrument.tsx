"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import Terminal from "./Terminal";
import Palette from "./Palette";
import LiveFrames from "@/components/colophon/LiveFrames";
import { setSound, soundOn, subscribeSound } from "@/lib/sound";

const KONAMI = [
  "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
  "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a",
];

const BANNER = `
%c  ┌─────────────────────────────────────────────┐
  │  PULKIT CHAUHAN · systems / low-latency     │
  │  8.91M msg/s · p99.9 825ns · CF 19xx CM     │
  │                                             │
  │  you opened the console. of course you did. │
  │  try: ~ (terminal) · ctrl+k (palette)       │
  │  ↑↑↓↓←→←→BA does something.                 │
  └─────────────────────────────────────────────┘
%c  // you looked. hire accordingly.  chauhanpulkit1708@gmail.com
`;

export default function Instrument() {
  const [terminal, setTerminal] = useState(false);
  const [palette, setPalette] = useState(false);
  const [perfOverlay, setPerfOverlay] = useState(false);
  const [cpMode, setCpMode] = useState(false);
  const konamiIdx = useRef(0);
  const typed = useRef("");
  const router = useRouter();
  const sound = useSyncExternalStore(subscribeSound, soundOn, () => false);
  const pathname = usePathname();

  useEffect(() => {
    console.log(
      BANNER,
      "color:#8fe8ff; font-family:monospace",
      "color:#ffb454; font-family:monospace",
    );
  }, []);

  const inField = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    return t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable;
  };

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      // command palette — works even inside fields
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
        return;
      }
      if (inField(e)) return;

      if (e.key === "`" || e.key === "~") {
        e.preventDefault();
        setTerminal((t) => !t);
        return;
      }
      if (e.key === "Escape") {
        setTerminal(false);
        setPalette(false);
        setPerfOverlay(false);
        setCpMode(false);
        return;
      }
      // j/k scroll
      if (e.key === "j" || e.key === "k") {
        window.scrollBy({ top: e.key === "j" ? 320 : -320, behavior: "smooth" });
      }
      // konami
      if (e.key === KONAMI[konamiIdx.current]) {
        konamiIdx.current++;
        if (konamiIdx.current === KONAMI.length) {
          konamiIdx.current = 0;
          setCpMode(true);
        }
      } else {
        konamiIdx.current = e.key === KONAMI[0] ? 1 : 0;
      }
      // typed words
      if (/^[a-z]$/.test(e.key)) {
        typed.current = (typed.current + e.key).slice(-12);
        if (typed.current.endsWith("latency")) setPerfOverlay((p) => !p);
      }
    },
    [],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const go = useCallback(
    (target: string) => {
      setPalette(false);
      setTerminal(false);
      if (target.startsWith("http") || target.startsWith("mailto:")) {
        window.open(target, "_blank", "noopener");
      } else if (target.startsWith("#")) {
        if (pathname !== "/") router.push("/" + target);
        else document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
      } else {
        router.push(target);
      }
    },
    [pathname, router],
  );

  return (
    <>
      {/* opt-in sound — off by default, remembered per visitor */}
      <button
        type="button"
        onClick={() => setSound(!sound)}
        aria-pressed={sound}
        aria-label={sound ? "Turn sound off" : "Turn sound on"}
        className="fixed right-4 bottom-4 z-[80] border border-line bg-void/80 px-2.5 py-1.5 font-mono text-[10px] tracking-widest text-graphite uppercase transition-colors hover:border-line-2 hover:text-dim"
      >
        {sound ? "♪ sound on" : "♪ off"}
      </button>

      {palette && <Palette onClose={() => setPalette(false)} go={go} />}
      {terminal && <Terminal onClose={() => setTerminal(false)} go={go} />}

      {perfOverlay && (
        <div className="fixed right-4 bottom-4 z-[90] w-[min(480px,calc(100vw-2rem))] shadow-2xl shadow-black/60">
          <div className="flex items-center justify-between border border-b-0 border-line bg-panel px-4 py-2">
            <span className="hud-label">you typed &quot;latency&quot; — fair. here&apos;s ours</span>
            <button onClick={() => setPerfOverlay(false)} className="font-mono text-[11px] text-graphite hover:text-bone">
              esc
            </button>
          </div>
          <LiveFrames />
        </div>
      )}

      {cpMode && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-void/90 backdrop-blur-sm"
          onClick={() => setCpMode(false)}
        >
          <div className="mx-5 max-w-md border p-8 text-center" style={{ borderColor: "#b48be066", background: "#0b0f12" }}>
            <div className="hud-label mb-4" style={{ color: "#b48be0" }}>
              ↑↑↓↓←→←→BA · cp mode unlocked
            </div>
            <div className="font-mono text-5xl font-medium" style={{ color: "#b48be0" }}>
              1980
            </div>
            <div className="mt-2 font-mono text-[12px] tracking-widest uppercase" style={{ color: "#b48be0" }}>
              candidate master
            </div>
            <p className="mt-5 text-sm leading-relaxed text-dim">
              0 → 1980 in 19 rated contests, five months. The grind is the easter egg.
            </p>
            <a
              href="https://codeforces.com/profile/pulk1t"
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-block font-mono text-[12px] text-signal underline underline-offset-4"
            >
              verify on codeforces →
            </a>
            <p className="mt-4 font-mono text-[10px] text-graphite">click anywhere to close</p>
          </div>
        </div>
      )}
    </>
  );
}
