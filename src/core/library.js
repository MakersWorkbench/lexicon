import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { all, get, run } from './db.js';
import { HOSTED, config, glob, project } from './config.js';
import { ensure } from './store.js';
import { list as versionsOf, pick } from './versions.js';
import { autoTags, match } from './search.js';
import { GPU, WEB, converted } from '../scan/kinds.js';
import { baseOf, connect, connectText, isPack, isText, picturesOf, travels } from './playable.js';

let memo, memoKey, memoFor;
/** Kinds that are one file someone made or downloaded. */
const FILES = ['model', 'blend', 'texture', 'audio'];
/** Folders that people and stores commonly keep other people's assets in. */
const BOUGHT = /(^|\/)(third[ _-]?party|downloaded([ _-]?assets)?|marketplace|asset[ _-]?store|megascans|quixel|poly[ _-]?haven|ambient[ _-]?cg|kenney[^/]*|quaternius[^/]*|synty[^/]*)\//i;
/** Marks what came from somewhere else: everything in a pack, the folders a game names, files that are the same as one in a pack, and what someone tagged. */
function origins(out) {
  const packs = new Set(), rules = new Map(), from = new Map(); for (const p of config().projects) { if (p.downloaded === true) packs.add(p.id); else if (p.downloaded !== false) { const l = [].concat(p.downloaded || []).map(glob); rules.set(p.id, f => BOUGHT.test(f) || l.some(g => g.test(f))); } }
  if (packs.size) for (const r of out.values()) if (packs.has(r.project) && r.path && r.size > 500 && FILES.includes(r.kind) && !from.has(r.hash)) from.set(r.hash, r.project);
  for (const r of out.values()) {
    if (packs.has(r.project)) { r.downloaded = true; r.pack = r.project; if (r.usage === 'unused') r.usage = null; continue; }
    r.pack = FILES.includes(r.kind) && from.get(r.hash) || null; r.downloaded = !!r.pack || r.tags.includes('downloaded') || !!(r.path && rules.get(r.project)?.(r.path));
  }
}
/** The tag that marks a file someone needs while making an asset, but would never pick for a game. */
const WORKING = 'working file', PIECES = ['inside a model', 'raw bake'], CODED = /^[0-9a-f]{12,}\.\w+$/;
/** Marks what is only a piece of another asset: what sits inside a model, raw bakes, the images of a texture set, images a tool named with a code, and anything tagged as a working file. A favorite or a livery never is. */
function pieces(out) {
  const maps = new Set(); for (const r of out.values()) if (r.kind === 'material' && r.ext === 'set') for (const id of Object.values(r.meta.maps || {})) maps.add(id);
  for (const r of out.values()) r.piece = !r.favorite && (r.tags.includes(WORKING) || PIECES.includes(r.category) || r.kind === 'texture' && (maps.has(r.id) || CODED.test(r.name)) && !/livery/.test(r.category || ''));
}
/** Every asset, joined with what people and agents have said about it. Held in memory until any process writes to the library. */
export function rows() {
  const key = `${get('PRAGMA data_version').data_version}:${get('SELECT total_changes() n').n}`; const cfg = HOSTED ? null : config(); if (memo && key === memoKey && cfg === memoFor) return memo;
  const cur = new Map(all('SELECT * FROM curation').map(c => [c.asset, c])), th = new Map(all('SELECT asset,still,turn,large,skins,info,error FROM thumbs').map(t => [t.asset, t])), vs = new Map(all('SELECT asset, count(*) n, max(date) d FROM versions GROUP BY asset').map(v => [v.asset, v])), sk = new Map(all('SELECT asset, count(*) n FROM (SELECT asset,name FROM skins UNION ALL SELECT asset,name FROM own_skins) GROUP BY asset').map(v => [v.asset, v.n]));
  const inside = new Map(); for (const c of collections()) for (const a of c.items) (inside.get(a) || inside.set(a, []).get(a)).push(c.id);
  const out = new Map();
  for (const r of all('SELECT * FROM assets')) {
    const c = cur.get(r.id), t = th.get(r.id), m = JSON.parse(r.meta), info = t?.info ? JSON.parse(t.info) : {};
    if (m.tris == null && info.tris) Object.assign(m, { tris: info.tris, verts: info.verts, draws: info.draws, dims: info.dims }); if (m.width == null && info.width) Object.assign(m, { width: info.width, height: info.height });
    if (r.kind === 'audio') { m.seconds ??= info.seconds; Object.assign(m, { peak: info.peak, loudness: info.loudness, lead: info.lead, silent: info.silent }); }
    if (c?.layout) m.layout = c.layout;
    out.set(r.id, { ...r, meta: m, title: c?.title || r.title, status: c?.status || null, favorite: !!c?.favorite, notes: c?.notes || null, tags: c?.tags ? JSON.parse(c.tags) : [], collections: inside.get(r.id) || [], thumb: t?.still || null, turn: t?.turn || null, large: t?.large || null, skinThumbs: t?.skins ? JSON.parse(t.skins) : [], renderError: t?.error || null, versions: vs.get(r.id)?.n || 0, skins: sk.get(r.id) || 0 });
  }
  // a playable is shown by its main model, and a map by its own picture if it has one
  for (const r of out.values()) if (isPack(r)) { const k = out.get(r.meta.main), g = r.meta.procedural; if (k && !(picturesOf(r).length && r.thumb)) Object.assign(r, { thumb: k.thumb, turn: k.turn, large: k.large }); r.about = [r.meta.about, ...(r.meta.exports || []), ...(r.meta.models || []).map(x => out.get(x)?.title), ...(r.meta.ownFiles || []), g && ['procedural procedurally generated generator seed random', ...(g.settings || []).map(s => s.name), ...(g.results || []).map(x => x.name)].join(' '), r.meta.map && ['map level world place', r.meta.map.place, ...(r.meta.map.sources || []).map(s => `${s.what} ${s.from}`)].join(' ')].filter(Boolean).join(' '); }
  origins(out); pieces(out); memo = out; memoKey = key; memoFor = cfg; return out;
}
export const brief = r => ({ id: r.id, title: r.title, kind: r.kind, project: r.project, category: r.category, path: r.path, ext: r.ext, size: r.size, hash: r.hash, usage: r.usage, status: r.status, favorite: r.favorite, tags: r.tags, collections: r.collections, created: r.created, modified: r.modified, versions: r.versions, skins: r.skins, tris: r.meta.tris, width: r.meta.width, height: r.meta.height, slot: r.meta.slot, listed: r.meta.listed, ...(r.kind === 'audio' ? { seconds: r.meta.seconds, channels: r.meta.channels, loudness: r.meta.loudness, loops: !!r.meta.loop || undefined, recordings: r.meta.recordings, play: playOf(r) } : {}), ...(isPack(r) ? { codeFiles: r.meta.codeFiles, lines: r.meta.ownLines, models: r.meta.models?.length } : {}), ...(r.meta.map ? { place: r.meta.map.place, mapSize: r.meta.map.size } : {}), ...(r.meta.procedural ? { procedural: true } : {}), downloaded: r.downloaded, piece: r.piece || undefined, thumb: r.thumb, turn: r.turn });

