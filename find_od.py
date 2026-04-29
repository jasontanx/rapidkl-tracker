import requests

url = "https://openapi.data.gov.my/data-catalogue"
response = requests.get(url)
catalog = response.json()

for item in catalog:
    if 'od' in item['id'].lower() or 'origin' in item['id'].lower():
        print(f"{item['id']} : {item.get('data_as_of', '')}")
