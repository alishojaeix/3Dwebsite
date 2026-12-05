const fs = require('node:fs');
const http = require('node:http');

const output = __dirname;
const lines = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: 9334, path }, response => {
      let data = '';
      response.on('data', chunk => data += chunk);
      response.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

(async () => {
  const tab = (await getJson('/json')).find(item => item.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const consoleErrors = [];
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args.map(arg => arg.value || arg.description).join(' '));
    }
    if (message.method === 'Network.loadingFailed') consoleErrors.push(`${message.params.errorText}: ${message.params.requestId}`);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result || {});
  });

  function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.text);
    return result.result?.value;
  }

  async function screenshot(name) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(`${output}/${name}`, Buffer.from(shot.data, 'base64'));
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:8080/' });
  await sleep(5200);

  lines.push('DESKTOP: ' + JSON.stringify(await evaluate(`(() => {
    const image = document.querySelector('#liquidBase');
    const wrap = document.querySelector('#liquid');
    const canvas = document.querySelector('#liquidCanvas');
    const rect = wrap.getBoundingClientRect();
    return { viewport: [innerWidth, innerHeight], image: [image.complete, image.naturalWidth, image.naturalHeight],
      source: new URL(image.currentSrc).pathname, hero: [Math.round(rect.width), Math.round(rect.height)],
      trailImageLoaded:performance.getEntriesByType('resource').some(r=>/before\.webp$/.test(r.name)),
      canvas: [canvas.width, canvas.height], dpr: devicePixelRatio, errors: window.__errs || [] };
  })()`)));

  await evaluate('window.scrollTo(0,0)');
  await sleep(500);
  const hero = await evaluate(`(() => { const r = document.querySelector('#liquid').getBoundingClientRect(); return {x: r.left, y: r.top, width: r.width, height: r.height}; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hero.x + 100, y: hero.y + hero.height * 0.4 });
  await sleep(60);
  const alphaCoverage = async () => evaluate(`(() => {
    const canvas = document.querySelector('#liquidCanvas');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0, hits = 0;
    for (let i = 3; i < data.length; i += 4 * 24) { count++; if (data[i] > 8) hits++; }
    return +(100 * hits / count).toFixed(2);
  })()`);
  const startCoverage = await alphaCoverage();
  for (let i = 0; i < 28; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hero.x + 100 + i * 34, y: hero.y + hero.height * (0.38 + Math.sin(i / 4) * 0.11) });
    await sleep(18);
  }
  const trailCoverage = await alphaCoverage();
  await sleep(450);
  const fadeCoverage = await alphaCoverage();
  await sleep(2200);
  const idleCoverage = await alphaCoverage();
  lines.push(`MOUSE TRAIL COVERAGE start=${startCoverage}% drawn=${trailCoverage}% after450ms=${fadeCoverage}% afterIdle=${idleCoverage}%`);

  await evaluate(`document.querySelector('#about').scrollIntoView()`);
  await sleep(1500);
  lines.push('HIGHLIGHT SCOPE: ' + JSON.stringify(await evaluate(`(() => {
    const heading = document.querySelector('.about-h2');
    const highlighted = heading.querySelectorAll('.word.hl');
    const plain = heading.querySelector('.word:not(.hl)');
    const unrelated = document.createElement('span');
    unrelated.className = 'hl'; unrelated.textContent = 'unrelated'; document.body.append(unrelated);
    const result = { highlighted: highlighted.length, highlightColor: getComputedStyle(highlighted[0]).color,
      plainColor: getComputedStyle(plain).color, unrelatedColor: getComputedStyle(unrelated).color,
      unrelatedOpacity: getComputedStyle(unrelated).opacity };
    unrelated.remove(); return result;
  })()`)));
  lines.push('LOADED IMAGES: ' + JSON.stringify(await evaluate(`[...document.images].map(image => ({src:new URL(image.currentSrc).pathname,ok:image.complete&&image.naturalWidth>0,width:image.naturalWidth,height:image.naturalHeight}))`)));
  lines.push('IMAGE REQUESTS: ' + JSON.stringify(await evaluate(`performance.getEntriesByType('resource').filter(r=>r.name.includes('before.webp')||r.name.includes('after.webp')).map(r=>({file:r.name.split('/').pop(),bytes:r.transferSize}))`)));
  lines.push('DESKTOP OVERFLOW: ' + JSON.stringify(await evaluate('({width:innerWidth,documentWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth})')));
  lines.push('DESKTOP ERRORS: ' + JSON.stringify(await evaluate('window.__errs || []')));
  lines.push('BROWSER CONSOLE/NETWORK ERRORS: ' + JSON.stringify(consoleErrors));
  await screenshot('homepage-desktop.png');
  await screenshot('homepage-about.png');

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.reload', { ignoreCache: true });
  await sleep(5000);
  lines.push('MOBILE: ' + JSON.stringify(await evaluate(`(() => {
    const image=document.querySelector('#liquidBase'), wrap=document.querySelector('#liquid'), canvas=document.querySelector('#liquidCanvas');
    const rect=wrap.getBoundingClientRect();
    return {viewport:[innerWidth,innerHeight],documentWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth,
      hero:[Math.round(rect.width),Math.round(rect.height)],canvas:[canvas.width,canvas.height],dpr:devicePixelRatio,
      image:[image.complete,image.naturalWidth,image.naturalHeight],unloaded:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.currentSrc),errors:window.__errs||[]};
  })()`)));
  await screenshot('homepage-mobile.png');
  lines.push('SCREENSHOTS: ' + JSON.stringify(fs.readdirSync(output).filter(name => /^homepage-(desktop|about|mobile)\.png$/.test(name)).map(name => ({name,bytes:fs.statSync(`${output}/${name}`).size}))));
  fs.writeFileSync(`${output}/browser-checks.txt`, lines.join('\n'));
  console.log(lines.join('\n'));
  ws.close();
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