/** The file a browser can play, or nothing for a project, a sound bank and the like. */
const PLAYS = new Set(['wav', 'mp3', 'ogg', 'oga', 'opus', 'flac', 'm4a', 'aac', 'weba']), playOf = (r, hash = r.hash, ext = r.ext) => { if (r.meta.listed) return undefined; if (PLAYS.has(ext)) return `${hash}.${ext}`; const p = /^aiff?$/.test(ext) && made(hash); return p ? `${p}.wav` : undefined; };

/** Finds one asset by id, or by a title, file name or path that only fits one. */
export function need(ref) {
  const m = rows(); if (m.has(ref)) return m.get(ref);
  const q = String(ref).toLowerCase(), l = [...m.values()], tries = [r => r.id.toLowerCase() === q, r => r.title.toLowerCase() === q && r.kind === 'model', r => r.title.toLowerCase() === q, r => r.name.toLowerCase() === q, r => r.path?.toLowerCase().endsWith('/' + q)];
  for (const t of tries) { const hit = l.filter(t); if (hit.length === 1) return hit[0]; if (hit.length > 1) throw Object.assign(new Error(`"${ref}" fits ${hit.length} assets. Use one of these ids: ${hit.slice(0, 8).map(h => h.id).join(', ')}`), { status: 409 }); }
  throw Object.assign(new Error(`No asset called "${ref}". Search for it first to get its id.`), { status: 404 });
}

