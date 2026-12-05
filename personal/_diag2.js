  await send('Page.reload', { ignoreCache: true });
  await sleep(4200);

  const pre = await ev(`(() => {
    const c = document.getElementById('liquidCanvas');
    const w = document.getElementById('liquid');
    const l = document.getElementById('loader');
    const r = w.getBoundingClientRect();
    const cs = getComputedStyle(c);
    return { cw: c.width, ch: c.height, rectTop: Math.round(r.top), rectH: Math.round(r.height),
      loaderPresent: !!l, canvasDisplay: cs.display, htmlLocked: document.documentElement.className,
      vh: innerHeight, scrollY };
  })()`);
  console.log('PRE:', JSON.stringify(pre));

  for (let i = 0; i < 10; i++) {
    await ev(`window.dispatchEvent(new PointerEvent('pointermove', { clientX: ${200 + i * 90}, clientY: 300 + (${i} % 3) * 40, pointerType: 'mouse', bubbles: true }))`);
    await sleep(60);
    const a = await ev(`(() => { const c = document.getElementById('liquidCanvas'); const g = c.getContext('2d');
      const d = g.getImageData(0, 0, c.width, c.height).data; let p = 0, t = 0;
      for (let k = 3; k < d.length; k += 4 * 60) { t++; if (d[k] > 6) p++; }
      return +((p / t) * 100).toFixed(2); })()`);
    process.stdout.write('  move' + i + ':' + a + '% ');
  }
  console.log('');
  sock.end();
})();
