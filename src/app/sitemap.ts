import type { MetadataRoute } from "next";
import { listNotes } from "@/lib/notes";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://pulk1t.vercel.app";
  return [
    { url: base, priority: 1 },
    { url: `${base}/notes`, priority: 0.8 },
    ...listNotes().map((n) => ({ url: `${base}/notes/${n.slug}`, priority: 0.7 })),
    { url: `${base}/resume`, priority: 0.9 },
    { url: `${base}/colophon`, priority: 0.5 },
  ];
}