/** The tags most of these assets share, added and automatic together. */
export function topTags(l, n) { const c = new Map(); for (const r of l) for (const t of new Set([...r.tags, ...autoTags(r)])) c.set(t, (c.get(t) || 0) + 1); return Object.fromEntries([...c].sort((a, b) => b[1] - a[1]).slice(0, n)); }
/** Pieces are left out of a list unless it asks for them by name, or for a set someone picked. */
const asksForPieces = ({ query, category, tag, collection, slot, ids }) => !!(collection || slot || ids || [].concat(category || []).some(c => PIECES.includes(c)) || [WORKING, ...PIECES].includes(tag) || /(^|\s)(category|tag):"(inside a model|raw bake|working file)"/i.test(query));
export function search({ query = '', kind, project: pid, category, usage, status, tag, collection, favorite, slot, has, downloaded, parts, ids, sort, limit = 60, offset = 0 } = {}) {
  const any = v => v == null ? null : [].concat(v), K = any(kind), P = any(pid), C = any(category), only = ids && new Set(ids), fits = []; tag = tag?.toLowerCase();
  for (const r of rows().values()) {
    if (only && !only.has(r.id)) continue; if (K?.length && !K.includes(r.kind)) continue; if (P?.length && !P.includes(r.project)) continue; if (C?.length && !C.includes(r.category || 'none')) continue;
    if (usage && (usage === 'used' ? !r.usage || r.usage === 'unused' : r.usage !== usage)) continue; if (downloaded != null && r.downloaded !== downloaded) continue; if (status && r.status !== status) continue; if (tag && !r.tags.includes(tag) && !autoTags(r).includes(tag)) continue; if (collection && !r.collections.includes(collection)) continue; if (favorite && !r.favorite) continue; if (slot && r.meta.slot !== slot) continue;
    if (has === 'skins' && r.skins < 2) continue; if (has === 'versions' && r.versions < 2) continue; if (has === 'animation' && !r.meta.animations?.length) continue;
    fits.push(r);
  }
  const found = match(query, fits), words = found.words, whole = found.hits.filter(h => !h[1].piece), open = parts ?? asksForPieces({ query, category, tag, collection, slot, ids }), onlyPieces = !open && !whole.length && words && found.hits.length > 0, hit = open || onlyPieces ? found.hits : whole, hidden = found.hits.length - hit.length; for (const h of hit) { const r = h[1]; let s = h[0];
    s += { playable: 1.4, model: 1.5, audio: 0.9, blend: 0.6, material: 0.3, texture: 0 }[r.kind]; if (r.kind === 'audio' && r.usage === 'source') s -= 0.3; if (r.category === 'inside a model') s -= 0.4; if (r.favorite) s += 0.5; h[0] = s;
  }
  const by = { name: (a, b) => a[1].title.localeCompare(b[1].title), newest: (a, b) => b[1].created - a[1].created, changed: (a, b) => b[1].modified - a[1].modified, largest: (a, b) => b[1].size - a[1].size, triangles: (a, b) => (b[1].meta.tris || 0) - (a[1].meta.tris || 0), longest: (a, b) => (b[1].meta.seconds || 0) - (a[1].meta.seconds || 0) }[sort || (words ? '' : 'changed')] || ((a, b) => b[0] - a[0] || b[1].modified - a[1].modified);
  hit.sort(by); const count = f => { const o = {}; for (const [, r] of hit) { const k = f(r) ?? 'none'; o[k] = (o[k] || 0) + 1; } return o; };
  return { total: hit.length, hidden, offset, items: hit.slice(offset, offset + limit).map(h => brief(h[1])), facets: { kind: count(r => r.kind), project: count(r => r.project), category: count(r => r.category), usage: count(r => r.usage), downloaded: count(r => r.downloaded ? 'yes' : 'no'), tags: topTags(hit.map(h => h[1]), 30) }, ...(Object.keys(found.corrected).length ? { corrected: found.corrected } : {}), ...(found.partial ? { note: 'No asset has every word; these have the most of them' } : onlyPieces ? { note: 'Only parts and working files match' } : {}) };
}

