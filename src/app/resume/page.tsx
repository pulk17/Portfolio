import fs from "fs";
import path from "path";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resume",
  description: "Pulkit Chauhan — resume, viewable in browser and downloadable.",
};

export default function ResumePage() {
  const exists = fs.existsSync(path.join(process.cwd(), "public", "resume.pdf"));

  return (
    <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-5 py-10 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="font-mono text-[12px] text-graphite hover:text-dim">
          ← back to the tape
        </Link>
        {exists && (
          <a
            href="/resume.pdf"
            download="Pulkit_Chauhan_Resume.pdf"
            className="border border-line-2 bg-panel/70 px-4 py-2 font-mono text-[13px] text-signal transition-colors hover:border-signal hover:bg-signal/10"
          >
            download pdf ↓
          </a>
        )}
      </div>

      <h1
        className="mt-6 text-3xl font-semibold tracking-tight md:text-4xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Resume
      </h1>
      <p className="annotation mt-2">updated frequently — the pdf below is always the latest</p>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        {exists ? (
          /* view=Fit (Chrome) / zoom=page-fit (pdf.js) scale the whole page into
             the frame, so the resume is readable end to end without scrolling
             inside the viewer */
          <object
            data="/resume.pdf#view=Fit&zoom=page-fit"
            type="application/pdf"
            className="h-full min-h-[520px] w-full flex-1 border border-line bg-panel"
          >
            <div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-center">
              <p className="text-dim">Your browser won&apos;t embed PDFs.</p>
              <a href="/resume.pdf" className="font-mono text-[13px] text-signal underline underline-offset-4">
                open resume.pdf directly →
              </a>
            </div>
          </object>
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center gap-3 border border-dashed border-line-2 p-10 text-center">
            <p className="font-mono text-[13px] text-amber">// resume.pdf not mounted</p>
            <p className="max-w-[44ch] text-sm text-dim">
              Drop the latest <span className="font-mono text-bone">resume.pdf</span> into{" "}
              <span className="font-mono text-bone">/public</span> and redeploy — this page picks it
              up automatically.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
