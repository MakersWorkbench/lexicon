// Runs against a small made-up game in a temporary folder. The real library and games are never opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-test-')), game = path.join(dir, 'game'), other = path.join(dir, 'other'); process.env.LEXICON_DATA = path.join(dir, 'data'); process.env.LEXICON_CONFIG = path.join(dir, 'config.json');
const sharp = (await import('sharp')).default, png = c => sharp({ create: { width: 64, height: 32, channels: 3, background: c } }).png().toBuffer();
/** A one-triangle .gltf with a buffer and texture beside it, so versions have to carry more than one file. */
function gltf(size, uri = 'paint.png') { const b = Buffer.alloc(60); [[0, 0, 0], [size, 0, 0], [0, size, 0]].flat().forEach((v, i) => b.writeFloatLE(v, i * 4)); [0, 0, 1, 0, 0, 1].forEach((v, i) => b.writeFloatLE(v, 36 + i * 4)); return JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'Crate', mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, material: 0 }] }], materials: [{ name: 'Wood', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }], images: [{ uri }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [size, size, 0] }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' }], bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }], buffers: [{ byteLength: 60, uri: `data:application/octet-stream;base64,${b.toString('base64')}` }] }); }
const at = (...p) => path.join(game, ...p), git = (...a) => execFileSync('git', ['-C', game, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...a], { encoding: 'utf8' });
fs.mkdirSync(at('models'), { recursive: true }); fs.mkdirSync(at('src')); fs.mkdirSync(other); fs.writeFileSync(at('models', 'crate.gltf'), gltf(1)); fs.writeFileSync(at('models', 'paint.png'), await png('#a52')); fs.writeFileSync(at('models', 'spare.png'), await png('#25a')); fs.writeFileSync(at('src', 'game.js'), "const a = 1;\nload('models/crate.gltf');\n");
git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.com'); git('add', '.'); git('commit', '-qm', 'First crate');
const P = (id, root) => ({ id, name: id, engine: 'test', root: root.replaceAll('\\', '/'), sources: [], shipped: [], history: [], code: ['src'], ignore: [] }); fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [P('game', game), P('other', other)] }));
const { call, ops, schemaOf } = await import('../src/ops.js'), ID = 'game:models/crate.gltf'; const later = (f, s) => { const t = new Date(Date.now() + s * 1000); fs.utimesSync(f, t, t); };
test.after(async () => { const { db } = await import('../src/core/db.js'); db?.close?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });

