const fs = require('fs');
const h = JSON.parse(fs.readFileSync('C:\\Users\\lenovo\\Desktop\\personal\\_harvest.json', 'utf8'));
h.blocks.forEach(b => {
  const keys = ['.about-grid', '.createband', '.about-globe-big', '.tile.light'].filter(k => b.css.includes(k));
  if (keys.length) {
    console.log(b.id, keys.join(','), '| starts:', JSON.stringify(b.css.slice(0, 50)));
  }
});
