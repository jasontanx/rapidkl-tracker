"""Read GTFS frequencies from rapid-rail-kl-static/, compute scheduled trains-per-hour
per station per hour for KJ/AG/PH lines, write kj-tracker/src/network_stats.json.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import pandas as pd

from lib.tph_calculator import time_to_seconds, expand_frequency_window, departures_per_hour

GTFS_DIR = Path("rapid-rail-kl-static")
STATIONS_PATH = Path("kj-tracker/src/all_stations.json")
OUTPUT_PATH = Path("kj-tracker/src/network_stats.json")
TARGET_LINES = {"KJ", "AG", "PH"}
TARGET_SERVICE = "MonFri"  # typical weekday


def trip_departure_seconds(trip_id: str, frequencies: pd.DataFrame) -> list[int]:
    """All scheduled departure-from-origin seconds for one trip across all frequency windows.
    A trip_id may appear in multiple frequency rows (peak/off-peak/etc) — union them all."""
    rows = frequencies[frequencies["trip_id"] == trip_id]
    out: list[int] = []
    for _, row in rows.iterrows():
        out.extend(expand_frequency_window(
            start=time_to_seconds(row["start_time"]),
            end=time_to_seconds(row["end_time"]),
            headway=int(row["headway_secs"]),
        ))
    return out


def stop_offsets_for_trip(trip_id: str, stop_times: pd.DataFrame) -> list[tuple[str, int]]:
    """Return [(stop_id, seconds_from_trip_start), ...] sorted by stop_sequence."""
    rows = stop_times[stop_times["trip_id"] == trip_id].sort_values("stop_sequence")
    if rows.empty:
        return []
    base = time_to_seconds(rows.iloc[0]["arrival_time"])
    return [(str(r["stop_id"]), time_to_seconds(r["arrival_time"]) - base) for _, r in rows.iterrows()]


def count_line_trip_departures(trips: pd.DataFrame, frequencies: pd.DataFrame, line: str) -> int:
    line_trip_ids = trips[trips["route_id"] == line]["trip_id"].tolist()
    return sum(len(trip_departure_seconds(tid, frequencies)) for tid in line_trip_ids)


def run_self_checks(network_stats: list[dict], target_trips: pd.DataFrame, frequencies: pd.DataFrame) -> None:
    peak = next((h for h in network_stats if h["time"] == "08:00"), None)
    if peak is None:
        sys.exit("[FAIL] no 08:00 row in output")
    kj_peak_values = [v for k, v in peak["stations"].items() if k.startswith("KJ") and v > 0]
    if not kj_peak_values or not all(20 <= v <= 50 for v in kj_peak_values):
        sys.exit(f"[FAIL] KJ peak TPH outside [20,50]: {kj_peak_values}")
    kj_trip_count = count_line_trip_departures(target_trips, frequencies, "KJ")
    if not (200 <= kj_trip_count <= 600):
        sys.exit(f"[FAIL] KJ daily train-trip count {kj_trip_count} outside [200, 600] (expected ~354 for MonFri)")
    print(f"[OK] KJ peak TPH in [20,50]; KJ daily train-trips: {kj_trip_count}")


def main() -> None:
    trips = pd.read_csv(GTFS_DIR / "trips.txt")
    frequencies = pd.read_csv(GTFS_DIR / "frequencies.txt")
    stop_times = pd.read_csv(GTFS_DIR / "stop_times.txt")
    print(f"[INFO] Loaded GTFS: {len(trips)} trips, {len(frequencies)} freq rows, {len(stop_times)} stop-times")

    target_trips = trips[(trips["route_id"].isin(TARGET_LINES)) & (trips["service_id"] == TARGET_SERVICE)]
    print(f"[INFO] {len(target_trips)} {TARGET_SERVICE} trips on KJ/AG/PH lines")

    stations = json.loads(STATIONS_PATH.read_text())
    canonical_ids = {s["id"] for s in stations if s["line"] in TARGET_LINES}
    target_station_ids = sorted(s["id"] for s in stations if s["line"] in TARGET_LINES)
    print(f"[INFO] {len(target_station_ids)} canonical AG/KJ/PH stations")

    # station_id -> hour -> count
    station_hour: dict[str, dict[int, int]] = defaultdict(lambda: defaultdict(int))

    for _, trip in target_trips.iterrows():
        trip_id = trip["trip_id"]
        deps = trip_departure_seconds(trip_id, frequencies)
        if not deps:
            continue
        offsets = stop_offsets_for_trip(trip_id, stop_times)
        for stop_id, offset in offsets:
            if stop_id not in canonical_ids:
                continue
            stop_arrivals = [d + offset for d in deps]
            for hour, count in departures_per_hour(stop_arrivals).items():
                station_hour[stop_id][hour] += count

    network_stats: list[dict] = []
    for hour in range(24):
        row = {"time": f"{hour:02d}:00", "stations": {sid: station_hour.get(sid, {}).get(hour, 0) for sid in target_station_ids}}
        network_stats.append(row)

    run_self_checks(network_stats, target_trips, frequencies)

    OUTPUT_PATH.write_text(json.dumps(network_stats, indent=2))
    print(f"[OK] Wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
