# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

This is a two-part project, not a single app:

- `kj-tracker/` — the deliverable: a Vite + React 19 + TypeScript dashboard that visualizes the Klang Valley LRT network (KJ, AG, PH lines) on a Leaflet map.
- `rapid-rail-kl-static/` — raw GTFS Static feed from Prasarana (`stops.txt`, `shapes.txt`, `routes.txt`, `trips.txt`, `frequencies.txt`, etc.). Source of truth for stations/geometry.
- Top-level `*.py` and `*.js` scripts — one-shot data preprocessors and asset fetchers. They read GTFS / external APIs and **write JSON files into `kj-tracker/src/`**, which the React app imports directly. There is no build pipeline wiring them together; they are run by hand when source data changes.
- `venv/` — Python virtualenv used by the preprocessing scripts (pandas, requests). Activate before running Python scripts: `source venv/bin/activate`.

## Frontend commands (run from `kj-tracker/`)

```bash
npm install
npm run dev        # Vite dev server
npm run build      # tsc -b && vite build
npm run lint       # ESLint flat config (eslint.config.js)
npm run preview    # serve the built dist/
```

Tests:

```bash
npm test           # vitest run (frontend unit tests in src/lib/)
npm run test:watch
```

Python tests live at repo root under `tests/` and run via pytest:

```bash
source venv/bin/activate
pytest -v
```

## Architecture

### Data pipeline (offline, manual)

GTFS source → Python script → JSON in `kj-tracker/src/` → `import` in React.

| Script | Reads | Writes (into `kj-tracker/src/`) |
|---|---|---|
| `generate_real_tph.py` | `rapid-rail-kl-static/` GTFS, `all_stations.json` | `network_stats.json` — scheduled trains-per-hour bucketed from GTFS frequencies (no synthetic headways). Pure logic in `lib/tph_calculator.py` (unit-tested). |
| `generate_real_od.py` | `rapidrail_2026_daily.parquet` from data.gov.my, `all_stations.json` | `od_flow_data.json` — real OD volumes per CBD hub per date. Caches parquet at `data/`. Pure logic in `lib/od_aggregator.py`, `lib/station_lookup.py`, `lib/date_window.py` (unit-tested). |
| `find_dataset.py`, `find_od.py`, `test_od.py`, `inspect_parquet.py` | data.gov.my catalogue / parquet | stdout only — discovery scripts, not part of the build. |
| `fetch_logos.js` / `get_logos.js` | Google favicon API | `logos.json` (base64 PNGs, used as `companyLogos` on CBD hubs). |
| `update_css.js`, `fix_title_css.js` | `kj-tracker/src/App.css` | mutate `App.css` in place — idempotent guards (`if (!css.includes(...))`). Prefer editing `App.css` directly over re-running these. |

The JSON files in `kj-tracker/src/` (`all_stations.json`, `all_shapes.json`, `all_trains.json`, `network_stats.json`, `od_flow_data.json`, `station_metadata.json`, `logos.json`) are **checked-in inputs** to the React app, not generated at build time. If you change a preprocessor, re-run it manually and the new JSON ships with the next `vite build`.

### Frontend structure

Only two source files do real work:

- `src/App.tsx` — single component holding all UI state. Two tabs (`network` and `cbd`) drive completely different rendering modes against the same map:
  - **Network tab:** stations colored/sized by current-hour TPH from `network_stats.json`, with `TrainCanvas` overlay. Time slider 0–86399s; sim loop advances 600× real time (1 real second = 10 sim minutes). Auto-switches to night mode when sim hour ∈ [19, 7).
  - **CBD tab:** Bezier-curved blue arcs from origin stations to a selected hub, weighted by `od_flow_data.json` (real per-date data from data.gov.my). Date slider walks through the most recent complete month emitted by `generate_real_od.py`; `kj-tracker/src/lib/dateUtils.ts` provides pure `sortedDates` / `dateAtIndex` / `formatDateLabel` helpers.
  - `MapEffect` is a child component that calls `useMap()` to imperatively `flyTo` on tab/station change.
  - Line filter `TARGET_LINES = ['KJ', 'AG', 'PH']` is applied to both stations and shapes (shape keys look like `shp_KJ_0`).

- `src/TrainCanvas.tsx` — animated trains are **not** Leaflet markers. A raw `<canvas>` is appended to `map.getPanes().overlayPane` and repositioned in a `requestAnimationFrame` loop using `map.latLngToLayerPoint` and `map.containerPointToLayerPoint([0,0])`. This is intentional for 60fps with 1000+ trains; do not convert these to React-Leaflet components. Train position is read from `timeRef.current` (a ref shared with `App.tsx`) so the canvas loop is decoupled from React renders.

### State management conventions

Time is held in **both** a ref (`timeRef`) and state (`uiTimeSec`). The animation loop mutates the ref every frame and only `setState`s every ~100ms — this throttles React re-renders while keeping the canvas smooth. The same pattern is used for `dayRef`/`uiDay` on the CBD tab. Preserve this split when adding new animated values.

### Styling

A single `src/App.css` file with CSS variables for theming and a `body.night-mode` class toggled from `App.tsx`. There is no CSS framework.

## When modifying data

- Adding a station/shape/route → edit the appropriate JSON in `kj-tracker/src/` directly, or regenerate from `rapid-rail-kl-static/` via a preprocessor. Don't try to read GTFS at runtime.
- Changing TPH logic → edit `lib/tph_calculator.py` (with tests in `tests/test_tph_calculator.py`), then re-run `generate_real_tph.py`; the React app reads the resulting JSON synchronously at module load.
- Adding a CBD hub → add the canonical station ID to `HUBS` in `generate_real_od.py` AND to `companyLogos` in `App.tsx` if it should display logos. Re-run the script to regenerate `od_flow_data.json`.
