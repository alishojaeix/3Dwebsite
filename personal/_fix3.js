const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');
const before = s.length;

// 1) restore the lost hero rating/cta CSS and drop the empty duplicate hero3 block
s = s.replace(
  /\.rating\{ display:flex; align-items:center; gap:\.75rem \}\s*\n<style id="css-hero3">\s*<\/style>\s*\n<style id="css-hero3">/,
  '.rating{ display:flex; align-items:center; gap:.75rem }\n' +
  '.rating .stars{ display:inline-flex; gap:.125rem; color:var(--accent); font-size:1rem }\n' +
  '.rating .txt{ font-size:.875rem; font-weight:500; color:rgba(17,17,17,.7) }\n' +
  '.cta-row{ display:flex; flex-wrap:wrap; gap:.75rem }\n' +
  '</style>\n<style id="css-hero3">'
);

// 2) fix duplicated css-mid id -> second one carries the createband/tile rules
const parts = s.split('<style id="css-mid">');
if (parts.length === 3) {
  s = parts[0] + '<style id="css-mid">' + parts[1] + '<style id="css-band">' + parts[2];
  console.log('renamed second css-mid -> css-band');
}

// 3) make css-hero3's closing tag correct if missing
fs.writeFileSync(P, s, 'utf8');

const openTags = (s.match(/<style[\s>]/g) || []).length;
const closeTags = (s.match(/<\/style>/g) || []).length;
console.log('before', before, 'after', s.length);
console.log('<style>', openTags, '</style>', closeTags);
const ids = [...s.matchAll(/<style id="([^"]+)"/g)].map(m => m[1]);
console.log('ids', ids.join(','));
console.log('dupes', ids.filter((v, i) => ids.indexOf(v) !== i));
