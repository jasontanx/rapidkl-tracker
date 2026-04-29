const fs = require('fs');
const https = require('https');

const logos = [
  { key: 'google', url: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_2015_logo.svg' },
  { key: 'shell', url: 'https://upload.wikimedia.org/wikipedia/commons/e/e8/Shell_logo.svg' },
  { key: 'pwc', url: 'https://upload.wikimedia.org/wikipedia/commons/0/05/PricewaterhouseCoopers_Logo.svg' },
  { key: 'cimb', url: 'https://upload.wikimedia.org/wikipedia/commons/e/e2/CIMB_logo.svg' },
  { key: 'petronas', url: 'https://upload.wikimedia.org/wikipedia/en/e/e0/Petronas_Logo.svg' },
  { key: 'microsoft', url: 'https://upload.wikimedia.org/wikipedia/commons/9/96/Microsoft_logo_%282012%29.svg' },
  { key: 'huawei', url: 'https://upload.wikimedia.org/wikipedia/commons/0/00/Huawei_Logo.svg' },
  { key: 'alibaba', url: 'https://upload.wikimedia.org/wikipedia/en/8/80/Alibaba_Group_logo.svg' },
  { key: 'touchngo', url: 'https://upload.wikimedia.org/wikipedia/commons/1/15/Touch_%27n_Go_logo.svg' },
  { key: 'honeywell', url: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/Honeywell_logo.svg' },
  { key: 'samsung', url: 'https://upload.wikimedia.org/wikipedia/commons/2/24/Samsung_Logo.svg' },
  { key: 'accenture', url: 'https://upload.wikimedia.org/wikipedia/commons/c/cd/Accenture_2017_logo.svg' },
  { key: 'zurich', url: 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Zurich_Insurance_Group_logo.svg' }
];

async function download() {
  const result = {};
  for (const {key, url} of logos) {
    await new Promise(res => {
      https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (response) => {
        let data = '';
        response.on('data', chunk => data += chunk);
        response.on('end', () => {
          if(response.statusCode === 200) {
            result[key] = `data:image/svg+xml;base64,${Buffer.from(data).toString('base64')}`;
          }
          res();
        });
      });
    });
  }
  fs.writeFileSync('kj-tracker/src/logos_base64.json', JSON.stringify(result, null, 2));
  console.log('Logos downloaded:', Object.keys(result).length);
}
download();
