from lib.station_lookup import build_lookup, canonicalize


STATIONS = [
    {"id": "KJ15", "name": "KL Sentral", "lat": 3.13, "lon": 101.69, "line": "KJ"},
    {"id": "KJ10", "name": "KLCC", "lat": 3.16, "lon": 101.71, "line": "KJ"},
    {"id": "AG3", "name": "Sentul Timur", "lat": 3.20, "lon": 101.69, "line": "AG"},
]


def test_direct_id_match():
    lookup = build_lookup(STATIONS)
    assert canonicalize("KJ15", lookup) == "KJ15"


def test_name_match_case_insensitive():
    lookup = build_lookup(STATIONS)
    assert canonicalize("kl sentral", lookup) == "KJ15"


def test_name_match_whitespace_normalized():
    lookup = build_lookup(STATIONS)
    assert canonicalize("  KL   Sentral  ", lookup) == "KJ15"


def test_no_match_returns_none():
    lookup = build_lookup(STATIONS)
    assert canonicalize("Pasar Bukit Bintang", lookup) is None


def test_lookup_returns_full_station_record():
    lookup = build_lookup(STATIONS)
    record = lookup.get_record("KJ15")
    assert record["name"] == "KL Sentral"
    assert record["lat"] == 3.13
