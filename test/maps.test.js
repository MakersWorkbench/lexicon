// A made-up game with two places. The harbour names its files the way real games do: put together while the code runs. The island borrows code from the harbour.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-map-')), game = path.join(dir, 'game'), other = path.join(dir, 'other'); process.env.LEXICON_DATA = path.join(dir, 'data'); process.env.LEXICON_CONFIG = path.join(dir, 'config.json');
const G = (f, t) => { const to = path.join(game, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, t); };
function gltf(name, material) { const b = Buffer.alloc(36); [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => b.writeFloatLE(v, i * 4)); return JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }], materials: [{ name: material }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36, uri: `data:application/octet-stream;base64,${b.toString('base64')}` }] }); }
const PNG = n => Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), Buffer.from(n)]);
for (const [n, m] of [['crane', 'steel'], ['pier', 'timber'], ['palm', 'leaf'], ['rocket', 'steel']]) G(`public/models/${n}.gltf`, gltf(n, m));
for (const n of ['water_c', 'water_n', 'steel_c', 'timber_c', 'wear_crane', 'sand_c', 'rocket_c', 'unrelated']) G(`public/tex/${n}.png`, PNG(n)); G('public/land/harbour.bin', 'heights'); G('public/land/island.bin', 'more heights');
const filler = Array.from({ length: 22 }, (_, i) => `  const step${i} = () => scene.tick(${i});`).join('\n');
G('src/surface.js', "export const tile = n => loader.load(`/tex/${n}.png`);\nexport async function dress(model, name) { await tile('wear_' + name); for (const k of model.names) await tile(k + '_c'); }\n");
G('src/numbers.js', 'export const LEVEL = 3;\n');
G('src/harbour.js', `// Harbour: a working port at dawn, with cranes over the water.\nimport { dress, tile } from './surface.js';\nimport { LEVEL } from './numbers.js';\nexport const breathe = 1;\nexport class Harbour {\n  async load() {\n    const glb = n => loader.load(\`/models/\${n}.gltf\`), pic = f => loader.load('/tex/' + f + '.png');\n    const land = await fetch('/land/harbour.bin'), [crane, pier] = await Promise.all([glb('crane'), glb('pier')]);\n    await pic('water_c'); await tile('water_n'); await dress(crane, 'crane');\n  }\n}\n${filler}\n`);
G('src/island.js', `import { breathe } from './harbour.js';\nexport class Island {\n  async load() {\n    const pic = f => loader.load(\`/tex/\${f}.png\`); await fetch('/land/island.bin'); await loader.load('/models/palm.gltf'); await pic('sand_c'); await loader.load(\`/sky/\${hour}.png\`);\n  }\n}\n${filler}\n`);
G('src/main.js', "import { Harbour } from './harbour.js';\nimport { Island } from './island.js';\nconst harbour = new Harbour(), island = new Island();\n");
G('art/harbour/land.py', 'print("land")\n'); G('art/harbour/fetch.py', 'print("fetch")\n'); G('art/harbour/draft.py', 'print("old")\n'); G('art/harbour/data/tiles.las', 'x'.repeat(5000)); G('art/harbour/CREDITS.md', '# Credits\n'); G('shots/dawn.png', PNG('dawn')); G('shots/noon.png', PNG('noon')); G('package.json', '{"dependencies":{"three":"^0.188.0"}}'); fs.mkdirSync(other);
const P = (id, root, more = {}) => ({ id, name: id, engine: 'test', root: root.replaceAll('\\', '/'), sources: [], shipped: [], history: [], code: [''], ignore: [], ...more }); fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [P('game', game, { sources: ['public'], code: ['src'] }), P('other', other)] }));
const { call } = await import('../src/ops.js'), ID = 'game:~play/src/harbour.js', ISLAND = 'game:~play/src/island.js', paths = (d, ...roles) => d.files.filter(f => !roles.length || roles.includes(f.role)).map(f => f.path).sort();
const FACTS = { place: 'Made up', size: '2 by 3 km', scale: '1 unit is 1 metre', setting: 'harbour', sources: [{ what: 'Ground heights', from: 'City survey', url: 'https://example.com/survey', license: 'CC BY 4.0', credit: 'City survey, CC BY 4.0' }], recipe: ['art/harbour/*.py', '!art/harbour/draft.py'], credits: ['art/harbour/CREDITS.md'], pictures: ['shots/dawn.png', 'shots/noon.png'], raw: [{ path: 'art/harbour/data', get: 'python art/harbour/fetch.py' }], steps: ['python art/harbour/fetch.py', 'python art/harbour/land.py'], tips: ['Call load() before you draw it.'] };
test.after(async () => { const { db } = await import('../src/core/db.js'); db?.close?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });

