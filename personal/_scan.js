const fs = require('fs');
const path = require('path');
const base = 'C:\\Users\\lenovo\\Desktop\\personal\\_imgscan.txt';
const lines = fs.readFileSync(base, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
const sections = {};
let cur = null;
for (const l of lines) {
  if (/^=== /.test(l)) { cur = l.slice(4).trim(); sections[cur] = []; continue; }
  if (cur && l.trim()) sections[cur].push(l.trim());
}
const report = [];
for (const [k, v] of Object.entries(sections)) {
  const rows = [];
  for (const l of v) {
    const m = l.match(/^(\d+) x (\d+)\s+([\d.]+)\s+(PORTRAIT)?\s+([\d.]+)KB\s+(\S+)\s+(.*)$/);
    if (!m) { rows.push({ raw: l }); continue; }
    rows.push({ w: +m[1], h: +m[2], ratio: +m[3], portrait: !!m[4], kb: +m[5], date: m[6], p: m[7] });
  }
  report.push({ dir: k, count: rows.length, rows });
}
const summary = report.map(r => {
  const port = r.rows.filter(x => x.portrait);
  const near = r.rows.filter(x => x.w && Math.abs(x.ratio - 0.75) < 0.02 && x.w > 500);
  const real = port.filter(x => x.w > 200 && x.kb > 30 && !/screenshot|shot|qa\\|shots/i.test(x.p));
  return { dir: r.dir, total: r.count, portrait: port.length, near34: near.length, realCandidates: real.slice(0, 25) };
});
const out = [];
for (const s of summary) {
  out.push(`=== ${s.dir}  total=${s.total} portrait=${s.portrait} near3:4=${s.near34}`);
  s.realCandidates.forEach(c => out.push(`   ${c.w}x${c.h} ${c.ratio} ${c.kb}KB ${c.date}  ${c.p}`));
}
fs.writeFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_scan_report.txt', out.join('\n'), 'utf8');
console.log(out.join('\n'));

