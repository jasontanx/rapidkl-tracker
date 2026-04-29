const https = require('https');
const fs = require('fs');

const domains = {
  Google: 'google.com',
  Shell: 'shell.com',
  PwC: 'pwc.com',
  CIMB: 'cimb.com',
  Petronas: 'petronas.com',
  Microsoft: 'microsoft.com',
  Huawei: 'huawei.com',
  Alibaba: 'alibaba.com',
  TouchNGo: 'touchngo.com.my',
  Honeywell: 'honeywell.com',
  Samsung: 'samsung.com',
  Accenture: 'accenture.com',
  Zurich: 'zurich.com.my'
};

async function fetchLogo(domain) {
  return new Promise((resolve, reject) => {
    https.get(`https://www.google.com/s2/favicons?sz=128&domain=${domain}`, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        https.get(res.headers.location, (res2) => {
          let data = [];
          res2.on('data', chunk => data.push(chunk));
          res2.on('end', () => {
            resolve(`data:image/png;base64,${Buffer.concat(data).toString('base64')}`);
          });
        }).on('error', reject);
      } else {
        let data = [];
        res.on('data', chunk => data.push(chunk));
        res.on('end', () => {
          resolve(`data:image/png;base64,${Buffer.concat(data).toString('base64')}`);
        });
      }
    }).on('error', reject);
  });
}

async function run() {
  const result = {};
  for (const [name, domain] of Object.entries(domains)) {
    result[name] = await fetchLogo(domain);
    console.log(`Fetched ${name}`);
  }
  fs.writeFileSync('logos.json', JSON.stringify(result, null, 2));
}
run();
