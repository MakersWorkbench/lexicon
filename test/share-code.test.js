// The working code of a playable leaves this computer only when asked, and never with a key in it. Uses a stand-in for S3 and a hosted Lexicon on this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-code-')), game = path.join(dir, 'game'), token = 'test-only-owner-token-000002', key = 'AKIA' + 'QRSTUVWXYZABCDEF', box = new Map(); fs.mkdirSync(game); const put = (f, t) => fs.writeFileSync(path.join(game, f), t);
put('duck.gltf', JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name: 'Duck' }] })); put('rules.mjs', 'export const score = hits => hits * 10;\n'); put('online.mjs', `export const id = '${key}';\n`);
put('duck-pond.js', `import url from './duck.gltf?url';\nimport { score } from './rules.mjs';\nimport { id } from './online.mjs';\nexport function mountPond(app) {\n${'  app.tick();\n'.repeat(20)}}\n`); put('main.js', "import { mountPond } from './duck-pond.js';\nmountPond(app);\n");
const s3 = http.createServer(async (q, r) => { const u = new URL(q.url, 'http://x'), k = decodeURIComponent(u.pathname.replace(/^\/assets\/?/, '')); if (q.method === 'PUT') { const l = []; for await (const c of q) l.push(c); box.set(k, Buffer.concat(l)); return r.writeHead(200, { etag: '"x"' }).end(); } if (u.searchParams.get('list-type')) return r.writeHead(200, { 'content-type': 'application/xml' }).end(`<ListBucketResult>${[...box].map(([n, b]) => `<Contents><Key>${n}</Key><Size>${b.length}</Size></Contents>`).join('')}<IsTruncated>false</IsTruncated></ListBucketResult>`); if (!box.has(k)) return r.writeHead(404).end(); r.writeHead(200).end(box.get(k)); }); await new Promise(ok => s3.listen(0, '127.0.0.1', ok));
Object.assign(process.env, { LEXICON_DATA: path.join(dir, 'data'), LEXICON_CONFIG: path.join(dir, 'config.json'), LEXICON_REMOTE_TOKEN: token, LEXICON_S3_BUCKET: 'assets', LEXICON_S3_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, LEXICON_S3_PATH_STYLE: 'true', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test' });
fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [{ id: 'g', name: 'G', engine: 'test', root: game.replaceAll('\\', '/'), sources: [], shipped: [], history: [], code: [''], ignore: [] }] }));
const { call } = await import('../src/ops.js'), ID = 'g:~play/duck-pond.js', hosted = path.join(dir, 'hosted'); await call('scan');
const port = await new Promise(ok => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); }), kid = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'src/server.js'], { cwd: root, env: { ...process.env, LEXICON_DATA: hosted, LEXICON_MODE: 'hosted', LEXICON_TOKEN: token, HOST: '127.0.0.1', PORT: String(port) } }), H = `http://127.0.0.1:${port}`;
for (let i = 0; i < 80; i++) { try { if ((await fetch(`${H}/healthz`)).ok) break; } catch { await new Promise(r => setTimeout(r, 100)); } }
test.after(async () => { await new Promise(r => { kid.on('close', r); kid.kill(); }); s3.close(); (await import('../src/core/db.js')).db?.close?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const there = (d, text) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).some(e => e.isFile() && fs.readFileSync(path.join(e.parentPath, e.name)).includes(text)), ask = (op, i) => fetch(`${H}/api/v1/ops/${op}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(i) });

test('a push leaves code out until asked, and always leaves out a file with a key', async () => {
  await call('remote_add', { name: 'web', url: H }); await call('remote_push'); assert.equal((await (await ask('get', { id: ID })).json()).title, 'Duck pond'); assert.ok(!there(hosted, 'hits * 10') && !there(hosted, key)); assert.equal((await ask('code', { id: ID, file: 'rules.mjs' })).status, 404);
  const o = await call('remote_push', { code: true }); assert.deepEqual(o.heldBack, ['online.mjs']); assert.ok(there(hosted, 'hits * 10') && !there(hosted, key)); assert.match((await (await ask('code', { id: ID, file: 'rules.mjs' })).json()).text, /hits \* 10/); assert.equal((await ask('code', { id: ID, file: 'online.mjs' })).status, 404);
});
test('a backup holds the code but not a file with a key, and one asset with a key is refused', async () => {
  const o = await call('s3_backup'); assert.deepEqual(o.heldBack, ['online.mjs']); const all = Buffer.concat([...box.values()]); assert.ok(all.includes('hits * 10') && !all.includes(key)); await assert.rejects(call('s3_share', { id: ID }), /AWS key/);
});
