const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json';
const h = JSON.parse(fs.readFileSync(P, 'utf8'));
const w = h.blocks.find(b => b.id === 'css-works');
const a = w.css.indexOf('/* ===== About ===== */');
const b = w.css.indexOf('/* ===== Portfolio ===== */');
console.log('about idx', a, 'portfolio idx', b);
if (a > -1 && b > a) {
  const mid = w.css.slice(a, b);
  w.css = w.css.slice(b);
  const i = h.blocks.findIndex(x => x.id === 'css-works');
  h.blocks.splice(i, 0, { id: 'css-mid', css: mid.replace(/<\/style>\s*$/, '') });
}
fs.writeFileSync(P, JSON.stringify(h, null, 1), 'utf8');
console.log('order:', h.blocks.map(x => x.id + ':' + x.css.length).join(' | '));
