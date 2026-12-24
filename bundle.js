'use strict';
// Inline only the fixed assets in this directory. No build dependencies.
const fs = require('node:fs');
const read = name => fs.readFileSync(require('node:path').join(__dirname, name), 'utf8');
const page = read('index.html')
  .replace("script-src 'self'", "script-src 'unsafe-inline'")
  .replace('<link rel="stylesheet" href="screen.css">', () => '<style>' + read('screen.css') + '</style>')
  .replace(/<script src="(model|samples|dataset|app)\.js"><\/script>/g, (_,name) => '<script>' + read(name + '.js') + '</script>')
  .replace('</body>', () => '<!--\n' + read('LICENSE') + '-->\n</body>');
fs.writeFileSync(process.argv[2] || 'teachbyline.html', page);
