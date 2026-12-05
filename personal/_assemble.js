const fs = require('fs');
const DIR = 'C:\\Users\\lenovo\\Desktop\\personal\\';
const r = f => fs.readFileSync(DIR + f, 'utf8');

const shell = r('_shell.txt');
const hero = r('_hero.txt');
const about = r('_about.txt');
const band = r('_band.txt');
const works = r('_works.txt');
const svcstats = r('_svcstats.txt');
const footer = r('_footer.txt');
const overlays = r('_overlays.txt');

const js = ['_js1.txt','_js2.txt','_js3.txt','_js4.txt','_js5.txt','_js6.txt'].map(r).join('\n');

const doc =
  shell +
  '\n\n<main id="main">\n' +
  hero + '\n\n' + about + '\n\n' + band + '\n\n' + works + '\n\n' + svcstats + '\n' +
  '</main>\n\n' +
  footer + '\n\n' + overlays + '\n\n' +
  '<script type="importmap">\n{ "imports": { "lenis": "https://unpkg.com/lenis@1.3.23/dist/lenis.mjs" } }\n</script>\n' +
  '<script type="module">\nimport Lenis from \'lenis\';\n\n' + js + '\n</script>\n' +
  '</body>\n</html>\n';

fs.writeFileSync(DIR + 'index.html', doc, 'utf8');
console.log('built bytes:', doc.length);
