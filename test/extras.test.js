// Notes, updates, secrets, and the rules a game can set. Everything is made up and lives in a temporary folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-extras-')), game = path.join(dir, 'game'), vault = path.join(dir, 'My Vault'), put = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
// Made here, so no real or real-looking key is ever written in this repository.
const FAKE = { aws: 'AKIA' + 'Q7'.repeat(8), gh: 'ghp_' + 'a1B2'.repeat(9), pem: ['-----BEGIN', 'PRIVATE KEY-----'].join(' ') + '\nabc\n' + ['-----END', 'PRIVATE KEY-----'].join(' ') };
let release = { tag_name: 'v99.1.0', html_url: 'https://example.com/r', published_at: '2030-01-01T00:00:00Z', body: '- Faster' }, status = 200, heard = null;
const feed = http.createServer((q, r) => { heard = q.headers; r.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(release)); }); await new Promise(r => feed.listen(0, '127.0.0.1', r));
Object.assign(process.env, { LEXICON_DATA: path.join(dir, 'data'), LEXICON_CONFIG: path.join(dir, 'config.json'), LEXICON_UPDATES_URL: `http://127.0.0.1:${feed.address().port}/` }); delete process.env.LEXICON_REMOTE_TOKEN;
const sharp = (await import('sharp')).default, png = c => sharp({ create: { width: 32, height: 32, channels: 3, background: c } }).png().toBuffer();
const gltf = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'Body', mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ name: 'Paint' }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36, uri: `data:application/octet-stream;base64,${Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer).toString('base64')}` }] });
put(path.join(game, 'models/truck/truck.gltf'), gltf); for (const [n, c] of [['red', '#a22'], ['truck blank', '#eee']]) put(path.join(game, `skins/truck/${n}.png`), await png(c)); put(path.join(game, 'models/gizmo.gltf'), gltf.replace('Body', 'Gizmo')); put(path.join(game, 'src/main.js'), `load('models/gizmo.gltf', { token: '${FAKE.gh}' });\n`);
put(path.join(dir, 'adapters/custom.js'), "export default p => ({ model: rel => rel.endsWith('gizmo.gltf') ? { title: 'The Gizmo', about: p.name } : null });\n");
put(path.join(vault, 'Design/Truck plan.md'), '---\ntags: [vehicles, art/paint]\naliases:\n  - Lorry\n---\n# Truck plan\nThe truck gizmo needs mud flaps. See [[Colours|the colours]] #todo\n```\n#notatag\n```\n'); put(path.join(vault, 'Colours.md'), `Café red. Back to [[Lorry]].\nkey ${FAKE.aws}\napi_key: abcd1234efgh\n`); put(path.join(vault, '.obsidian/app.md'), 'settings');
fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ projects: [{ id: 'g', name: 'G', root: game.replaceAll('\\', '/'), sources: ['models', 'skins'], code: ['src'], adapter: 'custom', categories: { gadget: ['gizmo'] }, skins: [{ model: 'models/truck/*.gltf', textures: 'skins/{folder}/*.png', material: 'Paint' }] }] }));
const { call } = await import('../src/ops.js'), S = await import('../src/core/secrets.js'), U = await import('../src/core/updates.js');
test.after(async () => { feed.close(); (await import('../src/core/db.js')).db.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });

