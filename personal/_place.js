// usage: node _place.js <marker> <fragmentFile>
// Inserts fragmentFile content immediately BEFORE the first occurrence of <marker>.
const fs = require('fs');
const path = require('path');
const [, , marker, frag] = process.argv;
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');
const content = fs.readFileSync(path.join('C:\\Users\\lenovo\\Desktop\\personal\\', frag), 'utf8');
const i = s.indexOf(marker);
if (i < 0) { console.error('marker not found:', marker); process.exit(1); }
s = s.slice(0, i) + content + s.slice(i);
fs.writeFileSync(P, s, 'utf8');
console.log('placed', frag, 'before', marker, '| bytes:', s.length);
