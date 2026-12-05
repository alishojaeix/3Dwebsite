// Production "build" for the static site.
// There is no bundler, so the build step verifies every referenced asset is
// present, checks the API function is loadable, and writes a build manifest
// into dist/ (which Vercel also accepts as the output directory if desired).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function rel(p) { return path.join(ROOT, p); }
function exists(p) { return fs.existsSync(rel(p)); }

// Validate the API function exports a handler.
const handler = require(rel('api/order.js'));
if (typeof handler !== 'function') {
  console.error('ERROR: api/order.js does not export a handler function');
  process.exit(1);
}

// Validate HTML references.
const html = fs.readFileSync(rel('index.html'), 'utf8');
const refs = [];
const attrRe = /(?:src|href)="([^"]+)"/g;
let m;
while ((m = attrRe.exec(html))) {
  const url = m[1];
  if (/^(https?:|#|mailto:|data:)/.test(url)) continue;
  refs.push(url);
}
// Also cover data-driven assets.
const window = {};
new Function('window', fs.readFileSync(rel('portfolio-data.js'), 'utf8'))(window);
(window.ALIMODES_PORTFOLIO || []).forEach((p) => {
  if (p.video) refs.push(p.video);
  if (p.poster) refs.push(p.poster);
  if (p.previewUrl) refs.push(p.previewUrl);
});

const missing = refs.filter((r) => !exists(r));
if (missing.length) {
  console.error('ERROR: missing referenced assets:\n' + missing.join('\n'));
  process.exit(1);
}

// Write a small manifest into dist/ for deployment transparency.
fs.mkdirSync(DIST, { recursive: true });
const manifest = {
  builtAt: new Date().toISOString(),
  node: process.version,
  projects: (window.ALIMODES_PORTFOLIO || []).map((p) => ({ id: p.id, title: p.title, previewUrl: p.previewUrl || null })),
  checkedAssets: refs.length,
};
fs.writeFileSync(path.join(DIST, 'build-manifest.json'), JSON.stringify(manifest, null, 2));

// Mirror a note that dist/ is only a manifest; the site root is the deploy root.
console.log(`Build OK — ${refs.length} assets verified, ${manifest.projects.length} projects.`);
console.log('Manifest: dist/build-manifest.json');