test('a scan finds models, textures and materials, and where they are used', async () => {
  await call('scan'); const d = await call('get', { id: ID }); assert.equal(d.usage, 'used'); assert.deepEqual([d.uses[0].file, d.uses[0].line], ['src/game.js', 2]); assert.equal(d.tris, 1); assert.equal(d.materials[0].title, 'Wood'); assert.equal((await call('get', { id: 'game:models/paint.png' })).usage, 'through'); assert.equal((await call('get', { id: 'game:models/spare.png' })).usage, 'unused');
  assert.equal((await call('search', { query: 'crate', kind: ['model'] })).items[0].id, ID); assert.equal(d.versionList.length, 1);
});
test('a changed texture makes a new version of the model, and nothing changed makes none', async () => {
  fs.writeFileSync(at('models', 'paint.png'), await png('#3b3')); later(at('models', 'paint.png'), 5); await call('scan'); await call('scan'); const v = (await call('versions', { id: ID })).versions; assert.deepEqual(v.map(x => [x.n, x.current]), [[2, true], [1, false]]); assert.deepEqual((await call('compare_versions', { id: ID, from: 1, to: 2 })).files, ['models/paint.png']);
});
test('restore brings back every file and can be undone, even with unscanned changes', async () => {
  const green = fs.readFileSync(at('models', 'paint.png')); fs.writeFileSync(at('models', 'crate.gltf'), gltf(9)); const mine = fs.readFileSync(at('models', 'crate.gltf'));
  const o = await call('restore', { id: ID, version: 1 }); assert.notDeepEqual(fs.readFileSync(at('models', 'paint.png')), green); assert.equal(fs.readFileSync(at('models', 'crate.gltf'), 'utf8'), gltf(1)); assert.equal((await call('versions', { id: ID })).versions.find(v => v.current).n, 1);
  await call('restore', { id: ID, version: o.undo }); assert.deepEqual(fs.readFileSync(at('models', 'crate.gltf')), mine); assert.deepEqual(fs.readFileSync(at('models', 'paint.png')), green);
});
test('named versions, notes, tags and collections', async () => {
  const s = await call('save_version', { id: ID, label: 'Big crate' }); assert.equal((await call('versions', { id: ID })).versions.find(v => v.n === s.version).label, 'Big crate');
  await call('organize', { ids: [ID, 'game:models/spare.png'], addTags: ['Hero ', 'wood'], addTo: 'Shop set', status: 'ready' }); assert.equal((await call('search', { tag: 'hero' })).total, 2); assert.equal((await call('search', { collection: 'shop-set', kind: ['model'] })).total, 1); await call('organize', { ids: [ID], removeTags: ['hero'], favorite: true }); assert.deepEqual((await call('get', { id: ID })).tags, ['wood']); assert.equal((await call('search', { favorite: true })).total, 1); await call('collection_delete', { id: 'shop-set' }); assert.equal((await call('collections')).items.length, 0);
});
test('added skins', async () => { await call('add_skin', { id: ID, name: 'Blue', maps: [{ material: 'Wood', texture: 'game:models/spare.png' }] }); assert.equal((await call('get', { id: ID })).view.skins.at(-1).name, 'Blue'); await assert.rejects(call('add_skin', { id: ID, name: 'x', maps: [{ material: 'Nope', texture: 'game:models/spare.png' }] }), /no material/); await call('remove_skin', { id: ID, name: 'Blue' }); });
test('copying to another game brings textures, stays inside it and never overwrites', async () => {
  const o = await call('copy_to_project', { id: ID, project: 'other', folder: 'art' }); assert.deepEqual(o.copied.sort(), ['art/crate.gltf', 'art/paint.png']); await assert.rejects(call('copy_to_project', { id: ID, project: 'other', folder: 'art' }), /already there/); await assert.rejects(call('copy_to_project', { id: ID, project: 'other', folder: '../../out' }), /outside/); const b = await call('download', { id: ID, folder: path.join(dir, 'dl') }); assert.match(b.saved, /\.zip$/); assert.equal(fs.readFileSync(b.saved).readUInt32LE(0), 0x04034b50);
});
test('deleted assets keep their versions and can come back', async () => { const was = fs.readFileSync(at('models', 'spare.png')); fs.renameSync(at('models', 'spare.png'), path.join(dir, 'spare.png')); await call('scan'); assert.equal((await call('deleted')).items[0].id, 'game:models/spare.png'); await call('restore', { id: 'game:models/spare.png', version: 1 }); assert.deepEqual(fs.readFileSync(at('models', 'spare.png')), was); });
test('commit takes only the named files, leaving other staged work alone', async () => {
  fs.writeFileSync(at('src', 'game.js'), "load('models/crate.gltf'); // work in progress\n"); git('add', 'src/game.js'); const o = await call('git_commit', { ids: [ID], message: 'Bigger crate' }); assert.ok(o.repositories[0].commit); assert.deepEqual(git('show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort(), ['models/crate.gltf', 'models/paint.png']); assert.match(git('status', '--porcelain'), /^M  src\/game\.js/m); assert.equal((await call('git_status', { id: ID })).repositories[0].files[0].state, 'committed');
});
test('wrong input is refused with a reason', async () => { await assert.rejects(call('get', { id: 'nothing' }), /No asset/); await assert.rejects(call('organize', { ids: [] }), /ids/); await assert.rejects(call('get', { id: ID, wat: 1 }), /wat/i); await assert.rejects(call('project_add', { root: path.parse(dir).root, name: 'x' }), /whole drive/); await assert.rejects(call('open', { id: ID, in: 'editor', file: '../../x' }), /outside/); for (const o of Object.values(ops)) { const p = schemaOf(o).properties || {}; for (const a of o.args) assert.ok(a in p, `${o.name} has an argument ${a} it does not define`); } });
test('the store is whole', async () => { assert.equal((await call('check_store')).missing, 0); assert.equal((await call('tidy_store', { dry: false })).removed, true); assert.equal((await call('check_store')).missing, 0); });
