import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA } from './config.js';

/** Every version of every file, once, under its own hash. Nothing in here is ever overwritten. */
const DIR = path.join(DATA, 'store');
export const isHash = h => /^[0-9a-f]{32}$/.test(h);
export const blobPath = h => { if (!isHash(h)) throw new Error('Not a blob hash'); return path.join(DIR, h.slice(0, 2), h); };
export const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 32);
export async function hashFile(file) {
  const h = crypto.createHash('sha256');
  for await (const c of fs.createReadStream(file, { highWaterMark: 1 << 20 })) h.update(c);
  return h.digest('hex').slice(0, 32);
}
export const has = h => fs.existsSync(blobPath(h));
function place(h, write) {
  const to = blobPath(h); if (fs.existsSync(to)) return h;
  fs.mkdirSync(path.dirname(to), { recursive: true }); const tmp = `${to}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try { write(tmp); fs.renameSync(tmp, to); } catch (e) { fs.rmSync(tmp, { force: true }); if (!fs.existsSync(to)) throw e; }
  return h;
}
export const putBuffer = (b, h = sha(b)) => place(h, t => fs.writeFileSync(t, b));
/** Keeps a copy of a file that was hashed earlier. If it has changed since, the copy is refused rather than filed under the wrong hash. */
export async function putFile(file, h) {
  if (has(h)) return h;
  const tmp = path.join(DIR, `in.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
  try { await fs.promises.copyFile(file, tmp); if (await hashFile(tmp) !== h) throw new Error(`${path.basename(file)} changed while it was being stored`); const to = blobPath(h); await fs.promises.mkdir(path.dirname(to), { recursive: true }); await fs.promises.rename(tmp, to); } finally { fs.rmSync(tmp, { force: true }); }
  return h;
}
let remote = null;
/** With S3 storage configured, a blob missing here is fetched from the bucket. */
export const useRemote = fn => { remote = fn; };
export async function ensure(h) {
  if (has(h)) return blobPath(h);
  if (remote) { const b = await remote(h); if (b) { if (sha(b) !== h) throw new Error('The stored copy is damaged'); putBuffer(b, h); return blobPath(h); } }
  return null;
}
/** How much is stored. Reading thousands of file sizes takes seconds, so the last answer is kept and brought up to date in the background. */
const TOTAL = path.join(DATA, 'cache', 'store-size.json'); let total, counting;
async function count() { const o = { files: 0, bytes: 0, at: Date.now() }, l = [...blobs()]; let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < l.length) { const s = await fs.promises.stat(blobPath(l[i++])).catch(() => null); if (s) { o.files++; o.bytes += s.size; } } })); total = o; await fs.promises.writeFile(TOTAL, JSON.stringify(o)).catch(() => {}); return o; }
export async function usage() {
  if (!total) try { total = JSON.parse(fs.readFileSync(TOTAL, 'utf8')); } catch { /* counted below */ }
  if (!total || Date.now() - total.at > 60000) { counting ??= count().finally(() => { counting = null; }); if (!total) await counting; } return { files: total.files, bytes: total.bytes };
}
export function* blobs() { if (fs.existsSync(DIR)) for (const d of fs.readdirSync(DIR, { withFileTypes: true })) if (d.isDirectory()) for (const f of fs.readdirSync(path.join(DIR, d.name))) if (isHash(f)) yield f; }