export const collections = () => all('SELECT * FROM collections WHERE coalesce(deleted,0)=0 ORDER BY name').map(c => ({ id: c.id, name: c.name, about: c.about, items: JSON.parse(c.items || '[]'), updated: c.updated }));
const tiny = r => r && { id: r.id, title: r.title, kind: r.kind, thumb: r.thumb, category: r.category, project: r.project, path: r.path, size: r.size };
/** What Lexicon made from a file that browsers cannot open: a GLB for a model, a WebP for a picture. */
const made = h => get('SELECT preview FROM blends WHERE hash=?', h)?.preview;
/** The copy of a picture that a browser can show. */
const shown = (hash, ext) => { if (WEB.has(ext) || ext === 'ktx2') return { hash, ext }; const p = made(hash); return p ? { hash: p, ext: 'webp' } : { hash, ext }; };
const texRef = id => { const t = rows().get(id); return t ? { id, ...shown(t.hash, t.ext), title: t.title } : null; };
const matView = r => ({ color: r.meta.color, metal: r.meta.metal, rough: r.meta.rough, coat: r.meta.coat, emissive: r.meta.emissive, glow: r.meta.glow, alpha: r.meta.alpha, twoSided: r.meta.twoSided, linear: r.meta.linear, tint: r.meta.tint, maps: Object.fromEntries(Object.entries(r.meta.maps || {}).map(([s, t]) => [s, texRef(t)]).filter(x => x[1])) });
const extOf = f => f.split('.').pop().toLowerCase();

