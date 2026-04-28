import pandas as pd
from lib.station_lookup import build_lookup
from lib.od_aggregator import aggregate_od


STATIONS = [
    {"id": "KJ15", "name": "KL Sentral", "lat": 3.13, "lon": 101.69, "line": "KJ"},
    {"id": "KJ20", "name": "Taman Jaya", "lat": 3.10, "lon": 101.63, "line": "KJ"},
    {"id": "KJ25", "name": "Kelana Jaya", "lat": 3.11, "lon": 101.60, "line": "KJ"},
]
HUBS = ["KJ15"]


def _df(rows):
    return pd.DataFrame(rows, columns=["date", "origin", "destination", "ridership"])


def test_aggregates_per_date_per_hub():
    df = _df([
        ("2026-03-01", "Taman Jaya", "KL Sentral", 100),
        ("2026-03-01", "Taman Jaya", "KL Sentral", 50),
        ("2026-03-01", "Kelana Jaya", "KL Sentral", 200),
        ("2026-03-02", "Taman Jaya", "KL Sentral", 80),
    ])
    df["date"] = pd.to_datetime(df["date"])
    lookup = build_lookup(STATIONS)
    result = aggregate_od(df, hubs=HUBS, lookup=lookup)
    assert result["KJ15"]["dates"]["2026-03-01"]["total_arrivals"] == 350
    assert result["KJ15"]["dates"]["2026-03-02"]["total_arrivals"] == 80


def test_origins_sorted_descending_by_volume():
    df = _df([
        ("2026-03-01", "Taman Jaya", "KL Sentral", 100),
        ("2026-03-01", "Kelana Jaya", "KL Sentral", 300),
    ])
    df["date"] = pd.to_datetime(df["date"])
    result = aggregate_od(df, hubs=HUBS, lookup=build_lookup(STATIONS))
    origins = result["KJ15"]["dates"]["2026-03-01"]["origins"]
    assert origins[0]["station_id"] == "KJ25"
    assert origins[0]["volume"] == 300
    assert origins[1]["station_id"] == "KJ20"


def test_unknown_origins_dropped_with_count():
    df = _df([
        ("2026-03-01", "Taman Jaya", "KL Sentral", 100),
        ("2026-03-01", "Some MRT Station", "KL Sentral", 999),
    ])
    df["date"] = pd.to_datetime(df["date"])
    result = aggregate_od(df, hubs=HUBS, lookup=build_lookup(STATIONS))
    origins = result["KJ15"]["dates"]["2026-03-01"]["origins"]
    assert len(origins) == 1
    assert result["_meta"]["dropped_unknown_origins"] == 1


def test_zero_arrivals_date_emits_empty_origins():
    df = _df([
        ("2026-03-01", "Taman Jaya", "KL Sentral", 100),
        ("2026-03-02", "Taman Jaya", "KL Sentral", 0),
    ])
    df["date"] = pd.to_datetime(df["date"])
    result = aggregate_od(df, hubs=HUBS, lookup=build_lookup(STATIONS))
    day2 = result["KJ15"]["dates"]["2026-03-02"]
    assert day2["total_arrivals"] == 0
    assert day2["origins"] == []
