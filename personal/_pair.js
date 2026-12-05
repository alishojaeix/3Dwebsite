const fs = require('fs');
const s = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\index.html', 'utf8');
const opens = [...s.matchAll(/<style[^>]*>/g)].map(m => ({ i: m.index, t: m[0] }));
const closes = [...s.matchAll(/<\/style>/g)].map(m => m.index);
const lineOf = i => s.slice(0, i).split('\n').length;

let ci = 0;
for (const o of opens) {
  // find the first close after this open
  const next = closes.find(c => c > o.i);
  if (next === undefined) { console.log('UNCLOSED at line', lineOf(o.i), o.t); continue; }
  // check if another open sits between
  const inner = opens.filter(x => x.i > o.i && x.i < next);
  if (inner.length) console.log('open at line', lineOf(o.i), 'has nested open(s) at', inner.map(x => lineOf(x.i)).join(','));
  ci++;
}
console.log('total opens', opens.length, 'closes', closes.length);
