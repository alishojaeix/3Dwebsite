const fs = require('fs');
const h = JSON.parse(fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json', 'utf8'));
const all = h.blocks.map(b => b.id + ':' + b.css).join('');
for (const k of ['.about-grid', '.createband', '.socials', '.works-shell', '.stats-panel', '.srow-fill', '.footer-cta', '.navmenu-item', '.modal-wrap', '.loader-fill', '.menu-btn', '.watermark', '.hero-status']) {
  console.log(k.padEnd(16), all.includes(k));
}
