const fs = require('fs');
const crypto = require('crypto');
const net = require('net');

const WS = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_ws.txt', 'utf8').trim();
const u = new URL(WS);
const sock = net.connect({ host: u.hostname, port: u.port });
let buf = Buffer.alloc(0), upgraded = false, id = 0;
const waiting = new Map();

sock.on('connect', () => sock.write('GET ' + u.pathname + u.search + ' HTTP/1.1\r\nHost: ' + u.host +
  '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') +
  '\r\nSec-WebSocket-Version: 13\r\n\r\n'));

function frame(p) {
  const d = Buffer.from(p, 'utf8'), m = crypto.randomBytes(4);
  let h;
  if (d.length < 126) { h = Buffer.alloc(6); h[0] = 0x81; h[1] = 0x80 | d.length; m.copy(h, 2); }
  else if (d.length < 65536) { h = Buffer.alloc(8); h[0] = 0x81; h[1] = 0x80 | 126; h.writeUInt16BE(d.length, 2); m.copy(h, 4); }
  else { h = Buffer.alloc(14); h[0] = 0x81; h[1] = 0x80 | 127; h.writeBigUInt64BE(BigInt(d.length), 2); m.copy(h, 10); }
  const b = Buffer.alloc(d.length);
  for (let i = 0; i < d.length; i++) b[i] = d[i] ^ m[i % 4];
  return Buffer.concat([h, b]);
}
function drain() {
  while (buf.length >= 2) {
    const masked = (buf[1] & 0x80) !== 0;
    let len = buf[1] & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (masked) off += 4;
    if (buf.length < off + len) return;
    const p = buf.slice(off, off + len).toString('utf8');
    buf = buf.slice(off + len);
    let msg; try { msg = JSON.parse(p); } catch (e) { continue; }
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  }
}
sock.on('data', c => {
  if (!upgraded) { const k = c.toString('latin1').indexOf('\r\n\r\n'); if (k > -1) { upgraded = true; buf = c.slice(k + 4); drain(); } return; }
  buf = Buffer.concat([buf, c]); drain();
});
sock.on('error', e => console.error('SOCK', e.message));

function send(method, params) {
  return new Promise(res => {
    const mid = ++id; waiting.set(mid, res);
    sock.write(frame(JSON.stringify({ id: mid, method, params: params || {} })));
    setTimeout(() => { if (waiting.has(mid)) { waiting.delete(mid); res({ timeout: true }); } }, 20000);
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
  await sleep(500);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.reload', { ignoreCache: true });
  await sleep(5000);

  const top = await ev(`(() => { const q=s=>document.querySelectorAll(s).length; return {
    loaderGone: !document.getElementById('loader'),
    headerIn: document.getElementById('header').classList.contains('in'),
    watermarkIn: document.getElementById('heroWatermark').classList.contains('in'),
    words:q('.word'), masks:q('.line-mask'), masksIn:q('.line-mask.in'),
    revIn:q('.rev.in'), revTotal:q('[data-rev]'),
    errs: window.__errs } })()`);
  console.log('AT TOP:', JSON.stringify(top));

  // scroll through the page so every IntersectionObserver fires
  for (let i = 1; i <= 10; i++) {
    await ev(`window.scrollTo(0, document.body.scrollHeight * ${i / 10})`);
    await sleep(450);
  }
  await sleep(1500);

  const bottom = await ev(`(() => { const q=s=>document.querySelectorAll(s).length; return {
    words:q('.word'), wordIn:q('.word.in'),
    masks:q('.line-mask'), masksIn:q('.line-mask.in'),
    revIn:q('.rev.in'), revTotal:q('[data-rev]'),
    counts: Array.from(document.querySelectorAll('[data-count]')).map(n=>n.textContent),
    errs: window.__errs } })()`);
  console.log('AFTER SCROLL:', JSON.stringify(bottom));

  // stat values should have grown
  const stats = await ev(`(() => { const el=document.querySelector('.stats-panel'); const r=el.getBoundingClientRect(); window.scrollTo(0, window.pageYOffset + r.top - 100); return 'scrolled'; })()`);
  await sleep(1200);
  const statsAfter = await ev(`JSON.stringify({ counts: Array.from(document.querySelectorAll('[data-count]')).map(n=>n.textContent), errs: window.__errs })`);
  console.log('STATS:', statsAfter);

  sock.end();
})();
