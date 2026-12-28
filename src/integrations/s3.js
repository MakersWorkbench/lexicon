import fs from 'node:fs';
import { HOSTED, config } from '../core/config.js';
import { all } from '../core/db.js';
import { blobPath, blobs, has, isHash, putBuffer, sha, useRemote } from '../core/store.js';
import { bundle } from '../core/library.js';
import { redact, refuseSecrets } from '../core/secrets.js';
import { withKeys } from '../core/playable.js';
import { outgoing } from '../core/toolbox.js';

/** Any S3-compatible bucket: AWS, Cloudflare R2, Backblaze, MinIO, Railway buckets. Keys come from the usual AWS environment variables or profile and are never written down by Lexicon. */
export function settings() { const e = process.env, c = (!HOSTED && config().s3) || {}; return { bucket: e.LEXICON_S3_BUCKET || c.bucket, endpoint: e.LEXICON_S3_ENDPOINT || c.endpoint, region: e.LEXICON_S3_REGION || e.AWS_REGION || c.region || 'auto', prefix: (e.LEXICON_S3_PREFIX ?? c.prefix ?? 'lexicon').replace(/^\/|\/$/g, ''), pathStyle: e.LEXICON_S3_PATH_STYLE ? e.LEXICON_S3_PATH_STYLE === 'true' : !!c.pathStyle, profile: c.profile }; }
export const ready = () => !!settings().bucket;
let made;
async function s3() {
  const s = settings(); if (!s.bucket) throw Object.assign(new Error('No S3 bucket is set up yet. Run: lexicon s3-setup --bucket NAME [--endpoint URL], and give the keys through AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY or an AWS profile.'), { status: 409 });
  if (s.endpoint) { const u = new URL(s.endpoint); if (u.username || u.password) throw new Error('Leave keys out of the S3 address'); if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && !/^(true|1)$/.test(process.env.LEXICON_S3_INSECURE || '')) throw new Error('Use an https S3 address. For a server on your own private network, set LEXICON_S3_INSECURE=true.'); } const k = JSON.stringify(s); if (made?.k !== k) { const lib = await import('@aws-sdk/client-s3'), { getSignedUrl } = await import('@aws-sdk/s3-request-presigner'); made = { k, lib, getSignedUrl, s, c: new lib.S3Client({ region: s.region, endpoint: s.endpoint, forcePathStyle: s.pathStyle, ...(s.profile ? { profile: s.profile } : {}), requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' }) }; } return made;
}
const key = (s, ...p) => [s.prefix, ...p].filter(Boolean).join('/'), blobKey = (s, h) => key(s, 'store', h.slice(0, 2), h);
export async function check() { const s = settings(); if (!s.bucket) return { ready: false, note: 'No bucket is set up' }; try { const x = await s3(); await x.c.send(new x.lib.ListObjectsV2Command({ Bucket: s.bucket, Prefix: s.prefix, MaxKeys: 1 })); return { ready: true, bucket: s.bucket, endpoint: s.endpoint || 'AWS', prefix: s.prefix }; } catch (e) { return { ready: false, bucket: s.bucket, note: e.name === 'CredentialsProviderError' ? 'No keys were found. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.' : redact(`${e.name}: ${e.message}`) }; } }
async function remoteHashes(x) { const out = new Set(); let t; do { const r = await x.c.send(new x.lib.ListObjectsV2Command({ Bucket: x.s.bucket, Prefix: key(x.s, 'store') + '/', ContinuationToken: t })); for (const o of r.Contents || []) out.add(o.Key.split('/').pop()); t = r.IsTruncated ? r.NextContinuationToken : null; } while (t); return out; }
async function lanes(l, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await fn(l[i++]); })); }
/** Copies the version store and the library's records to the bucket. Files already there are skipped. */
export async function backup({ say = () => {}, dry = false } = {}) {
  const x = await s3(), there = await remoteHashes(x), held = withKeys(), todo = [...blobs()].filter(h => !there.has(h) && !held.has(h)), bytes = todo.reduce((n, h) => n + fs.statSync(blobPath(h)).size, 0), kept = held.size ? { heldBack: [...new Set(held.values())], why: 'These code files hold a key, so they were not sent' } : {}; if (dry) return { wouldUpload: todo.length, bytes, alreadyThere: there.size, ...kept };
  let done = 0; await lanes(todo, 6, async h => { const f = blobPath(h); await x.c.send(new x.lib.PutObjectCommand({ Bucket: x.s.bucket, Key: blobKey(x.s, h), Body: fs.createReadStream(f), ContentLength: fs.statSync(f).size })); if (++done % 100 === 0) say(`${done} of ${todo.length}`); });
  const cat = JSON.stringify({ ...Object.fromEntries(['versions', 'curation', 'collections', 'own_skins'].map(t => [t, all(`SELECT * FROM ${t}`)])), toolbox: outgoing() }); await x.c.send(new x.lib.PutObjectCommand({ Bucket: x.s.bucket, Key: key(x.s, 'library.json'), Body: cat, ContentType: 'application/json' })); return { uploaded: todo.length, bytes, alreadyThere: there.size, ...kept };
}
export async function fetchBlob(h) { const x = await s3(); try { const r = await x.c.send(new x.lib.GetObjectCommand({ Bucket: x.s.bucket, Key: blobKey(x.s, h) })); return Buffer.from(await r.Body.transformToByteArray()); } catch (e) { if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) return null; throw e; } }
export async function fetchBackup() { const x = await s3(), r = await x.c.send(new x.lib.GetObjectCommand({ Bucket: x.s.bucket, Key: key(x.s, 'library.json') })), cat = JSON.parse(await r.Body.transformToString()), want = new Set([...cat.versions, ...(cat.toolbox?.versions || [])].flatMap(v => JSON.parse(v.files).map(f => f.hash)).filter(h => isHash(h) && !has(h))); let n = 0; await lanes([...want], 6, async h => { const b = await fetchBlob(h); if (b && sha(b) === h) { putBuffer(b, h); n++; } }); return { cat, fetched: n, missing: want.size - n }; }
export async function share(ref, { version, hours = 72 } = {}) {
  const x = await s3(), b = await bundle(ref, version); refuseSecrets(b.name, b.data); const k = key(x.s, 'shared', sha(b.data).slice(0, 12), b.name), life = Math.min(Math.max(hours, 0.1), 168); await x.c.send(new x.lib.PutObjectCommand({ Bucket: x.s.bucket, Key: k, Body: b.data, ContentType: b.name.endsWith('.glb') ? 'model/gltf-binary' : b.name.endsWith('.zip') ? 'application/zip' : 'application/octet-stream', ContentDisposition: `attachment; filename="${b.name}"` }));
  return { file: b.name, size: b.data.length, version: b.version, url: await x.getSignedUrl(x.c, new x.lib.GetObjectCommand({ Bucket: x.s.bucket, Key: k }), { expiresIn: Math.round(life * 3600) }), expires: new Date(Date.now() + life * 3.6e6).toISOString(), key: k };
}
export async function shares() { const x = await s3(), r = await x.c.send(new x.lib.ListObjectsV2Command({ Bucket: x.s.bucket, Prefix: key(x.s, 'shared') + '/' })); return (r.Contents || []).map(o => ({ key: o.Key, file: o.Key.split('/').pop(), size: o.Size, uploaded: o.LastModified })); }
export async function unshare(k) { const x = await s3(); if (!k.startsWith(key(x.s, 'shared') + '/')) throw new Error('That is not a shared file'); await x.c.send(new x.lib.DeleteObjectCommand({ Bucket: x.s.bucket, Key: k })); return { removed: k }; }
if (HOSTED && ready()) useRemote(fetchBlob);
