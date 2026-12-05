const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');
const orig = s;

// ---------- 1. Hero image: local asset ----------
const HERO_ASSET = 'assets/hero-portrait.png';
s = s.replace(
  'src="https://api.getlayers.ai/storage/v1/object/public/public/assets/lumora-e8b711fc68/hero/after.jpg"',
  'src="' + HERO_ASSET + '"'
);
s = s.replace(/ crossorigin="anonymous" fetchpriority/, ' fetchpriority');
s = s.replace(/ crossorigin="anonymous" decoding/, ' decoding');

// ---------- 2. config: single local image for base + trail ----------
s = s.replace(
  /const ASSET_BASE = [^\n]*\n/,
  "const HERO_SRC = 'assets/hero-portrait.png';   // original personal portrait (single asset)\n"
);
s = s.replace(
  /const BASE_SRC = [^\n]*\n/,
  'const BASE_SRC = HERO_SRC;   // always-visible base layer\n'
);
s = s.replace(
  /const TRAIL_SRC = [^\n]*\n/,
  'const TRAIL_SRC = HERO_SRC;  // brush-revealed layer (same source)\n'
);

// ---------- 3. .hl scope fix ----------
s = s.replace('.word.hl, .hl{ color:#8d8d8d }', '.word.hl, .hl{ color:#8d8d8d }\n.word.hl{ opacity:0 }\n.word.hl.in{ opacity:1 }');

fs.writeFileSync(P, s, 'utf8');
console.log('changed:', s !== orig);
console.log('has ASSET_BASE ref:', /ASSET_BASE/.test(s));
console.log('hero src occurrences:', (s.match(/assets\/hero-portrait\.png/g) || []).length);
