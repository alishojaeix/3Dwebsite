const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const PROFILE = 'C:\\Users\\lenovo\\AppData\\Local\\Temp\\lumora-prof-' + Date.now();
const URL_ = 'file:///C:/Users/lenovo/Desktop/personal/index.html';

const args = [
  '--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader',
  '--use-gl=angle', '--use-angle=swiftshader',
  '--remote-debugging-port=' + PORT,
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--allow-file-access-from-files',
  '--window-size=1440,900',
  '--user-data-dir=' + PROFILE,
  '--no-first-run', '--no-default-browser-check',
  URL_
];

const proc = spawn(CHROME, args, { stdio: 'ignore', detached: false });

function getJSON(p, tries = 0) {
  return new Promise(resolve => {
    http.get({ host: '127.0.0.1', port: PORT, path: p }, res => {
      let d = '';
      res.on('data', c => (d += c));
      res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', () => {
      if (tries > 60) return resolve(null);
      setTimeout(() => getJSON(p, tries + 1).then(resolve), 250);
    });
  });
}

(async () => {
  let tabs = null;
  for (let i = 0; i < 60; i++) {
    tabs = await getJSON('/json');
    if (tabs && tabs.length) break;
    await new Promise(r => setTimeout(r, 250));
  }
  if (!tabs) { console.log('CHROME FAILED TO START'); proc.kill(); process.exit(1); }
  const page = tabs.find(t => t.type === 'page') || tabs[0];
  console.log('TAB', page.url);
  fs.writeFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_ws.txt', page.webSocketDebuggerUrl, 'utf8');
  fs.writeFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_pid.txt', String(proc.pid), 'utf8');
  console.log('WS', page.webSocketDebuggerUrl);
})();
