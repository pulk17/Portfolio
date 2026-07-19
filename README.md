# pulk1t.vercel.app — THE TRAJECTORY

Personal site of Pulkit Chauhan. One line, drawn by your scrollbar, 2023 → now.
Dark, measured, and it benchmarks itself.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Deploy (Vercel, free tier)

1. Push this repo to GitHub.
2. vercel.com → Add New Project → import the repo → deploy. Zero config needed.
3. Set the project/team subdomain to `pulk1t` for `pulk1t.vercel.app`.
4. Later, a custom domain (e.g. `pulk1t.dev`) attaches in Project → Settings → Domains
   without touching code — `metadataBase` in `src/app/layout.tsx` is the only URL to update.

## Updating content (no code archaeology required)

| What | Where | How |
| --- | --- | --- |
| Resume | `public/resume.pdf` | Drop the new PDF in, same name. `/resume` picks it up. |
| Merged PRs | `src/content/prs.json` | Append an object to `merged`. Four lines. |
| Projects grid | `src/content/projects.json` | Append to `projects`. |
| Lab notes | `src/content/notes/*.md` | New markdown file with the same frontmatter shape. |
| Codeforces | nothing | Live from the CF API, cached 1h, labelled fallback if the API is down. |

## Copy that may need your correction

- **Trajectory dates** (`src/components/trajectory/Trajectory.tsx`, `EVENTS` array): the marker
  stamps assume PitchFork was built across 2025→26 and frame 2023–25 as "the sharpening"
  (pre-rated grinding). If the real dates differ, edit the `stamp` and `year` fields — the line
  re-anchors itself to whatever the sections say.
- **Agents chapter** (`src/components/chapters/Agents.tsx` + `FleetLog.tsx`): numbers are from
  the real CCExtractor sample-library work (−6.50 GB cohort, −96% single sample, +39% coverage,
  1 confirmed upstream bug). The fleet-log lines are a dramatized replay of real sessions —
  adjust wording if any line overstates.
- **Anatomy of 1,821 nanoseconds** (front page + `src/content/notes/anatomy-of-1821-nanoseconds.md`):
  the narrative of the re-anchor bug was reconstructed from the numbers (2,646ns → 825ns).
  If the mechanism differed, edit the four beats in `src/components/chapters/Anatomy.tsx` (BEATS array)
  and the note — the structure stands either way.
- The hero replays **synthetic** flow and says so in its HUD. Wiring the real PitchFork WASM
  build in means implementing the `Tape` interface in `src/lib/market.ts` over the engine
  exports — the scene needs no changes.

## Easter eggs (for your own reference)

`~` terminal (`help`, `segv`, `sudo hire pulkit`, `:wq`) · `Ctrl+K` palette · `j/k` scroll ·
Konami code → CP mode · type `latency` anywhere → live frame histogram · check the dev console.
All of them are now advertised in the "for the curious" strip above the footer, so visitors
actually find them.
