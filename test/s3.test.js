// Sharing and backup against a small stand-in for S3 that speaks the same requests. No real bucket is touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-s3-')), game = path.join(dir, 'game'), box = new Map(), puts = []; fs.mkdirSync(game);
const s3 = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), key = decodeURIComponent(u.pathname.replace(/^\/assets\/?/, '')); const signed = /^AWS4-HMAC-SHA256 /.test(q.headers.authorization || '') || u.searchParams.has('X-Amz-Signature'); if (!signed) return r.writeHead(403).end();
  if (q.method === 'PUT') { const l = []; for await (const c of q) l.push(c); box.set(key, Buffer.concat(l)); puts.push(key); return r.writeHead(200, { etag: '"x"' }).end(); } if (q.method === 'DELETE') { box.delete(key); return r.writeHead(204).end(); }
  if (u.searchParams.get('list-type')) { const all = [...box.keys()].filter(k => k.startsWith(u.searchParams.get('prefix') || '')).sort(), from = +(u.searchParams.get('continuation-token') || 0), page = all.slice(from, from + 2), more = from + 2 < all.length; return r.writeHead(200, { 'content-type': 'application/xml' }).end(`<ListBucketResult>${page.map(k => `<Contents><Key>${k}</Key><Size>${box.get(k).length}</Size></Contents>`).join('')}<IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${from + 2}</NextContinuationToken>` : ''}</ListBucketResult>`); }
  if (!box.has(key)) return r.writeHead(404, { 'content-type': 'application/xml' }).end('<Error><Code>NoSuchKey</Code></Error>'); r.writeHead(200).end(box.get(key));
}); await new Promise(ok => s3.listen(0, '127.0.0.1', ok));
Object.assign(process.env, { LEXICON_DATA: path.join(dir, 'data'), LEXICON_CONFIG: path.join(dir, 'config.json'), LEXICON_S3_BUCKET: 'assets', LEXICON_S3_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, LEXICON_S3_PATH_STYLE: 'true', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test' });
const sharp = (await import('sharp')).default; for (const c of ['red', 'green', 'blue']) await sharp({ create: { width: 16, height: 16, channels: 3, background: c } }).png().toFile(path.join(game, `${c}.png`));
fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ projects: [{ id: 'g', name: 'G', engine: 'test', root: game.replaceAll('\\', '/'), sources: [], shipped: [], history: [], code: [''], ignore: [] }] }));
const { call } = await import('../src/ops.js'), { blobPath } = await import('../src/core/store.js'), { db } = await import('../src/core/db.js'); test.after(() => { s3.close(); db?.close?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });

test('share, open the link, list and stop sharing', async () => { await call('scan'); assert.equal((await call('s3_status')).ready, true); const o = await call('s3_share', { id: 'g:red.png', hours: 1 }); assert.deepEqual(Buffer.from(await (await fetch(o.url)).arrayBuffer()), fs.readFileSync(path.join(game, 'red.png'))); assert.match(o.url, /X-Amz-Expires=3600/); assert.equal((await call('s3_shares')).items[0].file, 'red-v1.png'); await assert.rejects(call('s3_unshare', { key: 'lexicon/library.json' }), /not a shared/); await call('s3_unshare', { key: o.key }); assert.equal((await fetch(o.url)).status, 404); });
test('back up once, skip what is there, and fetch back what is lost', async () => { assert.equal((await call('s3_backup', { dry: true })).wouldUpload, 3); assert.equal((await call('s3_backup')).uploaded, 3); const n = puts.length; assert.equal((await call('s3_backup')).uploaded, 0); assert.equal(puts.length, n + 1); const h = (await call('get', { id: 'g:blue.png' })).hash; fs.rmSync(blobPath(h)); assert.equal((await call('check_store')).missing, 1); assert.equal((await call('s3_fetch_backup')).filesFetched, 1); assert.equal((await call('check_store')).missing, 0); });
