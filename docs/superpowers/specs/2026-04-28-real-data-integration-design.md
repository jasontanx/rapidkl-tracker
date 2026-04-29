# Real Data Integration — Design

**Date:** 2026-04-28
**Status:** Approved (pending user review of this written form)

## Context

The `kj-tracker` dashboard ships two visualizations whose numbers are not real:

- **Network tab** TPH heatmap — driven by `generate_realistic_stats.py`, which hardcodes per-hour headways (e.g., `if hour in [7,8,17,18]: return 40`).
- **CBD tab** OD flows + 28-day timelapse — driven by `generate_od_data.py`, which fabricates origin volumes from `random.uniform(0.8, 1.2)` × a hand-picked base, with a `Math.sin(day) * 0.05` "noise" term in the React layer for daily variance.

The UI presents these as "Recorded Base Daily Arrivals" and similar, which overstates the data's provenance. Real sources exist:

- **`od_rail_kv.parquet`** on `data.gov.my` — official Ministry of Transport origin-destination ridership for Klang Valley rail, already verified readable via `test_od.py`.
- **GTFS `frequencies.txt` + `trips.txt` + `stop_times.txt`** in `rapid-rail-kl-static/` — official Prasarana scheduled service. Already in the repo, currently used only for shape geometry.

## Scope

**In scope (v1):**
- Replace synthetic OD data with real OD from `od_rail_kv.parquet`, filtered to March 2026.
- Replace synthetic per-hour TPH with TPH computed from GTFS frequencies for the KJ, AG, PH lines.
- React changes to consume the new OD JSON shape (hub → dates dict).
- Add a "Source: data.gov.my" attribution badge to the CBD sidebar.

**Out of scope:**
- MRT, Monorail, KTM lines — OD origins outside KJ/AG/PH stations are dropped at preprocess time.
- Per-station ridership-derived heatmap (would need a different dataset; deferred).
- Build-time automation of the preprocessors (deferred until the manual run cadence becomes annoying).
- Dual real/simulated mode toggle (rejected as YAGNI).
- Live telemetry — none exists publicly for Malaysian rail.

## Architecture

Same pattern as the existing project: Python preprocessors write JSON files into `kj-tracker/src/`; the React app imports them synchronously at module load. No runtime API calls, no build hooks.

```
data.gov.my (parquet) ─┐
                       ├─→ generate_real_od.py  ─→ kj-tracker/src/od_flow_data.json    ─┐
kj-tracker/src/        │                                                                  │
   all_stations.json ──┘                                                                  │
                                                                                          ├─→ App.tsx
rapid-rail-kl-static/  ┐                                                                  │
   frequencies.txt    ─┤                                                                  │
   trips.txt          ─┤                                                                  │
   stop_times.txt     ─┤                                                                  │
   stops.txt          ─┴─→ generate_real_tph.py ─→ kj-tracker/src/network_stats.json   ─┘
```

**Files added:** `generate_real_od.py`, `generate_real_tph.py` at repo root.
**Files deleted:** `generate_od_data.py`, `generate_realistic_stats.py`.
**Files modified:** `kj-tracker/src/App.tsx` (OD shape changes only), `kj-tracker/src/od_flow_data.json` (regenerated), `kj-tracker/src/network_stats.json` (regenerated).

A `data/` directory is added at repo root to cache the downloaded parquet (`data/od_rail_kv.parquet`). This directory is added to a new `.gitignore` at repo root.

## Components

### `generate_real_od.py`

1. Download `https://storage.data.gov.my/transportation/od_rail_kv.parquet` to `data/od_rail_kv.parquet` if not already cached. Re-fetch can be forced via `--refresh` flag.
2. Inspect schema once via `df.head()` and `df.columns` and adapt column references. Expected columns (subject to verification at implementation time): `date`, `origin`, `destination`, and a ridership count column.
3. Filter rows: `date ∈ [2026-03-01, 2026-03-31]` AND `destination ∈ {KJ10, KJ14, KJ15, KJ16, KJ17, KJ18, KJ19}` (the seven CBD hubs that already exist in `App.tsx`).
4. If March 2026 yields zero rows, walk backwards one month at a time until a complete month (≥28 days of data) is found. Print `[INFO] Using <YYYY-MM> instead of March 2026`.
5. Build a station-id lookup mapping the parquet's origin convention to our `KJ15`-style canonical IDs from `all_stations.json`. Try direct match first, fall back to fuzzy name match (case-insensitive, whitespace-normalized) for any unmatched entries. Emit one summary `[WARN] Skipped N OD rows for stations outside KJ/AG/PH (likely MRT/Monorail/KTM)` at the end.
6. Aggregate by `(hub, date, origin)` → sum of ridership.
7. Write `kj-tracker/src/od_flow_data.json` in this shape:

```json
{
  "KJ15": {
    "hub_name": "KL Sentral",
    "dates": {
      "2026-03-01": {
        "total_arrivals": 31204,
        "origins": [
          {"station_id": "KJ20", "station_name": "Taman Jaya", "lat": 3.106, "lon": 101.638, "volume": 1834}
        ]
      },
      "2026-03-02": { "...": "..." }
    }
  }
}
```

Hubs with no rows on a given date emit `{"total_arrivals": 0, "origins": []}` — dates are not omitted, the slider needs continuous coverage.

### `generate_real_tph.py`

1. Read `rapid-rail-kl-static/{trips.txt, frequencies.txt, stop_times.txt, stops.txt}` with pandas.
2. For each trip in `trips.txt`, look up its `frequencies.txt` rows (`start_time`, `end_time`, `headway_secs`). A single `trip_id` typically appears in multiple frequency rows — separate AM peak, off-peak, PM peak windows — so expand each row independently and union the resulting departure list per trip.
3. For each stop in `stop_times.txt` for that trip, count the number of departures that fall in each hour bucket (0..23). Sum across both directions of the line.
4. Map GTFS `stop_id` to our canonical `KJ15`-style IDs via `stops.txt` (`stop_name` → `all_stations.json` name match).
5. Write `kj-tracker/src/network_stats.json` with the existing shape:

