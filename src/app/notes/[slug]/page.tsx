import Link from "next/link";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getNote, listNotes } from "@/lib/notes";

export function generateStaticParams() {
  return listNotes().map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const note = getNote(slug);
  if (!note) return {};
  return { title: note.meta.title, description: note.meta.summary };
}

export default async function NotePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const note = getNote(slug);
  if (!note) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-20 md:py-28">
      <Link href="/notes" className="font-mono text-[12px] text-graphite hover:text-dim">
        ← lab notes
      </Link>
      <div className="mt-8 flex flex-wrap items-baseline gap-4">
        <h1
          className="text-3xl font-semibold tracking-tight md:text-[2.6rem] md:leading-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          <ViewTransition name={`note-${slug}`}>
            <span>{note.meta.title}</span>
          </ViewTransition>
        </h1>
      </div>
      <p className="mt-3 font-mono text-[11px] text-graphite">
        {note.meta.date} · <span className="text-amber uppercase">{note.meta.status}</span>
      </p>

      <article
        className="prose-invert mt-12 flex flex-col gap-5 text-[15px] leading-relaxed text-dim
          [&_a]:text-signal [&_a]:underline [&_a]:underline-offset-4
          [&_blockquote]:border-l-2 [&_blockquote]:border-amber [&_blockquote]:bg-panel/50 [&_blockquote]:p-4 [&_blockquote]:font-mono [&_blockquote]:text-[13px]
          [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-signal
          [&_em]:text-bone
          [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-medium [&_h2]:tracking-tight [&_h2]:text-bone
          [&_h2]:font-[family-name:var(--font-display)]
          [&_strong]:text-bone
          [&_table]:w-full [&_table]:border-collapse [&_table]:font-mono [&_table]:text-[13px]
          [&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-2
          [&_th]:border [&_th]:border-line [&_th]:bg-panel [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-bone
          [&_ul]:flex [&_ul]:list-none [&_ul]:flex-col [&_ul]:gap-2
          [&_ul_li]:before:mr-2 [&_ul_li]:before:text-signal [&_ul_li]:before:content-['▸']"
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
      </article>
    </main>
  );
}
