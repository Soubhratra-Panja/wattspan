'use strict';
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');
const html = read('index.html')
  .replace('<link rel="manifest" href="manifest.webmanifest">', '')
  .replace(/<link rel="manifest"[^>]+>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + read('style.css') + '</style>')
  .replace(
    /<script defer src="([^"]+)"><\/script>/g,
    (_, f) => '<script>window.addEventListener("DOMContentLoaded",()=>{\n' + read(f) + '\n});</script>',
  )
  .replaceAll(
    '"mark.svg"',
    '"data:image/svg+xml;base64,' + Buffer.from(read('mark.svg')).toString('base64') + '"',
  );
if (/<script[^>]*src=|<link rel="stylesheet"/.test(html)) throw Error('Missing resources');
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/WattSpan.html', html);
fs.writeFileSync(
  'build/example-plan.html',
  require('./display.js').report(require('./engine.js').suggest(require('./engine.js').example()).plan),
);
