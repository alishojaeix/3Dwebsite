// End-to-end browser verification (Playwright).
// Starts the local static server, then exercises the Persian RTL UI.
const { spawn } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');

const PORT = 4321;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} :: ${name}${detail ? ' — ' + detail : ''}`);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '_test-server.js')], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve) => {
    server.stdout.once('data', () => resolve());
    setTimeout(resolve, 1500);
  });

  const browser = await chromium.launch();
  const consoleErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fa-IR' });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

    await page.goto(BASE + '/', { waitUntil: 'load' });
    await wait(600);

    const lang = await page.getAttribute('html', 'lang');
    const dir = await page.getAttribute('html', 'dir');
    record('html lang=fa dir=rtl', lang === 'fa' && dir === 'rtl', `lang=${lang} dir=${dir}`);

    const navText = await page.textContent('.topbar__links');
    record('Persian navigation', /نمونه/.test(navText), navText.trim().replace(/\s+/g, ' '));

    const cardCount = await page.locator('.project').count();
    record('6 portfolio cards rendered', cardCount === 6, `count=${cardCount}`);

    const firstTriggerLabel = await page.getAttribute('.project-card-trigger', 'aria-label');
    record('card trigger accessible label', /پیش‌نمایش/.test(firstTriggerLabel || ''), firstTriggerLabel);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    record('no horizontal overflow (desktop)', overflow <= 1, `delta=${overflow}px`);

    await page.locator('#work').scrollIntoViewIfNeeded();
    await wait(1200);
    const videoInfo = await page.evaluate(() => {
      const vids = Array.from(document.querySelectorAll('.project__video'));
      return vids.map((v) => ({ loop: v.loop, muted: v.muted, paused: v.paused, src: !!v.currentSrc }));
    });
    const allLoop = videoInfo.every((v) => v.loop === true && v.muted === true);
    record('videos have loop + muted attributes', allLoop, `videos=${videoInfo.length}`);
    const anyPlaying = videoInfo.some((v) => !v.paused && v.src);
    record('at least one visible video playing', anyPlaying, `playing=${videoInfo.filter((v) => !v.paused).length}`);

    await page.locator('.project-card-trigger').first().click();
    await page.waitForSelector('#preview-modal.is-open', { timeout: 5000 });
    record('preview modal opens', await page.isVisible('#preview-modal.is-open'));

    const modalTitle = await page.textContent('#preview-title');
    record('preview modal shows project title', modalTitle.trim().length > 0, modalTitle.trim());

    await wait(1500);
    const iframeSrc = await page.getAttribute('#preview-iframe', 'src');
    record('preview iframe has real src', !!iframeSrc && iframeSrc !== 'about:blank', iframeSrc);

    const desktopWidth = await page.evaluate(() => document.getElementById('preview-frame').getBoundingClientRect().width);
    // Disable the width transition so measurements are deterministic.
    await page.addStyleTag({ content: '.device-frame{transition:none !important;}' });
    await page.click('[data-device-btn="mobile"]');
    await page.waitForFunction(() => document.getElementById('preview-frame').getAttribute('data-device') === 'mobile');
    await wait(150);
    const mobileWidth = await page.evaluate(() => document.getElementById('preview-frame').getBoundingClientRect().width);
    await page.click('[data-device-btn="tablet"]');
    await page.waitForFunction(() => document.getElementById('preview-frame').getAttribute('data-device') === 'tablet');
    await wait(150);
    const tabletWidth = await page.evaluate(() => document.getElementById('preview-frame').getBoundingClientRect().width);
    record('device control desktop>mobile, tablet>mobile', desktopWidth > mobileWidth && tabletWidth > mobileWidth,
      `desktop=${Math.round(desktopWidth)} mobile=${Math.round(mobileWidth)} tablet=${Math.round(tabletWidth)}`);

    await page.keyboard.press('Escape');
    await wait(300);
    record('ESC closes preview modal', !(await page.isVisible('#preview-modal')));

    await page.locator('.project-card-trigger').first().click();
    await page.waitForSelector('#preview-modal.is-open');
    const orderBtnText = (await page.textContent('#open-order')).trim();
    record('order button text = «سفارش این طراحی»', orderBtnText.includes('سفارش این طراحی'), orderBtnText);
    await page.click('#open-order');
    await page.waitForSelector('#order-modal.is-open', { timeout: 3000 });
    record('order modal opens', await page.isVisible('#order-modal.is-open'));

    const orderProjectName = (await page.textContent('#order-project-name')).trim();
    record('order modal shows selected project', orderProjectName.length > 0 && orderProjectName !== '—', orderProjectName);

    await page.click('#order-submit');
    await wait(300);
    const nameError = (await page.textContent('[data-error-for="name"]')).trim();
    record('order validation for empty name', nameError.length > 0, nameError);

    await page.fill('#order-name', 'زهرا احمدی');
    await page.fill('#order-email', 'zahra@example.com');
    await page.fill('#order-phone', '+989120000000');
    await page.fill('#order-message', 'یک وب‌سایت سینمایی می‌خواهم.');
    await page.click('#order-submit');
    await page.waitForFunction(() => {
      const s = document.getElementById('order-status');
      return s && s.classList.contains('is-success');
    }, { timeout: 5000 }).catch(() => {});
    const successText = (await page.textContent('#order-status')).trim();
    record('order submit success message', /موفقیت/.test(successText), successText);

    await page.keyboard.press('Escape');
    await wait(200);
    await page.keyboard.press('Escape');
    await wait(200);

    await page.locator('.project-card-trigger').first().click();
    await page.waitForSelector('#preview-modal.is-open');
    await page.mouse.click(5, 5);
    await wait(300);
    record('backdrop click closes preview', !(await page.isVisible('#preview-modal')));

    const bodyLocked = await page.evaluate(() => document.body.classList.contains('modal-locked'));
    record('scroll lock released after close', bodyLocked === false);

    const ctaText = (await page.textContent('.contact__cta')).trim();
    record('contact CTA Persian', /شروع همکاری/.test(ctaText), ctaText);

    const realErrors = consoleErrors.filter((e) => !/favicon/i.test(e) && !/Failed to load resource/i.test(e));
    record('no console errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));

    await page.locator('#work').scrollIntoViewIfNeeded();
    await wait(500);
    await page.screenshot({ path: path.join(__dirname, '_shot-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await wait(400);
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await wait(600);
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    record('mobile no horizontal overflow', mobileOverflow <= 1, `delta=${mobileOverflow}px`);
    await page.screenshot({ path: path.join(__dirname, '_shot-mobile.png') });

    await page.locator('.project-card-trigger').first().click();
    await page.waitForSelector('#preview-modal.is-open');
    await wait(800);
    await page.screenshot({ path: path.join(__dirname, '_modal-mobile.png') });

    await context.close();
  } catch (err) {
    record('unexpected error', false, err.message);
  } finally {
    await browser.close();
    server.kill();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  process.exit(failed.length ? 1 : 0);
})();
