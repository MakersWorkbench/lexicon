// Asset packs beside games, categories in the counts, and scans that do not hold up the window.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-packs-')), game = path.join(dir, 'game'), pack = path.join(dir, 'pack'); process.env.LEXICON_DATA = path.join(dir, 'data'); process.env.LEXICON_CONFIG = path.join(dir, 'config.json'); process.env.LEXICON_NO_WATCH = '1';
const sharp = (await import('sharp')).default, noise = (seed, size = 48) => { const b = Buffer.alloc(size * size * 3); let s = seed; for (let i = 0; i < b.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; b[i] = s >> 16; } return sharp(b, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer(); };
const tri = name => { const b = Buffer.alloc(36); [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => b.writeFloatLE(v, i * 4)); return JSON.stringify({ asset: { version: '2.0' }, extras: { pad: name.repeat(120) }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36, uri: `data:application/octet-stream;base64,${b.toString('base64')}` }] }); };
const put = (root, f, data) => { const p = path.join(root, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
put(pack, 'dist/tower.gltf', tri('Tower')); put(pack, 'lamp.gltf', tri('Lamp')); put(pack, 'readme.js', "load('lamp.gltf')");
put(game, 'models/lamp-post.gltf', fs.readFileSync(path.join(pack, 'lamp.gltf'))); put(game, 'models/sawblade.gltf', tri('Saw')); put(game, 'models/widget.gltf', tri('Widget')); put(game, 'vendor/kenney-cars/van.gltf', tri('Van')); put(game, 'store/rug.png', await noise(3)); put(game, 'src/game.js', "load('models/lamp-post.gltf');\n");
const P = { id: 'game', name: 'game', engine: 'test', root: game.replaceAll('\\', '/'), sources: [], shipped: [], history: [], code: ['src'], ignore: [], downloaded: ['store/**'], categories: { trap: ['sawblade'] } }, save = p => fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [p] })); save(P);
const { call } = await import('../src/ops.js'), ids = async i => (await call('search', i)).items.map(x => x.id).sort(); let server;
test.after(async () => { await new Promise(r => server ? (server.close(r), server.closeAllConnections()) : r()); (await import('../src/core/db.js')).db.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }); });

test('a pack is listed apart, keeps its source and license, and is read without looking for code', async () => {
  await call('scan'); const o = await call('project_add', { name: 'City Pack', root: pack, downloaded: true, from: 'https://example.com/city', license: 'CC0' }); assert.equal(o.project.engine, 'Asset pack'); assert.deepEqual(o.project.shipped, []);
  const p = (await call('overview')).projects.find(x => x.id === 'city-pack'); assert.deepEqual([p.downloaded, p.from, p.license, p.counts.model], [true, 'https://example.com/city', 'CC0', 2]); assert.ok(!('downloaded' in (await call('overview')).projects[0]));
  const d = await call('get', { id: 'city-pack:dist/tower.gltf' }); assert.deepEqual(d.pack, { id: 'city-pack', name: 'City Pack', from: 'https://example.com/city', license: 'CC0' }); assert.equal(d.usage, null); assert.ok(d.autoTags.includes('downloaded'));
});
test('a game knows which of its files were downloaded', async () => {
  assert.deepEqual(await ids({ downloaded: true, project: ['game'] }), ['game:models/lamp-post.gltf', 'game:store/rug.png', 'game:vendor/kenney-cars/van.gltf']); assert.equal((await call('get', { id: 'game:models/lamp-post.gltf' })).pack.license, 'CC0');
  assert.deepEqual(await ids({ downloaded: false, kind: ['model'] }), ['game:models/sawblade.gltf', 'game:models/widget.gltf']); assert.deepEqual(await ids({ query: 'is:downloaded lamp', project: ['game'] }), ['game:models/lamp-post.gltf']);
  await call('organize', { ids: ['game:models/widget.gltf'], addTags: ['downloaded'] }); assert.ok((await ids({ downloaded: true })).includes('game:models/widget.gltf')); await call('organize', { ids: ['game:models/widget.gltf'], removeTags: ['downloaded'] }); assert.ok(!(await ids({ downloaded: true })).includes('game:models/widget.gltf'));
});
test('packs are not nagged about, and are neither used nor unused', async () => {
  const l = (await call('problems', {})).items; assert.ok(!l.some(p => p.project === 'city-pack' && ['unused', 'no source file', 'duplicate'].includes(p.type)), JSON.stringify(l)); assert.ok(!l.some(p => p.type === 'duplicate')); assert.ok(l.some(p => p.id === 'game:models/widget.gltf' && p.type === 'no source file'));
  for (const usage of ['used', 'unused']) assert.ok(!(await ids({ usage })).some(x => x.startsWith('city-pack'))); assert.ok(!(await ids({ query: 'is:used' })).some(x => x.startsWith('city-pack')));
});
test('a changed setting counts at once, without a scan', async () => {
  const c = JSON.parse(fs.readFileSync(process.env.LEXICON_CONFIG, 'utf8')); c.projects[0].downloaded = false; await new Promise(r => setTimeout(r, 20)); fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify(c)); assert.deepEqual(await ids({ downloaded: true, project: ['game'] }), ['game:models/lamp-post.gltf']);
});
test('categories: a game\'s own words, and what has none can be found', async () => { const r = await call('search', { kind: ['model'], project: ['game'] }); assert.equal(r.facets.category.trap, 1); assert.ok((await ids({ category: ['none'], kind: ['model'] })).includes('game:models/widget.gltf')); });

test('the server answers while it scans, and a failed scan does not end the thread', async () => {
  const { start } = await import('../src/server.js'), port = await new Promise(ok => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); }); server = await start({ port });
  for (let i = 0; i < 60; i++) put(game, `many/tile_${i}.png`, await noise(i + 10)); const said = [], { monitorEventLoopDelay } = await import('node:perf_hooks'), m = monitorEventLoopDelay({ resolution: 5 }); m.enable();
  const [r, hits] = await Promise.all([call('scan', { projects: ['game'] }, { say: t => said.push(t) }), fetch(`http://127.0.0.1:${port}/api/v1/assets?limit=1`).then(x => x.status)]); m.disable(); assert.equal(hits, 200); assert.equal(r.projects[0].error, undefined); assert.ok(r.projects[0].assets >= 60); assert.ok(m.max / 1e6 < 1000, `held up for ${m.max / 1e6} ms`);
  const { scanProject } = await import('../src/scan/scan.js'); await assert.rejects(scanProject({ id: 'x', name: 'X', root: path.join(dir, 'nowhere') }), /was not found/); assert.equal((await call('scan', { projects: ['game'] })).projects[0].versions, 0);
});
