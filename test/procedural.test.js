// A made-up game that makes an island and a tree from a seed. Lexicon keeps how each is made, and never runs the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-made-')), game = path.join(dir, 'game'), other = path.join(dir, 'other'); process.env.LEXICON_DATA = path.join(dir, 'data'); process.env.LEXICON_CONFIG = path.join(dir, 'config.json');
const G = (f, t) => { const to = path.join(game, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, t); }, PNG = n => Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), Buffer.from(n)]);
G('src/random.js', 'export const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;\n'); G('src/island.js', "// Island: a small island grown from noise.\nimport { random } from './random.js';\nthrow new Error('Lexicon ran the code');\nexport class Island {\n  constructor({ seed = 7, size = 400, biome = 'palm' }) { this.next = random(seed); }\n}\n"); G('src/tree.js', "import { random } from './random.js';\nexport function growTree(seed, height) { return loader.load('/tex/bark.png'); }\n");
G('public/tex/bark.png', PNG('bark')); G('shots/twin.png', PNG('twin')); G('shots/oak.png', PNG('oak')); G('shots/notes.txt', 'x'); fs.mkdirSync(other);
const P = (id, root) => ({ id, name: id, engine: 'test', root: root.replaceAll('\\', '/'), sources: id === 'game' ? ['public'] : [], shipped: [], history: [], code: id === 'game' ? ['src'] : [''], ignore: [] }); fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [P('game', game), P('other', other)] }));
const { call } = await import('../src/ops.js'), ISLAND = 'game:~play/src/island.js', TREE = 'game:~play/src/tree.js', get = id => call('get', { id }), save = i => call('procedural_save', i);
test.after(async () => { (await import('../src/core/db.js')).db.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });

test('a map made by code keeps its seed, settings and good results', async () => {
  const o = await save({ project: 'game', entry: 'src/island.js', as: 'map', category: 'island', call: 'new Island({ seed, size })', seed: '7', repeats: true, settings: [{ name: 'size', value: 400, from: 100, to: 2000, about: 'Metres across' }, { name: 'biome', value: 'palm', choices: ['palm', 'pine'] }], keep: [{ name: 'Twin bays', seed: '42', settings: { size: 900 }, picture: 'shots/twin.png' }] }), d = await get(ISLAND);
  assert.equal(o.id, ISLAND); assert.equal(d.kind, 'map'); assert.equal(d.category, 'island'); assert.equal(d.procedural.settings[0].to, 2000); assert.equal(d.procedural.results[0].shot.path, 'shots/twin.png'); assert.equal(d.view.kind, 'texture'); assert.deepEqual(d.files.filter(f => f.role === 'code').map(f => f.path).sort(), ['src/island.js', 'src/random.js']);
  assert.deepEqual(o.problems, []); assert.ok(d.autoTags.includes('procedural'));
});
test('a single thing works without being a map, and shows a picture of what it made', async () => {
  const o = await save({ project: 'game', entry: 'src/tree.js', title: 'Oak maker', category: 'tree', keep: [{ name: 'Old oak', seed: '3', picture: 'shots/oak.png' }] }), d = await get(TREE); assert.equal(o.kind, 'playable'); assert.equal(d.category, 'tree'); assert.equal(d.map, undefined); assert.equal(d.view.pictures.length, 1); assert.ok(d.files.some(f => f.path === 'public/tex/bark.png'));
  const { pendingPictures } = await import('../src/render/render.js'); assert.ok(!(await pendingPictures('game')).some(([r]) => r.id === TREE), 'its cover is made when it is saved'); assert.ok((await call('search', { project: ['game'], limit: 100 })).items.find(x => x.id === TREE).thumb);
});
test('they are found by what they are, by a setting and by a kept result', async () => {
  const find = async q => (await call('search', q)).items.map(x => x.id); assert.deepEqual((await find({ tag: 'procedural' })).sort(), [ISLAND, TREE]); assert.equal((await find({ query: 'twin bays' }))[0], ISLAND); assert.ok((await find({ query: 'procedural tree' })).includes(TREE)); assert.ok((await find({ query: 'biome' })).includes(ISLAND));
});
test('results are added, replaced and forgotten one at a time, and mistakes change nothing', async () => {
  await save({ id: ISLAND, keep: [{ name: 'Long reef', seed: '9' }] }); await save({ id: ISLAND, keep: [{ name: 'twin bays', seed: '43' }] }); let g = (await get(ISLAND)).procedural; assert.deepEqual(g.results.map(r => [r.name, r.seed]), [['twin bays', '43'], ['Long reef', '9']]); assert.equal(g.settings.length, 2); assert.equal(g.seed, '7');
  const before = fs.readFileSync(process.env.LEXICON_CONFIG, 'utf8');
  for (const bad of [{ keep: [{ name: 'x', settings: { colour: 'red' } }] }, { keep: [{ name: 'x', picture: '../config.json' }] }, { keep: [{ name: 'x', picture: 'shots/notes.txt' }] }, { drop: ['nothing'] }, { settings: [{ name: 'a', from: 5, to: 1 }] }, { settings: [{ name: 'a' }, { name: 'a' }] }]) await assert.rejects(save({ id: ISLAND, ...bad }), JSON.stringify(bad));
  assert.equal(fs.readFileSync(process.env.LEXICON_CONFIG, 'utf8'), before); await save({ id: ISLAND, drop: ['Long reef'], seed: '' }); g = (await get(ISLAND)).procedural; assert.equal(g.results.length, 1); assert.equal(g.seed, undefined);
});
test('a copy brings a page that says how to make one', async () => {
  const o = await call('copy_to_project', { id: ISLAND, project: 'other', folder: 'island' }), t = fs.readFileSync(path.join(other, o.page), 'utf8'); assert.match(o.page, /MAP-/); assert.match(t, /new Island\(\{ seed, size \}\)/); assert.match(t, /`size`: `400`, from 100 to 2000\. Metres across/); assert.match(t, /one of palm, pine/); assert.match(t, /twin bays: seed `43`/); assert.match(t, /made only by its code/);
  const k = await call('copy_to_project', { id: TREE, project: 'other', folder: 'tree' }); assert.match(k.page, /MAKE-oak-maker\.md$/); assert.ok(!k.copied.some(f => /shots/.test(f)));
});
test('changing the code is a new version, and it can stop being procedural', async () => {
  const n = async () => (await call('versions', { id: TREE })).versions.length, a = await n(); G('src/tree.js', fs.readFileSync(path.join(game, 'src/tree.js'), 'utf8') + 'export const LEAVES = 40;\n'); const at = new Date(Date.now() + 60000); fs.utimesSync(path.join(game, 'src/tree.js'), at, at); await call('scan'); assert.ok(await n() > a);
  await save({ id: TREE, plain: true }); const d = await get(TREE); assert.equal(d.procedural, undefined); assert.equal(d.kind, 'playable'); await save({ id: ISLAND, plain: true }); assert.equal((await get(ISLAND)).kind, 'map');
});
