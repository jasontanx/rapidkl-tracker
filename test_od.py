import pandas as pd
url = "https://storage.data.gov.my/transportation/od_rail_kv.parquet"
df = pd.read_parquet(url)
print(df.head())
print(df.columns)
print(df['date'].max())
