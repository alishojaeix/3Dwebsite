// Verify every portfolio project's preview URL loads real content in the iframe.
const { spawn } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '_test-server.js')], {
    env: { ...process.env, PORT: '4324' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => { server.stdout.once('data', r); setTimeout(r, 1500); });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4324/', { waitUntil: 'load' });
  await wait(600);

  const projects = await page.evaluate(() => window.ALIMODES_PORTFOLIO.map((p) => ({ id: p.id, title: p.title, url: p.previewUrl })));
  console.log('Projects:', projects.length);

  let pass = 0, fail = 0;
  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    const triggers = page.locator('.project-card-trigger');
    await triggers.nth(i).click();
    await page.waitForSelector('#preview-modal.is-open');
    const frameElement = await page.waitForSelector('#preview-iframe', { timeout: 5000 });
    // Wait for iframe content to load.
    let loaded = false;
    for (let t = 0; t < 20; t++) {
      await wait(500);
      const info = await (await frameElement.contentFrame()).evaluate(() => ({
        hasBody: !!document.body && document.body.textContent.trim().length > 0,
        ready: document.readyState,
        len: document.documentElement.innerHTML.length,
      })).catch(() => null);
      if (info && info.hasBody && info.len > 500) { loaded = true; break; }
    }
    const src = await page.getAttribute('#preview-iframe', 'src');
    if (loaded && src && !src.includes('about:blank')) {
      pass++;
      console.log(`PASS :: ${p.id} "${p.title}" -> ${decodeURIComponent(src.split('4324/')[1] || src)}`);
    } else {
      fail++;
      console.log(`FAIL :: ${p.id} -> ${src}`);
    }
    await page.keyboard.press('Escape');
    await wait(300);
  }

  if (errors.length) console.log('Page errors:', errors.slice(0, 3));
  console.log(`\n${pass}/${projects.length} previews loaded.`);
  await browser.close();
  server.kill();
  process.exit(fail ? 1 : 0);
})();
