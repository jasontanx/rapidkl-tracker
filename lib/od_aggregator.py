import pandas as pd
from lib.station_lookup import StationLookup, canonicalize

HUB_NAMES = {
    "KJ10": "KLCC",
    "KJ14": "Pasar Seni",
    "KJ15": "KL Sentral",
    "KJ16": "Bangsar",
    "KJ17": "Abdullah Hukum",
    "KJ18": "Kerinchi",
    "KJ19": "Universiti",
}


def aggregate_od(df: pd.DataFrame, hubs: list[str], lookup: StationLookup) -> dict:
    """Group OD rows into {hub_id: {hub_name, dates: {YYYY-MM-DD: {total_arrivals, origins[]}}}}.

    df columns expected: date (datetime64), origin (str), destination (str), ridership (int).
    """
    df = df.copy()
    df["origin_canonical"] = df["origin"].apply(lambda x: canonicalize(str(x), lookup))
    df["destination_canonical"] = df["destination"].apply(lambda x: canonicalize(str(x), lookup))

    dropped = int(df["origin_canonical"].isna().sum())
    df = df.dropna(subset=["origin_canonical"])
    df = df[df["destination_canonical"].isin(hubs)]
    df["date_str"] = df["date"].dt.strftime("%Y-%m-%d")

    result = {"_meta": {"dropped_unknown_origins": dropped}}

    grouped = df.groupby(["destination_canonical", "date_str", "origin_canonical"], as_index=False)["ridership"].sum()
    all_dates = sorted(df["date_str"].unique().tolist())

    for hub in hubs:
        hub_block = {"hub_name": HUB_NAMES.get(hub, hub), "dates": {}}
        hub_rows = grouped[grouped["destination_canonical"] == hub]
        for d in all_dates:
            day_rows = hub_rows[hub_rows["date_str"] == d]
            origins = []
            for _, row in day_rows.sort_values("ridership", ascending=False).iterrows():
                if row["ridership"] > 0:
                    rec = lookup.get_record(row["origin_canonical"])
                    origins.append({
                        "station_id": row["origin_canonical"],
                        "station_name": rec["name"],
                        "lat": rec["lat"],
                        "lon": rec["lon"],
                        "volume": int(row["ridership"]),
                    })
            hub_block["dates"][d] = {
                "total_arrivals": int(day_rows["ridership"].sum()),
                "origins": origins,
            }
        result[hub] = hub_block

    return result
