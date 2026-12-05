const fs = require('fs');
const s = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\index.html', 'utf8');
const re = /<style[^>]*>/g;
let m;
while ((m = re.exec(s)) !== null) {
  const line = s.slice(0, m.index).split('\n').length;
  console.log('line', line, '|', m[0]);
}
