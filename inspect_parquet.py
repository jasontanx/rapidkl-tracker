import pandas as pd

URL = "https://storage.data.gov.my/transportation/od_rail_kv.parquet"
df = pd.read_parquet(URL)

print("COLS:", df.columns.tolist())
print()
print("DTYPES:")
print(df.dtypes)
print()
print("SAMPLE (first 3 rows):")
print(df.head(3).to_string())
print()
print("SHAPE:", df.shape)

if "date" in df.columns:
    print("DATE RANGE:", df["date"].min(), "→", df["date"].max())
