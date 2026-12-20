# AEGIS // Defense & Economy Intelligence

An open-source defense intelligence dashboard: military news radar, country dossiers,
equipment catalog and side-by-side comparisons for **56 tracked nations** (Global
Firepower 2026 ranks 1–56, with Morocco as the pinned "primary" country at #56).

> Informational OSINT only. Not affiliated with any government or armed force.
> Rumors and "in talks" items are explicitly labeled unverified.

## Features

- **Radar** – defense news briefings, saved stories, and a procurement deal pipeline
  (`Rumor → In Talks → Signed → Delivering → Operational`).
- **Map** – vector world map (Natural Earth / d3-geo) with watchlist pins and arms-supply arcs.
- **Countries** – "Command Deck" switcher (prev/next, flag ribbon, searchable grid,
  keyboard/swipe), dossier with budget history, "Right Track" assessment, arsenal by branch,
  and an **In Talks & Rumors** tab with confidence labels.
- **Arsenal** – equipment catalog filtered by branch and category (armor, air defense,
  small arms, naval...), with ratings and spec sheets.
- **Compare** – 1v1 nations, coalition builder, and equipment duels.
- Shareable URLs (`#/countries/mar`), dark/light theme, PWA offline support.

## Stack

| Layer          | Tech                                                          |
| -------------- | ------------------------------------------------------------- |
| Frontend       | React 19, TypeScript, Vite 8, Tailwind CSS 4, lucide-react    |
| Map            | d3-geo, topojson-client, world-atlas                          |
| PWA            | vite-plugin-pwa                                               |
| Legacy backend | Cloudflare Worker (Hono) + D1 – being replaced by static JSON |

## Getting started

```bash
npm install
npm run dev        # UI at http://localhost:5173 (falls back to local baseline data)
npm run build      # type-check + production build
npm run preview    # preview the build
npm run lint       # oxlint (+ jsx-a11y)
```

Quality & tooling:

```bash
npm run typecheck       # strict TS project build
npm test                # unit, component and data-contract tests
npm run test:coverage   # with coverage thresholds
npm run e2e             # Playwright + axe (builds first)
npm run format          # Prettier
npm run size            # bundle budget
npm run knip            # unused files/exports/dependencies
npm run data:validate   # data-quality report
```

Full-stack (legacy Worker + local D1):

```bash
npm run worker:dev   # http://localhost:8787
npm run deploy       # build + wrangler deploy
```

## Architecture

```
src/data/countryRegistry.ts   ← single source of truth for tracked countries
src/data/mockData.ts         ← curated dossiers, equipment, radar items (+ registry stubs)
src/components/              ← UI (Command Deck, map, dossier, arsenal, compare)
worker/index.ts              ← optional API (bootstrap, RSS sync, Wikipedia arsenal sync)
```

The project is deliberately two halves:

- **Backend / data: GitHub.** GitHub Actions runs the pipeline on a schedule, validates
  it and commits the generated JSON under `public/data` (via a pull request).
  GitHub is the source of truth, not a runtime.
- **Frontend: Cloudflare.** The built SPA and the generated JSON are deployed as
  Cloudflare Workers static assets (`wrangler.jsonc`). No database or server is
  needed to serve the app - the free tier is enough.

The legacy API worker (Hono + D1, `wrangler.api.jsonc`) is optional and deployed
separately; the frontend never requires it.

### Deployment

Live: **https://aegis-defense-radar.ismailmnifil.workers.dev**

```bash
npm run deploy       # build + deploy the static app to Cloudflare
npm run deploy:api   # optional: deploy the D1-backed API worker
npm run worker:dev   # optional: run the API worker locally
```

The `Deploy Cloudflare` workflow redeploys on every push to `main` once these
repository secrets exist (an interactive `wrangler login` cannot be used in CI):

- `CLOUDFLARE_API_TOKEN` - token with Workers Scripts: Edit
- `CLOUDFLARE_ACCOUNT_ID` - your account id

## Data & attribution

- Country ranks: [Global Firepower 2026](https://www.globalfirepower.com/).
- Equipment and images: Wikipedia / Wikimedia Commons (CC BY-SA where applicable).
- News: publisher RSS feeds; every item belongs to its original source.
- Sample dossiers are hand-curated illustrative data and may contain estimates.

## Roadmap

- [x] **Phase 1** – 56-country registry, Command Deck switcher, SVG flags, In Talks pipeline, small arms.
- [x] **Phase 2** – GitHub Actions data pipeline → normalized JSON (equipment from Wikipedia, budgets/personnel from SIPRI-based lists, RSS news).
- [x] **Phase 3 (in progress)** – Static-data frontend, inventory pagination, searchable compare picker.
- [ ] **Phase 4** – Polish: source links, attribution, map data-driven, PWA tuning.