export function skinsOf(r) {
  const l = all('SELECT name,source,spec FROM skins WHERE asset=? ORDER BY ord', r.id).concat(all("SELECT name,'added' source,spec FROM own_skins WHERE asset=? ORDER BY name", r.id));
  return l.map((s, i) => { const spec = JSON.parse(s.spec), out = { name: s.name, source: s.source, thumb: r.skinThumbs[i] || null }; if (spec.variant) out.variant = spec.variant; if (spec.maps) out.maps = spec.maps.map(m => ({ ...m, ...(m.asset ? rows().get(m.asset) && shown(rows().get(m.asset).hash, rows().get(m.asset).ext) || { hash: null } : m.path && made(m.hash) ? { hash: made(m.hash), ext: 'webp' } : { ext: 'webp', hash: m.hash }), asset: m.asset || (m.path && `${r.project}:${m.path}`) })).filter(m => m.hash); if (spec.remap) out.remap = Object.fromEntries(Object.entries(spec.remap).map(([k, v]) => [k, matView(rows().get(`${r.project}:${v}`) || { meta: {} })])); return out; });
}
/** Everything the 3D viewer needs to draw an asset, now or at an earlier version. */
export function viewOf(r, n) { const v = drawing(r, n), f = v && r.path && Object.entries(project(r.project)?.facing || {}).find(([g]) => glob(g).test(r.path)); if (f) v.facing = f[1]; return v; }
function drawing(r, n) {
  if (r.kind === 'map' || picturesOf(r).length) { const l = n ? pick(r.id, n).files.filter(f => f.role === 'picture').map(f => ({ path: f.path, hash: f.hash, ext: extOf(f.path) })) : picturesOf(r); if (l?.length) return { kind: 'texture', file: { hash: l[0].hash, ext: l[0].ext, name: l[0].path.split('/').pop() }, pictures: l }; }
  if (isPack(r)) { const k = rows().get(r.meta.main); if (!k) return null; if (!n) return viewOf(k); const f = pick(r.id, n).files.find(x => x.path === k.path), v = f && versionsOf(k.id).find(x => x.files[0].hash === f.hash); return viewOf(k, v?.n); }
  const v = n ? pick(r.id, n) : null, files = v?.files;
  if (r.kind === 'audio') { const p = playOf(r, files ? files[0].hash : r.hash, files ? extOf(files[0].path) : r.ext); return p ? { kind: 'audio', file: { hash: p.split('.')[0], ext: p.split('.')[1], name: r.name }, seconds: v ? undefined : r.meta.seconds, loop: v ? undefined : r.meta.loop, large: v && files[0].hash !== r.hash ? null : r.large } : null; }
  if (r.ext === 'uasset') { const p = made(files ? files[0].hash : r.hash); return p ? { kind: 'texture', saved: true, file: { hash: p, ext: 'webp', name: r.name } } : null; }
  if (r.kind === 'texture') { const x = extOf(files?.[0].path || `.${r.ext}`), f = shown(files ? files[0].hash : r.hash, x); return WEB.has(f.ext) || GPU.has(x) || r.meta.gpu ? { kind: 'texture', file: { ...f, name: r.name }, large: v ? null : r.large } : null; }
  if (r.kind === 'material') { const m = matView(r); if (files) for (const [s, t] of Object.entries(m.maps)) { const f = files.find(x => t.id.endsWith(':' + x.path)); if (f) m.maps[s] = { ...t, ...shown(f.hash, extOf(f.path)) }; } return r.category === 'graph only' ? null : { kind: 'material', material: m }; }
  if (r.kind === 'blend') { const b = get('SELECT preview,error FROM blends WHERE hash=?', files ? files[0].hash : r.hash); return b?.preview ? { kind: 'blend', file: { hash: b.preview, ext: 'glb', name: r.name } } : null; }
  const m = r.meta, now = files || versionsOf(r.id)[0] && get('SELECT files FROM versions WHERE asset=? ORDER BY (hash=?) DESC, n DESC', r.id, currentStamp(r))?.files; const set = typeof now === 'string' ? JSON.parse(now) : now || [];
  let main = set[0] || { hash: r.hash, path: r.path }; if (m.mesh) main = set.find(f => f.path === m.mesh) || main; const uris = Object.fromEntries(set.filter(f => f.uri).map(f => { const s = shown(f.hash, extOf(f.path)); return [f.uri, s.hash === f.hash ? f.hash : `${s.hash}.${s.ext}`]; }));
  let file = { hash: main.hash, ext: extOf(main.path), name: main.path.split('/').pop() }; if (m.listed) return null; if (converted(main.path) && !m.mesh) { const p = made(v ? v.hash : currentStamp(r)); if (p) file = { hash: p, ext: 'glb', name: file.name }; else if (file.ext !== 'obj') return null; }
  const out = { kind: 'model', file, uris, looks: m.looks, assembly: m.assembly, layout: m.layout, skins: skinsOf(r) };
  if (m.remaps?.length) out.remap = Object.fromEntries(Object.entries(m.remaps[0].map).map(([k, p]) => [k, matView(rows().get(`${r.project}:${p}`) || { meta: {} })]));
  // an older version wears the paint it had then
  const worn = v && out.skins[0]?.maps?.filter(m => set.some(f => f.path === m.path)); if (worn?.length) out.skins = [{ ...out.skins[0], name: `As in version ${v.n}`, source: 'version', maps: out.skins[0].maps.map(m => { const f = set.find(x => x.path === m.path); return f ? { ...m, ...shown(f.hash, extOf(f.path)) } : m; }) }, ...out.skins.slice(1)];
  return out;
}
export function currentStamp(r) { // the version whose main file matches what is in the game folder; ties go to the newest
  const l = all('SELECT hash,files,n,date FROM versions WHERE asset=? ORDER BY n DESC', r.id); if (r.ext === 'set' || isPack(r)) return r.hash; const hit = l.filter(v => JSON.parse(v.files)[0].hash === r.hash); if (hit.length < 2) return hit[0]?.hash;
  const deps = f => JSON.parse(f).slice(1).every(d => { const a = rows().get(`${r.project}:${d.path}`); return !a || a.hash === d.hash; }); return (hit.find(v => deps(v.files)) || hit[0]).hash;
}