test('a game can name its own categories, skins and adapter', async () => {
  await call('scan'); const t = await call('get', { id: 'g:models/truck/truck.gltf' }); assert.deepEqual(t.skins.map(s => s.name), ['Red', 'Blank']); const g = await call('get', { id: 'g:models/gizmo.gltf' }); assert.equal(g.category, 'gadget'); assert.equal(g.title, 'The Gizmo');
});
test('vault notes can be searched, read and followed, and hidden folders are left out', async () => {
  const o = await call('vault_add', { root: vault }); assert.equal(o.scan.notes, 2); assert.equal(o.vault.id, 'my-vault');
  assert.equal((await call('notes_search', { query: 'mud fla' })).items[0].title, 'Truck plan'); assert.equal((await call('notes_search', { query: 'cafe' })).items[0].title, 'Colours'); assert.equal((await call('notes_search', { tag: 'art' })).total, 1); assert.equal((await call('notes_search', { query: '" OR ( NEAR *' })).total >= 0, true);
  const n = await call('note_get', { id: 'lorry' }); assert.deepEqual(n.tags.sort(), ['art/paint', 'todo', 'vehicles']); assert.equal(n.links.Colours, 'my-vault:Colours.md'); assert.equal(n.backlinks[0].title, 'Colours'); assert.equal((await call('notes_about', { id: 'g:models/gizmo.gltf' })).items.length, 0);
  fs.rmSync(path.join(vault, 'Colours.md')); put(path.join(vault, 'New.md'), 'The Gizmo is loud'); await call('vault_scan'); assert.equal((await call('notes_about', { id: 'g:models/gizmo.gltf' })).items[0].title, 'New'); assert.equal((await call('notes_search', { query: 'red' })).total, 0);
  await call('vault_remove', { id: 'my-vault' }); assert.equal((await call('notes_search', {})).total, 0); assert.ok(fs.existsSync(path.join(vault, 'New.md')));
});
test('an update is noticed, says nothing about this library, and trouble is reported', async () => {
  assert.deepEqual([U.newer('1.10.0', '1.9.9'), U.newer('v1.0.0', '1.0.0'), U.newer('1.0.0', '1.0.0-beta'), U.newer('junk', '1.0.0')], [true, false, true, false]);
  const u = await call('update_check'); assert.equal(u.available, true); assert.equal(u.latest, '99.1.0'); assert.ok(u.steps.length); assert.equal(heard['user-agent'], 'Lexicon'); assert.ok(!JSON.stringify(heard).includes(os.userInfo().username)); assert.equal((await call('activity')).items.filter(e => e.what === 'update').length, 1); await call('update_check'); assert.equal((await call('activity')).items.filter(e => e.what === 'update').length, 1);
  status = 500; assert.match((await call('update_check')).problem, /500/); status = 404; const none = await call('update_check'); assert.equal(none.available, false); assert.match(none.note, /No release/); assert.equal((await call('update_auto', { on: false })).automatic, false); assert.equal((await call('update_auto', { on: true })).automatic, true);
});
test('secrets are masked in code lines, notes and messages', async () => {
  assert.ok(!JSON.stringify(await call('get', { id: 'g:models/gizmo.gltf' })).includes(FAKE.gh)); put(path.join(vault, 'Keys.md'), `${FAKE.aws}\n${FAKE.pem}\npassword: hunter2hunter2\nhttps://me:${'pw' + 12345}@host/x`); await call('vault_add', { root: vault, id: 'k' }); const t = (await call('note_get', { id: 'k:Keys.md' })).text; for (const s of [FAKE.aws, 'abc', 'hunter2', 'pw12345']) assert.ok(!t.includes(s), s); assert.ok(!fs.readFileSync(path.join(dir, 'data/lexicon.db')).includes(FAKE.aws)); await call('vault_remove', { id: 'k' });
  assert.equal(S.redact('models/token-stand.glb has 1200 triangles'), 'models/token-stand.glb has 1200 triangles');
});
test('a file with a key in it is not committed', async () => {
  const git = (...a) => execFileSync('git', ['-C', game, ...a], { encoding: 'utf8' }); git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.com'); fs.writeFileSync(path.join(game, 'models/gizmo.gltf'), gltf.replace('"Body"', `"${FAKE.aws}"`)); await call('scan'); await assert.rejects(call('git_commit', { ids: ['g:models/gizmo.gltf'], message: 'x' }), /an AWS key/); assert.equal(git('status', '--porcelain', '--', 'models').trim(), '?? models/');
});
test('other programs do not inherit keys, and secrets can come from files', () => {
  Object.assign(process.env, { AWS_SECRET_ACCESS_KEY: 'x'.repeat(12), GH_TOKEN: 'y'.repeat(12) }); const e = S.cleanEnv(), g = S.cleanEnv({ git: true }); assert.equal(e.AWS_SECRET_ACCESS_KEY, undefined); assert.equal(e.GH_TOKEN, undefined); assert.equal(g.GH_TOKEN, 'y'.repeat(12)); assert.equal(g.AWS_SECRET_ACCESS_KEY, undefined); delete process.env.AWS_SECRET_ACCESS_KEY; delete process.env.GH_TOKEN;
  const f = path.join(dir, 'tok'); fs.writeFileSync(f, 'from-a-file-0001\n'); const r = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./src/core/secrets.js'); console.log(process.env.LEXICON_TOKEN)"], { env: { ...process.env, LEXICON_TOKEN_FILE: f }, encoding: 'utf8' }); assert.equal(r.stdout.trim(), 'from-a-file-0001');
});
test('a hosted token is kept by the system, never in the clear', { skip: process.platform !== 'win32' && 'needs a keychain' }, async () => {
  const token = 'remote-' + 'Zz9'.repeat(8); await call('remote_add', { name: 'web', url: 'https://lexicon.example.com', token }); const raw = fs.readFileSync(path.join(dir, 'data/secrets.json'), 'utf8') + fs.readFileSync(process.env.LEXICON_CONFIG, 'utf8'); assert.ok(!raw.includes(token) && !raw.includes(Buffer.from(token).toString('base64'))); assert.equal(S.recall(path.join(dir, 'data'), 'web'), token);
  const c = spawnSync(process.execPath, ['src/cli.js', 'remote-add', 'b', 'https://b.example.com', '--token', token], { encoding: 'utf8' }); assert.equal(c.status, 1); assert.match(c.stderr, /shell history/);
});
test('every asset has tags of its own, and search forgives typos, plurals and other names', async () => {
  const all = (await call('search', { limit: 100 })).items; for (const a of all) assert.ok((await call('get', { id: a.id })).autoTags.length >= 2, a.id); const first = async q => (await call('search', { query: q })).items[0]?.title;
  assert.equal(await first('trucks'), 'Truck'); assert.equal(await first('lorry'), 'Truck'); const t = await call('search', { query: 'gizom' }); assert.equal(t.items[0].title, 'The Gizmo'); assert.deepEqual(t.corrected, { gizom: 'gizmo' }); assert.equal((await call('search', { query: 'zzqqxx' })).total, 0);
  assert.ok((await call('search', { query: 'tag:gadget' })).items.every(a => a.id.includes('gizmo') || a.category === 'gadget')); assert.ok((await call('search', { tag: 'low poly' })).total >= 2); assert.ok((await call('search', { query: 'truck -kind:model' })).items.every(a => a.kind !== 'model')); assert.match((await call('search', { query: 'truck platypus' })).note, /most of them/); assert.equal((await call('search', { query: '"' })).total > 0, true);
});
test('the guide answers questions, its links work, and its reference pages match the code', async () => {
  const { pages } = await import('../scripts/docs.js'), W = new URL('../wiki/', import.meta.url), files = fs.readdirSync(W).filter(f => f.endsWith('.md')), text = f => fs.readFileSync(new URL(f, W), 'utf8').replaceAll('\r\n', '\n'); for (const [n, t] of Object.entries(pages)) assert.equal(text(`${n}.md`), t.trimEnd() + '\n', `${n} is out of date. Run: npm run docs`);
  const slug = s => s.toLowerCase().replace(/[`*]/g, '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/ /g, '-'), heads = f => new Set(text(f).split('\n').filter(l => /^#{1,4} /.test(l)).map(l => slug(l.replace(/^#+ /, '')))); const bare = f => text(f).replace(/```[\s\S]*?```/g, '');
  for (const f of files) for (const m of bare(f).matchAll(/\]\(([^)\s]+)\)/g)) { if (/^https?:/.test(m[1])) continue; const [p, part] = m[1].split('#'); if (p.startsWith('images/')) assert.ok(fs.existsSync(new URL(p, W)), `${f}: ${p}`); else { assert.ok(!p || files.includes(`${p}.md`), `${f}: ${p}`); if (part) assert.ok(heads(p ? `${p}.md` : f).has(part), `${f}: ${m[1]}`); } }
  for (const [q, page] of [['how do I share an asset with S3', 'S3-Storage'], ['host on railway', 'Local-and-Hosted'], ['add an obsidian vault', 'Notes-and-Obsidian'], ['check for updates', 'Updating'], ['connect claude code', 'MCP-and-Agents'], ['restore an old version', 'Versions'], ['blank livery', 'Skins-and-Liveries']]) assert.ok((await call('guide', { question: q })).answers.slice(0, 3).some(a => a.page === page), q); assert.ok((await call('guide', {})).pages.length > 20);
});
