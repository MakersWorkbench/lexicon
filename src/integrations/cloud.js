import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import { DATA, config, saveConfig, slash } from '../core/config.js';
import { all } from '../core/db.js';
import { bundle } from '../core/library.js';
import { withKeys } from '../core/playable.js';
import { forget, keepText, recallText, redact, refuseSecrets } from '../core/secrets.js';
import { blobPath, blobs, has, isHash, putBuffer, sha } from '../core/store.js';
import { outgoing } from '../core/toolbox.js';
import * as drive from './drive.js';

/**
 * Google Drive, OneDrive, iCloud Drive and external drives: a backup of the library, and for the first two links to share. Lexicon asks for the narrowest access each one has, which is a folder of its own.
 * A library has tens of thousands of small files, and these services take a few each second, so files travel together in packs of up to 64 MB.
 * A pack begins with a list of what is in it. library.json, beside the packs, says which pack holds what and carries the library's records.
 */
const SERVICES = {
  google: {
    name: 'Google Drive', env: 'LEXICON_GOOGLE', client: '', host: '127.0.0.1', signIn: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', api: 'https://www.googleapis.com',
    scope: () => 'https://www.googleapis.com/auth/drive.file', extra: { access_type: 'offline', prompt: 'consent' }, register: 'https://console.cloud.google.com/auth/clients',
  },
  onedrive: {
    name: 'OneDrive', env: 'LEXICON_ONEDRIVE', client: '', host: 'localhost', signIn: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', api: 'https://graph.microsoft.com/v1.0',
    scope: sharing => `offline_access Files.ReadWrite.AppFolder${sharing ? ' Files.ReadWrite' : ''}`, extra: { prompt: 'select_account' }, register: 'https://entra.microsoft.com',
  },
};
SERVICES.drive = { name: 'External drive' }; SERVICES.icloud = { name: 'iCloud Drive' };
export const NAMES = Object.keys(SERVICES);
const fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); }, safe = s => `cloud-${s}`, wait = ms => new Promise(r => setTimeout(r, ms)), PACK = 64 * 1048576, CHUNK = 10 * 1048576, FORMAT = 1;
/** Tests stand in for the services with LEXICON_CLOUD_TEST, which only takes an address on this computer. */
const at = s => { const t = process.env.LEXICON_CLOUD_TEST, d = SERVICES[s] || fail(`There is no service "${s}". Use google, onedrive, icloud or drive`); return d.api && t && /^http:\/\/127\.0\.0\.1:\d+$/.test(t) ? { ...d, signIn: `${t}/${s}/auth`, token: `${t}/${s}/token`, api: `${t}/${s}` } : d; };
const online = s => at(s).api ? s : fail('That is for Google Drive and OneDrive'), app = s => { const d = SERVICES[s], c = config().cloud?.[s] || {}; return { id: process.env[`${d.env}_CLIENT_ID`] || c.client || d.client, secret: process.env[`${d.env}_CLIENT_SECRET`] || (c.client && c.secret && recallText(DATA, `${safe(s)}-app`)) || '' }; };
const note = (s, o) => { const c = structuredClone(config()); c.cloud = { ...c.cloud, [s]: { ...c.cloud?.[s], ...o } }; for (const [k, v] of Object.entries(c.cloud[s])) if (v == null) delete c.cloud[s][k]; saveConfig(c); };

/** Lexicon signs in as an app that is registered with the service. This says which one, for people who register their own. */
export function setup(s, { client, secret }) { online(s); if (!/^[\w.-]{10,200}$/.test(client)) fail('That does not look like a client id'); if (secret) keepText(DATA, `${safe(s)}-app`, secret); else forget(DATA, `${safe(s)}-app`); disconnect(s); note(s, { client, secret: secret ? true : null }); return status(s); }
export const status = s => { const d = at(s), c = config().cloud?.[s] || {}; if (!d.api) { const now = drive.find(c); return { service: s, name: d.name, registered: true, ...(s === 'icloud' ? { available: !!drive.icloud() } : {}), connected: !!c.folder, plugged: !!now, folder: now || c.folder ? slash(now || c.folder) : null, ...(now ? { free: drive.free(now) } : {}), sharing: false, lastBackup: c.backup || null, sameDisk: !!c.same }; } return { service: s, name: d.name, registered: !!app(s).id, connected: !!c.connected, account: c.account || null, sharing: s === 'google' ? !!c.connected : !!c.sharing, lastBackup: c.backup || null, waiting: !!pending.get(s), problem: problems.get(s) || null, register: d.register }; };

