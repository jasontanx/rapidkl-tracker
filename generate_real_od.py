"""Fetch rapidrail_2026_daily.parquet from data.gov.my, filter to most recent complete
month (target: March 2026), aggregate per CBD hub, write kj-tracker/src/od_flow_data.json.
"""
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

import pandas as pd
import requests

from lib.station_lookup import build_lookup
from lib.date_window import find_complete_month
from lib.od_aggregator import aggregate_od

PARQUET_URL = "https://storage.data.gov.my/transportation/rail/rapidrail_2026_daily.parquet"
PARQUET_CACHE = Path("data/rapidrail_2026_daily.parquet")
STATIONS_PATH = Path("kj-tracker/src/all_stations.json")
OUTPUT_PATH = Path("kj-tracker/src/od_flow_data.json")
HUBS = ["KJ10", "KJ14", "KJ15", "KJ16", "KJ17", "KJ18", "KJ19"]
TARGET_MONTH = date(2026, 3, 1)
STATION_RE = re.compile(r"^([A-Z]+)(\d+)$")


def fetch_parquet(refresh: bool) -> Path:
    PARQUET_CACHE.parent.mkdir(parents=True, exist_ok=True)
    if refresh or not PARQUET_CACHE.exists():
        print(f"[INFO] Downloading {PARQUET_URL}")
        r = requests.get(PARQUET_URL, timeout=60)
        r.raise_for_status()
        PARQUET_CACHE.write_bytes(r.content)
    return PARQUET_CACHE


def parse_station_id(s):
    """Convert 'AG01: Sentul Timur' -> 'AG1'. Returns None for malformed/sentinel rows."""
    if not isinstance(s, str) or ":" not in s:
        return None
    prefix = s.split(":", 1)[0].strip()
    m = STATION_RE.match(prefix)
    if not m:
        return None
    line, num = m.group(1), int(m.group(2))
    return f"{line}{num}"


def load_stations() -> list[dict]:
    return json.loads(STATIONS_PATH.read_text())


def run_self_checks(result: dict) -> None:
    total_origins = sum(
        len(day["origins"])
        for hub_id, hub in result.items()
        if hub_id != "_meta"
        for day in hub["dates"].values()
    )
    if total_origins < 1000:
        sys.exit(f"[FAIL] Only {total_origins} origin entries emitted (expected >= 1000)")
    for hub_id, hub in result.items():
        if hub_id == "_meta":
            continue
        nonzero = [d for d, day in hub["dates"].items() if day["total_arrivals"] > 0]
        if not nonzero:
            sys.exit(f"[FAIL] Hub {hub_id} has zero arrivals on every date")
    print(f"[OK] {total_origins} origin entries across {len(result) - 1} hubs")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true", help="force re-download of parquet")
    args = ap.parse_args()

    parquet_path = fetch_parquet(args.refresh)
    df = pd.read_parquet(parquet_path)
    print(f"[INFO] Loaded {len(df):,} rows. Columns: {list(df.columns)}")

    # Convert "AG01: Sentul Timur" -> "AG1" so canonicalize() can match against all_stations.json.
    # Drops sentinel rows like "A0: All Stations" (parses to "A0" but won't be in any hub list).
    df = df.copy()
    df["origin"] = df["origin"].apply(parse_station_id)
    df["destination"] = df["destination"].apply(parse_station_id)
    before = len(df)
    df = df.dropna(subset=["origin", "destination"])
    print(f"[INFO] Dropped {before - len(df):,} rows with unparseable station strings")

    df["date"] = pd.to_datetime(df["date"])
    chosen_month = find_complete_month(df, target=TARGET_MONTH, min_days=28)
    print(f"[INFO] Using month {chosen_month}")

    period = pd.Period(chosen_month, freq="M")
    month_df = df[df["date"].dt.to_period("M") == period]

    stations = load_stations()
    lookup = build_lookup(stations)
    result = aggregate_od(month_df, hubs=HUBS, lookup=lookup, max_origins_per_day=20)
    print(f"[INFO] Dropped {result['_meta']['dropped_unknown_origins']:,} rows for unknown origins (likely MRT/Monorail/KTM)")

    run_self_checks(result)

    OUTPUT_PATH.write_text(json.dumps(result, indent=2))
    print(f"[OK] Wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
