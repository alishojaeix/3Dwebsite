/* ============================================================================
   ALIMODES — Order API (Vercel Serverless Function)
   ----------------------------------------------------------------------------
   POST /api/order

   Receives a customer order for a specific portfolio project, validates and
   sanitises every field on the server, applies basic spam protection and rate
   limiting, and sends a notification email to the site owner via Resend.

   Environment variables (set in Vercel Project Settings or local .env):
     RESEND_API_KEY  required — Resend secret key
     OWNER_EMAIL     required — destination address for order notifications
     EMAIL_FROM      required — verified sender (e.g. "ALIMODES <orders@you.com>")

   The function deliberately does NOT expose any secret to the browser. It is
   safe to fail closed: if credentials are missing it returns a clear error.
   ============================================================================ */

'use strict';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

/* Simple in-memory sliding-window limiter. On Vercel each warm instance keeps
   its own map; this is a pragmatic first line of defence, not a global counter. */
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_MAX = 5; // max submissions per window per client
const rateStore = new Map();

/* Recent submissions for duplicate protection. Key = email + project id. */
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
const duplicateStore = new Map();

const LIMITS = {
  name: 120,
  email: 254,
  phone: 40,
  message: 2000,
  projectTitle: 160,
  projectId: 80,
  previewUrl: 2048,
};

function now() {
  return Date.now();
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown';
}

function prune(store, windowMs) {
  const cutoff = now() - windowMs;
  for (const [key, value] of store) {
    const stamp = Array.isArray(value) ? value[value.length - 1] : value;
    if (stamp < cutoff) store.delete(key);
  }
}

function isRateLimited(ip) {
  prune(rateStore, RATE_WINDOW_MS);
  const stamps = (rateStore.get(ip) || []).filter((t) => now() - t < RATE_WINDOW_MS);
  if (stamps.length >= RATE_MAX) {
    rateStore.set(ip, stamps);
    return true;
  }
  stamps.push(now());
  rateStore.set(ip, stamps);
  return false;
}

function isDuplicate(email, projectId) {
  prune(duplicateStore, DUPLICATE_WINDOW_MS);
  const key = `${email.toLowerCase()}|${projectId}`;
  const last = duplicateStore.get(key);
  if (last && now() - last < DUPLICATE_WINDOW_MS) return true;
  duplicateStore.set(key, now());
  return false;
}

/* Strip control characters and trim. Keeps Persian text intact. */
function clean(value, max) {
  if (typeof value !== 'string') return '';
  const stripped = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ');
  return stripped.trim().slice(0, max);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(body) {
  const errors = {};
  const data = {
    name: clean(body.name, LIMITS.name),
    email: clean(body.email, LIMITS.email),
    phone: clean(body.phone, LIMITS.phone),
    message: clean(body.message, LIMITS.message),
    projectTitle: clean(body.projectTitle, LIMITS.projectTitle),
    projectId: clean(body.projectId, LIMITS.projectId),
    previewUrl: clean(body.previewUrl, LIMITS.previewUrl),
  };

  if (!data.name || data.name.length < 2) errors.name = 'نام و نام خانوادگی الزامی است.';
  if (!data.email || !EMAIL_RE.test(data.email)) errors.email = 'ایمیل معتبر وارد کنید.';
  if (data.phone && !/^[0-9+\-()\s]{6,}$/.test(data.phone)) {
    errors.phone = 'شماره تماس معتبر وارد کنید.';
  }
  if (!data.projectTitle) errors.projectTitle = 'طراحی انتخاب‌شده نامعتبر است.';
  if (!data.projectId) errors.projectId = 'شناسه پروژه نامعتبر است.';

  // Only allow preview URLs that are relative or http(s). Reject javascript: etc.
  if (data.previewUrl && !/^(https?:\/\/|\/|[^:]*$)/i.test(data.previewUrl)) {
    data.previewUrl = '';
  }

  return { data, errors };
}

function formatTimestamp(date) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'full',
      timeStyle: 'medium',
      timeZone: 'Asia/Tehran',
    }).format(date);
  } catch (e) {
    return date.toISOString();
  }
}

/* Build the absolute site origin from config or request headers so preview
   links stay correct on Vercel and later on a custom domain. */
