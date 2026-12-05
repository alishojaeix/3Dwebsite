const fs = require('fs');
const P = 'C:\\Users\\lenovo\\Desktop\\personal\\index.html';
let s = fs.readFileSync(P, 'utf8');
if (!s.includes('__errs')) {
  const inject = '<body>\n<script>window.__errs=[];window.addEventListener("error",e=>window.__errs.push("ERR: "+(e.message||e.type)+" @"+(e.lineno||0)));window.addEventListener("unhandledrejection",e=>window.__errs.push("REJ: "+(e.reason&&e.reason.message?e.reason.message:String(e.reason))));</script>';
  const i = s.indexOf('<body>');
  if (i < 0) throw new Error('no body');
  s = s.slice(0, i) + inject + s.slice(i + '<body>'.length);
  fs.writeFileSync(P, s, 'utf8');
  console.log('injected, bytes', s.length);
} else console.log('already');