// ---- signing in: the browser goes to the service and comes back to a door that is open only on this computer, only for this
const pending = new Map(), problems = new Map(), tokens = new Map();
const PAGE = (title, text) => `<!doctype html><meta charset="utf-8"><title>Lexicon</title><style>body{font:16px/1.5 system-ui;margin:18vh auto;max-width:26em;padding:0 20px}</style><h1>${title}</h1><p>${text}</p>`;
/** Chooses the external drive, or a folder on it, that backups go to, or takes the iCloud Drive folder. */
export function useDrive(s, folder) { const o = drive.choose(s === 'icloud' ? drive.icloud() || fail('iCloud Drive is not turned on for this computer', 409) : folder || fail('Name the drive or folder')), c = config().cloud?.[s]; note(s, { folder: o.folder, id: o.id, inside: o.inside, same: o.same || null, ...(c?.id === o.id ? {} : { backup: null }) }); return status(s); }
export async function connect(s, { sharing = false } = {}) {
  online(s); const d = at(s), a = app(s); if (!a.id) fail(`Lexicon is not registered with ${d.name} yet. The guide page Google Drive and OneDrive says how to add a client id`, 409); pending.get(s)?.stop(); problems.delete(s);
  const verifier = crypto.randomBytes(48).toString('base64url'), state = crypto.randomBytes(24).toString('base64url'), server = http.createServer(); await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
  const back = `http://${d.host}:${server.address().port}`, url = `${d.signIn}?${new URLSearchParams({ client_id: a.id, redirect_uri: back, response_type: 'code', scope: d.scope(sharing), state, code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...d.extra })}`;
  const done = new Promise((ok, no) => {
    const end = (f, v) => { clearTimeout(t); server.close(); server.closeAllConnections?.(); pending.delete(s); f(v); }, t = setTimeout(() => end(no, new Error(`Signing in to ${d.name} took too long`)), 600000); t.unref();
    pending.set(s, { stop: () => end(no, new Error('Canceled')) });
    server.on('request', async (req, res) => {
      const q = new URL(req.url, back).searchParams, say = (n, title, text) => new Promise(r => res.writeHead(n, { 'content-type': 'text/html; charset=utf-8', 'referrer-policy': 'no-referrer', connection: 'close' }).end(PAGE(title, text), r)); if (q.get('state') !== state) return void res.writeHead(404).end();
      try { if (q.get('error') || !q.get('code')) fail(q.get('error') === 'access_denied' ? `Access to ${d.name} was not given` : `${d.name} did not allow it: ${q.get('error')}`); await grant(s, { grant_type: 'authorization_code', code: q.get('code'), redirect_uri: back, code_verifier: verifier }); const account = await SIDE[s].account().catch(() => null); note(s, { connected: true, account, sharing: sharing || null }); await say(200, `${d.name} is connected`, 'You can close this tab and go back to Lexicon.'); end(ok, status(s)); }
      catch (e) { const m = redact(e.message); problems.set(s, m); await say(400, 'That did not work', m.replace(/[<>&]/g, '')); end(no, new Error(m)); }
    });
  }); done.catch(() => {}); return { url, done };
}
async function grant(s, o) {
  const d = at(s), a = app(s), r = await fetch(d.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: a.id, ...(a.secret ? { client_secret: a.secret } : {}), ...o }), signal: AbortSignal.timeout(30000) }), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { if (j.error === 'invalid_grant' && o.grant_type === 'refresh_token') { note(s, { connected: null }); tokens.delete(s); fail(`${d.name} has ended Lexicon's access. Connect it again`, 409); } fail(`${d.name} did not accept the sign-in: ${j.error_description || j.error || r.status}`.split('\n')[0].slice(0, 300), 502); }
  if (j.refresh_token && j.refresh_token !== o.refresh_token) keepText(DATA, safe(s), j.refresh_token); else if (!j.refresh_token && !o.refresh_token) fail(`${d.name} gave no lasting access. Try again`, 502); tokens.set(s, { key: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 }); return j.access_token;
}
async function access(s) { const t = tokens.get(s); if (t && t.until > Date.now()) return t.key; if (t?.busy) return t.busy; const r = config().cloud?.[s]?.connected && recallText(DATA, safe(s)); if (!r) fail(`${at(s).name} is not connected`, 409); const busy = grant(s, { grant_type: 'refresh_token', refresh_token: r }).catch(e => { tokens.delete(s); throw e; }); tokens.set(s, { until: 0, busy }); return busy; }
export function disconnect(s) { if (!at(s).api) { if (config().cloud?.[s]) note(s, { folder: null, id: null, inside: null, same: null, backup: null }); return status(s); } pending.get(s)?.stop(); forget(DATA, safe(s)); tokens.delete(s); known.clear(); if (config().cloud?.[s]) note(s, { connected: null, account: null, sharing: null, backup: null }); return status(s); }

