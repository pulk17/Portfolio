"use client";

import { useEffect, useRef, useState } from "react";

interface Line {
  text: string;
  tone?: "in" | "out" | "err" | "ok";
}

const HELP = [
  "  help              this",
  "  whoami            identity dump",
  "  ls                what's on this site",
  "  perf              live frame stats",
  "  cf                codeforces rating (live api)",
  "  uptime            session + engine stats",
  "  segv              do not run this",
  "  sudo hire pulkit  escalate privileges",
  "  :wq / exit        write quit",
];

export default function Terminal({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
  const [lines, setLines] = useState<Line[]>([
    { text: "pulk1t@instrument — bash-alike 0.1 · type `help`", tone: "out" },
  ]);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const t0 = useRef(performance.now());

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 99999 });
  }, [lines]);

  const print = (text: string, tone: Line["tone"] = "out") =>
    setLines((l) => [...l, { text, tone }]);

  const run = async (raw: string) => {
    const cmd = raw.trim().toLowerCase();
    print(`$ ${raw}`, "in");
    if (!cmd) return;

    switch (true) {
      case cmd === "help":
        HELP.forEach((h) => print(h));
        break;
      case cmd === "whoami":
        print("pulkit chauhan · b.tech cs '27, upes dehradun");
        print("systems / low-latency · gsoc @ ccextractor · cf candidate master");
        print("current obsession: making the worst case boring");
        break;
      case cmd === "ls":
        print("0x01-pitchfork/  0x02-null-results/  0x03-production/");
        print("0x04-competitive/  0x05-builds/  notes/  resume.pdf  colophon");
        break;
      case cmd === "perf": {
        let n = 0;
        const s = performance.now();
        await new Promise<void>((res) => {
          const loop = () => (++n < 30 ? requestAnimationFrame(loop) : res());
          requestAnimationFrame(loop);
        });
        const ms = (performance.now() - s) / 30;
        print(`frame ${ms.toFixed(2)}ms · ${(1000 / ms).toFixed(0)}fps · 30-frame sample, just now`, "ok");
        break;
      }
      case cmd === "cf":
        try {
          const r = await fetch("/api/cf").then((r) => r.json());
          print(`${r.handle}: ${r.rating} (peak ${r.maxRating}) · ${r.rank} · ${r.contests} contests`, "ok");
          print(r.live ? "source: codeforces api, live" : "source: cached snapshot");
        } catch {
          print("cf api unreachable", "err");
        }
        break;
      case cmd === "uptime":
        print(`session: ${((performance.now() - t0.current) / 1000).toFixed(1)}s (terminal) · engine budget used: ~0.00%`);
        print("pitchfork reference: 459.8M msgs in 51.6s · this tab: considerably fewer");
        break;
      case cmd === "segv":
        print("Segmentation fault (core dumped)", "err");
        print("");
        print("#0  0x00007f1c4e2 in tail_latency::hide () — SIGSEGV");
        print("#1  0x00007f1c4d1 in claims_without_numbers::assert ()");
        print("#2  0x00007f1c4c0 in recruiter::skip_portfolio ()");
        print("");
        print("backtrace suggests contacting: chauhanpulkit1708@gmail.com", "ok");
        break;
      case cmd === "sudo hire pulkit":
        print("[sudo] password for recruiter: ********", "out");
        print("permission granted.", "ok");
        print("opening secure channel → chauhanpulkit1708@gmail.com");
        setTimeout(() => go("mailto:chauhanpulkit1708@gmail.com"), 900);
        break;
      case cmd === ":wq" || cmd === "exit" || cmd === ":q" || cmd === "q":
        print("written to memory. quitting.");
        setTimeout(onClose, 400);
        break;
      case cmd === "rm -rf /":
        print("nice try. this site is immutable infrastructure.", "err");
        break;
      case cmd.startsWith("cd"):
        print("everywhere here is one scroll away. try `ls`.");
        break;
      case cmd === "vim" || cmd === "nvim":
        print("you're already trapped in one modal interface. focus.");
        break;
      default:
        print(`command not found: ${cmd} — try \`help\``, "err");
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[92] border-t border-line-2 bg-void/95 backdrop-blur-md" role="dialog" aria-label="terminal">
      <div ref={scrollRef} data-lenis-prevent className="mx-auto max-h-[40vh] w-full max-w-4xl overflow-y-auto px-5 pt-4 pb-2 font-mono text-[13px] leading-relaxed">
        {lines.map((l, i) => (
          <div
            key={i}
            className={
              l.tone === "in"
                ? "text-bone"
                : l.tone === "err"
                  ? "text-ask"
                  : l.tone === "ok"
                    ? "text-bid"
                    : "text-dim"
            }
          >
            {l.text || " "}
          </div>
        ))}
      </div>
      <form
        className="mx-auto flex w-full max-w-4xl items-center gap-2 px-5 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
          setInput("");
        }}
      >
        <span className="font-mono text-[13px] text-signal">$</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-transparent font-mono text-[13px] text-bone outline-none placeholder:text-graphite"
          placeholder="help"
          spellCheck={false}
          autoComplete="off"
          aria-label="terminal input"
        />
        <button type="button" onClick={onClose} className="font-mono text-[11px] text-graphite hover:text-bone">
          esc
        </button>
      </form>
    </div>
  );
}
