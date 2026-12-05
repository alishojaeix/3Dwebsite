const fs = require('fs');
const OUT = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
const src = fs.readFileSync(OUT, 'utf8');

const start = src.indexOf('<style>');
const end = src.indexOf('</style>', start) + '</style>'.length;
const base = src.slice(start, end);
console.log('base length', base.length);
console.log('base starts:', JSON.stringify(base.slice(0, 60)));
console.log('base ends:', JSON.stringify(base.slice(-60)));

const h = JSON.parse(fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json', 'utf8'));
h.base = base;
fs.writeFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json', JSON.stringify(h, null, 1), 'utf8');
console.log('hero3 present:', src.includes('css-hero3'));
console.log('pill-badge present:', src.includes('.pill-badge'));
console.log('about-grid present:', src.includes('.about-grid'));
console.log('tile present:', src.includes('.tile.light'));