/** One request, tried again when the service is busy. `ok` lists answers that are not mistakes. */
async function api(s, method, url, { json, body, headers = {}, ok = [], open = false } = {}) {
  for (let n = 0; ; n++) {
    let r; try { r = await fetch(url.startsWith('http') ? url : at(s).api + url, { method, redirect: open ? 'follow' : 'manual', headers: { ...(open ? {} : { authorization: `Bearer ${await access(s)}` }), ...(json ? { 'content-type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : body, signal: AbortSignal.timeout(900000) }); } catch (e) { if (e.status || n > 4) throw e.status ? e : new Error(`${at(s).name} did not answer`); await wait(500 * 2 ** n); continue; }
    if (r.ok || ok.includes(r.status)) return r; const t = await r.text(); if (r.status === 401 && n < 1 && !open) { tokens.delete(s); continue; }
    if ((r.status === 429 || r.status >= 500 || (r.status === 403 && /rateLimit/i.test(t))) && n < 6) { await wait(Math.min(60000, (+r.headers.get('retry-after') || 0) * 1000 || 500 * 2 ** n + Math.random() * 300)); continue; }
    if (r.status === 404) known.clear(); let m; try { m = JSON.parse(t).error?.message; } catch { /* plain text */ } throw Object.assign(new Error(/storageQuota|quotaLimit|insufficientStorage/i.test(t) || r.status === 507 ? `${at(s).name} is full` : `${at(s).name} said ${r.status}: ${redact(m || '').slice(0, 200)}`), { status: 502, code: r.status });
  }
}
/** Sends parts one after another. `read(from, to)` gives the bytes. */
async function inParts(s, url, size, read) { let from = 0, r; do { const b = await read(from, Math.min(size, from + CHUNK)); r = await api(s, 'PUT', url, { open: true, ok: [308], body: b, headers: { 'content-range': `bytes ${from}-${from + b.length - 1}/${size}` } }); const got = r.status === 308 ? r.headers.get('range')?.match(/-(\d+)$/)?.[1] : null; from = r.status === 308 ? (got == null ? 0 : +got + 1) : from + b.length; if (r.status === 308 || r.status === 202) await r.body?.cancel(); } while (from < size || r.status === 308 || r.status === 202); return r.json(); }

// ---- what differs between the two. A place is a list of folder names under Lexicon's own folder
const enc = p => p.map(encodeURIComponent).join('/'), quote = t => t.replace(/\\/g, '\\\\').replace(/'/g, "\\'"), FOLDER = 'application/vnd.google-apps.folder', known = new Map();
const google = {
  account: async () => (await (await api('google', 'GET', '/drive/v3/about?fields=user(emailAddress)')).json()).user?.emailAddress,
  async find(parent, name, more = '') { const out = []; let t; do { const r = await (await api('google', 'GET', `/drive/v3/files?${new URLSearchParams({ q: `'${parent}' in parents and trashed=false${name ? ` and name='${quote(name)}'` : ''}${more}`, fields: 'nextPageToken,files(id,name,size,createdTime,webViewLink,mimeType)', pageSize: '1000', orderBy: 'createdTime', ...(t ? { pageToken: t } : {}) })}`)).json(); out.push(...r.files); t = r.nextPageToken; } while (t); return out; },
  async folder(place, make) { const l = ['Lexicon', ...place], k = l.join('/'); if (known.has(k)) return known.get(k); let id = 'root'; for (const n of l) { const f = (await google.find(id, n, ` and mimeType='${FOLDER}'`))[0]; if (f) id = f.id; else if (make) id = (await (await api('google', 'POST', '/drive/v3/files?fields=id', { json: { name: n, mimeType: FOLDER, parents: [id] } })).json()).id; else return null; } known.set(k, id); return id; },
  async put(place, name, size, read, type) { const folder = await google.folder(place, true), old = (await google.find(folder, name))[0]; const r = await api('google', old ? 'PATCH' : 'POST', `/upload/drive/v3/files${old ? `/${old.id}` : ''}?uploadType=resumable&fields=id,webViewLink`, { json: old ? {} : { name, parents: [folder] }, headers: { 'x-upload-content-type': type, 'x-upload-content-length': String(size) } }); return inParts('google', r.headers.get('location'), size, read); },
  async list(place) { const f = await google.folder(place); return f ? (await google.find(f)).map(x => ({ id: x.id, name: x.name, size: +x.size || 0, at: x.createdTime, url: x.webViewLink, folder: x.mimeType === FOLDER })) : []; },
  get: async id => Buffer.from(await (await api('google', 'GET', `/drive/v3/files/${encodeURIComponent(id)}?alt=media`)).arrayBuffer()),
  link: async f => { await api('google', 'POST', `/drive/v3/files/${f.id}/permissions`, { json: { role: 'reader', type: 'anyone' } }); return f.webViewLink; },
  drop: id => api('google', 'DELETE', `/drive/v3/files/${encodeURIComponent(id)}`, { ok: [404] }),
};
const HOME = '/me/drive/special/approot', one = {
  account: async () => (await (await api('onedrive', 'GET', '/me/drive?$select=owner')).json()).owner?.user?.email || null,
  async put(place, name, size, read, type) { const path = `${HOME}:/${enc([...place, name])}:`; if (size < 4e6) return (await api('onedrive', 'PUT', `${path}/content`, { body: await read(0, size), headers: { 'content-type': type } })).json(); const u = await (await api('onedrive', 'POST', `${path}/createUploadSession`, { json: { item: { '@microsoft.graph.conflictBehavior': 'replace' } } })).json(); return inParts('onedrive', u.uploadUrl, size, read); },
  async list(place) { const out = []; let u = place.length ? `${HOME}:/${enc(place)}:/children?$top=200` : `${HOME}/children?$top=200`; while (u) { const r = await api('onedrive', 'GET', u, { ok: [404] }); if (r.status === 404) return []; const j = await r.json(); out.push(...j.value.map(x => ({ id: x.id, name: x.name, size: x.size, at: x.createdDateTime, url: x.webUrl, folder: !!x.folder }))); u = j['@odata.nextLink']; if (u && !u.startsWith(at('onedrive').api + '/')) fail('OneDrive gave an address that is not its own', 502); } return out; },
  async get(id) { const r = await api('onedrive', 'GET', `/me/drive/items/${encodeURIComponent(id)}/content`, { ok: [302] }); return Buffer.from(await (r.status === 302 ? await api('onedrive', 'GET', r.headers.get('location'), { open: true }) : r).arrayBuffer()); },
  link: async f => { try { return (await (await api('onedrive', 'POST', `/me/drive/items/${encodeURIComponent(f.id)}/createLink`, { json: { type: 'view', scope: 'anonymous' } })).json()).link.webUrl; } catch (e) { if (e.code !== 403) throw e; fail(config().cloud?.onedrive?.sharing ? 'This OneDrive does not allow links that anyone can open. Its administrator decides that' : 'OneDrive needs more access to make links. Connect it again and allow sharing', 409); } },
  drop: id => api('onedrive', 'DELETE', `/me/drive/items/${encodeURIComponent(id)}`, { ok: [404] }),
};
const SIDE = { google, onedrive: one, drive: drive.side(() => config().cloud?.drive), icloud: drive.side(() => config().cloud?.icloud, 'iCloud Drive is not set up on this computer') };

// ---- backup
export const mine = () => config().cloud?.library || os.hostname().toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40) || 'library';
const bytesOf = b => async (from, to) => b.subarray(from, to), MAGIC = Buffer.from('LXPACK1\n');
/** The bytes of a pack, read from the store as they are sent. */
function packed(files) { const list = Buffer.from(JSON.stringify(files.map(f => [f.hash, f.size]))), n = Buffer.alloc(4); n.writeUInt32LE(list.length); const head = Buffer.concat([MAGIC, n, list]); let p = head.length; const parts = files.map(f => { const o = { ...f, at: p }; p += f.size; return o; });
  return { size: p, start: head.length, async read(from, to) { const out = Buffer.alloc(to - from); if (from < head.length) head.copy(out, 0, from, Math.min(to, head.length)); for (const f of parts) { const a = Math.max(from, f.at), b = Math.min(to, f.at + f.size); if (a >= b) continue; const h = await fs.promises.open(blobPath(f.hash)); try { if ((await h.read(out, a - from, b - a, a - f.at)).bytesRead !== b - a) throw new Error('A stored file is damaged'); } finally { await h.close(); } } return out; } }; }
async function index(s, name) { const f = (await SIDE[s].list(['Backups', name])).find(x => x.name === 'library.json'); if (!f) return null; const o = JSON.parse(await SIDE[s].get(f.id)); if (o.format > FORMAT) fail('This backup was made by a newer Lexicon. Update this one first', 409); return o; }
const busy = new Set(), alone = async (s, f) => { if (busy.has(s)) fail(`A backup with ${at(s).name} is running already`, 409); busy.add(s); try { return await f(); } finally { busy.delete(s); } };
export const backup = (s, { dry = false, say = () => {} } = {}) => alone(s, async () => {
  const side = SIDE[at(s) && s], name = mine(), place = ['Backups', name], old = await index(s, name), packs = old?.packs || {}, present = new Set((await side.list([...place, 'packs'])).map(f => f.name)); for (const k of Object.keys(packs)) if (!present.has(k)) delete packs[k];
  const there = new Set(Object.values(packs).flat()), held = withKeys(), todo = [...blobs()].filter(h => !there.has(h) && !held.has(h)).map(h => ({ hash: h, size: fs.statSync(blobPath(h)).size })), bytes = todo.reduce((n, f) => n + f.size, 0), kept = held.size ? { heldBack: [...new Set(held.values())], why: 'These code files hold a key, so they were not sent' } : {};
  const room = at(s).api ? null : drive.free(drive.find(config().cloud[s])), big = n => `${(n / 1e9).toFixed(1)} GB`; if (dry) return { ...(room == null ? {} : { free: room, fits: room > bytes }), library: name, wouldUpload: todo.length, bytes, alreadyThere: there.size, ...kept };
  if (room != null && room < bytes) fail(`This needs ${big(bytes)}, and the drive has ${big(room)} free`, 507);
  // what was sent is written down every few packs, so a backup that is broken off goes on where it was
  const records = () => { const b = Buffer.from(JSON.stringify({ format: FORMAT, library: name, at: Date.now(), packs, ...Object.fromEntries(['versions', 'curation', 'collections', 'own_skins'].map(t => [t, all(`SELECT * FROM ${t}`)])), toolbox: outgoing() })); return side.put(place, 'library.json', b.length, bytesOf(b), 'application/json'); };
  const groups = []; let g = [], n = 0; for (const f of todo) { if (g.length && n + f.size > PACK) { groups.push(g); g = []; n = 0; } g.push(f); n += f.size; } if (g.length) groups.push(g);
  let done = 0, sent = 0; for (const l of groups) { const p = packed(l), id = `${sha(Buffer.from(l.map(f => f.hash).join('')))}.pack`; await side.put([...place, 'packs'], id, p.size, p.read, 'application/octet-stream'); packs[id] = l.map(f => f.hash); sent += l.reduce((a, f) => a + f.size, 0); say(`Backing up to ${at(s).name}, ${Math.round(sent / (bytes || 1) * 100)}%`); if (++done % 5 === 0 && done < groups.length) await records(); }
  await records(); note(s, { backup: Date.now() }); return { library: name, uploaded: todo.length, bytes, packs: groups.length, alreadyThere: there.size, ...kept };
});
export const fetchBackup = (s, { library, say = () => {} } = {}) => alone(s, async () => {
  const side = SIDE[at(s) && s], l = (await side.list(['Backups'])).filter(f => f.folder).map(f => f.name), name = library || (l.length === 1 ? l[0] : l.includes(mine()) ? mine() : null); if (!l.length) fail(`There is no backup in ${at(s).name}`, 404); if (!name || !l.includes(name)) fail(`Which backup? There are: ${l.join(', ')}`, 409);
  const cat = await index(s, name) || fail('That backup was never finished', 404), want = new Set([...cat.versions, ...(cat.toolbox?.versions || [])].flatMap(v => JSON.parse(v.files).map(f => f.hash)).filter(h => isHash(h) && !has(h))), ids = new Map((await side.list(['Backups', name, 'packs'])).map(f => [f.name, f.id])), todo = Object.entries(cat.packs).filter(([k, hs]) => ids.has(k) && hs.some(h => want.has(h))); let n = 0, i = 0;
  for (const [k] of todo) { const b = await side.get(ids.get(k)); if (!b.subarray(0, 8).equals(MAGIC)) fail(`${k} is damaged`, 502); const len = b.readUInt32LE(8); let p = 12 + len; for (const [h, size] of JSON.parse(b.subarray(12, 12 + len))) { const f = b.subarray(p, p += size); if (want.has(h) && sha(f) === h) { putBuffer(f, h); want.delete(h); n++; } } say(`Fetching from ${at(s).name}, ${Math.round(++i / todo.length * 100)}%`); }
  return { cat, library: name, fetched: n, missing: want.size };
});

// ---- links
export async function share(s, ref, { version } = {}) { online(s); const side = SIDE[at(s) && s], b = await bundle(ref, version); refuseSecrets(b.name, b.data); const f = await side.put(['Shared', sha(b.data).slice(0, 12)], b.name, b.data.length, bytesOf(b.data), 'application/octet-stream'); let url; try { url = await side.link(f); } catch (e) { await side.drop(f.id).catch(() => {}); throw e; } return { service: at(s).name, file: b.name, size: b.data.length, version: b.version, url, key: f.id }; }
export async function shares(s) { online(s); const side = SIDE[at(s) && s], out = []; for (const d of (await side.list(['Shared'])).filter(f => f.folder)) for (const f of await side.list(['Shared', d.name])) out.push({ key: f.id, file: f.name, size: f.size, uploaded: f.at, url: f.url }); return out; }
export async function unshare(s, key) { const f = (await shares(s)).find(x => x.key === key) || fail('That is not a shared file', 404); await SIDE[s].drop(key); return { removed: f.file }; }
