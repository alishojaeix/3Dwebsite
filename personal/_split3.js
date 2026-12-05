const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json';
const h = JSON.parse(fs.readFileSync(P, 'utf8'));
const i = h.blocks.findIndex(x => x.id === 'css-hero3');
const c = h.blocks[i].css;
const a = c.indexOf('/* ===== About ===== */');
const b = c.indexOf('/* ===== Portfolio ===== */');
console.log('hero3 len', c.length, 'about', a, 'portfolio', b);
if (a > -1) {
  const mid = b > a ? c.slice(a, b) : c.slice(a);
  h.blocks[i].css = b > a ? c.slice(0, a) : c;
  h.blocks.splice(i + 1, 0, { id: 'css-mid', css: mid });
}
fs.writeFileSync(P, JSON.stringify(h, null, 1), 'utf8');
console.log('order:', h.blocks.map(x => x.id + ':' + x.css.length).join(' | '));
