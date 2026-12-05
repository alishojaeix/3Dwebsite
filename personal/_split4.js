const fs = require('fs');
const DIR = 'C:\\Users\\lenovo\\Desktop\\personal\\';
const P = DIR + 'index.html';
const s = fs.readFileSync(P, 'utf8');

const pick = (from, to) => {
  const a = s.indexOf(from);
  const b = s.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('range fail: ' + from);
  return s.slice(a, b + to.length);
};

const shellUpToHeader = s.slice(0, s.indexOf('</header>') + '</header>'.length);
const heroBlock = pick('<!-- ================= Hero =================', '</section>');
const aboutBlock = pick('<!-- ================= About =================', '</section>');
const bandBlock = pick('<!-- ================= CreateBand =================', '</section>');
const worksBlock = pick('<!-- ================= Portfolio =================', '</section>');

fs.writeFileSync(DIR + '_shell.txt', shellUpToHeader, 'utf8');
fs.writeFileSync(DIR + '_hero.txt', heroBlock, 'utf8');
fs.writeFileSync(DIR + '_about.txt', aboutBlock, 'utf8');
fs.writeFileSync(DIR + '_band.txt', bandBlock, 'utf8');
fs.writeFileSync(DIR + '_works.txt', worksBlock, 'utf8');
console.log('shell', shellUpToHeader.length, 'hero', heroBlock.length,
  'about', aboutBlock.length, 'band', bandBlock.length, 'works', worksBlock.length);
