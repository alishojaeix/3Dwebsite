const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');
const inject = fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_errcatch.txt', 'utf8');
if (!s.includes('window.__errs')) {
  s = s.replace('<body>\n', '<body>\n<script>' + inject + '</script>\n');
  fs.writeFileSync(P, s, 'utf8');
  console.log('error collector injected');
} else {
  console.log('already present');
}
