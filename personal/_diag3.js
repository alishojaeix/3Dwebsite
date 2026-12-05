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
  else if (d.length < 65536) { h = Buffer.alloc(8); h[0] = 0x81; h[1] = 0x80 | 126; h.writeUInt16BE(d.length, 2); m.copy(h, 4); }
  else { h = Buffer.alloc(14); h[0] = 0x81; h[1] = 0x80 | 127; h.writeBigUInt64BE(BigInt(d.length), 2); m.copy(h, 10); }
  const b = Buffer.alloc(d.length); for (let i = 0; i < d.length; i++) b[i] = d[i] ^ m[i % 4]; return Buffer.concat([h, b]); }
function drain() { while (buf.length >= 2) { let len = buf[1] & 0x7f, off = 2;
  if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
  if (buf[1] & 0x80) off += 4; if (buf.length < off + len) return;
  const p = buf.slice(off, off + len).toString('utf8'); buf = buf.slice(off + len);
  let msg; try { msg = JSON.parse(p); } catch (e) { continue; }
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } } }
sock.on('data', c => { if (!upgraded) { const k = c.toString('latin1').indexOf('\r\n\r\n'); if (k > -1) { upgraded = true; buf = c.slice(k + 4); drain(); } return; }
  buf = Buffer.concat([buf, c]); drain(); });
function send(method, params) { return new Promise(res => { const mid = ++id; waiting.set(mid, res);
  sock.write(frame(JSON.stringify({ id: mid, method, params: params || {} })));
  setTimeout(() => { if (waiting.has(mid)) { waiting.delete(mid); res({ timeout: true }); } }, 40000); }); }
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.timeout) return { __timeout: true };
  if (r.result && r.result.exceptionDetails) return { __err: r.result.exceptionDetails.text };
  return r.result && r.result.result ? r.result.result.value : null; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = 'C:\\Users\\lenovo\\Desktop\\personal\\_diag2.log';

(async () => {
  const out = [];
  try {
    await sleep(300);
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    await sleep(4300);

    const pre = await ev(`(() => {
      const c = document.getElementById('liquidCanvas');
      const w = document.getElementById('liquid');
      const l = document.getElementById('loader');
      const r = w.getBoundingClientRect();
      const cs = getComputedStyle(c);
      return { cw: c.width, ch: c.height, top: Math.round(r.top), h: Math.round(r.height),
        loader: !!l, display: cs.display, ready: !document.documentElement.classList.contains('locked'),
        vh: innerHeight, y: Math.round(scrollY) };
    })()`);
    out.push('PRE: ' + JSON.stringify(pre));

    for (let i = 0; i < 10; i++) {
      await ev('window.dispatchEvent(new PointerEvent("pointermove", { clientX: ' + (200 + i * 90) + ', clientY: ' + (300 + (i % 3) * 40) + ', pointerType: "mouse", bubbles: true }))');
      await sleep(60);
      const a = await ev(`(() => { const c = document.getElementById('liquidCanvas'); const g = c.getContext('2d');
        const d = g.getImageData(0, 0, c.width, c.height).data; let p = 0, t = 0;
        for (let k = 3; k < d.length; k += 4 * 60) { t++; if (d[k] > 6) p++; }
        return +((p / t) * 100).toFixed(2); })()`);
      out.push('  move' + i + ' -> ' + a + '%');
    }
  } catch (e) {
    out.push('ERR ' + e.message);
  }
  fs.writeFileSync(OUT, out.join('\n'), 'utf8');
  sock.end();
  setTimeout(() => process.exit(0), 100);
})();