test('a code file becomes a map that holds everything it loads, and nothing else', async () => {
  const o = await call('map_save', { project: 'game', entry: 'src/harbour.js', ...FACTS }), d = await call('get', { id: ID }); assert.equal(o.id, ID); assert.equal(d.kind, 'map'); assert.equal(d.title, 'Harbour'); assert.equal(d.category, 'harbour');
  assert.deepEqual(paths(d, 'code', 'model', 'texture', 'other', 'data'), ['public/land/harbour.bin', 'public/models/crane.gltf', 'public/models/pier.gltf', 'public/tex/steel_c.png', 'public/tex/timber_c.png', 'public/tex/water_c.png', 'public/tex/water_n.png', 'public/tex/wear_crane.png', 'src/harbour.js', 'src/numbers.js', 'src/surface.js']);
  assert.deepEqual(paths(d, 'recipe'), ['art/harbour/fetch.py', 'art/harbour/land.py']); assert.deepEqual(paths(d, 'credit'), ['art/harbour/CREDITS.md']); assert.deepEqual(d.connect.namedWhileRunning, []); assert.deepEqual(o.unclear, []); assert.deepEqual(o.problems, []);
  assert.equal(d.map.raw[0].bytes, 5000); assert.ok(!paths(d).some(f => f.endsWith('.las'))); assert.equal(d.map.sources[0].license, 'CC BY 4.0'); assert.equal(d.view.kind, 'texture'); assert.equal(d.view.pictures.length, 2);
});
test('a map that borrows code does not bring the other place along, and says what it could not work out', async () => {
  const o = await call('map_save', { project: 'game', entry: 'src/island.js', title: 'Palm Island' }), d = await call('get', { id: ISLAND }); assert.deepEqual(paths(d, 'model', 'texture', 'other'), ['public/land/island.bin', 'public/models/palm.gltf', 'public/tex/sand_c.png']); assert.ok(paths(d, 'code').includes('src/harbour.js'));
  assert.deepEqual(o.unclear, ['/sky/${hour}.png']); assert.ok(o.problems.some(p => /No sources/.test(p))); assert.ok((await call('problems', { project: 'game', type: 'no license' })).items.some(p => p.id === ISLAND));
});
test('maps are found by kind, place and source', async () => {
  assert.deepEqual((await call('search', { kind: ['map'] })).items.map(x => x.title).sort(), ['Harbour', 'Palm Island']); assert.equal((await call('search', { query: 'harbour map' })).items[0].id, ID); assert.ok((await call('search', { query: 'city survey' })).items.some(x => x.id === ID)); assert.equal((await call('overview')).projects[0].counts.map, 2);
});
test('a change keeps the rest, and an empty value takes it away', async () => {
  await call('map_save', { id: ID, size: '4 by 3 km', tips: [] }); const m = (await call('get', { id: ID })).map; assert.equal(m.size, '4 by 3 km'); assert.equal(m.place, 'Made up'); assert.equal(m.tips, undefined); assert.equal(m.sources.length, 1); await call('map_save', { id: ID, tips: FACTS.tips });
  await assert.rejects(async () => call('map_save', { id: ID, sources: [{ what: 'x', from: 'y', url: 'javascript:alert(1)' }] })); await assert.rejects(async () => call('map_save', { project: 'game', entry: '../config.json' }));
});
test('new land is a new version, and it can be put back', async () => {
  const before = (await call('versions', { id: ID })).versions.find(v => v.current).n; G('public/land/harbour.bin', 'new heights!'); const at = new Date(Date.now() + 60000); fs.utimesSync(path.join(game, 'public/land/harbour.bin'), at, at); await call('scan'); const now = (await call('versions', { id: ID })).versions.find(v => v.current).n; assert.ok(now > before);
  assert.deepEqual((await call('compare_versions', { id: ID, from: before, to: now })).files, ['public/land/harbour.bin']); await call('restore', { id: ID, version: before }); assert.equal(fs.readFileSync(path.join(game, 'public/land/harbour.bin'), 'utf8'), 'heights');
});
test('a copy brings the place, its credits and a page, and leaves the build files unless asked', async () => {
  const o = await call('copy_to_project', { id: ID, project: 'other', folder: 'maps/harbour' }), has = f => fs.existsSync(path.join(other, 'maps/harbour', f)); assert.ok(has('src/harbour.js') && has('public/land/harbour.bin') && has('public/tex/wear_crane.png') && has('art/harbour/CREDITS.md')); assert.ok(!has('art/harbour/land.py') && !has('shots/dawn.png'));
  assert.equal(o.page, 'maps/harbour/MAP-harbour.md'); const page = fs.readFileSync(path.join(other, o.page), 'utf8'); assert.match(page, /CC BY 4\.0/); assert.match(page, /Credit: "City survey, CC BY 4\.0"/); assert.match(page, /4 by 3 km/); assert.match(page, /Call load\(\)/); assert.match(o.leftBehind, /4 files/);
  await call('copy_to_project', { id: ID, project: 'other', folder: 'full', recipe: true }); assert.ok(fs.existsSync(path.join(other, 'full/art/harbour/land.py')));
});
test('a map whose files are all in one folder keeps that folder', async () => {
  G('src/sky.js', `export class Sky { draw() {} }\n${filler}\n`); await call('map_save', { project: 'game', entry: 'src/sky.js', title: 'Sky' }); await call('copy_to_project', { id: 'game:~play/src/sky.js', project: 'other', folder: 'sky' }); assert.ok(fs.existsSync(path.join(other, 'sky/src/sky.js')));
  const { bundle } = await import('../src/core/library.js'), z = await bundle('game:~play/src/sky.js'); assert.match(z.data.toString('latin1'), /src\/sky\.js/);
});
test('its cover is its first picture', async () => { const { pendingPictures, pictures } = await import('../src/render/render.js'); assert.ok(!(await pendingPictures('game')).some(([r]) => r.id === ID), 'its cover is made when it is saved'); assert.ok((await call('search', { project: ['game'], limit: 100 })).items.find(x => x.id === ID).thumb); const { ops } = await import('../src/ops.js'); assert.ok(ops.map_save && pictures); const l = await call('view', { id: ID }); assert.equal(l.images.length, 1); });
test('build files count as work, so they stay here unless code is sent', async () => { const { isWork } = await import('../src/core/playable.js'); assert.ok(isWork({ role: 'recipe' })); assert.ok(!isWork({ role: 'credit' })); });
test('it can go back to being a playable', async () => { await call('map_save', { id: ISLAND, plain: true }); assert.equal((await call('get', { id: ISLAND })).kind, 'playable'); assert.equal((await call('get', { id: ISLAND })).map, undefined); });
