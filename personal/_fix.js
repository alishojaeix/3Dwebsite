const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');

const mainStart = s.indexOf('<main id="main">');
const mainEnd = s.indexOf('</main>') + '</main>'.length;
if (mainStart < 0 || mainEnd < 7) throw new Error('main not found');
const mainBlock = s.slice(mainStart, mainEnd);

// remove it from its current position
s = s.slice(0, mainStart) + s.slice(mainEnd);

// re-insert right after </header>
const hdr = s.indexOf('</header>') + '</header>'.length;
s = s.slice(0, hdr) + '\n\n' + mainBlock + '\n' + s.slice(hdr);

// strip stale placeholders
s = s.replace(/<!--MAIN2-->\s*/g, '');

fs.writeFileSync(P, s, 'utf8');
console.log('main moved after header. bytes:', s.length);