export function detail(ref, { version } = {}) {
  const r = need(ref), m = rows(), p = project(r.project), pack = r.pack && project(r.pack), out = all('SELECT dst,rel,note FROM links WHERE src=?', r.id), inn = all('SELECT src,rel,note FROM links WHERE dst=?', r.id), refs = all('SELECT kind,how,file,line,text FROM refs WHERE asset=?', r.id), now = currentStamp(r), cur = get('SELECT source FROM curation WHERE asset=?', r.id)?.source;
  const join = (l, k, rel) => l.filter(x => rel.includes(x.rel)).map(x => ({ ...tiny(m.get(x[k])), note: x.note })).filter(x => x.id);
  let source = join(out, 'dst', ['source']); if (cur) source = [{ ...tiny(m.get(cur)), note: 'set by hand' }].filter(x => x.id);
  const twins = [...m.values()].filter(x => x.id !== r.id && x.hash === r.hash && x.path && r.path && x.kind === r.kind);
  // a playable has many files, so each version lists only its own that differ from now: what a restore would change
  const own = isPack(r) ? new Map((versionsOf(r.id).find(v => v.hash === now)?.files || []).map(f => [f.path, f.hash])) : null;
  return {
    ...brief(r), autoTags: autoTags(r), projectName: p?.name, engine: p?.engine, pack: pack ? { id: pack.id, name: pack.name, from: pack.from || null, license: pack.license || null } : null, about: r.meta.about || null, notes: r.notes, createdFrom: r.created_src, location: p?.root && r.path && r.ext !== 'set' ? path.join(p.root, r.path) : null,
    details: { ...r.meta, needs: undefined, shares: undefined, called: undefined, models: undefined, exports: undefined, ownFiles: undefined, map: undefined, procedural: undefined, materials: undefined, parts: undefined, looks: undefined, assembly: undefined, maps: undefined, uris: undefined, names: undefined, remaps: undefined },
    parts: r.meta.parts || [], materials: r.kind === 'model' ? (r.meta.materials || []).map(x => ({ ...tiny(m.get(x.id)), tris: x.tris })).filter(x => x.id).concat(r.meta.remaps ? join(out, 'dst', ['uses']) : []) : [],
    textures: r.kind === 'material' ? Object.entries(r.meta.maps || {}).map(([s, t]) => ({ slot: s, ...tiny(m.get(t)) })).filter(x => x.id) : [...new Map(out.filter(x => ['uses', 'skin'].includes(x.rel) && m.get(x.dst)?.kind === 'texture').map(x => [x.dst, { slot: x.note, ...tiny(m.get(x.dst)) }])).values()],
    skins: r.kind === 'model' ? skinsOf(r) : [], source,
    ...(r.meta.map ? { map: r.meta.map } : {}), ...(r.meta.procedural ? { procedural: r.meta.procedural } : {}), ...(isPack(r) ? { files: filesIn(r, version), models: (r.meta.models || []).map(x => tiny(m.get(x))).filter(Boolean), connect: connect(r) } : {}), exports: join(inn, 'src', ['source']), madeFrom: join(out, 'dst', ['made from']), usedByAssets: join(inn, 'src', ['uses', 'skin', 'made from']),
    uses: refs.filter(x => x.kind !== 'script'), scripts: refs.filter(x => x.kind === 'script'), copies: all('SELECT path,role FROM copies WHERE asset=?', r.id).concat(twins.map(t => ({ path: t.path, role: 'same file', id: t.id }))),
    versionList: versionsOf(r.id).map(v => ({ n: v.n, date: v.date, size: v.size, source: v.source, label: v.label, note: v.note, author: v.author, stats: v.stats, current: v.hash === now, files: (own ? v.files.filter(f => !f.shared && own.get(f.path) !== f.hash) : v.files).map(f => f.path) })), view: viewOf(r, version), renderError: r.meta.error || r.renderError,
  };
}

