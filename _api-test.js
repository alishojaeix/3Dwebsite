// Unit tests for api/order.js using a mocked Resend fetch and fake req/res.
const assert = require('assert');
const path = require('path');

const handler = require(path.join(__dirname, 'api', 'order.js'));

function makeReq(body, opts) {
  const headers = Object.assign({ host: 'alimodes.test', 'x-forwarded-proto': 'https' }, (opts && opts.headers) || {});
  const listeners = {};
  return {
    method: 'POST',
    headers,
    socket: { remoteAddress: (opts && opts.ip) || '10.0.0.1' },
    body,
    on(evt, cb) { listeners[evt] = cb; return this; },
    destroy() {},
  };
}

function makeRes() {
  const res = {
    statusCode: 200,
    headers: {},
    payload: undefined,
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.payload = obj; return this; },
    end() { return this; },
  };
  return res;
}

async function call(handlerFn, body, opts) {
  const req = makeReq(body, opts);
  const res = makeRes();
  await handlerFn(req, res);
  return { res, req };
}

const base = {
  name: 'سارا محمدی',
  email: 'sara@example.com',
  phone: '09121234567',
  message: 'سلام',
  projectTitle: 'کالاپا — حرکت تعاملی',
  projectId: 'project-01',
  previewUrl: 'web motion3d/index.html',
};

let pass = 0;
let fail = 0;
function check(name, fn) {
  return fn().then(() => { pass++; console.log('PASS :: ' + name); })
    .catch((e) => { fail++; console.log('FAIL :: ' + name + ' — ' + e.message); });
}

(async () => {
  // --- Missing env -> 500 with Persian error, no success claim.
  delete process.env.RESEND_API_KEY;
  delete process.env.OWNER_EMAIL;
  delete process.env.EMAIL_FROM;
  await check('missing env returns 500', async () => {
    const { res } = await call(handler, Object.assign({}, base));
    assert.strictEqual(res.statusCode, 500);
    assert.strictEqual(res.payload.ok, false);
  });

  // --- Configure env + mock fetch to succeed.
  process.env.RESEND_API_KEY = 'test_key';
  process.env.OWNER_EMAIL = 'owner@example.com';
  process.env.EMAIL_FROM = 'ALIMODES <orders@example.com>';

  let lastFetchBody = null;
  global.fetch = async (url, init) => {
    lastFetchBody = JSON.parse(init.body);
    assert.ok(init.headers.Authorization.startsWith('Bearer '));
    return { ok: true, status: 200, json: async () => ({ id: 'mock-id' }) };
  };

  await check('valid order returns ok and sends email', async () => {
    const { res } = await call(handler, Object.assign({}, base, { email: 'ok1@example.com' }));
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.payload.ok, true);
    assert.ok(lastFetchBody);
    assert.ok(lastFetchBody.subject.includes('کالاپا'), 'subject should include project title');
    assert.ok(lastFetchBody.html.includes('project-01'), 'body should include project id');
    assert.ok(lastFetchBody.html.includes('https://alimodes.test/web motion3d/index.html'), 'preview link absolute');
  });

  // --- Invalid input -> 400 + field errors.
  await check('invalid email returns 400 with Persian error', async () => {
    const { res } = await call(handler, Object.assign({}, base, { email: 'nope' }));
    assert.strictEqual(res.statusCode, 400);
    assert.ok(res.payload.errors && res.payload.errors.email);
  });

  // --- Honeypot -> 200 but no email sent.
  await check('honeypot silently drops without sending', async () => {
    const before = lastFetchBody;
    const { res } = await call(handler, Object.assign({}, base, { email: 'bot@example.com', website: 'spam' }));
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(lastFetchBody, before, 'fetch must not be called for bots');
  });

  // --- Duplicate -> 409 on immediate repeat.
  await check('duplicate submission returns 409', async () => {
    const payload = Object.assign({}, base, { email: 'dup@example.com' });
    await call(handler, payload, { ip: '10.0.0.9' });
    const { res } = await call(handler, payload, { ip: '10.0.0.9' });
    assert.strictEqual(res.statusCode, 409);
  });

  // --- Rate limiting -> 429 after 5 requests from same IP.
  await check('rate limiting returns 429', async () => {
    const ip = '10.9.9.9';
    let last;
    for (let i = 0; i < 6; i++) {
      const { res } = await call(handler, Object.assign({}, base, { email: `rl${i}@example.com`, projectId: `p-${i}` }), { ip });
      last = res;
    }
    assert.strictEqual(last.statusCode, 429);
  });

  // --- Provider failure -> 500 (not a false success).
  await check('provider failure returns 500, not success', async () => {
    global.fetch = async () => ({ ok: false, status: 422, json: async () => ({ message: 'bad' }) });
    const { res } = await call(handler, Object.assign({}, base, { email: 'fail@example.com' }), { ip: '10.1.1.1' });
    assert.strictEqual(res.statusCode, 500);
    assert.strictEqual(res.payload.ok, false);
  });

  // --- GET -> 405.
  await check('non-POST method returns 405', async () => {
    const req = makeReq({});
    req.method = 'GET';
    const res = makeRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 405);
  });

  console.log(`\n${pass} passed, ${fail} failed.`);
  process.exit(fail ? 1 : 0);
})();
