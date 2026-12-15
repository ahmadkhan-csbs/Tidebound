// Build a portable copy that runs from file:// without a local server.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
require('./pack.cjs');

const root = path.resolve(__dirname, '..');
const read = (file, encoding = 'utf8') =>
  fs.readFileSync(path.join(root, 'dist', file), encoding);

const css = read('style.css').replace(/url\((\w+\.woff)\)/g, (_, name) =>
  'url(data:font/woff;base64,' + read(name, 'base64') + ')'
);
const js = read('lake.js').replace('range.jpg', () =>
  'data:image/jpeg;base64,' + read('range.jpg', 'base64')
);
const licenses = read('font-licenses.txt').replace(/</g, '&lt;');
const html = read('index.html')
  .replace('<link rel="preload" as="image" href="range.jpg">', '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace('<script src="lake.js"></script>', () => '<script>' + js + '</script>')
  .replace('</body>', () => '<template id="licenses">' + licenses + '</template></body>');

assert.doesNotMatch(html, /range\.jpg|lake\.js|style\.css/);
assert.equal((html.match(/data:font\/woff;base64/g) || []).length, 4);
assert.ok(html.includes('data:image/jpeg;base64,'));
new Function(js);
fs.writeFileSync(path.join(root, 'Tidebound.html'), html);
console.log('Built Tidebound.html (' + Buffer.byteLength(html) + ' bytes)');
