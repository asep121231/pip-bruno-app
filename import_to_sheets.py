import json
import urllib.request
import urllib.parse

# Read JSON data
with open('data/pip_bruno.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"Mengirim {len(data['students'])} siswa ke Google Sheets...")

# Prepare request
url = 'https://script.google.com/macros/s/AKfycbyt8FqI6krIAK8xoYx6fGKwAuYUPP-JDZkoRtgIYf7r4xsfHYuO3nQvA55Ijg1DQ_bMaA/exec'
params = urllib.parse.urlencode({
    'action': 'initData',
    'data': json.dumps(data)
})

full_url = f'{url}?{params}'
print('Sending request...')

try:
    req = urllib.request.Request(full_url)
    with urllib.request.urlopen(req, timeout=120) as response:
        result = json.loads(response.read().decode())
        print('Response:', result)
except Exception as e:
    print(f'Error: {e}')