const filesIn = (r, n) => { const v = n ? pick(r.id, n) : versionsOf(r.id).find(v => v.hash === r.hash); return (v?.files || []).map(f => ({ path: f.path, role: f.role, size: f.size, shared: f.shared ? r.meta.shares?.[f.path] || 1 : undefined, readable: isText(f.path) || undefined, asset: rows().has(`${r.project}:${f.path}`) ? `${r.project}:${f.path}` : undefined })); };

export function problems(pid) {
  const l = [...rows().values()].filter(r => !pid || r.project === pid), out = [], add = (type, level, r, text) => out.push({ type, level, id: r.id, title: r.title, project: r.project, kind: r.kind, text }), seen = new Map(), src = new Set(all("SELECT src FROM links WHERE rel='source'").map(x => x.src).concat(all('SELECT asset FROM curation WHERE source IS NOT NULL').map(x => x.asset)));
  for (const r of l) {
    if (r.meta.missing?.length) add('missing texture', 'error', r, `Points at ${r.meta.missing.slice(0, 3).join(', ')}, which is not there`); if (r.meta.error || r.renderError) add('will not open', 'error', r, r.meta.error || r.renderError);
    if (r.meta.map) { const bare = (r.meta.map.sources || []).filter(s => !s.license); if (!r.meta.map.sources?.length) r.meta.procedural?.onlyCode || add('no license', 'warning', r, 'No sources are written down for this map'); else if (bare.length) add('no license', 'warning', r, `No license is written down for ${bare.map(s => s.what).slice(0, 3).join(', ')}`); if (r.meta.needs?.joined?.length) add('missing file', 'warning', r, `Could not tell which files ${r.meta.needs.joined.slice(0, 3).join(', ')} turns into`); }
    if (isPack(r)) { for (const k of r.meta.keys || []) add('key in code', 'error', r, `${k.file} holds ${k.what}. It cannot be shared until that is taken out`); if (r.meta.needs?.missing?.length) add('missing code', 'warning', r, `Asks for ${r.meta.needs.missing.slice(0, 3).join(', ')}, which is not there`); }
    if (r.kind === 'model') { if (r.usage === 'unused' && r.status !== 'archived') add('unused', 'info', r, 'No code or scene mentions it'); if (!src.has(r.id) && !r.meta.mesh && !r.downloaded) add('no source file', 'info', r, 'No Blender file is linked to it'); if (r.meta.tris > 250000) add('heavy', 'warning', r, `${r.meta.tris.toLocaleString('en-US')} triangles`); if (r.size > 15e6) add('heavy', 'warning', r, `${(r.size / 1e6).toFixed(1)} MB file`); if (r.meta.draws > 300) add('heavy', 'warning', r, `${r.meta.draws} draw calls`); }
    if (r.kind === 'audio') { if (r.usage === 'unused' && r.status !== 'archived') add('unused', 'info', r, 'No code or scene plays it'); if (r.meta.silent) add('silent', 'warning', r, 'There is nothing to hear in it'); else if (r.meta.lead > 0.08 && r.meta.seconds < 5 && r.category !== 'music' && !['unused', 'source'].includes(r.usage)) add('late sound', 'info', r, `Starts with ${Math.round(r.meta.lead * 1000)} ms of silence, so it is heard late`); }
    if (r.kind === 'texture' && Math.max(r.meta.width || 0, r.meta.height || 0) > 4096) add('oversized texture', 'warning', r, `${r.meta.width} × ${r.meta.height}`);
    if (r.path && r.pack !== r.project && r.ext !== 'set' && r.size > 2000 && FILES.includes(r.kind)) (seen.get(r.hash) || seen.set(r.hash, []).get(r.hash)).push(r);
  }
  for (const g of seen.values()) if (g.length > 1) add('duplicate', 'info', g[0], `Same file as ${g.slice(1, 4).map(x => `${x.project === g[0].project ? '' : x.project + ': '}${x.path}`).join(', ')}${g.length > 4 ? ` and ${g.length - 4} more` : ''}`);
  const order = { error: 0, warning: 1, info: 2 }; return out.sort((a, b) => order[a.level] - order[b.level]);
}

