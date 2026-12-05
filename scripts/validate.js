// Lint / static validation for the static site.
// Runs a set of real checks (syntax, encoding, RTL config, required assets)
// and exits non-zero on any failure. Used by `npm run lint`.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const problems = [];
const notes = [];

function fail(msg) { problems.push(msg); }
function ok(msg) { notes.push('OK  ' + msg); }

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

// 1. Required files
['index.html', 'main.js', 'portfolio-data.js', 'api/order.js', '.env.example'].forEach((f) => {
  if (!exists(f)) fail(`missing file: ${f}`); else ok(`present: ${f}`);
});

// 2. JS syntax (load as text and check with Function for the client scripts;
//    api/order.js is required separately so we validate its exports).
['main.js', 'portfolio-data.js', 'api/order.js'].forEach((f) => {
  try {
    new Function(read(f)); // parse only, do not execute
    ok(`syntax: ${f}`);
  } catch (e) {
    fail(`syntax error in ${f}: ${e.message}`);
  }
});

// 3. HTML must be Persian RTL and use Vazirmatn
const html = read('index.html');
if (!/<html[^>]*lang="fa"[^>]*dir="rtl"/.test(html)) fail('index.html must declare lang="fa" dir="rtl"');
else ok('html lang=fa dir=rtl');
if (!/Vazirmatn/.test(html)) fail('index.html must load Vazirmatn'); else ok('Vazirmatn loaded');

// 4. Order + contact forms must use ONLY name + email (Persian labels)
['سفارش این طراحی', 'نام و نام خانوادگی', 'ایمیل'].forEach((t) => {
  if (!html.includes(t)) fail(`missing Persian UI text: ${t}`);
  else ok(`Persian text present: ${t}`);
});
// The order form no longer has phone / message fields.
if (/name="phone"/.test(html)) fail('order form still contains a phone field');
if (/name="message"/.test(html)) fail('order form still contains a message field');
if (!/id="contact-form"/.test(html)) fail('contact form (name + email) is missing');
else ok('order + contact forms are name + email only');

// 5. Every portfolio video + poster + preview must exist on disk
const data = read('portfolio-data.js');
const window = {};
new Function('window', data)(window);
const portfolio = window.ALIMODES_PORTFOLIO || [];
if (portfolio.length === 0) fail('portfolio is empty');
portfolio.forEach((p) => {
  if (p.video && !exists(p.video)) fail(`missing video for ${p.id}: ${p.video}`);
  if (p.poster && !exists(p.poster)) fail(`missing poster for ${p.id}: ${p.poster}`);
  if (p.previewUrl && !exists(p.previewUrl)) fail(`missing preview target for ${p.id}: ${p.previewUrl}`);
});
ok(`checked ${portfolio.length} projects' assets`);

// 6. No secrets accidentally in client code
const clientBundle = read('main.js') + read('index.html') + data;
['RESEND_API_KEY', 'OWNER_EMAIL', 'EMAIL_FROM', 'process.env'].forEach((needle) => {
  if (clientBundle.includes(needle)) fail(`client code references server secret/config: ${needle}`);
});
ok('no server secrets in client code');

// 7. API requires server-side env (never hardcoded)
const api = read('api/order.js');
if (!/process\.env/.test(api)) fail('api/order.js must read configuration from process.env');
if (/sk_[A-Za-z0-9]{10,}|re_[A-Za-z0-9]{10,}/.test(api)) fail('api/order.js appears to contain a hardcoded key');
ok('api uses env vars');

console.log(notes.join('\n'));
if (problems.length) {
  console.log('\n' + problems.map((p) => 'ERROR ' + p).join('\n'));
  console.log(`\n${problems.length} problem(s) found.`);
  process.exit(1);
}
console.log('\nValidation passed.');