function resolveSiteOrigin(req, env) {
  if (env.PUBLIC_SITE_URL) {
    return String(env.PUBLIC_SITE_URL).replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (host) return `${proto}://${host}`;
  return '';
}

function absolutePreviewUrl(previewUrl, origin) {
  if (!previewUrl) return '';
  if (/^https?:\/\//i.test(previewUrl)) return previewUrl;
  if (!origin) return previewUrl;
  return `${origin}/${String(previewUrl).replace(/^\/+/, '')}`;
}

function buildEmail(data, submittedAt, requestMeta) {
  const subject = `درخواست سفارش طراحی وب‌سایت — ${data.projectTitle || 'طرح نامشخص'}`;

  const rows = [
    ['نام مشتری', data.name],
    ['ایمیل مشتری', data.email],
    ['شماره تماس', data.phone || '—'],
    ['نام طراحی انتخاب‌شده', data.projectTitle],
    ['شناسه پروژه', data.projectId],
    ['لینک پیش‌نمایش', data.previewUrl || '—'],
    ['توضیحات مشتری', data.message || '—'],
    ['تاریخ و ساعت ثبت درخواست', formatTimestamp(submittedAt)],
  ];

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 14px;border-bottom:1px solid #e6e2d8;font-weight:700;color:#10100f;text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(
          label
        )}</td><td style="padding:10px 14px;border-bottom:1px solid #e6e2d8;color:#3a3a35;text-align:right;direction:rtl;word-break:break-word;">${escapeHtml(
          value
        ).replace(/\n/g, '<br>')}</td></tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <body style="margin:0;padding:24px;background:#ece9e0;font-family:Tahoma,Vazirmatn,Arial,sans-serif;direction:rtl;">
    <table role="presentation" width="100%" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dcd7cb;">
      <tr><td style="padding:22px 24px;background:#10100f;color:#ece9e0;">
        <div style="font-size:18px;font-weight:700;letter-spacing:1px;font-family:Arial,sans-serif;direction:ltr;text-align:right;">ALIMODES</div>
        <div style="margin-top:6px;font-size:13px;color:#c9c6bd;">درخواست سفارش جدید</div>
      </td></tr>
      <tr><td style="padding:8px 10px 4px;">
        <table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px;">${htmlRows}</table>
      </td></tr>
      <tr><td style="padding:14px 24px 22px;font-size:12px;color:#8a877f;">این ایمیل به‌صورت خودکار از فرم سفارش وب‌سایت ارسال شده است.</td></tr>
    </table>
  </body>
</html>`;

  const text =
    rows.map(([label, value]) => `${label}: ${value}`).join('\n') + `\n\nIP: ${requestMeta.ip}`;

  return { subject, html, text };
}

async function sendWithResend({ subject, html, text }, env) {
  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [env.OWNER_EMAIL],
      subject,
      html,
      text,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload && payload.message ? payload.message : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return payload;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    // Vercel may provide a pre-parsed body.
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100 * 1024) {
        reject(new Error('payload-too-large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('invalid-json'));
      }
    });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, message: 'فقط درخواست POST پذیرفته می‌شود.' });
    return;
  }

  const env = process.env;
  const ip = getClientIp(req);

  try {
    const body = await readBody(req);

    // Honeypot: a hidden field real users never fill. If present, silently drop.
    if (body && typeof body.website === 'string' && body.website.trim() !== '') {
      res.status(200).json({ ok: true, message: 'درخواست شما ثبت شد.' });
      return;
    }

    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        message: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
      });
      return;
    }

    const { data, errors } = validate(body);
    if (Object.keys(errors).length) {
      res.status(400).json({ ok: false, message: 'اطلاعات واردشده معتبر نیست.', errors });
      return;
    }

    if (isDuplicate(data.email, data.projectId)) {
      res.status(409).json({
        ok: false,
        message: 'درخواست مشابهی به‌تازگی ثبت شده است. لطفاً کمی بعد دوباره تلاش کنید.',
      });
      return;
    }

    const missing = ['RESEND_API_KEY', 'OWNER_EMAIL', 'EMAIL_FROM'].filter((key) => !env[key]);
    if (missing.length) {
      console.error('[order] Missing email configuration:', missing.join(', '));
      res.status(500).json({
        ok: false,
        message: 'ارسال درخواست با مشکل مواجه شد. لطفاً دوباره تلاش کنید.',
      });
      return;
    }

    const submittedAt = new Date();
    const origin = resolveSiteOrigin(req, env);
    const emailData = Object.assign({}, data, {
      previewUrl: absolutePreviewUrl(data.previewUrl, origin),
    });
    const email = buildEmail(emailData, submittedAt, { ip });
    await sendWithResend(email, env);

    res.status(200).json({
      ok: true,
      message: 'درخواست شما با موفقیت ثبت شد. به‌زودی با شما تماس خواهیم گرفت.',
    });
  } catch (error) {
    const reason = error && error.message ? error.message : 'unknown-error';
    console.error('[order] delivery failed:', reason);
    const message =
      reason === 'payload-too-large' || reason === 'invalid-json'
        ? 'محتوای درخواست نامعتبر است.'
        : 'ارسال درخواست با مشکل مواجه شد. لطفاً دوباره تلاش کنید.';
    res.status(reason === 'payload-too-large' ? 413 : 500).json({ ok: false, message });
  }
};

