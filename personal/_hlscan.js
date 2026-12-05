const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
const s = fs.readFileSync(P, 'utf8');
const lines = s.split('\n');
lines.forEach((l, i) => {
  if (/\bhl\b/.test(l)) console.log((i + 1) + ': ' + l.trim().slice(0, 200));
});
