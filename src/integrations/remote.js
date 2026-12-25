import fs from 'node:fs';
import zlib from 'node:zlib';
import { DATA, config, saveConfig } from '../core/config.js';
import { all, event, get, run, setState, tx } from '../core/db.js';
import { blobPath, has } from '../core/store.js';
import { rows, skinsOf } from '../core/library.js';
import { incoming, outgoing } from '../core/notes.js';
import { keep, recall } from '../core/secrets.js';
import { isPack, isWork, withKeys } from '../core/playable.js';

/** Sending a library to a hosted Lexicon, and merging what was said about assets on either side. */
export function addRemote(name, url, token) { const u = new URL(url); if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('Use an https address, so the token is not sent in the open'); if (u.username || u.password) throw new Error('Leave the token out of the address'); const where = token ? keep(DATA, name, token) : null, c = structuredClone(config()); (c.remotes ??= {})[name] = { url: u.origin }; saveConfig(c); return { name, url: u.origin, token: where ? `saved, ${where}` : 'not set; use LEXICON_REMOTE_TOKEN' }; }
export const remotes = () => Object.entries(config().remotes || {}).map(([name, r]) => ({ name, url: r.url, hasToken: !!(process.env.LEXICON_REMOTE_TOKEN || recall(DATA, name)) }));
function conn(name) { const l = Object.keys(config().remotes || {}), n = name || (l.length === 1 ? l[0] : null), r = config().remotes?.[n]; if (!r) throw Object.assign(new Error(l.length ? `Which one? You have: ${l.join(', ')}` : 'No hosted Lexicon is set up. Run: lexicon remote-add NAME https://your-address'), { status: 409 }); const token = process.env.LEXICON_REMOTE_TOKEN || recall(DATA, n); if (!token) throw new Error(`No token for ${n}. Set LEXICON_REMOTE_TOKEN or run: lexicon remote-add ${n} ${r.url}`); return async (method, p, body, type = 'application/json') => { const q = await fetch(`${r.url}/api/v1${p}`, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': type } : {}) }, redirect: 'error', body, duplex: body ? 'half' : undefined }); if (!q.ok) throw new Error(`${r.url} said ${q.status}: ${(await q.text()).slice(0, 200)}`); return q.json(); }; }
const SENT = ['links', 'refs', 'copies', 'skins', 'thumbs', 'blends', 'versions', 'own_skins'];
const noPaths = s => s && s.replace(/"path":"(?:[A-Za-z]:|\/|\\\\)[^"]*"/g, '"path":null');
export function snapshot(notes) { const o = { at: Date.now(), projects: config().projects.map(p => ({ id: p.id, name: p.name, engine: p.engine, downloaded: p.downloaded, from: p.from, license: p.license })), assets: all('SELECT * FROM assets').map(a => ({ ...a, meta: noPaths(a.meta) })) }; for (const t of SENT) o[t] = all(`SELECT * FROM ${t}`); o.blends = o.blends.map(b => ({ ...b, info: noPaths(b.info) })); if (notes) o.notes = outgoing(); o.curation = all('SELECT * FROM curation'); o.collections = all('SELECT * FROM collections'); return o; }
export async function pushRemote(name, { history = false, sources = false, code = false, notes = false, dry = false, say = () => {} } = {}) {
  const call = conn(name), held = code ? withKeys() : new Map(), heavy = r => r?.kind === 'blend' || (r?.kind === 'audio' && (r.usage === 'source' || r.meta.listed)), kept = new Set(), want = new Set(), add = h => h && has(h) && want.add(h);
  for (const r of rows().values()) { for (const h of [r.thumb, r.turn, r.large, ...r.skinThumbs]) add(h); if (!isPack(r) && (!heavy(r) || sources)) if (r.ext !== 'set' && r.ext !== 'gltf') add(r.hash); if (r.skins) for (const s of skinsOf(r)) for (const m of s.maps || []) add(m.hash); }
  for (const v of all(history ? 'SELECT asset,files FROM versions' : 'SELECT asset,files,max(n) FROM versions GROUP BY asset')) { const it = rows().get(v.asset); if (heavy(it) && !sources) continue; for (const f of JSON.parse(v.files)) { if (isPack(it) && isWork(f)) { if (!code) continue; if (held.has(f.hash)) { kept.add(f.path); continue; } } if (sources || !/\.blend$/.test(f.path)) add(f.hash); } } for (const b of all('SELECT preview FROM blends WHERE preview IS NOT NULL')) add(b.preview);
  const missing = (await call('POST', '/sync/missing', JSON.stringify([...want]))).missing, bytes = missing.reduce((n, h) => n + fs.statSync(blobPath(h)).size, 0); if (dry) return { wouldSend: missing.length, bytes, total: want.size, ...(kept.size ? { heldBack: [...kept] } : {}) };
  let i = 0, done = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < missing.length) { const h = missing[i++]; await call('PUT', `/sync/blob/${h}`, fs.readFileSync(blobPath(h)), 'application/octet-stream'); if (++done % 100 === 0) say(`${done} of ${missing.length} files sent`); } }));
  const r = await call('POST', '/sync/catalog', zlib.gzipSync(JSON.stringify(snapshot(notes))), 'application/gzip'); merge(r); return { sent: missing.length, bytes, assets: rows().size, ...(kept.size ? { heldBack: [...kept], why: 'These code files hold a key, so they were not sent' } : {}) };
}
/** Newest word wins, one asset or collection at a time. */
export function merge({ curation = [], collections = [] }) { let n = 0; tx(() => { for (const c of curation) { const o = get('SELECT updated FROM curation WHERE asset=?', c.asset); if (!o || c.updated > o.updated) { run('INSERT OR REPLACE INTO curation VALUES(?,?,?,?,?,?,?,?,?)', c.asset, c.title, c.status, c.favorite, c.notes, c.layout, c.source, c.tags, c.updated); n++; } } for (const c of collections) { const o = get('SELECT updated FROM collections WHERE id=?', c.id); if (!o || c.updated > o.updated) { run('INSERT OR REPLACE INTO collections VALUES(?,?,?,?,?,?)', c.id, c.name, c.about, c.items, c.deleted, c.updated); n++; } } }); return n; }
export const words = () => ({ curation: all('SELECT * FROM curation'), collections: all('SELECT * FROM collections') });
export async function pullRemote(name) { return { merged: merge(await conn(name)('GET', '/sync/words')) }; }
/** The hosted side of a push. */
export function receive(o) {
  const cols = { assets: 15, links: 5, refs: 7, copies: 5, skins: 6, thumbs: 8, blends: 4, own_skins: 3 }; if (!Array.isArray(o.assets) || !Array.isArray(o.projects)) throw Object.assign(new Error('That is not a Lexicon catalog'), { status: 400 });
  tx(() => { for (const [t, n] of Object.entries(cols)) { const names = all(`PRAGMA table_info(${t})`).map(c => c.name); run(`DELETE FROM ${t}`); for (const r of o[t] || []) run(`INSERT OR REPLACE INTO ${t} VALUES(${Array(n).fill('?').join(',')})`, ...names.map(k => r[k] ?? null)); } for (const v of o.versions || []) run('INSERT OR REPLACE INTO versions(asset,n,hash,size,date,source,label,note,files,stats,author) VALUES(?,?,?,?,?,?,?,?,?,?,?)', v.asset, v.n, v.hash, v.size, v.date, v.source, v.label, v.note, v.files, v.stats, v.author); setState('projects', o.projects); });
  if (o.notes) incoming(o.notes); merge(o); event('Sync', 'sync', `Received ${o.assets.length} assets`); return words();
}
