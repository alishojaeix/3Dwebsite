const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const dir = __dirname;
const rawHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const dataJs = fs.readFileSync(path.join(dir, 'portfolio-data.js'), 'utf8');

const mainMatch = rawHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/);
if (!mainMatch) { console.log('FAIL: main script not found'); process.exit(1); }
const mainJs = mainMatch[1];
const html = rawHtml.replace(/<script>[\s\S]*?<\/script>\s*<\/body>/, '</body>');

const polyfills = `
  window.matchMedia = function(q){ return { matches:false, media:q, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){} }; };
  window.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(){} unobserve(){} disconnect(){} takeRecords(){return[];} };
  window.HTMLMediaElement.prototype.play = function(){ return Promise.resolve(); };
  window.HTMLMediaElement.prototype.pause = function(){};
  window.HTMLMediaElement.prototype.load = function(){};
`;

function build(portfolioOverride) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.message || e)));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    virtualConsole: vc,
    url: 'http://localhost/',
    beforeParse(w) { try { w.eval(polyfills); } catch (e) { errors.push('polyfill: ' + e.message); } },
  });
  const { window } = dom;
  const dataScript = window.document.createElement('script');
  dataScript.textContent = dataJs;
  window.document.head.appendChild(dataScript);
  if (portfolioOverride) window.ALIMODES_PORTFOLIO = portfolioOverride(window.ALIMODES_PORTFOLIO);
  const s = window.document.createElement('script');
  s.textContent = mainJs;
  window.document.body.appendChild(s);
  return { window, errors };
}

let failed = 0;
function assert(cond, msg) { console.log((cond ? 'PASS' : 'FAIL') + ' - ' + msg); if (!cond) failed++; }

{
  const { window, errors } = build();
  const cards = window.document.querySelectorAll('.project-grid .project');
  assert(cards.length === 6, `Six project cards rendered (got ${cards.length})`);
  const titles = [...cards].map(c => c.querySelector('.project__title').textContent.trim());
  assert(titles[0] === 'Project 01' && titles[5] === 'Project 06', 'Titles Project 01..06: ' + titles.join(','));
  const srcs = [...window.document.querySelectorAll('.project__video source[data-src]')].map(s => s.getAttribute('data-src'));
  assert(srcs.length === 6 && srcs.every(p => p.startsWith('compressed/') && p.endsWith('.mp4')), 'All 6 videos wired to compressed/*.mp4');
  const posters = window.document.querySelectorAll('.project__poster');
  assert(posters.length === 6, `Six posters present (got ${posters.length})`);
  const categories = window.document.querySelectorAll('.project__category');
  assert(categories.length === 6, 'Each card shows category/year');
  const cta = window.document.querySelector('.contact__cta');
  assert(cta && cta.getAttribute('href').startsWith('mailto:alishojaei898@gmail.com'), 'CTA -> mailto:alishojaei898@gmail.com');
  assert(/subject=Website%20Design%20Inquiry/.test(cta.getAttribute('href')), 'CTA subject encoded');
  assert(/body=Hello%20ALIMODES/.test(cta.getAttribute('href')), 'CTA body prefilled (Hello ALIMODES)');
  const foot = window.document.querySelector('.site-footer__email');
  assert(foot && foot.textContent.trim() === 'alishojaei898@gmail.com', 'Footer email shows address: ' + (foot && foot.textContent.trim()));
  const copy = window.document.querySelector('[data-copyright]');
  assert(copy && copy.textContent.includes(String(new Date().getFullYear())), 'Dynamic copyright year: ' + (copy && copy.textContent));
  assert(errors.length === 0, 'No console/jsdom errors on load (' + errors.length + ')');
  if (errors.length) console.log(errors.join('\n'));
}

{
  const { window } = build((list) => list.concat([{
    id: 'project-07', title: 'Project 07', category: 'Creative Development', description: '', year: '2027',
    video: 'compressed/InShot_20261205_005229360.mp4', poster: 'assets/alimodes-motion-01-poster.jpg', ratio: [1920, 886], featured: true,
  }]));
  const cards = window.document.querySelectorAll('.project-grid .project');
  assert(cards.length === 7, `Adding a project -> 7 cards (got ${cards.length})`);
  const last = cards[cards.length - 1].querySelector('.project__title');
  assert(last && last.textContent === 'Project 07', 'New card titled Project 07');
  const count = window.document.querySelector('.works__count');
  assert(count && /7 projects/.test(count.textContent), 'Count label updates: ' + (count && count.textContent));
}

{
  const { window } = build((list) => { list[1].featured = false; return list; });
  const cards = window.document.querySelectorAll('.project-grid .project');
  assert(cards.length === 5, `featured:false excludes a project -> 5 cards (got ${cards.length})`);
  const titles = [...cards].map(c => c.querySelector('.project__title').textContent.trim());
  assert(!titles.includes('Project 02'), 'Hidden project (Project 02) not rendered');
}

{
  const { window } = build((list) => { list[0].title = 'Edited Title'; return list; });
  const t = window.document.querySelector('.project-grid .project .project__title').textContent.trim();
  assert(t === 'Edited Title', 'Editing title in data updates card: ' + t);
}

console.log(failed === 0 ? '\nALL TESTS PASSED' : `\n${failed} TEST(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
