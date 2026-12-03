# CS Pathway

A degree-planning web app for University of Bahrain students. Made for busy students, by busy students.

**v0.1** runs entirely in the browser. There is no backend: accounts and data are saved in your browser's
`localStorage`, so they don't sync across devices yet.

## What's in v0.1

- Sign up / log in (local to this browser), plus a **Try the demo** account (`demo` / `demo`)
- An 8-step onboarding wizard: university, major, past semesters, current courses, name and theme
- A customizable dashboard with drag-and-drop term planning that checks credit caps and prerequisites live
- Course cards with prerequisites, what each course unlocks, and difficulty
- A schedule builder that warns about time clashes and overlapping finals, with a themed timetable you can download as SVG
- 6 colour palettes, each with a light and a dark mode
- Anything bigger shows as a greyed-out "Coming soon" card

## Run it locally

You need Node.js 22 or newer (the deploy workflow uses 22).

```bash
npm install
```

```bash
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

Other scripts:

```bash
npm run build
```

```bash
npm run preview
```

## Deploy to GitHub Pages

The repo includes `.github/workflows/deploy.yml`. On every push to `main` it runs `npm ci && npm run build`
and publishes `dist/` to GitHub Pages.

1. Push the project to a GitHub repository with `main` as the default branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or run the workflow by hand from the **Actions** tab.
4. The site goes live at `https://<user>.github.io/<repo>/`.

No extra setup is needed for the sub-path. `vite.config.ts` uses `base: './'` and the app uses `HashRouter`
(URLs look like `/#/schedule`), so the routes work on Pages without server rewrites.

## Project layout

```
public/programs/      Program data (index.json + uob-bsc-cs-2024.json)
scripts/              extract-program.mjs: regenerates the program JSON from the legacy planner
src/lib/              store (DataStore + LocalStore), planner rules, themes, schedule helpers
src/components/       Glass UI primitives, app shell, dashboard panels, schedule SVG
src/pages/            Auth, onboarding, dashboard, schedule, about
src/styles/           Plain CSS driven by CSS variables on <html data-palette data-mode>
```

All persistence goes through the `DataStore` interface in `src/lib/store.ts`, so a server-backed store can
replace `LocalStore` later without touching the UI.

---

Created and deployed by Alhasan Ali.
