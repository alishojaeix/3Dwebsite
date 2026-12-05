const fs = require('fs');
const crypto = require('crypto');
const net = require('net');

const WS = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_ws.txt', 'utf8').trim();
const u = new URL(WS);
const sock = net.connect({ host: u.hostname, port: u.port });

let buf = Buffer.alloc(0), upgraded = false, id = 0;
const waiting = new Map();

sock.on('connect', () => {
  sock.write('GET ' + u.pathname + u.search + ' HTTP/1.1\r\nHost: ' + u.host +
    '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' +
    crypto.randomBytes(16).toString('base64') + '\r\nSec-WebSocket-Version: 13\r\n\r\n');
});

function buildFrame(payload) {
  const data = Buffer.from(payload, 'utf8');
  const mask = crypto.randomBytes(4);
  let head;
  if (data.length < 126) { head = Buffer.alloc(6); head[0] = 0x81; head[1] = 0x80 | data.length; mask.copy(head, 2); }
  else if (data.length < 65536) { head = Buffer.alloc(8); head[0] = 0x81; head[1] = 0x80 | 126; head.writeUInt16BE(data.length, 2); mask.copy(head, 4); }
  else { head = Buffer.alloc(14); head[0] = 0x81; head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(data.length), 2); mask.copy(head, 10); }
  const body = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) body[i] = data[i] ^ mask[i % 4];
  return Buffer.concat([head, body]);
}

function drain() {
  while (buf.length >= 2) {
    const masked = (buf[1] & 0x80) !== 0;
    let len = buf[1] & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (masked) off += 4;
    if (buf.length < off + len) return;
    const payload = buf.slice(off, off + len).toString('utf8');
    buf = buf.slice(off + len);
    let msg;
    try { msg = JSON.parse(payload); } catch (e) { continue; }
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  }
}

sock.on('data', chunk => {
  if (!upgraded) {
    const k = chunk.toString('latin1').indexOf('\r\n\r\n');
    if (k > -1) { upgraded = true; buf = chunk.slice(k + 4); drain(); }
    return;
  }
  buf = Buffer.concat([buf, chunk]);
  drain();
});
sock.on('error', e => console.error('SOCK', e.message));

function send(method, params) {
  return new Promise(res => {
    const mid = ++id;
    waiting.set(mid, res);
    sock.write(buildFrame(JSON.stringify({ id: mid, method, params: params || {} })));
    setTimeout(() => { if (waiting.has(mid)) { waiting.delete(mid); res({ timeout: true }); } }, 15000);
  });
}

async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.timeout) return { __timeout: true };
  if (r.result && r.result.exceptionDetails) return { __err: r.result.exceptionDetails.text };
  return r.result && r.result.result ? r.result.result.value : null;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await sleep(600);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.reload', { ignoreCache: true });
  await sleep(5000); // loader ~1.3s + exit 0.72s + reveals

  const report = await ev(`(() => {
    const q = s => document.querySelectorAll(s).length;
    const el = document.querySelector('[data-words]');
    return {
      title: document.title,
      loaderGone: !document.getElementById('loader'),
      headerIn: document.getElementById('header')?.classList.contains('in'),
      watermarkIn: document.getElementById('heroWatermark')?.classList.contains('in'),
      words: q('.word'),
      wordIn: q('.word.in'),
      masks: q('.line-mask'),
      masksIn: q('.line-mask.in'),
      revTotal: q('[data-rev]'),
      revIn: q('.rev.in'),
      works: q('.pcard'),
      services: q('.srow'),
      stats: q('.stat-num'),
      canvas: (document.getElementById('liquidCanvas')?.width || 0) + 'x' + (document.getElementById('liquidCanvas')?.height || 0),
      clock: document.querySelector('[data-clock-time]')?.textContent,
      date: document.querySelector('[data-clock-date]')?.textContent,
      hcDots: q('.hc-dot'),
      hcItems: q('.hc-item'),
      rootFont: getComputedStyle(document.documentElement).fontSize,
      locked: document.documentElement.classList.contains('locked'),
      aboutHtml: el ? el.innerHTML.slice(0, 200) : 'MISSING',
      aboutTop: el ? Math.round(el.getBoundingClientRect().top) : -1,
      errs: window.__errs || 'no-collector'
    };
  })()`);
  console.log(JSON.stringify(report, null, 1));
  sock.end();
})();
