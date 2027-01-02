# RBI Grade A — General Awareness revision site

A static, offline-friendly study site for the RBI Grade A (General) 2026 Phase I General Awareness section
(CBT Mon 18 Jan 2027; GA: 50 questions, 30 minutes, 1/3 mark off per wrong answer). Design and learning rules:
`research/DESIGN.md` in the shared project folder.

- **Home**: exam line, "Start a mixed quiz", total load (crash course, all notes, must-do questions), tools
  (crash course, revise my mistakes, most asked, "Update before the exam", marked), search, and a plain topic list with reading time and progress.
- **Topic page** (`#/t/<id>`): blurb and date, "Themes asked in past papers" (when patterns exist), key points
  (collapsible, with a "Hide key terms" self-test), notes, then "Practise this topic" with a Must-do set and an optional
  Extra practice set, then sources. Deep links: `/keypoints`, `/notes/<heading>`, `/mcq`, `/extra`.
- **MCQs**: tap an option to check it, or press "Show answer"; both reveal the answer and explanation under the same
  question. "Hide answer" re-tests. Questions tagged `often` show "Asked often". Keys on desktop: 1 to 5 or A to E pick,
  Space shows the answer, arrows move.
- **Crash course** (`#/summary`): every topic's key points on one page, with the same "Hide key terms" toggle.
- **Revise my mistakes** (`#/mistakes`): every wrong pick lands here; a question leaves after it is answered right
  on 2 different days (India date). A new wrong pick resets it.
- **Mixed practice** (`#/practice`): 10, 25 or 50 questions from chosen groups/topics, must-do only by default
  (tick to include extra), optional exam-pace timer (36 seconds a question, pausable). The end shows correct, wrong,
  skipped and net score (correct minus wrong / 3).
- **Key terms** (`#/terms`, `#/terms/<id>`): every glossary term with its full form, a plain meaning and a link to the
  notes, grouped by topic and searchable. In the crash course, key points and notes, the first use of a term in each
  section gets a dotted underline; hover, keyboard focus or a tap opens a small card (Esc closes it). Questions and
  options never get term cards. Back returns to the same reading spot. Data: `content/meta/glossary.json`; to see
  where its match forms hit (every hit, not only the first per section), run `node scripts/glossary-hits.mjs [content/meta/glossary.json] [id ...]`. `npm run validate` also checks the glossary.
- **Most asked** (`#/patterns`): ranked repeat themes from past papers (first 25 shown, the rest folded). Hidden when `content/meta/patterns.json` is missing.
- **Marked** (`#/marked`).
- **Stories** (`#/stories`, `#/story/<id>`): one Hinglish story per summary, first on the home page. Files: `content/stories/<id>.md`, a small header plus `:::type` blocks (drawings, questions, term breakdowns; see `src/lib/story.ts`). `npm test` checks every file.
- **Full forms** (`#/full-forms`): every glossary entry with a full form, taken apart word by word. Data: `content/meta/full-forms.json`, by glossary id.
- **Videos** (`#/videos`): short Hinglish explainers in watching order, also at the top of the matching Crash course tab, Key terms
  and Most asked. List: `src/videos.json`; files: `public/videos/<id>.mp4` and `.jpg`. Only the stills load before a tap.

Fonts: Literata for notes, IBM Plex Sans for everything else (self-hosted via @fontsource, latin + latin-ext for the
rupee sign; regular weights preloaded). Light theme is white paper; dark theme is black with #161616 cards.

No backend. Progress, marks, mistakes and theme are kept in the browser's `localStorage` (keys start with `rbiga2:`).

## Commands

```bash
npm install          # once
npm run dev          # local dev server
npm run sync         # copy topic JSON (and meta/patterns.json, meta/glossary.json) from /mnt/project-files/rbi-ga/content (or $CONTENT_SRC)
CONTENT_SRC=scripts/samples npm run sync   # load the small dev samples instead (incl. meta/patterns.json)
npm run validate     # check ./content/*.json and ./content/meta/patterns.json; per-topic table; non-zero exit on errors
npm test             # unit + render tests (vitest)
npm run build        # tsc --noEmit + vite build -> dist/
npm run check        # validate + test + build
npm run preview      # serve dist/ locally
```

Deploys on Vercel as a plain Vite project (build `npm run build`, output `dist`). Hash routing needs no rewrites.
Needs Node 20.19+ or 22.12+.

## Content format

One JSON file per topic in `./content/`. The build reads only this folder, so commit it.

```json
{
  "id": "payments",
  "title": "Payments & settlement",
  "group": "RBI & Banking",
  "asOf": "2026-12-29",
  "blurb": "One sentence on what the topic covers.",
  "keyPoints": ["One-liners; **bold** allowed"],
  "notes": "Markdown with ## sections, lists and GFM tables (no raw HTML).",
  "mcqs": [
    {
      "id": "payments-001",
      "q": "Question (markdown; single line breaks are kept)",
      "options": ["A", "B", "C", "D", "E"],
      "answer": 0,
      "explain": "Why.",
      "src": "https://source",
      "tag": "sub-topic",
      "level": "core",
      "often": true
    }
  ],
  "sources": [{ "title": "Source", "url": "https://..." }]
}
```

- `group` is one of `RBI & Banking`, `Economy & Finance`, `Current Affairs`, `Static GK` (shown in that order).
- Topics within a group follow `TOPIC_ORDER` in `src/content.ts`; unknown ids come after.
- MCQ ids must be unique across all files (progress is stored by id). `answer` is the 0-based index.
- `level` is `"core"` (must-do) or `"extra"` (optional); missing means core. `often: true` shows an "Asked often" tag; use it only when that exact subject was reported in at least two past papers.
- Optional `content/meta/patterns.json` (never read as a topic):
  `{ "asOf", "intro", "notes" (markdown), "repeats": [{ "theme", "detail", "kind": "static" | "update", "topic", "seen", "rank" }], "sources": [{ "title", "url" }] }`.
  Repeats show on `#/patterns` in rank order and, for their `topic`, near the top of that topic page.
- Reading time is notes or key-point words / 200, rounded.
- "Content checked up to" on the home page is the latest `asOf` across topics.

## Updating content

1. Edit or add files in the source folder (or directly in `./content/`).
2. `npm run sync` (skip if you edited `./content/` directly). This replaces all `./content/*.json`,
   including the two sample files, and skips any file that is not valid JSON. `meta/patterns.json` is copied when valid,
   removed when the source has none, and left as is when the source copy is invalid JSON.
3. `npm run check`, then commit and push. Vercel rebuilds on push.

The app also tolerates imperfect files at runtime: unusable MCQs and duplicate ids are skipped instead of crashing.

## Layout

```
content/              topic JSON (bundled at build time via import.meta.glob); content/meta/patterns.json
scripts/              sync-content.mjs, validate.mjs, validate-lib.mjs (shared with tests)
src/main.tsx, App.tsx router + shell
src/pages/            Home, Summary, TopicPage, Practice, Mistakes, Patterns, Marked
src/components/       Quiz (MCQ cards), KeyPoints (cloze), Md (markdown), Toc, TopBar, Inline, Icons
src/lib/              storage, store, scoring, shuffle, router, theme, text, dates, reading, mistakes, timer, practice
src/__tests__/        vitest
```
