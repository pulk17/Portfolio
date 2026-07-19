import { NextResponse } from "next/server";

export const revalidate = 3600;

/**
 * Codeforces live stats, proxied + cached for an hour so the profile page
 * always shows the current rating without hammering their API.
 */
export async function GET() {
  try {
    const [infoRes, ratingRes, statusRes] = await Promise.all([
      fetch("https://codeforces.com/api/user.info?handles=pulk1t", {
        next: { revalidate: 3600 },
      }),
      fetch("https://codeforces.com/api/user.rating?handle=pulk1t", {
        next: { revalidate: 3600 },
      }),
      fetch("https://codeforces.com/api/user.status?handle=pulk1t&from=1&count=10000", {
        next: { revalidate: 3600 },
      }),
    ]);
    const info = await infoRes.json();
    const rating = await ratingRes.json();
    const status = await statusRes.json();
    if (info.status !== "OK" || rating.status !== "OK" || status.status !== "OK") throw new Error("cf api");

    const u = info.result[0];
    const history = rating.result.map(
      (c: {
        contestId: number;
        contestName: string;
        oldRating: number;
        newRating: number;
        rank: number;
        ratingUpdateTimeSeconds: number;
      }) => ({
        id: c.contestId,
        name: c.contestName,
        rating: c.newRating,
        oldRating: c.oldRating,
        rank: c.rank,
        at: c.ratingUpdateTimeSeconds,
      }),
    );
    const solved = new Set<string>();
    const calendar: Record<string, number> = {};
    for (const submission of status.result as {
      verdict?: string;
      creationTimeSeconds: number;
      problem: { contestId?: number; index?: string; name?: string };
    }[]) {
      if (submission.verdict !== "OK") continue;
      const day = new Date(submission.creationTimeSeconds * 1000).toISOString().slice(0, 10);
      calendar[day] = (calendar[day] ?? 0) + 1;
      const problem = submission.problem;
      solved.add(`${problem.contestId ?? "gym"}-${problem.index ?? problem.name ?? "unknown"}`);
    }
    return NextResponse.json({
      live: true,
      handle: u.handle,
      rating: u.rating,
      maxRating: u.maxRating,
      rank: u.rank,
      contests: history.length,
      history,
      activity: { questions: solved.size, activeDays: Object.keys(calendar).length, calendar },
    });
  } catch {
    // frozen fallback — last known-good snapshot (July 2026)
    return NextResponse.json({
      live: false,
      handle: "pulk1t",
      rating: 1980,
      maxRating: 1985,
      rank: "candidate master",
      contests: 19,
      history: [],
      activity: { questions: null, activeDays: null, calendar: {} },
    });
  }
}
