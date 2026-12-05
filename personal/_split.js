const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json';
const h = JSON.parse(fs.readFileSync(P, 'utf8'));
const hero2 = h.blocks.find(b => b.id === 'css-hero2').css;
const a = hero2.indexOf('/* PillButton */');
const b = hero2.lastIndexOf('</style>');
console.log('found PillButton at', a, 'len', hero2.length);
h.blocks.splice(h.blocks.findIndex(x => x.id === 'css-hero2') + 1, 0,
  { id: 'css-hero3', css: (a > -1 ? hero2.slice(a, b) : '') });
h.blocks.find(x => x.id === 'css-hero2').css =
  (a > -1 ? hero2.slice(0, a) : hero2).replace(/<\/style>\s*$/, '');
fs.writeFileSync(P, JSON.stringify(h, null, 1), 'utf8');
console.log('order:', h.blocks.map(x => x.id + ':' + x.css.length).join(' | '));
