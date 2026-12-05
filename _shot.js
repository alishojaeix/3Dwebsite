const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const fileUrl = 'file://' + path.join(__dirname, 'index.html').replace(/\\/g, '/');
  const browser = await chromium.launch();
  const results = [];

  for (const vp of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 900, height: 1000 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    await page.goto(fileUrl, { waitUntil: 'load' });
    await page.waitForTimeout(600);

    const info = await page.evaluate(() => {
      const grid = document.querySelector('.project-grid');
      const cs = getComputedStyle(grid);
      const cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
      const cards = document.querySelectorAll('.project-grid .project').length;
      const docW = document.documentElement.scrollWidth;
      const winW = window.innerWidth;
      const contact = !!document.querySelector('.contact');
      const footer = !!document.querySelector('.site-footer');
      const ctaHref = (document.querySelector('.contact__cta') || {}).getAttribute ? document.querySelector('.contact__cta').getAttribute('href') : null;
      return { cols, cards, overflow: docW - winW, contact, footer, ctaHref };
    });

    results.push({ vp: vp.name, ...info, errs });
    await page.screenshot({ path: path.join(__dirname, `_shot-${vp.name}.png`), fullPage: false });
    // Full page shot for portfolio area
    await page.evaluate(() => document.querySelector('#work').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(__dirname, `_work-${vp.name}.png`) });
    await page.evaluate(() => document.querySelector('#contact').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(__dirname, `_contact-${vp.name}.png`) });
    await page.close();
  }

  await browser.close();
  for (const r of results) {
    console.log(`${r.vp}: columns=${r.cols} cards=${r.cards} overflow=${r.overflow}px contact=${r.contact} footer=${r.footer} cta=${r.ctaHref ? r.ctaHref.slice(0,42) : 'none'} errors=${r.errs.length}`);
    if (r.errs.length) console.log('   ' + r.errs.join(' | '));
  }
})();
