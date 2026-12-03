# CS Pathway — project brief (read every session)

A degree-planning web app for University of Bahrain (UoB) students. "Made for busy students, by busy students."
Created and deployed by Alhasan Ali. This is **v0.1**: a working front-end-only version hosted on GitHub Pages.

## Hard rules for v0.1
- **Front end only.** No backend, no Supabase yet. All data lives in `localStorage` behind `src/lib/store.ts`
  (one `DataStore` interface + a `LocalStore` implementation) so a `SupabaseStore` can replace it in v0.2
  without touching UI code.
- **Not cross-device yet.** Accounts exist only in the browser they were created in. Say so on the sign-up screen.
- **Anything complex = greyed-out "Coming soon" placeholder** (disabled card, muted colours, lock icon, label
  "Coming soon · <feature name>"). Do not half-build features.
- Keep the scope below. Don't add features that aren't listed.

## Stack
- Vite + React + TypeScript. Plain CSS with CSS variables (no Tailwind). `react-router-dom` with **HashRouter**
  (GitHub Pages has no server rewrites). `@dnd-kit/core` + `@dnd-kit/sortable` for drag and drop. No other UI libraries.
- `vite.config.ts` → `base: './'` so it works at `https://<user>.github.io/<repo>/`.
- Deploy with GitHub Actions to GitHub Pages: `.github/workflows/deploy.yml` (build with `npm ci && npm run build`,
  upload `dist` with `actions/upload-pages-artifact`, publish with `actions/deploy-pages`).
- Fonts: Inter (UI), JetBrains Mono (course codes/times) from Google Fonts.

## Data
- Programs are static JSON in `public/programs/`. `index.json` lists programs; each program file holds:
  `id, university, name, version, totalCredits, caps {regular:19, graduating:22, summer:10, summerMaxCourses:3},
  requirementTargets, semesters[] (the official study-plan order), courses{ code: {title, lec, prac, credits, type,
  prereqs[], majorGpa, category, description, difficulty, difficultyReason} }, electiveGroups`.
- First program: `uob-bsc-cs-2024.json`. **Extract all of it from `reference/legacy-planner.html`** (the `add(...)`,
  `MEL`, `GB`, `GH` data and `CATS`/`REQ`) and cross-check against `reference/uob-bsc-cs-2024-study-plan.pdf`.
  Requirement targets: UR 11, CR 26, MSR 10, MR 58, ME 12, GSE 10, TR 3 = 130.
- Alhasan supplies all program outlines. Other majors appear only as disabled "Coming soon" options.
- User record: `{ id, username, passwordHash (SHA-256 via crypto.subtle), displayName, university, programId,
  currentTerm, history: [{termLabel, courses:[{code, status: passed|failed, grade?}]}], current: [codes],
  plan: [{id, name, kind: regular|summer, graduating, courses:[codes]}], schedule: [{code, section, instructor,
  meetings:[{days:[U,M,T,W,H], start, end, building, room, online}], exam:{date, start, end}}],
  theme:{palette, mode}, dashboard:{order:[panelIds], hidden:[panelIds]}, universityRequest?: {name, email, newsletter, at} }`.

## Rules the planner must enforce (carry over from the legacy planner)
- Regular term cap 19 credit hours; 22 if the term is flagged as the graduating term; summer cap 10 hours and max 3 courses.
- Prerequisites must be passed, in progress, or planned in an earlier term. Special prereqs: `85CR` (85 credits passed
  before that term), `DEPT` (department approval: warn only), co-requisites marked with `*`.
- While dragging, the target term shows live "✓ Fits 15/19" or "✕ reason". Invalid drops are rejected with a toast.
- Elective placeholders (ITXX Elective 1–4, GSE Humanities) get replaced when a real elective is dropped in.

## Design language
- Use the legacy planner's "liquid glass" look: frosted translucent panels, soft gradient borders, a specular highlight
  that follows the pointer, spring easing, ambient blurred colour blobs in the background.
- **Themes per user:** palettes `midnight` (cyan/violet, the legacy look), `rose` (baby pink), `ocean`, `forest`,
  `sunset`, `mono`, each in light and dark mode. Everything reads from CSS variables on `<html data-palette data-mode>`.
  Course colours come from a 6–8 colour set per palette that stays readable in both modes.
- Status colours everywhere: completed = green, in progress = turquoise, planned = yellow, failed/retake = red, available = neutral.
- Accessible: visible focus states, keyboard support for opening cards, `prefers-reduced-motion` respected, mobile-friendly layouts.

## The schedule SVG
- Must match `reference/schedule-design-v3.svg` (the layout is coded in `reference/schedule-svg-generator.py`):
  course key chips, day headers with summaries, hour grid with **10px hour labels and 8–10px time text**, blocks showing
  code + section badge + full course name + time + room + duration, a separate evening band for online classes,
  and a finals timeline with "prep days" badges (red when 0–1 prep days).
- Build it as a React component that renders real `<svg>` from the user's schedule and active theme, with a
  "Download SVG" button (serialize the node and download it as a Blob).

## Copy for the About page
- Created and deployed by Alhasan Ali · 3rd-year Computer Science student at the University of Bahrain
- Instagram: https://instagram.com/notlinguid · LinkedIn: https://linkedin.com/in/alhasanali
- "More coming up" placeholder area.
- Section "Coming soon" (features greyed out in this version): transcript import (upload once, details extracted,
  document discarded, updated each new semester), cross-device sync and real accounts, more universities and majors,
  university request counts, study timer, task planner.
- Section "The roadmap" (big future vision, listed last):
  1. Full integration with university databases (registration, transcripts, schedules).
  2. A published mobile and desktop app.
  3. An intelligent task planner that schedules tasks around your classes, with Google Calendar and other calendar integrations.
  4. AI task suggestions based on what you like, what you do and your key responsibilities.
  5. Canvas / Blackboard integration to see every deadline and assignment in one place, with smart reminders for everything.
  6. University profiles and leaderboards: show progress such as study and work time, ranked within your university and across universities.
  7. A light social layer: post and discover events inside and outside your university, join clubs, connect with other students.
  8. A focus timer with clean minimal layouts and app blocking, plus student-made mini games to play during breaks.
  9. Smart notes (great on iPad) that keep your notes and course slides together to make studying easier.
  10. Multi-university, regional and then global support, with deep customization and user control throughout.
