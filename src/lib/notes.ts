import fs from "fs";
import path from "path";
import matter from "gray-matter";

const NOTES_DIR = path.join(process.cwd(), "src", "content", "notes");

export interface NoteMeta {
  slug: string;
  title: string;
  date: string;
  summary: string;
  status: string;
}

export function listNotes(): NoteMeta[] {
  if (!fs.existsSync(NOTES_DIR)) return [];
  return fs
    .readdirSync(NOTES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const slug = f.replace(/\.md$/, "");
      const { data } = matter(fs.readFileSync(path.join(NOTES_DIR, f), "utf8"));
      return {
        slug,
        title: data.title ?? slug,
        date: data.date ?? "",
        summary: data.summary ?? "",
        status: data.status ?? "note",
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getNote(slug: string) {
  const file = path.join(NOTES_DIR, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  return {
    meta: {
      slug,
      title: data.title ?? slug,
      date: data.date ?? "",
      summary: data.summary ?? "",
      status: data.status ?? "note",
    } as NoteMeta,
    content,
  };
}
