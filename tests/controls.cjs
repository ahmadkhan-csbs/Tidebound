// Exercise the game's actual input handlers without starting WebGL or audio.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const src = readFileSync(join(__dirname, '../src/game.js'), 'utf8');
const events = {};
const modes = [];
const hud = { classList: { toggle: () => !hud.inert } };
const button = { dataset: { key: 'w' }, setPointerCapture() {} };
const listen = (type, fn) => { events[type] = fn; };
const ctx = {
  window: { addEventListener: listen },
  document: { addEventListener: listen, querySelectorAll: () => [button] },
  dialogMode: mode => modes.push(mode),
  $: id => id === "hud" ? hud : {}, setTimeout() {}, clearTimeout() {}, dragEnd() {},
  performance: { now: () => 0 }, loudness() {}
};
vm.runInNewContext(src.slice(0, src.indexOf('function spring(')) +
  src.slice(src.indexOf('const keySource='), src.indexOf('window.onresize')) +
  '\nthis.held = down;', ctx);
const press = (key, extra) => events.keydown({key, preventDefault() {}, ...extra});
const release = key => events.keyup({key});

for (const [key, alias] of [['w','ArrowUp'], ['s','ArrowDown'], ['a','ArrowLeft'], ['d','ArrowRight']]) {
  press(key);
  press(alias);
  release(alias);
  assert.equal(ctx.held(key), 1, key);
  release(key.toUpperCase());
  assert.equal(ctx.held(key), 0);
}
button.onpointerdown({pointerId: 1});
button.onpointerdown({pointerId: 2});
button.onlostpointercapture({pointerId: 1});
assert.equal(ctx.held('w'), 1);
press('w');
button.onlostpointercapture({pointerId: 2});
assert.equal(ctx.held('w'), 1);
events.blur();
assert.equal(ctx.held('w'), 0);
press('w', {ctrlKey:true});
assert.equal(ctx.held('w'), 0);
press(' ');
ctx.document.hidden = true;
events.visibilitychange();
assert.equal(ctx.held(' '), 0);
console.log('PASS alternate keys, simultaneous pointers, focus loss and hidden tab');

// Tab must reach the first HUD control when nothing has focus yet.
ctx.document.activeElement = ctx.document.body = {};
press('Tab', { preventDefault: () => assert.fail('Tab was intercepted') });
press('l', { ctrlKey: true });
press('l', { repeat: true });
assert.deepEqual(modes, []);
press('L');
assert.deepEqual(modes, ['mapview']);
press('h');
assert.equal(hud.inert, true);
press('h');
assert.equal(hud.inert, false);
console.log('PASS keyboard navigation, lake map shortcut and hidden controls');
