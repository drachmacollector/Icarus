# AGENTS.md

Guidance for AI coding agents (and humans) working on **Icarus**, a React + TypeScript space
weather dashboard. Read this before changing code.

## Commands

```bash
npm install
npm run dev          # Vite dev server
npm run typecheck    # tsc --noEmit  — must be clean
npm run lint         # eslint .       — must be clean
npm run build        # typecheck + vite build
npm run preview      # serve dist/
```

Before finishing any change: `npm run typecheck && npm run lint && npm run build`.
There is no test runner. For pure logic in `src/lib/**` or `src/*/utils`, bundle a throwaway
script with esbuild (it ships with Vite) and run it with Node:

```bash
npx esbuild scratch.mts --bundle --platform=node --format=cjs --outfile=scratch.cjs \
  --define:import.meta.env='{}' && node scratch.cjs   # wrap top-level await in an async fn for cjs
```

Keep scratch files outside the repo.

## Environment & secrets

- The NASA key comes from `VITE_NASA_API_KEY` (`.env.local`, git-ignored; template in
  `.env.example`). Without it the code uses `DEMO_KEY`.
- **Never hardcode API keys.** Read config only via `src/lib/config.ts`. Vite inlines `VITE_*`
  values into the client bundle, so treat any such key as public.
- NOAA SWPC and Spaceflight News need no key.

## Architecture

```
src/lib/     shared foundation — prefer extending this over duplicating logic in pages
  config.ts    URLs + env key
  donki.ts     fetchDonki(endpoint, range): 10-min cache, in-flight de-dup, keyless CCMC fallback
  noaa.ts      SWPC client (Kp, X-ray, solar wind, scales, alerts, OVATION)
  dates.ts     toDateParam / resolveRange / parseUtc / formatUtcLabel
  solar.ts     parseSourceLocation, flare class <-> flux, R-scale
  types.ts     Flare, Cme, CmeAnalysis, KpPoint
  useAsync.ts  fetch + optional polling hook; drops stale results
```

Each feature folder (`CME/`, `Aurora/`, `HeatMap/`, `Kp/`, `Analysis/`, `Timeline/`, `News/`,
`Live/`, `Solar Flare/`) follows `api/` or `utils/` → `hooks/` → `components/`. Pages are
lazy-loaded in `src/App.tsx`; add new routes there and a link in `src/Navbar/Navbar.tsx`.

Note the folder **`src/Solar Flare/` contains a space** — quote paths in shell commands.

## Conventions

- TypeScript everywhere (`.ts`/`.tsx`). `strict` is off in `tsconfig.json`, but type new code
  properly (use `Flare`/`Cme`/`KpPoint` from `lib/types`); avoid new `any` unless the data is
  genuinely untyped third-party JSON.
- Data hooks return `{ data/…, loading, error }` and must ignore results from superseded
  requests (see `useFlareData`, `useCmeData`, `useAsync`).
- Prefer pure, exported functions for any maths (`cmeUtils`, `gicModel`, `auroraUtils`,
  `heatmapUtils`) so they can be verified outside React.
- Styles: the large legacy `src/index.css` is global and class-name based (many names are
  reused across pages — grep before renaming). New styles go in `src/styles/extras.css` with
  an **`ix-`** prefix. The Kp page uses Tailwind utility classes.
- Commit small, focused changes with descriptive messages.

## Domain gotchas (these have caused real bugs)

1. **Dates & time zones.** DONKI/NOAA timestamps are UTC. Never use
   `date.toISOString().slice(0, 10)` on a picker date — it shifts the day for users ahead of
   UTC. Use `toDateParam()` / `resolveRange()` from `lib/dates`. NOAA SWPC timestamps have no
   `Z`; parse them with `parseUtc()`, not `new Date()`.
2. **NOAA Kp feed shape.** `noaa-planetary-k-index-forecast.json` is currently an array of
   *objects* (`time_tag`, `kp`, `observed`, `noaa_scale`); older versions were arrays of arrays.
   `fetchKpSeries()` handles both — don't destructure the raw response elsewhere. Data is
   3-hourly, covers ~8 days (past + 3-day forecast).
3. **CME coordinates.** DONKI `cmeAnalyses[].longitude` is HEEQ (west positive) whereas flare
   `sourceLocation` (`N12W34`) is parsed east-positive. `cmeGlobePosition()` reconciles them.
   `longitude` can be `null` → the CME has no globe position (don't plot it at 0,0).
   Use the `isMostAccurate` analysis, not index 0.
4. **Units.** CME speed is km/s; transit time = `1 AU / v` (km ÷ km/s ÷ 3600 = hours).
5. **three-globe scale.** The globe radius is 100 world units; custom meshes must match.
   `GlobeVisualizer` adds its day/night shell directly to `globeEl.scene()`.
6. **Flare class** lives in `classType` (e.g. `M5.2`), not `class`.
7. **DONKI reliability.** `api.nasa.gov/DONKI/*` can 404/429 per-endpoint; `DEMO_KEY` is
   tightly rate-limited. Pages with several feeds use `Promise.allSettled` — keep it that way.
8. **News.** ESA headlines come from the Spaceflight News API (`news_site=ESA`); the Spaceflight
   API fields are snake_case (`published_at`). A failing feed must never break the page.
9. **Leaflet** needs `leaflet/dist/leaflet.css` (imported in `main.tsx`).
10. **GIC panel** is an educational model mirroring `src/Analysis/GIC/gic.ipynb`. Its risk tiers
    (<2, <10, <50 A/km) are shared by the code and the info table — change both together.

## Don'ts

- Don't commit `.env*` (except `.env.example`), keys, or `dist/`.
- Don't fabricate or hardcode "live" values in UI components — everything shown as live must
  come from a fetched source or be clearly labelled as an estimate.
- Don't reintroduce per-page DONKI axios calls; go through `lib/donki.ts`.
- Don't rely on `toLocale*` output for UTC times — use the helpers in `lib/dates`.
