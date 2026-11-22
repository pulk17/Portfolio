import Link from "next/link";
import { ViewTransition } from "react";
import type { Metadata } from "next";
import { listNotes } from "@/lib/notes";

export const metadata: Metadata = {
  title: "Lab notes",
  description: "Measured write-ups: latency hunts, null results, honest backtests.",
};

export default function NotesPage() {
  const notes = listNotes();
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-20 md:py-28">
      <Link href="/" className="font-mono text-[12px] text-graphite hover:text-dim">
        ← back to the tape
      </Link>
      <h1
        className="mt-8 text-4xl font-semibold tracking-tight md:text-5xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Lab notes
      </h1>
      <p className="annotation mt-4">experiments with receipts — including the ones that failed</p>

      <div className="mt-14 flex flex-col gap-px bg-line">
        {notes.map((n) => (
          <Link
            key={n.slug}
            href={`/notes/${n.slug}`}
            className="group bg-void p-6 transition-colors hover:bg-panel md:p-8"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <span className="text-xl font-medium tracking-tight group-hover:text-signal" style={{ fontFamily: "var(--font-display)" }}>
                <ViewTransition name={`note-${n.slug}`}>
                  <span>{n.title}</span>
                </ViewTransition>
              </span>
              <span className="font-mono text-[10px] tracking-widest text-amber uppercase">{n.status}</span>
            </div>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-dim">{n.summary}</p>
            <p className="mt-3 font-mono text-[11px] text-graphite">{n.date}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
