const fs = require('fs');
const s = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\index.html', 'utf8');
// walk style blocks and report any that contain raw CSS before their own opening tag
const re = /<style[^>]*>/g;
let depth = 0, bad = [];
let m, prevEnd = 0;
while ((m = re.exec(s)) !== null) {
  const between = s.slice(prevEnd, m.index);
  // if there's non-whitespace text between a </style> and the next <style>, it's orphaned CSS
  if (prevEnd > 0 && between.trim().length > 0 && !/^[\s]*$/m.test(between)) {
    if (!/^\s*(<!--|\/\*|<)/.test(between.trim())) bad.push({ line: s.slice(0, m.index).split('\n').length, snippet: between.trim().slice(0, 80) });
  }
  prevEnd = s.indexOf('</style>', m.index) + '</style>'.length;
  depth++;
}
console.log('style blocks', depth);
console.log('orphaned css chunks', bad.length);
bad.forEach(b => console.log('  line', b.line, '|', b.snippet));

const open = (s.match(/<style[^>]*>/g) || []).length;
const cls = (s.match(/<\/style>/g) || []).length;
console.log('open/close', open, cls);
