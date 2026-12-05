const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
const s = fs.readFileSync(P, 'utf8');

const count = (re) => (s.match(re) || []).length;
console.log('bytes', s.length);
console.log('<style>', count(/<style[\s>]/g), '</style>', count(/<\/style>/g));
console.log('<script', count(/<script/g), '</script>', count(/<\/script>/g));
console.log('<body>', count(/<body>/g), '</body>', count(/<\/body>/g));
console.log('<main', count(/<main/g), '</main>', count(/<\/main>/g));
console.log('<header', count(/<header/g), '</header>', count(/<\/header>/g));
console.log('<footer', count(/<footer/g), '</footer>', count(/<\/footer>/g));
console.log('<section', count(/<section/g), '</section>', count(/<\/section>/g));
console.log('placeholder leftovers', count(/<!--(LOADER|HEADER|MAIN|MAIN2|FOOTER|NAVMENU|MODAL)-->/g));
console.log('TODO/FIXME', count(/\bTODO\b|\bFIXME\b/g));

// order check
const order = ['<body>', 'class="loader"', '</header>', '<main id="main">', 'id="about"', 'id="works"', 'id="services"', 'class="footer"', 'id="navMenu"', 'id="modalWrap"', '</body>'];
let prev = -1, ok = true;
for (const t of order) {
  const i = s.indexOf(t);
  if (i <= prev) { console.log('ORDER FAIL at', t, i, 'prev', prev); ok = false; }
  prev = i;
}
console.log('DOM order ok:', ok);

// importmap + lenis
console.log('importmap', s.includes('type="importmap"'), 'lenis pkg', s.includes('lenis@1.3.23'));

// check header is after loader and before main
console.log('loader idx', s.indexOf('id="loader"'), 'header idx', s.indexOf('<header'), 'main idx', s.indexOf('<main'));
