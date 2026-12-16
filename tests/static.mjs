import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { mount } from '../game/main.js';
import { menu, multiplayer } from '../game/ui.js';

assert.equal(typeof mount, 'function');
const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const css = await readFile(new URL('style.css', root), 'utf8');
const resources = [
  ...[...(html + menu()).matchAll(/(?:href|src)="([^"]+)"/g)].map(match => match[1]),
  ...[...css.matchAll(/url\(([^)]+)\)/g)].map(match => match[1]),
];
assert(resources.length >= 7);
for (const path of resources) {
  assert(path.startsWith('./'), 'Expected a project-relative path for ' + path);
  await access(new URL(path, root));
}

assert.match(multiplayer(), /data-act="local"/);
assert.match(multiplayer(), /href="https:\/\/padel-rush-arcade\.fpiaggio\.chatgpt\.site\/#multijugador"/);
assert.match(multiplayer('#sala=abc234'), /#sala=ABC234"/);
assert.doesNotMatch(multiplayer('#sala=BAD!!!'), /#sala=/);
console.log('Project-relative assets, module imports and online room links OK.');
