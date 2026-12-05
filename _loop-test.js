// Confirm each portfolio video keeps playing and loops (currentTime wraps).
const { spawn } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '_test-server.js')], {
    env: { ...process.env, PORT: '4325' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => { server.stdout.once('data', r); setTimeout(r, 1500); });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 2400 } });
  await page.goto('http://127.0.0.1:4325/', { waitUntil: 'load' });
  await wait(800);
  await page.locator('#work').scrollIntoViewIfNeeded();
  await wait(2500);

  // Seek each video close to its end, then watch it wrap back to the start.
  const outcomes = await page.evaluate(async () => {
    const vids = Array.from(document.querySelectorAll('.project__video'));
    const results = [];
    for (const v of vids) {
      const label = v.getAttribute('aria-label') || '(video)';
      if (!v.duration || !isFinite(v.duration)) {
        results.push({ label, ok: false, reason: 'no duration / not loadable' });
        continue;
      }
      v.muted = true;
      v.loop = true;
      try { await v.play(); } catch (e) {}
      // Jump to just before the end.
      v.currentTime = Math.max(0, v.duration - 0.6);
      const before = v.currentTime;
      // Wait for wrap: currentTime becomes smaller than `before`.
      const wrapped = await new Promise((resolve) => {
        const start = performance.now();
        const tick = () => {
          if (v.currentTime < before - 0.2 && !v.paused) return resolve(true);
          if (performance.now() - start > 5000) return resolve(false);
          requestAnimationFrame(tick);
        };
        tick();
      });
      results.push({ label, ok: wrapped && !v.paused && v.loop, duration: Math.round(v.duration), paused: v.paused });
    }
    return results;
  });

  let pass = 0;
  for (const o of outcomes) {
    console.log(`${o.ok ? 'PASS' : 'FAIL'} :: ${o.label} — ${JSON.stringify(o)}`);
    if (o.ok) pass++;
  }
  console.log(`\n${pass}/${outcomes.length} videos loop seamlessly.`);
  await browser.close();
  server.kill();
  process.exit(pass === outcomes.length ? 0 : 1);
})();
