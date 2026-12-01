<div align="center">

# 🌎 Icarus

**A real-time space weather dashboard that maps solar events onto interactive 3D globes.**

Icarus pulls live data from NASA, NOAA and ESA sources and turns heliophysics datasets into
visualisations you can actually read — flares, CMEs, geomagnetic storms, auroras and the risk
they pose to power grids and radio.

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-globe.gl-black?logo=threedotjs)

</div>

---

## Contents

- [Features](#-features)
- [Data sources](#-data-sources)
- [Getting started](#-getting-started)
- [Scripts](#-scripts)
- [Project structure](#-project-structure)
- [How the numbers are computed](#-how-the-numbers-are-computed)
- [Tech stack](#-tech-stack)
- [Known limitations](#-known-limitations)
- [Contributing](#-contributing)

## 🌌 Features

| Page | Route | What it does |
| --- | --- | --- |
| **Space Weather Now** | `/Live` | At-a-glance live dashboard: planetary Kp, GOES X-ray flare class, solar-wind speed, IMF Bz, NOAA R/S/G scales and the official SWPC alert/watch/warning feed. Refreshes every minute. |
| **Solar Flares** | `/Flare` | Flares plotted on a rotating 3D globe with a live day/night terminator. Filter by exact date, range or class (X/M/C); click a flare for details; toggle the radio-blackout risk panel. |
| **CME Tracker** | `/CmeTracker` | Coronal Mass Ejections coloured by speed. Shows **Earth-directed** events and an arrival-time estimate (NOAA ENLIL model where available, ballistic estimate otherwise). |
| **Aurora Forecast** | `/AuroraForecast` | Kp-driven auroral oval centred on the *geomagnetic* pole, a 24 h Kp timeline in 3-hour blocks, and an overlay of NOAA's live **OVATION** aurora nowcast. |
| **Heat Map** | `/HeatMapDashboard` | Density heat map of where flares and CMEs originate, weighted by flare class and CME speed. |
| **Kp Index** | `/Kp` | Current Kp, G-scale status, 72 h forecast peak and a full observed/predicted Kp chart. |
| **Analysis** | `/Analysis` | Leaflet map plus sortable event cards for flares and CMEs, and the **GIC forecast** panel (see below). |
| **Timeline** | `/Timeline` | Scrollable history of flares, CMEs, geomagnetic storms and high-speed solar-wind streams, with per-source failure tolerance. |
| **Risk** | `/Risk` | Standalone radio-blackout risk summary using NOAA's R-scale. |
| **News** | `/News` | NASA and ESA headlines plus a general space-news feed, with search and a "space weather only" filter. |
| **About** | `/AboutPage` | Educational content and glossary of heliophysics terms. |

## 📡 Data sources

| Source | Used for | Auth |
| --- | --- | --- |
| [NASA DONKI](https://ccmc.gsfc.nasa.gov/tools/DONKI/) (`api.nasa.gov/DONKI`) | Flares (`FLR`), CMEs (`CME`), storms (`GST`), high-speed streams (`HSS`) | NASA API key (optional, see below) |
| [NOAA SWPC](https://www.swpc.noaa.gov/) | Kp forecast, GOES X-ray flux, solar wind, IMF, R/S/G scales, alerts, OVATION aurora | none |
| [Spaceflight News API](https://api.spaceflightnewsapi.net/) | Article feed and ESA headlines | none |
| NASA RSS via [rss2json](https://rss2json.com/) | NASA breaking news | none |
| [three-globe](https://github.com/vasturiano/three-globe) textures, [CARTO](https://carto.com/) tiles | Globe imagery, Analysis map | none |

DONKI calls are cached for 10 minutes and shared between pages, and fall back to NASA CCMC's
keyless web service if the `api.nasa.gov` gateway is rate-limited or unavailable.

## 🚀 Getting started

**Requirements:** Node.js 20+ and npm.

```bash
# 1. Clone
git clone https://github.com/drachmacollector/icarus.git
cd icarus

# 2. Install
npm install

# 3. (Recommended) add a NASA API key — free at https://api.nasa.gov
cp .env.example .env.local
#    then edit .env.local and set VITE_NASA_API_KEY=your_key

# 4. Run
npm run dev
```

Without a key Icarus uses NASA's `DEMO_KEY`, which allows only a few requests per hour — enough
to look around, not enough for the Timeline or Analysis pages to work reliably. `.env.local` is
git-ignored; **never commit API keys**, and note that anything prefixed `VITE_` is visible in the
browser bundle, so use a key you're happy to expose (NASA keys are free and rate-limit only).

## 🧰 Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check, then produce a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Run ESLint over JS/TS/TSX |

## 📂 Project structure

```text
src/
├── lib/              # Shared foundation (start here)
│   ├── config.ts       # API base URLs + env-based NASA key
│   ├── donki.ts        # Cached, de-duplicated DONKI client with fallback
│   ├── noaa.ts         # NOAA SWPC client: Kp, X-ray, solar wind, alerts, OVATION
│   ├── dates.ts        # Timezone-safe date helpers (UTC parsing, range resolution)
│   ├── solar.ts        # Flare-class maths, source-location parsing, R-scale
│   ├── types.ts        # Flare / Cme / KpPoint domain types
│   └── useAsync.ts     # Fetch-with-refresh hook (stale-response safe)
├── Live/             # Space Weather Now dashboard
├── Solar Flare/      # Globe visualiser, risk dashboard, flare hook   (note the space in the name)
├── CME/              # CME tracker, tooltip, analysis/arrival maths
├── Aurora/           # Forecast page, globe, geomagnetic-oval geometry
├── HeatMap/          # Weighted flare + CME heat map
├── Kp/               # Kp index page
├── Analysis/         # Leaflet map, event cards, GIC panel + model
├── Timeline/         # DONKI event history
├── News/             # Space news feed
├── About/            # Educational content, cursor effect
├── Home/  Navbar/    # Landing page and navigation
├── styles/extras.css # Styles for newer features (classes prefixed `ix-`)
└── index.css         # Original global stylesheet
```

## 🔬 How the numbers are computed

- **Flare positions.** DONKI reports a flare's heliographic source (e.g. `N12W34`). Icarus drops
  it onto the globe with solar latitude → latitude and solar longitude → longitude (east
  positive). This is a visual metaphor, not where the flare's effects land on Earth.
- **CME arrival.** Uses the NOAA/ENLIL shock-arrival prediction when DONKI has one. Otherwise,
  for Earth-directed CMEs, a constant-speed estimate `t = 1 AU / v` (a 1000 km/s CME ≈ 41.6 h).
  "Earth-directed" means the CME's cone (direction ± half-angle) intersects the Sun–Earth line.
- **Aurora oval.** Equatorward edge ≈ `67° − 2.3·Kp` in *geomagnetic* latitude, drawn around the
  geomagnetic pole (~80.9° N, 72.8° W) — so it dips lower over North America than over Asia.
- **Day/night shading.** Subsolar point from the Astronomical Almanac low-precision solar
  position algorithm, recomputed every minute.
- **Risk dashboard.** Radio-blackout level follows NOAA's R-scale on the peak flare in the last
  24 h: R1 ≥ M1, R2 ≥ M5, R3 ≥ X1, R4 ≥ X10, R5 ≥ X20.
- **GIC forecast** (`src/Analysis/GIC/gicModel.ts`, mirrors `gic.ipynb`):

  ```text
  GIC_kp        = 0.7 · e^(0.6 · Kp)                 (Kp = live NOAA value)
  GIC_composite = GIC_kp · (1 + 2.0 · P_flare)
  P_flare       = 1 − e^(−λ)   λ = recency-weighted M/X flares per day (7-day half-life)
  tiers (A/km)  = LOW < 2 ≤ MEDIUM < 10 ≤ HIGH < 50 ≤ CRITICAL
  ```

  This is a simplified educational model, **not** an operational forecast — real GIC depends on
  local ground conductivity and grid topology. The notebook's SHARP-magnetogram classifier
  (`icarus_flare_classifier.pkl`) needs active-region data that isn't available in the browser,
  so the web app uses a flare-rate base rate instead.

## 🛠️ Tech stack

- **Framework:** React 19, React Router 7, Vite 7, TypeScript
- **3D:** `react-globe.gl`, `three.js` (custom day/night shader), `@react-three/fiber`
- **Maps & charts:** Leaflet / React-Leaflet, Recharts
- **Styling:** Tailwind CSS 4 (Kp page), hand-written CSS, Emotion (About page)
- **UI/animation:** GSAP, AOS, `react-datepicker`, `react-vertical-timeline-component`
- **Data:** Axios, `date-fns`
- **Tooling:** ESLint + typescript-eslint, `tsc`

Routes are lazy-loaded so the heavy 3D and map libraries only download when you open those pages.

## ⚠️ Known limitations

- NASA's DONKI service occasionally returns errors for individual endpoints; pages show a
  message and keep whatever loaded instead of failing entirely.
- Flare positions on the globe are illustrative (see above).
- The 3D bundle (`react-globe.gl` + three.js) is large (~1.7 MB, ~480 KB gzipped).
- There is no automated test suite yet; shared maths in `src/lib` and `src/Analysis/GIC` is
  written as pure functions so it can be tested easily.

## 🤝 Contributing

1. Fork and create a branch.
2. `npm run typecheck && npm run lint && npm run build` should all pass.
3. Keep commits small and focused. See [AGENTS.md](AGENTS.md) for codebase conventions.

---

<div align="center">
Built with 💫 science, ❤️ passion, and 🚀 purpose.
</div>
