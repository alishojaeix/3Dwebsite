const fs = require('fs');
const crypto = require('crypto');
const net = require('net');
const WS = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_ws.txt', 'utf8').trim();
const u = new URL(WS);
const sock = net.connect({ host: u.hostname, port: u.port });
let buf = Buffer.alloc(0), upgraded = false, id = 0;
const waiting = new Map();
sock.on('connect', () => sock.write('GET ' + u.pathname + u.search + ' HTTP/1.1\r\nHost: ' + u.host + '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
function frame(p) { const d = Buffer.from(p, 'utf8'), m = crypto.randomBytes(4); let h;
  if (d.length < 126) { h = Buffer.alloc(6); h[0] = 0x81; h[1] = 0x80 | d.length; m.copy(h, 2); }
  else { h = Buffer.alloc(8); h[0] = 0x81; h[1] = 0x80 | 126; h.writeUInt16BE(d.length, 2); m.copy(h, 4); }
  const b = Buffer.alloc(d.length); for (let i = 0; i < d.length; i++) b[i] = d[i] ^ m[i % 4]; return Buffer.concat([h, b]); }
function drain() { while (buf.length >= 2) { let len = buf[1] & 0x7f, off = 2;
  if (len === 126) { len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { len = Number(buf.readBigUInt64BE(2)); off = 10; }
  if (buf[1] & 0x80) off += 4; if (buf.length < off + len) return;
  const p = buf.slice(off, off + len).toString('utf8'); buf = buf.slice(off + len);
  let msg; try { msg = JSON.parse(p); } catch (e) { continue; }
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } } }
sock.on('data', c => { if (!upgraded) { const k = c.toString('latin1').indexOf('\r\n\r\n'); if (k > -1) { upgraded = true; buf = c.slice(k + 4); drain(); } return; }
  buf = Buffer.concat([buf, c]); drain(); });
function send(method, params) { return new Promise(res => { const mid = ++id; waiting.set(mid, res);
  sock.write(frame(JSON.stringify({ id: mid, method, params: params || {} })));
  setTimeout(() => { if (waiting.has(mid)) { waiting.delete(mid); res({ timeout: true }); } }, 30000); }); }
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.timeout) return { __timeout: true };
  if (r.result && r.result.exceptionDetails) return { __err: r.result.exceptionDetails.text };
  return r.result && r.result.result ? r.result.result.value : null; }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await sleep(300);
  await send('Runtime.enable');
  const info = await ev(`(() => {
    const h2 = document.querySelector('.about-h2');
    const wordsRaw = document.querySelectorAll('[data-words]');
    return {
      dataWordsCount: wordsRaw.length,
      h2attrs: h2 ? h2.outerHTML.slice(0, 260) : null,
      wordCount: document.querySelectorAll('.word').length,
      inCls: h2 ? h2.className : null,
      h2pos: (() => { const r = h2.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })()
    };
  })()`);
  console.log('STATE:', JSON.stringify(info, null, 1));

  await ev(`window.scrollTo(0, 0)`);
  await sleep(900);
  const disp = await ev(`(() => {
    const w = document.getElementById('liquid');
    const c = document.getElementById('liquidCanvas');
    const cs = getComputedStyle(c);
    const r = w.getBoundingClientRect();
    return { display: cs.display, opacity: cs.opacity, wRect: [r.top, r.bottom, r.height],
      vh: window.innerHeight, canvasClients: [c.clientWidth, c.clientHeight],
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      coverX: 0 };
  })()`);
  console.log('LIQUID:', JSON.stringify(disp));

  await ev(`window.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 300, pointerType: 'mouse', bubbles: true }))`);
  await sleep(80);
  const px = await ev(`(() => {
    const c = document.getElementById('liquidCanvas');
    const g = c.getContext('2d');
    const d = g.getImageData(360, 260, 80, 80).data;
    let maxA = 0, sum = 0, n = 0;
    for (let i = 3; i < d.length; i += 4) { if (d[i] > maxA) maxA = d[i]; sum += d[i]; n++; }
    return { maxA, avgA: +(sum / n).toFixed(1), cw: c.width, ch: c.height, dpr: devicePixelRatio };
  })()`);
  console.log('PIXEL PROBE:', JSON.stringify(px));

  const samplers = await ev(`(() => {
    let n = 0, sum = 0, max = 0;
    for (const el of document.querySelectorAll('img, canvas')) {
      const r = el.getBoundingClientRect();
      if (r.width > 200) { n++; sum += r.width; max = Math.max(max, r.width); }
    }
    return { bigImgs: n, maxW: Math.round(max) };
  })()`);
  console.log('DOM IMGS:', JSON.stringify(samplers));
  sock.end();
})();
