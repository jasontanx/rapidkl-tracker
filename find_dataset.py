import requests

url = "https://openapi.data.gov.my/data-catalogue"
response = requests.get(url)
catalog = response.json()

for item in catalog:
    if 'rapid' in item['id'].lower() or 'prasarana' in item['id'].lower() or 'ridership' in item['id'].lower():
        print(f"{item['id']} : {item.get('data_url', 'No URL')}")
