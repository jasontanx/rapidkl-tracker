from datetime import date
import pandas as pd
from lib.date_window import find_complete_month


def _df(date_strs):
    return pd.DataFrame({"date": pd.to_datetime(date_strs)})


def test_returns_target_month_when_complete():
    dates = [f"2026-03-{d:02d}" for d in range(1, 32)]
    df = _df(dates)
    assert find_complete_month(df, target=date(2026, 3, 1), min_days=28) == "2026-03"


def test_walks_back_when_target_missing():
    dates = [f"2026-02-{d:02d}" for d in range(1, 29)]
    df = _df(dates)
    assert find_complete_month(df, target=date(2026, 3, 1), min_days=28) == "2026-02"


def test_walks_back_when_target_partial():
    feb = [f"2026-02-{d:02d}" for d in range(1, 29)]
    march_partial = [f"2026-03-{d:02d}" for d in range(1, 5)]
    df = _df(feb + march_partial)
    assert find_complete_month(df, target=date(2026, 3, 1), min_days=28) == "2026-02"


def test_raises_when_no_complete_month_found():
    df = _df(["2026-03-01", "2026-03-02"])
    try:
        find_complete_month(df, target=date(2026, 3, 1), min_days=28)
    except ValueError as e:
        assert "no complete month" in str(e).lower()
        return
    raise AssertionError("expected ValueError")