export async function bundle(ref, n, { recipe = false } = {}) {
  const r = need(ref); if (!r.path) throw Object.assign(new Error(`${r.title} lives inside a model. Download the model it belongs to.`), { status: 400 });
  let v = n ? pick(r.id, n) : pick(r.id, get('SELECT n FROM versions WHERE asset=? AND hash=?', r.id, currentStamp(r))?.n); const files = [], play = isPack(r); if (play) v = { ...v, files: travels(v.files, recipe) }; for (const f of v.files) { const b = await ensure(f.hash); if (!b) throw new Error(play && isText(f.path) ? `The code of ${r.title} was not sent to this Lexicon` : `The stored copy of ${f.path} is not here`); files.push({ name: f.path, file: b }); }
  const stem = r.title.replace(/[^\w-]+/g, '-').toLowerCase(); if (files.length === 1 && !play) return { name: `${stem}-v${v.n}.${extOf(files[0].name)}`, data: fs.readFileSync(files[0].file), version: v.n };
  const base = r.kind === 'map' ? '' : play ? baseOf(v.files) : files[0].name.split('/').slice(0, -1).join('/'), inner = n => !base ? n : n.startsWith(base + '/') ? n.slice(base.length + 1) : `other/${n}`;
  if (play) files.push({ name: `${base ? base + '/' : ''}WHAT-TO-CONNECT.md`, data: Buffer.from(connectText(r, v)) });
  return { name: `${stem}-v${v.n}.zip`, data: zip(files.map(f => ({ ...f, name: inner(f.name) }))), version: v.n };
}
/** A plain, uncompressed zip: models and textures are already compressed. */
export function zip(files) {
  const chunks = [], dir = []; let at = 0;
  for (const f of files) { const d = f.data || fs.readFileSync(f.file), nm = Buffer.from(f.name), crc = zlib.crc32(d), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(33, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nm.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt16LE(33, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(at, 42); chunks.push(h, nm, d); dir.push(c, nm); at += 30 + nm.length + d.length; }
  const cd = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...chunks, cd, e]);
}
/** Merges changes into what is known about an asset. */
export function curate(id, patch) {
  const c = get('SELECT * FROM curation WHERE asset=?', id) || {}, n = { title: c.title ?? null, status: c.status ?? null, favorite: c.favorite ?? 0, notes: c.notes ?? null, layout: c.layout ?? null, source: c.source ?? null, tags: c.tags ?? '[]', ...patch };
  run('INSERT OR REPLACE INTO curation VALUES(?,?,?,?,?,?,?,?,?)', id, n.title, n.status, n.favorite ? 1 : 0, n.notes, n.layout, n.source, typeof n.tags === 'string' ? n.tags : JSON.stringify(n.tags), Date.now());
}
export const projectsInfo = () => config().projects.map(p => { const l = [...rows().values()].filter(r => r.project === p.id), shown = l.filter(r => !r.piece), k = {}; for (const r of shown) k[r.kind] = (k[r.kind] || 0) + 1; return { id: p.id, name: p.name, engine: p.engine, root: p.root, ...(p.by ? { by: p.by } : {}), ...(p.downloaded === true ? { downloaded: true, from: p.from, license: p.license } : {}), counts: k, total: shown.length, hidden: l.length - shown.length, bytes: l.filter(r => r.path && r.ext !== 'set' && !isPack(r)).reduce((s, r) => s + r.size, 0) }; });
