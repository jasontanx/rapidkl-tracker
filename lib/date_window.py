from datetime import date
import pandas as pd


def find_complete_month(df: pd.DataFrame, target: date, min_days: int = 28, max_walk_back: int = 24) -> str:
    """Return YYYY-MM of first month ≤ target with ≥min_days unique dates in df['date']."""
    counts = df.groupby(df["date"].dt.to_period("M")).agg({"date": "nunique"})
    candidate = pd.Period(year=target.year, month=target.month, freq="M")
    for _ in range(max_walk_back):
        if candidate in counts.index and counts.loc[candidate, "date"] >= min_days:
            return str(candidate)
        candidate = candidate - 1
    raise ValueError(f"No complete month with ≥{min_days} days found within {max_walk_back} months of {target}")
