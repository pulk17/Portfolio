import { NextResponse } from "next/server";

export const revalidate = 3600;

/**
 * LeetCode solved-count proxy (public profile pulk1tt), cached for an hour.
 * Falls back to a labelled null so the UI degrades to plain profile links.
 */
export async function GET() {
  try {
    // userCalendar returns a single calendar year, so pull this year and last
    // and merge them — the heatmap renders a rolling 12-month window.
    const year = new Date().getUTCFullYear();
    const ask = (y: number) =>
      fetch("https://leetcode.com/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Referer: "https://leetcode.com",
          "User-Agent": "Mozilla/5.0 (portfolio stats fetch)",
        },
        body: JSON.stringify({
          query: `query s($username: String!, $year: Int) {
            matchedUser(username: $username) {
              submitStatsGlobal { acSubmissionNum { difficulty count } }
              userCalendar(year: $year) { totalActiveDays submissionCalendar }
            }
          }`,
          variables: { username: "pulk1tt", year: y },
        }),
        next: { revalidate: 3600 },
      }).then((r) => r.json());

    const [cur, prev] = await Promise.all([ask(year), ask(year - 1)]);

    const nums: { difficulty: string; count: number }[] =
      cur?.data?.matchedUser?.submitStatsGlobal?.acSubmissionNum ?? [];
    if (!nums.length) throw new Error("lc");
    const get = (d: string) => nums.find((n) => n.difficulty === d)?.count ?? 0;

    const calendar: Record<string, number> = {};
    for (const src of [prev, cur]) {
      const raw = src?.data?.matchedUser?.userCalendar?.submissionCalendar;
      if (!raw) continue;
      for (const [ts, count] of Object.entries(JSON.parse(raw) as Record<string, number>)) {
        const day = new Date(Number(ts) * 1000).toISOString().slice(0, 10);
        calendar[day] = (calendar[day] ?? 0) + Number(count);
      }
    }

    return NextResponse.json({
      live: true,
      total: get("All"),
      easy: get("Easy"),
      medium: get("Medium"),
      hard: get("Hard"),
      activity: {
        questions: get("All"),
        activeDays: Object.keys(calendar).length,
        calendar,
      },
    });
  } catch {
    return NextResponse.json({
      live: false,
      total: null,
      easy: null,
      medium: null,
      hard: null,
      activity: { questions: null, activeDays: null, calendar: {} },
    });
  }
}
