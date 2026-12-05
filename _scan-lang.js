// Scan customer-facing HTML for leftover English UI text (excluding brand/technical).
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Extract visible text nodes by stripping tags, scripts, styles, comments.
let body = html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ');

// Visible text inside tags
const texts = [];
body.replace(/>([^<]+)</g, (m, t) => { texts.push(t); return m; });

// Also check a few attributes that surface to users.
const attrs = [];
const attrRe = /(?:aria-label|placeholder|title|alt|aria-describedby)="([^"]+)"/g;
let am;
while ((am = attrRe.exec(html))) attrs.push(am[1]);

const allow = /ALIMODES|https?:|mailto:|example\.com|name@|\.mp4|\.html|project-\d+/i;
const englishWord = /[A-Za-z]{2,}/;

let found = 0;
for (const t of texts.concat(attrs)) {
  const s = t.trim();
  if (!s || allow.test(s)) continue;
  if (englishWord.test(s)) {
    console.log('ENGLISH? ' + JSON.stringify(s));
    found++;
  }
}
console.log(found ? `\n${found} candidate(s) above.` : 'No leftover English UI strings.');
