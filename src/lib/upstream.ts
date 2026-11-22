/**
 * Upstream C++ PRs, live from GitHub search (ISR, hourly). Any PR into a C++
 * repo that isn't Pulkit's own counts: merged -> merged, open non-draft -> in
 * review, closed-unmerged dropped. rigor() adds diff size + review load per PR
 * and returns null when rate-limited, so callers just omit the numbers.
 */

export interface UpPr {
  repo: string;
  number: number;
  title: string;
  url: string;
  merged: boolean;
  created: string;
  at: string; // merged_at for merged, created_at for in review
}
export interface Rigor {
  add: number;
  del: number;
  reviews: number; // review comments + conversation comments
  days: number; // created → merged, or created → now while in review
}

const Q = "author:pulk17 type:pr language:C++ -user:pulk17";
const GH_HEADERS: Record<string, string> = {
  Accept: "application/vnd.github+json",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

// last known-good snapshot (Nov 2026) — shown if GitHub rate-limits or is down
const pr = (repo: string, number: number, title: string, merged: boolean, created: string, at: string): UpPr => ({
  repo, number, title, url: `https://github.com/${repo}/pull/${number}`, merged, created, at,
});
const SNAPSHOT: UpPr[] = [
  pr("ClickHouse/ClickHouse", 127944, "Add polygonMinimumRotatedRectangleCartesian, exteriorRing, interiorRingN and pointN", true, "", "2026-11-04"),
  pr("ClickHouse/ClickHouse", 126346, "Accept `_` and non-ASCII letters in regexp group names", true, "", "2026-11-01"),
  pr("ClickHouse/ClickHouse", 127764, "Add lengthCartesian, lengthSpherical and lengthSpheroid functions", true, "", "2026-10-30"),
  pr("ClickHouse/boost", 53, "Fix sin cos degrees negative quotient", true, "", "2026-10-25"),
  pr("opencv/opencv", 30363, "imgproc: don’t use ippiCopySubpixIntersect for windows crossing the image border", true, "", "2026-10-22"),
  pr("ClickHouse/ClickHouse", 130126, "Async insert sequential client", false, "", ""),
  pr("ClickHouse/ClickHouse", 129199, "Add readGeoJSON and geoJSON functions", false, "", ""),
  pr("ClickHouse/ClickHouse", 126271, "Make `modulo` give the same result for constant and column divisors", false, "", ""),
  pr("ClickHouse/boost", 54, "geometry: use Newton's method in karney_inverse without the reduced length", false, "", ""),
  pr("microsoft/STL", 6494, "Add tests for LWG-4267 Uses-allocator construction is meaningless for tuple of references", false, "", ""),
];

export async function loadUpstream(): Promise<{ prs: UpPr[]; live: boolean }> {
  try {
    const res = await fetch(`https://api.github.com/search/issues?q=${encodeURIComponent(Q)}&per_page=100&sort=updated`, {
      headers: GH_HEADERS,
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`gh ${res.status}`);
    const data = (await res.json()) as {
      items: {
        number: number;
        title: string;
        html_url: string;
        state: string;
        draft?: boolean;
        created_at: string;
        repository_url: string;
        pull_request?: { merged_at: string | null };
      }[];
    };
    const prs = data.items
      .filter((i) => i.pull_request?.merged_at || (i.state === "open" && !i.draft))
      .map((i) => ({
        repo: i.repository_url.replace("https://api.github.com/repos/", ""),
        number: i.number,
        title: i.title,
        url: i.html_url,
        merged: !!i.pull_request?.merged_at,
        created: i.created_at,
        at: (i.pull_request?.merged_at ?? i.created_at).slice(0, 10),
      }));
    return { prs, live: true };
  } catch {
    return { prs: SNAPSHOT, live: false };
  }
}

export async function rigor(p: UpPr): Promise<Rigor | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${p.repo}/pulls/${p.number}`, {
      headers: GH_HEADERS,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const d = (await res.json()) as {
      additions: number;
      deletions: number;
      comments: number;
      review_comments: number;
      created_at: string;
      merged_at: string | null;
    };
    const end = d.merged_at ? Date.parse(d.merged_at) : Date.now();
    return {
      add: d.additions,
      del: d.deletions,
      reviews: d.comments + d.review_comments,
      days: Math.max(1, Math.round((end - Date.parse(d.created_at)) / 86_400_000)),
    };
  } catch {
    return null;
  }
}
