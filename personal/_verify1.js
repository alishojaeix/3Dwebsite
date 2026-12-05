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
  const d = Buffer.from(p, 'utf8'), m = crypto.randomBytes(4); let h;
  if (d.length < 126) { h = Buffer.alloc(6); h[0] = 0x81; h[1] = 0x80 | d.length; m.copy(h, 2); }
  else if (d.length < 65536) { h = Buffer.alloc(8); h[0] = 0x81; h[1] = 0x80 | 126; h.writeUInt16BE(d.length, 2); m.copy(h, 4); }
  else { h = Buffer.alloc(14); h[0] = 0x81; h[1] = 0x80 | 127; h.writeBigUInt64BE(BigInt(d.length), 2); m.copy(h, 10); }
  const b = Buffer.alloc(d.length); for (let i = 0; i < d.length; i++) b[i] = d[i] ^ m[i % 4];
  return Buffer.concat([h, b]);
}
function drain() {
  while (buf.length >= 2) {
    const masked = (buf[1] & 0x80) !== 0; let len = buf[1] & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (masked) off += 4;
    if (buf.length < off + len) return;
    const p = buf.slice(off, off + len).toString('utf8'); buf = buf.slice(off + len);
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
  return new Promise(res => { const mid = ++id; waiting.set(mid, res);
    sock.write(frame(JSON.stringify({ id: mid, method, params: params || {} })));
    setTimeout(() => { if (waiting.has(mid)) { waiting.delete(mid); res({ timeout: true }); } }, 40000); });
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.timeout) return { __timeout: true };
  if (r.result && r.result.exceptionDetails) return { __err: r.result.exceptionDetails.text };
  return r.result && r.result.result ? r.result.result.value : null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = 'C:\\Users\\lenovo\\Desktop\\personal\\_shot_';

(async () => {
  await sleep(400);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.reload', { ignoreCache: true });
  await sleep(4500);

  const base = await ev(`(() => { const i = document.getElementById('liquidBase');
    const r = i.getBoundingClientRect();
    return { complete: i.complete, nw: i.naturalWidth, nh: i.naturalHeight, src: i.currentSrc.split('/').slice(-2).join('/'), box: [Math.round(r.width), Math.round(r.height)] }; })()`);
  console.log('HERO IMAGE:', JSON.stringify(base));

  // pointer trail across the hero
  for (let i = 0; i < 18; i++) {
    await ev(`window.dispatchEvent(new PointerEvent('pointermove', { clientX: ${150 + i * 60}, clientY: ${260 + Math.sin(i / 2) * 80}, pointerType: 'mouse', bubbles: true }))`);
    await sleep(30);
  }
  await sleep(350);

  const canvas = await ev(`(() => {
    const c = document.getElementById('liquidCanvas');
    const g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let painted = 0, total = 0;
    for (let i = 3; i < d.length; i += 4 * 40) { total++; if (d[i] > 10) painted++; }
    return { w: c.width, h: c.height, paintedAlphaPct: +((painted / total) * 100).toFixed(2) };
  })()`);
  console.log('CANVAS TRAIL:', JSON.stringify(canvas));

  const hl = await ev(`(() => {
    const h2 = document.querySelector('.about-h2');
    const wrapSpan = h2 && h2.querySelector('.hl');
    const hlWords = h2 ? h2.querySelectorAll('.word.hl') : [];
    const plainWords = h2 ? h2.querySelectorAll('.word:not(.hl)') : [];
    const cs = wrapSpan ? getComputedStyle(wrapSpan) : null;
    return {
      wrapKept: !!wrapSpan,
      hlWords: hlWords.length,
      plainWords: plainWords.length,
      wrapColor: cs ? cs.color : null,
      firstHlWordColor: hlWords[0] ? getComputedStyle(hlWords[0]).color : null,
      firstPlainWordColor: plainWords[0] ? getComputedStyle(plainWords[0]).color : null,
      text: h2 ? h2.textContent.replace(/\\s+/g, ' ').trim() : null
    };
  })()`);
  console.log('.HL SCOPE:', JSON.stringify(hl));

  const errs = await ev('window.__errs || []');
  console.log('ERRORS:', JSON.stringify(errs));

  const shots = [['home', 0], ['about', 1], ['works', 2], ['services', 3], ['stats', 4], ['footer', 5]];
  for (const [name, idx] of shots) {
    await ev(`window.scrollTo(0, Math.round(document.body.scrollHeight * ${idx / 5.2}))`);
    await sleep(750);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (r.result && r.result.data) {
      fs.writeFileSync(OUT + name + '.png', Buffer.from(r.result.data, 'base64'));
      console.log('shot', name, 'ok');
    } else console.log('shot', name, 'FAILED', JSON.stringify(r).slice(0, 160));
  }
  sock.end();
})();
