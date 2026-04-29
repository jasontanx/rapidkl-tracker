# Klang Valley LRT Tracker

Interactive dashboard visualizing the Klang Valley LRT network (Kelana Jaya, Ampang, Sri Petaling lines) using real, public data — scheduled service frequency from RapidKL's GTFS feed and actual ridership from Malaysia's open-data portal.

**Live demo: https://rapidkl-tracker.vercel.app/**

## What it shows

- **Network Map** — stations sized and coloured by *scheduled* trains-per-hour, derived from the official RapidKL GTFS frequencies feed. Animated trains, time-of-day slider, auto night-mode after 19:00.
- **CBD Catchment** — for each major CBD station (KLCC, KL Sentral, Bangsar, etc.), Bezier flow arcs from real origin stations weighted by daily passenger volumes. Drag the date slider to walk through a full month of real ridership data.

## Data sources

| What | Source | Refresh |
|---|---|---|
| Station/route geometry & schedule | [RapidKL GTFS Static](https://developer.data.gov.my/realtime-api/gtfs-static) | manual (`generate_real_tph.py`) |
| Daily origin–destination ridership | [data.gov.my — `rapidrail_2026_daily.parquet`](https://storage.data.gov.my/transportation/rail/rapidrail_2026_daily.parquet) | manual (`generate_real_od.py`) |

No realtime data — RapidKL doesn't publish a GTFS-Realtime feed for rail yet, so cancellations/delays aren't reflected.

## Quick start

```bash
# Frontend
cd kj-tracker
npm install
npm run dev          # http://localhost:5173/

# Regenerate the data JSONs (optional, only when source data changes)
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python generate_real_tph.py   # writes kj-tracker/src/network_stats.json
python generate_real_od.py    # writes kj-tracker/src/od_flow_data.json
```

## Tech

- **Frontend:** React 19 + TypeScript + Vite 8 + Leaflet (map), raw `<canvas>` for the train-animation overlay.
- **Data preprocessing:** Python 3.14, pandas, pyarrow.
- **Tests:** vitest (frontend pure logic), pytest (Python `lib/`).
- **Hosting:** Vercel (auto-deploys on push to `main`).

## Layout

```
.
├── kj-tracker/         # Vite + React app (the deliverable)
├── lib/                # Python preprocessor logic (unit-tested)
├── tests/              # pytest suite for lib/
├── rapid-rail-kl-static/  # GTFS Static feed (source of truth for schedules)
├── generate_real_od.py    # OD parquet → JSON orchestrator
├── generate_real_tph.py   # GTFS frequencies → JSON orchestrator
└── docs/               # Design docs and implementation plan
```

See `CLAUDE.md` for deeper architectural notes.
