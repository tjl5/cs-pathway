# Paste this into Claude Code (one message)

Read CLAUDE.md and everything in /reference first. Then build CS Pathway v0.1 in this folder in four phases.
After each phase run `npm run build`, fix any errors, commit, and give me a 3-line summary before moving on.
Keep scope tight: anything not listed below is a greyed-out "Coming soon · <name>" card.

## Phase 1 — Foundation
- Scaffold Vite + React + TS, HashRouter, theme system (6 palettes × light/dark via CSS variables), glass UI primitives
  (Panel, Button, Chip, Modal, Toast, ComingSoon card), app shell with top nav: Dashboard · Schedule · About, plus a
  theme switcher and user menu (change name, theme, log out).
- `src/lib/store.ts` (DataStore interface + LocalStore), `public/programs/index.json` and `uob-bsc-cs-2024.json`
  extracted from reference/legacy-planner.html (all core courses, all major electives, GSE lists, descriptions, difficulty).
- GitHub Pages workflow `.github/workflows/deploy.yml` and `base: './'`.

## Phase 2 — Sign up and guided onboarding
- Simple sign-up / log-in screen (username, password, no validation beyond "not empty" and "username not taken").
  Note under the form: "v0.1 keeps your account in this browser only." Add a "Try the demo" button that creates a demo
  account pre-filled from the legacy planner's record (completed Years 1–2, current Year 3 Semester 5, planned terms).
- Onboarding wizard (progress bar, back/next, saved per step):
  1. Welcome + tip: "Keep your academic transcript next to you to tick courses accurately." Greyed card:
     "Coming soon · Import transcript".
  2. University: UoB selectable. "My university isn't listed" opens a small form (university name, email, newsletter
     checkbox). Each account can submit it once; afterwards show "Request recorded ✓" and disable the button. Store it on
     the user record and in a local `universityRequests` list.
  3. Major: "B.Sc. Computer Science (2024 plan)" enabled; a few other majors shown disabled ("Coming soon").
  4. Where are you now: pick your current year and semester.
  5. Past semesters: one step per past term, pre-filled with that term's courses from the study plan. Tick passed or
     failed, optional grade (A, A-, B+ … F), "+ Add another course" searching the program, and an extra
     "Taken outside the plan" bucket.
  6. This semester: tick the courses you're currently taking.
  7. "What would you like us to call you?" + pick a theme with a live preview.
  8. Done → auto-generate the remaining plan from the study-plan order (respecting caps and prereqs), then open the Dashboard.

## Phase 3 — Dashboard (modular and simple by default)
- Greeting ("Good morning, <name>") with one line about their current load and degree progress.
- Panels (each is a component in a registry with id, title, defaultVisible):
  default ON: Progress ring (completed/in progress/planned out of total), This semester, Plan ahead (drag-and-drop
  planner with live cap/prereq checks, add/remove terms, graduating-term toggle), Upcoming finals (if a schedule exists).
  default OFF: Degree requirements bars, Electives tracker, Course library (search by code/name + category tabs,
  draggable into Plan ahead), Key semester dates (UoB 2026–27 from the legacy page).
  Greyed: "Coming soon · Study timer", "Coming soon · Smart tasks".
- "Customize" mode: show/hide toggles and drag to reorder panels; saved per user; "Reset layout".
- Clicking any course anywhere opens the course card modal: hours, type, description, topics, prereqs with status,
  what it unlocks, difficulty meter with reason, and "Add to term" buttons showing fit or reason.

## Phase 4 — Schedule page + About page + polish
- Schedule page: form to add class sections for the current courses (section, instructor, days U/M/T/W/H, start/end,
  building/room or Online, final exam date and time). Edit and delete entries. Render the weekly timetable and the finals
  timeline as the themed SVG component described in CLAUDE.md, with "Download SVG". Show a time-clash warning when two
  meetings overlap and a warning when two finals overlap.
- About page with the exact copy in CLAUDE.md: about me, "More coming up", "Coming soon" (greyed cards), and "The
  roadmap" listed last.
- Polish: empty states, mobile layout, keyboard focus, reduced motion, 404 → Dashboard, favicon, page titles.
- Finish with a README that has local run steps (`npm install`, `npm run dev`) and the GitHub Pages deploy steps.
