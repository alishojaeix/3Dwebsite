const http = require('http');
const fs = require('fs');
const net = require('net');
const crypto = require('crypto');

const P = 'C:\\Users\\lenovo\\Desktop\\personal\\';

function getJSON(path) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: 9333, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

(async () => {
  const tabs = await getJSON('/json');
  const page = tabs.filter(t => t.type === 'page')[0];
  console.log('URL', page.url);
  fs.writeFileSync(P + '_ws.txt', page.webSocketDebuggerUrl, 'utf8');
  console.log('WS', page.webSocketDebuggerUrl);
})().catch(e => console.error('ERR', e.message));