```json
[
  {"time": "00:00", "stations": {"KJ1": 0, "AG1": 0}},
  {"time": "07:00", "stations": {"KJ1": 24, "AG1": 18}}
]
```

Shape preserved means no React changes for the network heatmap. Stations with no scheduled service in an hour get `tph: 0`, which the existing renderer treats as "offline."

### React changes (`App.tsx`)

The OD JSON shape changed; everything else is cosmetic.

- Compute available dates per hub at sidebar render time: `Object.keys(odFlowData[hubId].dates).sort()`.
- Slider min becomes `0`, max becomes `dates.length - 1`. Default `uiDay` becomes the index of the most recent date.
- Replace `getFormattedDate(uiDay)` (which constructs `new Date(2026, 3, uiDay)`) with a function that reads `dates[uiDay]` directly and formats the resulting ISO date string.
- Delete `getDailyVolumeFactor` and all references. Replace `Math.round(data.total_arrivals * volumeFactor)` and `Math.round(org.volume * volumeFactor)` with the date-keyed values from the JSON.
- Sidebar header collapses two stat blocks ("Recorded Base Daily Arrivals" + "Arrivals on [date]") into one: "Arrivals on [date]: N pax".
- Add small attribution under the sidebar header: `Source: data.gov.my (od_rail_kv)` linking to the dataset page.
- Slider labels update from `Apr 1 / Apr 15 / Apr 28` to `dates[0] / dates[middle] / dates[last]` formatted as e.g. `Mar 1 / Mar 16 / Mar 31`.
- Sidebar handles "no data for this date": if `data.dates[selectedDate].total_arrivals === 0`, show "No recorded arrivals on this date" instead of `0 pax`.

`TrainCanvas.tsx` unchanged. Network tab unchanged in React (only the JSON it reads changes).

## Data flow and key joins

### Station ID alignment (highest implementation risk)

Three ID conventions in play:

| Source | Convention | Example |
|---|---|---|
| `all_stations.json` | Prasarana line-prefixed | `KJ15`, `AG3` |
| GTFS `stops.txt` | Opaque numeric `stop_id` | `12345` |
| `od_rail_kv.parquet` | Unknown — verify at implementation time | possibly station name, possibly `SBK01`-style |

Each preprocessor builds its own lookup table mapping its source's IDs to our canonical `KJ15`-style IDs. Strategy:
1. Direct match on ID format if compatible.
2. Fall back to case-insensitive, whitespace-normalized name match against `all_stations.json` `name` field.
3. Print unmatched entries (count + first 10 examples) at end of run, so we can fix the lookup.

### Date filter

Filter on the parquet's `date` column to `[2026-03-01, 2026-03-31]`. If zero rows, walk backwards one calendar month at a time, accept the first month with ≥28 days of data. Always print the actual month used.

### React date slider mapping

Sorted date list lives in component state, derived per-hub from `odFlowData[selectedHub].dates`. When the user changes hub, the slider's max may change (different hubs may have slightly different date coverage). Default value: most recent date.

## Error handling

**Preprocessors:**

- Parquet fetch fails (network down, URL changed) → exit non-zero with clear message. No silent fallback to synthetic.
- March 2026 absent → walk back to most recent complete month, log which month was used. Not an error.
- Origin station not in `all_stations.json` → skip row, accumulate count, print one summary warning at end.
- Hub has zero arrivals on a given date → emit `{"total_arrivals": 0, "origins": []}`.
- GTFS stop not matched → station's TPH stays 0 across all hours (existing "offline" rendering).

**React:**

- Selected date has zero arrivals → sidebar shows "No recorded arrivals on this date" instead of `0 pax`.
- Hub not in OD data → existing fallback covers this (`if (!odFlowData[selectedStation]) return null`).

**Explicitly not added:**

- No try/catch on JSON imports — malformed JSON should fail the build loudly.
- No retry logic in the preprocessor.
- No graceful degradation for missing coordinates — bail loudly so source data gets fixed.

## Verification

No test runner exists. Verification is split into preprocessor self-checks (assert+exit-nonzero) and a manual UI checklist.

**Preprocessor self-checks (in-script):**

- OD: total origins emitted ≥ 1000 across all hubs/dates.
- OD: every CBD hub has at least one date with non-zero arrivals.
- TPH: peak-hour KJ stations land in `[20, 50]` TPH.
- TPH: total daily train-trips on the KJ line lands in `[800, 2000]` (RapidKL publishes ~1,400/day).

These guards catch the silent-bad-join failure mode that motivated this whole effort.

**Manual UI checklist (after `npm run dev`):**

- Network tab: scrub through the day; peak hours light up red around 7-8AM and 5-6PM emergently (we deleted the hardcoded peak logic).
- CBD tab: select KLCC, scrub the date slider; weekends show lower numbers without us hand-coding it.
- CBD tab: top origins per hub are geographically plausible (KLCC's biggest origin should not be Putra Heights).
- `npm run build` passes; bundle stays under 1 MB.
- `npm run lint` passes.

## Open questions deferred to implementation

- Exact column names in the parquet — verify with `df.head()` once at the start of implementation.
- Exact ID format for origin/destination in the parquet — drives the lookup table strategy.
- Whether `frequencies.txt` covers all hours of the day or only specific time windows — affects how off-peak TPH is computed.

These are verifications, not decisions. They don't change the design.
