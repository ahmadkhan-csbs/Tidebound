// Source files share one closure. Keep the dependency order below.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const modules = ['engine', 'models', 'water', 'gpu', 'game'];
const source = modules
  .map(name => fs.readFileSync(path.join(root, 'src', name + '.js'), 'utf8'))
  .join('\n');
const bundle = '(()=>{\n' + source + '\n})();\n';

new Function(bundle); // Check the combined scope before replacing a working build.
fs.writeFileSync(path.join(root, 'dist', 'lake.js'), bundle);
