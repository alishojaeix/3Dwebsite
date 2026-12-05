const { spawn } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
const record = (name, cond, extra) => {
  if (cond) { pass++; console.log('PASS :: ' + name); }
  else { fail++; console.log('FAIL :: ' + name + (extra ? ' — ' + extra : '')); }
};

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '_test-server.js')], {
    env: { ...process.env, PORT: '4331' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => { server.stdout.once('data', r); setTimeout(r, 1500); });

  const consoleErrors = [];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:4331/', { waitUntil: 'load' });
  await wait(900);

  // 1. Particle canvas present, sized, and animating
  const canvasInfo = await page.evaluate(() => {
    const c = document.getElementById('hero-particles');
    if (!c) return null;
    return { w: c.width, h: c.height, cssW: c.getBoundingClientRect().width };
  });
  record('hero particle canvas exists and is sized', canvasInfo && canvasInfo.w > 0 && canvasInfo.cssW > 0,
    JSON.stringify(canvasInfo));

  // 2. Canvas pixels change over time (animation running)
  const snap1 = await page.evaluate(() => {
    const c = document.getElementById('hero-particles');
    return c.getContext('2d').getImageData(0, 0, 60, 60).data.join(',');
  });
  await page.mouse.move(500, 300);
  await wait(400);
  const snap2 = await page.evaluate(() => {
    const c = document.getElementById('hero-particles');
    return c.getContext('2d').getImageData(0, 0, 60, 60).data.join(',');
  });
  record('particle field is animating (pixels change)', snap1 !== snap2);

  // 3. Custom cursor becomes active on hero hover
  const cursorStyle = await page.evaluate(() => {
    const el = document.getElementById('custom-cursor');
    return el ? getComputedStyle(el).opacity : null;
  });
  // header is over the hero at top; move into hero copy area
  await page.mouse.move(300, 700);
  await wait(300);
  const cursorActive = await page.evaluate(() => document.getElementById('custom-cursor').classList.contains('cursor--active'));
  record('custom cursor activates over hero', cursorActive === true, 'opacity=' + cursorStyle);

  // 4. Hero cursor:none applied to hero children
  const heroCursor = await page.evaluate(() => {
    const h = document.querySelector('.hero');
    return getComputedStyle(h).cursor;
  });
  record('system cursor hidden inside hero', heroCursor === 'none', heroCursor);

  // 5. No trailing dots in hero title / descriptor
  const heroText = await page.evaluate(() => {
    const t = document.getElementById('hero-title').textContent.trim();
    const d = document.querySelector('.hero__descriptor').textContent.trim();
    return { t, d };
  });
  record('hero title has no trailing dot', !/\.$/.test(heroText.t), heroText.t);
  record('hero descriptor has no trailing dot', !/\.$/.test(heroText.d), heroText.d);

  // 6. About bio translated + contains Latin tech terms
  const about = await page.evaluate(() => document.getElementById('about-title').textContent);
  record('about bio mentions React/Three.js/Python', /React/.test(about) && /Three\.js/.test(about) && /Python/.test(about));

  // 7. Order form fields = name + email only
  const orderFields = await page.evaluate(() => {
    const f = document.getElementById('order-form');
    return Array.from(f.elements).map((e) => e.name).filter((n) => n && n !== 'website');
  });
  record('order form has only name + email', JSON.stringify(orderFields.sort()) === JSON.stringify(['email', 'name']),
    JSON.stringify(orderFields));

  // 8. Contact form fields = name + email only
  const contactFields = await page.evaluate(() => {
    const f = document.getElementById('contact-form');
    return Array.from(f.elements).map((e) => e.name).filter((n) => n && n !== 'website');
  });
  record('contact form has only name + email', JSON.stringify(contactFields.sort()) === JSON.stringify(['email', 'name']),
    JSON.stringify(contactFields));

  // 9. Footer copyright has no trailing dot
  const copy = await page.evaluate(() => document.querySelector('[data-copyright]').textContent.trim());
  record('footer copyright has no trailing dot', !/\.$/.test(copy), copy);

  // 10. Contact form submits and shows success
  await page.evaluate(() => document.getElementById('contact-form').scrollIntoView({ block: 'center' }));
  await page.fill('#contact-name', 'علی رضایی');
  await page.fill('#contact-email', 'ali@example.com');
  await page.click('#contact-submit');
  await page.waitForFunction(() => {
    const s = document.getElementById('contact-status');
    return s && s.classList.contains('is-success');
  }, { timeout: 5000 }).catch(() => {});
  const contactStatus = (await page.textContent('#contact-status')).trim();
  record('contact form submits successfully', /موفقیت/.test(contactStatus), contactStatus);

  // 11. No console errors
  record('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

  await browser.close();
  server.kill();
  console.log(`\n${pass} passed, ${fail} failed.`);
  process.exit(fail ? 1 : 0);
})();
