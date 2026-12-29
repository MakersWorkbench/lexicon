import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { CONFIG_FILE, config, glob, inside, norm, slash } from '../core/config.js';
import { all, event, get, run, setState, tx } from '../core/db.js';
import { imageSize, mapOf, readGlb, readTmat, readVmat, readVmdl } from './formats.js';
import { blobPath, hashFile, has, putBuffer, putFile, sha } from '../core/store.js';
import { codeIndex, idRefs } from './usage.js';
import { findPlayables, isText } from './playables.js';
import { isPack } from '../core/playable.js';
import { ALWAYS, GPU, KINDS, WEB, converted, extOf, isImage, madeByEngine, sniff } from './kinds.js';
import { READER, fileSet, read } from './convert.js';
import { Files } from './files.js';
import { readMaterial } from './readers/scenes.js';
import { fromGit, gitHistory, record, stamp } from '../core/versions.js';
import { MUSIC_PROJECTS, aiffToWav, audioCategory, pieceOf, recordingsIn, soundInfo } from './audio.js';

/** A game that keeps its finishes in code can describe them in adapters/<name>.js, beside config.json. It runs as part of Lexicon, so use only adapters you wrote or have read. */
async function adapterOf(p) { if (!p.adapter) return null; if (!/^[\w-]+$/.test(p.adapter)) throw new Error(`"${p.adapter}" is not an adapter name`); const f = path.join(path.dirname(CONFIG_FILE), 'adapters', `${p.adapter}.js`); if (!fs.existsSync(f)) throw new Error(`${p.name} asks for the adapter ${f}, which is not there`); return (await import(pathToFileURL(f))).default(p); }
/** Skins described in config.json: which textures a model can wear. {name} is the model's file name and {folder} the folder it is in. */
function ruleSkins(p, rel, files, title) {
  const out = [], seg = rel.split('/'), fill = { name: seg.at(-1).replace(/\.\w+$/, ''), folder: seg.at(-2) || '' }, plain = s => s.replace(/[{}*,]/g, '?');
  for (const r of p.skins || []) { if (!glob(r.model).test(rel)) continue; const want = glob(r.textures.replace(/\{(name|folder)\}/g, (_, k) => plain(fill[k]))); for (const f of [...files.keys()].filter(f => want.test(f) && KINDS.get(extOf(f))?.kind === 'texture').sort()) { const stem = stemOf(f), blank = /\b(blank|template)\b/i.test(words(stem)), short = words(stem).toLowerCase().startsWith(words(title).toLowerCase() + ' ') ? words(stem).slice(words(title).length + 1) : stem; out.push({ name: pretty(short), source: blank ? 'blank' : 'sheet', maps: [{ material: r.material || '*', slot: r.slot || 'color', path: f }] }); } }
  return out.sort((a, b) => (a.source === 'blank') - (b.source === 'blank'));
}

const CATEGORY = [['vehicle', /\b(cars?|truck|vehicles?|jeep|sedan|suv|rally|roadster|heli|helicopter|jet|plane|boat|ship|bike|tanker|traffic|cart|tow)\b/], ['character', /\b(characters?|npcs?|players?|enem(y|ies)|hero|monsters?|mascot|explorer|animals?|horse|bee|shark)\b/], ['weapon', /\b(weapons?|guns?|rifle|pistol|sword|axe)\b/], ['arcade machine', /\barcade\b/], ['nature', /\b(nature|vegetation|foliage|trees?|fern|palm|grass|fir|rocks?|terrain|boulder|plants?)\b/], ['building', /\b(town|buildings?|houses?|hut|stall|ruins|garage|overpass|architecture)\b/], ['furniture', /\b(furniture|chair|table|sofa|bed|desk)\b/], ['prop', /\b(props?|crates?|barrels?)\b/], ['livery', /\bliver(y|ies)\b/], ['decal', /\bdecals?\b/], ['effect', /\b(fx|vfx|effects?|particles?)\b/], ['ui', /\b(ui|hud|icons?|branding|logo)\b/]];
const LAZY = new Set(['car', 'model', 'scene', 'mesh', 'index', 'main', 'body', 'livery', 'wear', 'ao', 'source', 'livery-s', 'sheet']);
const words = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
export const pretty = s => { const w = words(s); return w === w.toUpperCase() && w.length > 4 ? w : w.charAt(0).toUpperCase() + w.slice(1); };
const titleOf = rel => { const seg = rel.split('/'), stem = seg.at(-1).replace(/\.\w+$/, ''); return LAZY.has(stem.toLowerCase()) && seg.length > 1 ? `${pretty(seg.at(-2))} ${words(stem).toLowerCase()}` : pretty(stem); };
const stemOf = f => f.split('/').pop().replace(/\.\w+$/, '');

/** Every file that is not an engine's own or ignored. */
function walk(root, dir, ignore, hit) {
  let list; try { list = fs.readdirSync(path.join(root, dir), { withFileTypes: true }); } catch { return; } const own = madeByEngine(list.map(e => e.name));
  for (const e of list) { const rel = dir ? `${dir}/${e.name}` : e.name; if (ignore.some(g => g.test(rel))) continue; if (e.isDirectory()) { if (!ALWAYS.has(e.name) && !own.has(e.name)) walk(root, rel, ignore, hit); } else hit(rel); }
}
const plainKind = rel => { const k = KINDS.get(extOf(rel)); return k && !k.sniff; };
/** Hash and details of a file, remembered until its size or date changes. */
async function look(abs, details) {
  const s = await fs.promises.stat(abs), c = get('SELECT * FROM filecache WHERE path=?', abs); let hash, meta;
  if (c && c.size === s.size && c.mtime === s.mtimeMs) { hash = c.hash; meta = c.meta ? JSON.parse(c.meta) : null; }
  else hash = await hashFile(abs);
  if (details && !meta) meta = await details(abs); if (!c || c.hash !== hash || c.mtime !== s.mtimeMs || (meta && !c.meta)) run('INSERT OR REPLACE INTO filecache VALUES(?,?,?,?,?)', abs, s.size, s.mtimeMs, hash, meta ? JSON.stringify(meta) : null);
  return { hash, meta, size: s.size, mtime: s.mtimeMs, born: s.birthtimeMs };
}
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } })); }
/** What a sound file says about itself. Browsers do not play AIFF, so those get a WAV copy to listen to. */
const soundOf = async abs => { const o = soundInfo(abs) || { listed: !/\.weba$/i.test(abs) }; if (/\.aiff?$/i.test(abs) && !o.error) try { keepMade(await hashFile(abs), putBuffer(aiffToWav(abs))); } catch (e) { o.error = e.message; } return o; };
const DETAIL = { audio: soundOf, model: async a => /\.(glb|vrm)$/i.test(a) ? readGlb(a) : /\.vmdl$/i.test(a) ? readVmdl(fs.readFileSync(a, 'utf8')) : {}, texture: async a => a.endsWith('.svg') ? { format: 'svg' } : imageSize(await fs.promises.readFile(a)), material: async a => a.endsWith('.tmat') ? readTmat(fs.readFileSync(a, 'utf8')) : /\.vmat$/i.test(a) ? readVmat(fs.readFileSync(a, 'utf8')) : readMaterial(a, fs.readFileSync(a)) || { other: true } };
const keepMade = (hash, preview, error) => run('INSERT OR REPLACE INTO blends VALUES(?,NULL,?,?)', hash, preview, error || null);
/** Pictures that browsers cannot open get a WebP copy, once for each version of the file. */
const pictureOf = (set, rel) => async abs => { const h = await hashFile(abs); try { const o = await read('image', set, { rel, ext: extOf(rel) }); if (o.webp) keepMade(h, putBuffer(Buffer.from(o.webp))); return { width: o.width, height: o.height, format: extOf(rel), alpha: o.alpha, gpu: o.gpu }; } catch (e) { return { format: extOf(rel), error: e.message }; } };
const UNREAL = { StaticMesh: 'model', SkeletalMesh: 'model', SoundWave: 'audio', SoundCue: 'audio', MetaSoundSource: 'audio', Texture2D: 'texture', TextureCube: 'texture', Material: 'material', MaterialInstanceConstant: 'material' };
const unrealOf = (set, rel) => async abs => { const u = await read('uasset', set, { rel }), h = await hashFile(abs); if (u.picture) keepMade(h, putBuffer(Buffer.from(u.picture))); return { cls: u.cls, names: u.deps, engineVersion: u.engine, saved: !!u.picture }; };
/** A model in a format of its own: turned into a GLB, and read again only when it or a file it uses has changed. */
async function lookModel(set, find, root, rel) {
  const abs = path.join(root, rel), f = await look(abs), same = ([d, [size, time]]) => { try { const s = fs.statSync(path.join(root, d)); return s.size === size && s.mtimeMs === time; } catch { return false; } }; let g = f.meta;
  if (g?.cv !== READER || (g.preview && !has(g.preview)) || !Object.entries(g.deps || {}).every(same) || g.lost?.some(n => find.find(n, rel, { image: true }))) {
    let o; try { o = await read('model', set, { rel }); } catch (e) { o = { error: e.message }; } g = o.error ? { error: o.error } : o.empty ? { skip: o.skip, listed: true, empty: true } : { ...await readGlb(Buffer.from(o.glb)), preview: converted(rel) ? putBuffer(Buffer.from(o.glb)) : undefined };
    if (extOf(rel) === 'fbx') delete g.error; Object.assign(g, { cv: READER, deps: o.deps, lost: o.missing, said: o.notes }); run('UPDATE filecache SET meta=? WHERE path=?', JSON.stringify(g), abs);
  } return { ...f, meta: g };
}

/** Paint sheets come back 3:2 with the car's top seen from above; the car's map is cropped and holds the top mirrored. */
async function bakeSheet(file, hash, { size: [sw, sh], top: [ox, oy, tw, th] }) {
  const key = `sheet:${hash}:${[sw, sh, ox, oy, tw, th].map(v => v.toFixed(3))}`, hit = get('SELECT hash FROM filecache WHERE path=?', key); if (hit && has(hit.hash)) return hit.hash;
  const src = sharp(file, { limitInputPixels: false }), m = await src.metadata(), k = m.width / Math.max(sw, sh * 1.5), w = Math.round(sw * k), h = Math.min(m.height, Math.round(sh * k)), im = await src.extract({ left: 0, top: 0, width: Math.min(m.width, w), height: h }).png().toBuffer();
  const box = { left: Math.max(0, Math.round(ox * k)), top: Math.max(0, Math.round(h - (oy + th) * k)) }; box.width = Math.min(Math.round(tw * k), w - box.left); box.height = Math.min(Math.round(th * k), h - box.top);
  const out = putBuffer(await sharp(im).composite([{ input: await sharp(im).extract(box).flip().png().toBuffer(), left: box.left, top: box.top }]).webp({ quality: 88 }).toBuffer());
  run('INSERT OR REPLACE INTO filecache VALUES(?,?,?,?,NULL)', key, 0, 0, out); return out;
}

let elsewhere = null;
/** Hands every scan to `fn`, which runs it on another thread. */
export const scanWith = fn => { elsewhere = fn; };
export const scanProject = (p, opts) => elsewhere ? elsewhere(p, opts) : scanHere(p, opts);
async function scanHere(p, { say = () => {}, who = 'Lexicon' } = {}) {
  const root = p.root, t0 = Date.now(); if (!fs.existsSync(root)) throw new Error(`${p.name}: ${root} was not found`);
  const ignore = (p.ignore || []).map(glob), history = (p.history || []), inHistory = rel => history.some(h => rel === h || rel.startsWith(h + '/')), adapter = await adapterOf(p), own = Object.entries(p.categories || {}).map(([k, l]) => [k, new RegExp(`\\b(${l.map(w => w.toLowerCase().replace(/[^a-z0-9 ]/g, '')).join('|')})\\b`)]), categoryOf = (s, l = [...own, ...CATEGORY]) => { const t = words(s.replaceAll('/', ' ')).toLowerCase(); return l.find(c => c[1].test(t))?.[0] || null; };
  const files = new Map(), old = new Map(), shipped = new Map(), every = new Set(), what = new Map(), side = new Map();
  for (const s of p.sources?.length ? p.sources : ['']) walk(root, s, ignore, rel => { if (inHistory(rel) || (p.shipped || []).some(h => rel.startsWith(h + '/')) || every.has(rel)) return; every.add(rel); const k = KINDS.get(extOf(rel)); if (!k) return; let w = k; if (k.sniff) try { w = sniff(path.join(root, rel)); } catch { w = null; } if (w) { what.set(rel, w); files.set(rel, null); } });
  for (const h of history) walk(root, h, [], rel => { if (plainKind(rel)) old.set(rel, null); });
  for (const h of p.shipped || []) walk(root, h, [], rel => { if (plainKind(rel)) shipped.set(rel, null); });
  say(`${p.name}: ${files.size} files, ${old.size} in old builds`);
  const setting = { root, files: [...every], base: p.assetRoot || '' }, set = fileSet(setting), find = new Files(setting);
  await pool([...files.keys()], 6, async rel => { const abs = path.join(root, rel), x = extOf(rel), w = what.get(rel); try {
    if (x === 'uasset') { const f = await look(abs, unrealOf(set, rel)), kind = UNREAL[f.meta.cls]; if (!kind) { files.delete(rel); side.set(rel, f); return; } what.set(rel, { kind, how: 'picture' }); files.set(rel, f); }
    else if (w.kind === 'model' && (w.how === 'convert' || x === 'fbx')) { const f = await lookModel(set, find, root, rel); if (f.meta.skip) files.delete(rel); else files.set(rel, f); }
    else if (w.how === 'list' && w.kind !== 'graph') files.set(rel, { ...await look(abs), meta: { listed: true } });
    else { const f = await look(abs, w.kind === 'texture' && w.how === 'convert' ? pictureOf(set, rel) : DETAIL[w.kind]); if (f.meta?.other) files.delete(rel); else files.set(rel, f); }
  } catch (e) { say(`  skipped ${rel}: ${e.message}`); files.delete(rel); } });
  // files that models are made of but that are not assets themselves, such as .bin, .vvd and .mtl
  const parts = new Set([...files.values()].flatMap(f => Object.keys(f?.meta?.deps || {}))); await pool([...parts].filter(d => !files.has(d) && !d.endsWith('.meta')), 6, async d => { try { side.set(d, await look(path.join(root, d))); } catch { /* gone again */ } }); const fileOf = rel => files.get(rel) || side.get(rel);

  const id = rel => `${p.id}:${rel}`, rows = new Map(), links = [], refs = [], copies = [], skins = [], manifests = new Map(), git = await gitHistory(root), code = codeIndex(p);
  const link = (a, b, rel, note = null) => a !== b && links.push([a, b, rel, note]);
  const peers = new Map(); for (const f of files.keys()) { const b = f.split('/').pop().toLowerCase(); peers.set(b, (peers.get(b) || 0) + 1); }
  const born = (rel, f) => { const g = git.get(rel)?.revs.at(-1)?.date, disk = Math.min(f.born || f.mtime, f.mtime); return g && g < disk ? [g, 'first git commit'] : [disk, f.born && f.born <= f.mtime ? 'file created' : 'file date']; };
  const put = (rel, f, kind, more = {}) => { const [c, src] = born(rel, f), r = { id: id(rel), kind, name: rel.split('/').pop(), title: titleOf(rel), path: rel, ext: extOf(rel), size: f.size, hash: f.hash, created: c, created_src: src, modified: f.mtime, category: categoryOf(rel), meta: {}, ...more }; rows.set(r.id, r); return r; };
  const resolve = ref => { const r = slash(ref).replace(/^\/+/, ''); for (const base of [p.assetRoot, '', ...(p.sources || [])]) { const k = base ? `${base}/${r}` : r; if (files.has(k)) return k; } return null; };

  // ---- textures
  const by = k => [...files].filter(([r]) => what.get(r)?.kind === k);
  for (const [rel, f] of by('texture')) { const m = mapOf(stemOf(rel)); put(rel, f, 'texture', { meta: { ...f.meta, slot: m?.slot }, category: categoryOf(rel) || (m ? 'map' : null) }); manifests.set(id(rel), [{ path: rel, hash: f.hash, size: f.size }]); }
  // ---- sounds and music. The recordings a music project names are part of it, not assets of their own
  const takes = new Map(); for (const [rel] of by('audio')) if (MUSIC_PROJECTS.has(extOf(rel))) for (const n of recordingsIn(path.join(root, rel))) { const t = /^(\w:|\/)/.test(n) ? slash(path.relative(root, n)) : path.posix.normalize(`${path.posix.dirname(rel)}/${n}`); if (what.get(t)?.kind === 'audio' && t !== rel) (takes.get(rel) || takes.set(rel, new Set()).get(rel)).add(t); }
  const inProject = new Set([...takes.values()].flatMap(l => [...l])), pieces = new Map();
  for (const [rel, f] of by('audio')) {
    if (inProject.has(rel)) continue; const x = extOf(rel), g = f.meta || {}, stem = stemOf(rel).replace(/\.[0-9a-f]{6,16}$/, ''), l = [...(takes.get(rel) || [])].sort(), song = MUSIC_PROJECTS.has(x);
    const r = put(rel, f, 'audio', { title: /^[\d_. -]+$/.test(stem) && rel.includes('/') ? `${pretty(rel.split('/').at(-2))} ${stem}` : pretty(stem), category: song ? 'music project' : audioCategory(rel, g.seconds), meta: { ...g, title: undefined, trackTitle: g.title, recordings: l.length || undefined, engineClass: g.cls, names: undefined } });
    manifests.set(r.id, [{ path: rel, hash: f.hash, size: f.size }, ...l.map(t => ({ path: t, hash: files.get(t).hash, size: files.get(t).size, role: 'part' }))]); const k = pieceOf(stem); if (k.length > 2 && !/^[\d-]+$/.test(k)) (pieces.get(k) || pieces.set(k, []).get(k)).push({ r, rank: song ? 3 : !['wav', 'aif', 'aiff', 'flac'].includes(x) ? 0 : /[-_ ]master(ed)?$/i.test(stem) ? 2 : 1 });
    if (x === 'sound') for (const m of fs.readFileSync(path.join(root, rel), 'utf8').matchAll(/"([^"\n]+)\.vsnd"/g)) for (const e of ['vsnd', 'wav', 'mp3', 'ogg']) { const t = resolve(`${m[1]}.${e}`); if (t) { link(r.id, id(t), 'uses'); break; } }
  }
  // what the game plays comes from a master with the same name, and a master comes from the project it was made in
  for (const l of pieces.values()) for (const { r, rank } of l) { if (rank > 2) continue; const from = [2, 1, 3].map(n => n > rank ? l.filter(o => o.rank === n) : []).find(o => o.length) || []; for (const o of from.sort((a, b) => b.r.modified - a.r.modified).slice(0, 3)) link(r.id, o.r.id, 'source', 'same name'); }
  // ---- texture sets and the graphs they were made with
  const sets = new Map(); for (const [rel] of by('texture')) { const m = mapOf(stemOf(rel)); if (!m) continue; const k = `${path.posix.dirname(rel)}/${m.base}`; (sets.get(k) || sets.set(k, {}).get(k))[m.slot] ??= rel; }
  const graphs = new Map(); for (const [rel, f] of by('graph')) { const k = norm(stemOf(rel)); (graphs.get(k) || graphs.set(k, []).get(k)).push({ rel, f }); }
  const authored = new Map(), usedGraph = new Set();
  const addSet = (key, maps, extra) => {
    const list = Object.values(maps).map(r => ({ path: r, hash: files.get(r).hash, size: files.get(r).size })), f0 = files.get(list[0].path), base = key.split('/').pop(), dirs = key.split('/'), graph = (graphs.get(norm(base)) || []).sort((a, b) => shared(b.rel, key) - shared(a.rel, key))[0], raw = /\/raw\//.test(key);
    if (graph && !raw) { usedGraph.add(graph.rel); list.push({ path: graph.rel, hash: graph.f.hash, size: graph.f.size }); }
    const dates = list.map(l => born(l.path, files.get(l.path))).sort((a, b) => a[0] - b[0])[0], r = put(`${key}.material`, { size: list.reduce((s, l) => s + l.size, 0), hash: stamp(list), mtime: Math.max(...list.map(l => files.get(l.path).mtime)), born: dates[0] }, 'material', { ext: 'set', name: base, title: pretty(/^(textures|raw|maps)$/i.test(base) ? dirs.at(-2) : base), created: dates[0], created_src: dates[1], category: raw ? 'raw bake' : 'texture set', meta: { maps: Object.fromEntries(Object.entries(maps).map(([s, m]) => [s, id(m)])), graph: graph?.rel, color: [1, 1, 1, 1], metal: maps.metal ? 1 : 0, rough: 1, ...extra } });
    for (const [s, m] of Object.entries(maps)) link(r.id, id(m), 'uses', s); manifests.set(r.id, list); if (!raw) authored.set(norm(base), r.id); return r;
  };
  const shared = (a, b) => { const x = a.split('/'), y = b.split('/'); let n = 0; while (x[n] === y[n] && n < x.length) n++; return n; };
  for (const [k, maps] of sets) if (Object.keys(maps).length > 1) addSet(k, maps);
  for (const list of graphs.values()) for (const { rel, f } of list) if (!usedGraph.has(rel)) { put(rel, f, 'material', { category: 'graph only', meta: { graph: rel, maps: {} } }); manifests.set(id(rel), [{ path: rel, hash: f.hash, size: f.size }]); }
  for (const [rel, f] of by('material')) {
    if (extOf(rel) === 'uasset') { put(rel, f, 'material', { category: 'engine material', meta: { ...f.meta, maps: {}, color: [1, 1, 1, 1] } }); manifests.set(id(rel), [{ path: rel, hash: f.hash, size: f.size }]); continue; }
    const theirs = what.get(rel).how === 'convert'; if (f.meta.include) { const up = find.find(f.meta.include, rel), d = up && readMaterial(up, fs.readFileSync(path.join(root, up))); if (d) f.meta = { ...d, ...f.meta, maps: { ...d.maps, ...f.meta.maps } }; }
    const maps = {}, find1 = ref => theirs ? find.map(ref, rel) : resolve(ref); for (const [s, ref] of Object.entries(f.meta.maps || {})) { const t = find1(ref); if (t && files.has(t)) maps[s] = id(t); }
    const r = put(rel, f, 'material', { category: extOf(rel) === 'tmat' ? 'terrain' : 'engine material', meta: { ...f.meta, maps, missing: Object.values(f.meta.maps || {}).filter(x => typeof x === 'string' && !find1(x) && !/^materials\/default/.test(x)) } }); for (const [s, t] of Object.entries(maps)) link(r.id, t, 'uses', s); manifests.set(r.id, [{ path: rel, hash: f.hash, size: f.size }]); if (theirs && !authored.has(norm(stemOf(rel)))) authored.set(norm(stemOf(rel)), r.id);
  }
  // ---- models
  const models = by('model'), claimed = new Map();
  for (const [rel, f] of models) if (extOf(rel) === 'vmdl') for (const m of f.meta.meshes || []) { const t = resolve(m); if (t) claimed.set(t, rel); }
  for (const [rel] of models) if (/\.(fbx|obj|dae|stl|usd[acz]?)$/i.test(rel) && !claimed.has(rel)) { const twin = models.find(([o]) => extOf(o) === 'glb' && norm(stemOf(o)) === norm(stemOf(rel)) && shared(o, rel) >= rel.split('/').length - 2); if (twin) claimed.set(rel, twin[0]); }
  const matId = (m, look, imgs) => { const c = look?.color || m.color, sig = sha(JSON.stringify([m.name, c.map(v => +v.toFixed(3)), look?.rough ?? m.rough, look?.metal ?? m.metal, imgs])).slice(0, 6); return `${p.id}:~material/${m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${sig}`; };
  const kits = (p.kits || []).map(glob);
  for (const [rel, f] of models) {
    if (claimed.has(rel)) continue;
    const g = f.meta || {}, extra = adapter?.model?.(rel) || {}, r = put(rel, f, 'model', { title: extra.title || titleOf(rel), category: extra.category || categoryOf(rel) }), man = [{ path: rel, hash: f.hash, size: f.size }], dir = path.posix.dirname(rel), uris = {}; manifests.set(r.id, man);
    const m = r.meta = { format: extOf(rel), about: extra.about || g.said?.join('. ') || (g.saved ? 'Shown as the small picture Unreal saved in the file' : undefined), error: g.error, listed: g.listed, empty: g.empty, engineClass: g.cls, engineVersion: g.engineVersion, assembly: extra.assembly, looks: extra.looks, layout: kits.some(k => k.test(rel)) ? 'kit' : 'assembled', formats: [...claimed].filter(([, o]) => o === rel).map(([x]) => x) };
    for (const d of Object.keys(g.deps || {})) { const q = fileOf(d); if (!q || isImage(d)) continue; man.push({ path: d, hash: q.hash, size: q.size, role: 'part' }); if (files.has(d)) link(r.id, id(d), 'uses'); }
    for (const x of m.formats) { const q = files.get(x); man.push({ path: x, hash: q.hash, size: q.size, role: 'format' }); }
    if (extOf(rel) === 'vmdl') {
      m.mesh = (g.meshes || []).map(resolve).find(Boolean); m.only = g.only; m.engineScale = g.scale;
      m.remaps = (g.groups || []).map(s => ({ name: s.name, map: Object.fromEntries(s.remaps.map(x => [x.from.replace(/\.vmat$/, ''), resolve(x.to)]).filter(x => x[1])) }));
      for (const s of m.remaps) for (const t of Object.values(s.map)) link(r.id, id(t), 'uses', s.name);
      if (m.remaps.length > 1) m.remaps.forEach((s, i) => skins.push([r.id, s.name, i, 'engine', { remap: s.map }]));
      continue;
    }
    if (!g.materials) continue;
    Object.assign(m, { tris: g.tris, verts: g.verts, draws: g.draws, nodes: g.nodes, dims: g.dims, generator: g.cls ? `Unreal Engine${g.engineVersion ? ' ' + g.engineVersion : ''}` : g.generator === 'Lexicon' ? undefined : g.generator, extensions: g.extensions, animations: g.animations, joints: g.joints, variants: g.variants });
    const img = g.images.map(im => {
      if (im.uri) { const t = path.posix.normalize(`${dir}/${im.uri}`), q = files.get(t); if (!q) return { missing: im.uri }; if (!man.some(x => x.path === t)) man.push({ path: t, hash: q.hash, size: q.size, uri: im.uri }); uris[im.uri] = q.hash; const row = rows.get(id(t)); if (/^[0-9a-f]{12,}$/.test(stemOf(t))) { row.title = pretty(im.name.replace(/\.\w+$/, '')); row.category = 'map'; row.meta.slot ??= mapOf(im.name)?.slot; } return { id: id(t), hash: q.hash, name: im.name }; }
      if (!im.hash) return { missing: im.name };
      const t = `${p.id}:~texture/${im.hash.slice(0, 16)}`; if (!rows.has(t)) rows.set(t, { id: t, kind: 'texture', name: im.name, title: pretty(im.name.replace(/\.(png|jpe?g|webp|ktx2)$/i, '')), path: null, ext: im.ext, size: im.size, hash: im.hash, created: r.created, created_src: `with ${r.title}`, modified: r.modified, category: 'inside a model', meta: { width: im.width, height: im.height, format: im.format, slot: mapOf(im.name)?.slot } }); return { id: t, hash: im.hash, name: im.name };
    });
    m.points = g.points; m.missing = [...new Set([...img.filter(x => x.missing).map(x => x.missing), ...(g.lost || [])])]; m.uris = uris; m.textures = img.filter(x => x.id).length;
    m.materials = g.materials.map(mt => {
      const l = extra.looks?.[mt.name.split('.')[0]], maps = Object.fromEntries(Object.entries(mt.maps).filter(([, i]) => img[i]?.id).map(([s, i]) => [s, img[i].id])), mid = matId(mt, l, Object.values(mt.maps).map(i => img[i]?.hash));
      if (!rows.has(mid)) { rows.set(mid, { id: mid, kind: 'material', name: mt.name, title: pretty(mt.name), path: null, ext: 'gltf', size: 0, hash: mid.split('-').at(-1), created: r.created, created_src: `with ${r.title}`, modified: r.modified, category: 'inside a model', meta: { color: l ? [...l.color, l.opacity ?? 1] : mt.color, metal: l?.metal ?? mt.metal, rough: l?.rough ?? mt.rough, coat: l?.coat, emissive: l?.emissive || (mt.emissive?.some(v => v) ? mt.emissive : undefined), glow: l?.glow ?? mt.glow, alpha: mt.alpha, twoSided: mt.twoSided, extensions: mt.extensions, maps, linear: true, from: { model: r.id, index: mt.index } } }); for (const [s, t] of Object.entries(maps)) link(mid, t, 'uses', s); }
      const row = rows.get(mid); row.created = Math.min(row.created, r.created); link(r.id, mid, 'uses');
      const own = Object.values(mt.maps).map(i => img[i]?.name).filter(Boolean).map(n => mapOf(n.replace(/\.\w+$/, ''))?.base).find(b => b && authored.has(norm(b))) || (authored.has(norm(mt.name)) ? mt.name : null); if (own) link(mid, authored.get(norm(own)), 'made from');
      return { id: mid, name: mt.name, tris: mt.tris };
    });
    const stem = stemOf(rel).toLowerCase(); m.parts = g.parts.map(q => { const hits = [...code.quote(`${stem}/${q.name}`), ...(q.name.length > 3 ? code.quote(q.name) : [])]; return { name: q.name, node: q.node, tris: q.tris, materials: q.materials, used: hits.length || undefined, at: hits[0] && `${hits[0].file}:${hits[0].line}` }; });
    for (const x of extra.deps || []) { const q = files.get(x); if (q) { man.push({ path: x, hash: q.hash, size: q.size, role: 'skin' }); link(r.id, id(x), 'uses', 'skin'); } }
    m.variants?.forEach((v, i) => skins.push([r.id, v, i, 'variant', { variant: v }]));
    let n = 0; for (const s of [...(adapter?.skins?.(rel, files) || []), ...ruleSkins(p, rel, files, r.title)]) { const maps = []; for (const q of s.maps) { const src = files.get(q.path); try { maps.push({ material: q.material, slot: q.slot, path: q.path, hash: q.sheet ? await bakeSheet(path.join(root, q.path), src.hash, q.sheet) : src.hash }); link(r.id, id(q.path), 'skin', s.name); const row = rows.get(id(q.path)); if (s.source !== 'game') { row.category = s.source === 'blank' ? 'blank livery' : 'livery'; if (/^(finished|blank|1 blank|\d+ )/i.test(stemOf(q.path))) row.title = `${r.title}: ${s.name}`; } } catch (e) { say(`  skin ${q.path}: ${e.message}`); } } if (maps.length) skins.push([r.id, s.name, n++, s.source, { maps }]); }
  }
  // the same finished sheet is often filed twice: both copies are the livery
  for (const r of rows.values()) if (r.kind === 'texture' && r.path) { const twin = [...rows.values()].find(o => o !== r && o.hash === r.hash && /livery/.test(o.category || '') && !/livery/.test(r.category || '')); if (twin) { r.category = twin.category; copies.push([twin.id, r.path, 'same file', r.size]); } }

  // ---- blender files, paired with what they were exported to
  const blendInfo = h => { const b = get('SELECT info FROM blends WHERE hash=?', h); return b?.info ? JSON.parse(b.info) : null; };
  const both = []; for (const f of code.names.keys()) if (f.endsWith('.blend')) for (const a of code.names.get(f)) if (a.script) both.push([f, a.file]);
  for (const [rel, f] of by('blend')) {
    const info = blendInfo(f.hash), r = put(rel, f, 'blend', { meta: info ? { ...info } : {} }); manifests.set(r.id, [{ path: rel, hash: f.hash, size: f.size }]);
    const s = norm(stemOf(rel)), folder = norm(rel.split('/').at(-2) || ''), scripts = new Set(both.filter(([b]) => b === rel.split('/').pop().toLowerCase()).map(x => x[1]));
    for (const m of rows.values()) {
      if (m.kind !== 'model' || !m.path) continue; const ms = norm(stemOf(m.path)), mf = norm(m.path.split('/').at(-2) || ''); let k = 0, why = '';
      if (LAZY.has(ms) || LAZY.has(s)) { if (s === ms && folder === mf) { k = 1; why = 'same name and folder'; } } else if (s === ms) { k = 0.95; why = 'same name'; } else if (s === mf && s.length > 4) { k = 0.9; why = 'its folder has the same name'; } else if (s.length > 2 && s.replace(/s$/, '') === ms.replace(/\d+$/, '')) { k = 0.85; why = 'same name, numbered'; } else if (folder === ms) { k = 0.6; why = 'same folder name'; } else if (ms.length > 4 && (s.startsWith(ms) || ms.startsWith(s))) { k = 0.5; why = 'similar name'; }
      if (k < 0.9 && (code.names.get(m.name.toLowerCase()) || []).some(a => scripts.has(a.file))) { k += 0.25; why += `${why ? ', ' : ''}built by the same script`; }
      if (k < 0.95 && info?.names && m.meta.parts) { const own = new Set(info.names.map(norm)), l = [...m.meta.parts.map(x => x.name), ...(m.meta.materials || []).map(x => x.name)], hit = l.filter(n => own.has(norm(n))).length / Math.max(1, l.length); if (hit > 0.6 && l.length > 3) { k += hit * 0.7; why += `${why ? ', ' : ''}${Math.round(hit * 100)}% of its parts match`; } }
      if (k >= 0.6) (m.sources ??= []).push({ id: r.id, k, why });
    }
  }
  for (const m of rows.values()) if (m.sources) { const l = m.sources.sort((a, b) => b.k - a.k); for (const s of l.filter(s => s.k >= l[0].k - 0.05).slice(0, 3)) link(m.id, s.id, 'source', s.why); delete m.sources; }

  // ---- where each one is used
  const roblox = p.robloxIds && fs.existsSync(path.join(root, p.robloxIds)) ? JSON.parse(fs.readFileSync(path.join(root, p.robloxIds), 'utf8')) : {};
  for (const r of rows.values()) {
    if (!r.path) continue; const real = files.has(r.path);
    let l = real ? code.find(r.path, peers.get(r.name.toLowerCase()) || 1, r.kind === 'model' ? ['x'] : []) : []; if (r.kind === 'audio' && real) l = l.concat(code.sound(r.path)); if (r.meta.mesh) l = l.concat(code.find(r.meta.mesh, 1)).filter(x => x.file !== r.path);
    if (r.kind === 'material' && r.meta.graph && r.meta.graph !== r.path) l = l.concat(code.find(r.meta.graph, 1)); if (p.engine === 'Roblox' && r.kind === 'model') { l = l.concat(code.word(stemOf(r.path))); if (roblox[stemOf(r.path)]) r.meta.robloxId = roblox[stemOf(r.path)]; }
    const seen = new Set(); for (const x of l) { const k = `${x.file}:${x.line}`; if (!seen.has(k)) { seen.add(k); refs.push([r.id, x.kind, x.how, x.file, x.line, x.text]); } }
  }
  // Unreal files name each other by package
  for (const [rel, f] of [...files, ...side]) if (f.meta?.names) for (const n of f.meta.names) { const t = find.find(`${n}.uasset`, rel); if (!t || t === rel || !files.has(t)) continue; if (files.has(rel)) link(id(rel), id(t), 'uses'); else refs.push([id(t), 'scene', 'by package name', rel, 1, `${stemOf(rel)} uses ${n}`]); }
  for (const x of idRefs(root, every, find)) if (files.has(x.target) && rows.has(id(x.target))) refs.push([id(x.target), x.kind, x.how, x.file, x.line, x.text]);
  const parents = new Map(); for (const [a, b, rel] of links) if (rel !== 'source') (parents.get(b) || parents.set(b, []).get(b)).push(a);
  const direct = new Set(refs.filter(r => r[1] !== 'script').map(r => r[0])), memo = new Map();
  const uses = (x, trail = new Set()) => { if (memo.has(x)) return memo.get(x); if (direct.has(x)) return 'used'; if (trail.has(x)) return null; trail.add(x); const v = (parents.get(x) || []).some(q => uses(q, trail)) ? 'through' : null; memo.set(x, v); return v; };
  const madeInto = new Set(links.filter(l => l[2] === 'source').map(l => l[1]));
  for (const r of rows.values()) r.usage = r.kind === 'blend' ? (madeInto.has(r.id) ? 'source' : 'unused') : uses(r.id) || (r.kind === 'audio' && madeInto.has(r.id) ? 'source' : null) || (r.meta.graph !== undefined || r.ext === 'set' ? Object.values(r.meta.maps || {}).some(t => uses(t)) && 'through' : null) || 'unused';

  // ---- models together with the code that runs them
  const shots = man => man.filter(f => f.role === 'picture').map(f => ({ path: f.path, hash: f.hash, ext: extOf(f.path) }));
  const games = findPlayables({ p, root, find, refs, rows, manifests, links, id, kindOf: rel => rows.get(id(rel))?.kind }), playId = g => id(`~play/${g.entry}${g.variant ? `#${g.variant}` : ''}`), entries = new Set(games.map(playId));
  await pool([...new Set(games.flatMap(g => g.files.map(f => f.path)))].filter(f => !fileOf(f)), 6, async f => { try { side.set(f, await look(path.join(root, f))); } catch { /* gone again */ } });
  for (const g of games) {
    const man = g.files.filter(f => fileOf(f.path)).map(f => ({ path: f.path, hash: fileOf(f.path).hash, size: fileOf(f.path).size, role: f.role, shared: f.shared, uri: f.uri })); if (man[0]?.path !== g.entry) continue; const m = g.main && rows.get(g.main), aid = playId(g), f0 = fileOf(g.entry);
    const r = put(g.entry, { ...f0, hash: stamp(man), size: man.reduce((n, f) => n + f.size, 0), mtime: Math.max(...man.filter(f => !f.shared).map(f => fileOf(f.path).mtime)), born: born(g.entry, f0)[0] }, g.map ? 'map' : 'playable', { id: aid, title: g.title || (m && norm(stemOf(m.path)) === norm(stemOf(g.entry)) ? m.title : titleOf(g.entry)), category: g.map ? g.map.setting || 'landscape' : g.meta.procedural?.category || categoryOf(g.entry, own) || (m?.category && m.category !== 'inside a model' ? m.category : categoryOf(g.entry)) || 'game', meta: { ...g.meta, about: g.about, models: g.models, called: g.called, ...(g.meta.procedural ? { procedural: { ...g.meta.procedural, pictures: shots(man), results: g.meta.procedural.results?.map(r => ({ ...r, shot: shots(man).find(s => s.path === r.picture) })) } } : {}), ...(g.map ? { map: { ...g.map, pictures: shots(man) } } : {}) }, usage: g.called.length ? 'used' : 'unused' });
    [r.created, r.created_src] = born(g.entry, f0); manifests.set(aid, man); for (const f of g.files) { if (['recipe', 'credit', 'picture'].includes(f.role)) continue; const k = rows.get(id(f.path)); if (k && k.kind !== 'blend' && (k.kind === 'model' || !f.uri)) link(aid, k.id, 'uses', f.shared ? 'shared' : null); } for (const c of g.called) refs.push([aid, 'code', 'starts it', c.file, c.line, c.text]);
  }

  // ---- old builds and git become versions
  const clean = f => f.split('/').pop().replace(/-[\w-]{8}(?=\.\w+$)/, '').toLowerCase(), keyOf = f => { const b = clean(f); return LAZY.has(b.replace(/\.\w+$/, '')) ? `${(f.split('/').at(-2) || '').toLowerCase()}/${b}` : b; };
  const groups = new Map(); for (const rel of old.keys()) { const h = history.find(x => rel.startsWith(x + '/')), rest = rel.slice(h.length + 1).split('/'), g = rest.length > 1 ? `${h}/${rest[0]}` : h, m = groups.get(g) || groups.set(g, new Map()).get(g); if (!m.has(keyOf(rel))) m.set(keyOf(rel), rel); }
  // git on Windows can store other line endings than the file on disk has; that is not a change
  const past = new Map(), bodies = new Map(), body = (h, from) => { if (!bodies.has(h)) { let t = h; try { t = sha(fs.readFileSync(from).toString('latin1').replace(/\r\n/g, '\n')); } catch { /* not stored */ } bodies.set(h, t); } return bodies.get(h); }, sameText = (h, now) => has(h) && body(h, blobPath(h)) === body(now.hash, path.join(root, now.path));
  for (const [aid, man] of manifests) {
    const r = rows.get(aid), l = []; if (man[0].path.endsWith('.material')) continue;
    for (const [g, m] of isPack(r) ? [] : groups) {
      const hit = m.get(keyOf(man[0].path)); if (!hit || (['texture', 'audio'].includes(r.kind) && !hit.split('/').at(-2)?.toLowerCase().startsWith((man[0].path.split('/').at(-2) || '').toLowerCase()))) continue; const set = [];
      for (const f of man) { const o = m.get(keyOf(f.path)); if (!o || f.role === 'format') continue; const q = await look(path.join(root, o)); set.push({ ...f, hash: q.hash, size: q.size, abs: path.join(root, o), mtime: q.mtime }); }
      const own = extOf(hit) === 'glb' ? (await look(path.join(root, hit), DETAIL.model)).meta : null;
      for (const im of own?.images || []) if (im.uri) { const t = path.posix.normalize(`${path.posix.dirname(hit)}/${im.uri}`); if (set.some(x => x.uri === im.uri) || !old.has(t)) { const ok = set.some(x => x.uri === im.uri); if (!ok && files.has(path.posix.normalize(`${path.posix.dirname(man[0].path)}/${im.uri}`))) { const s2 = path.posix.normalize(`${path.posix.dirname(man[0].path)}/${im.uri}`), q = files.get(s2); set.push({ path: s2, hash: q.hash, size: q.size, uri: im.uri }); } continue; } const q = await look(path.join(root, t)); set.push({ path: path.posix.normalize(`${path.posix.dirname(man[0].path)}/${im.uri}`), hash: q.hash, size: q.size, uri: im.uri, abs: path.join(root, t) }); }
      if (set.length && set[0].path === man[0].path) l.push({ hash: '', files: set, date: Math.max(...set.map(f => f.mtime || 0)), source: 'build', label: g.split('/').at(-1), note: `Found in ${g}` });
    }
    for (const v of l) { for (const f of v.files) { if (f.abs) { try { await putFile(f.abs, f.hash); } catch { f.bad = true; } } delete f.abs; delete f.mtime; } v.hash = stamp(v.files); }
    const older = await fromGit(git, man); if (isPack(r)) for (const v of older) { for (const f of v.files) { const now = man.find(x => x.path === f.path); if (now && now.hash !== f.hash && isText(f.path) && sameText(f.hash, now)) Object.assign(f, { hash: now.hash, size: now.size }); } v.hash = stamp(v.files); }
    l.push(...older); past.set(aid, l.filter(v => !v.files.some(f => f.bad)));
  }
  for (const [rel] of shipped) { const k = keyOf(rel); for (const aid of manifests.keys()) { const q = rows.get(aid).path; if (!['blend', 'playable', 'map'].includes(rows.get(aid).kind) && keyOf(q) === k) copies.push([aid, rel, 'shipped build', null]); } }

  // ---- store what is there now
  let kept = 0; const bad = new Set();
  await pool([...new Set([...manifests.values()].flat().map(f => f.path))], 4, async rel => { const f = fileOf(rel); if (!f) return; if (!has(f.hash)) { try { await putFile(path.join(root, rel), f.hash); kept++; } catch (e) { bad.add(rel); say(`  ${rel}: ${e.message}`); } } });

  let fresh = 0; const changed = [], gone = all('SELECT id FROM assets WHERE project=? AND path IS NOT NULL', p.id).map(r => r.id).filter(x => !rows.has(x)), first = !get('SELECT 1 x FROM assets WHERE project=?', p.id);
  tx(() => {
    for (const t of ['assets', 'links', 'refs', 'copies', 'skins']) run(`DELETE FROM ${t} WHERE project=?`, p.id);
    for (const r of rows.values()) run('INSERT INTO assets VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', r.id, p.id, r.kind, r.name, r.title, r.path, r.ext, r.size, r.hash, Math.round(r.created), r.created_src, Math.round(r.modified), r.category, r.usage, JSON.stringify(r.meta));
    for (const l of links) run('INSERT OR IGNORE INTO links VALUES(?,?,?,?,?)', p.id, ...l);
    // what was made from each file, so that this version can be shown
    for (const [aid, man] of manifests) { const g = files.get(man[0].path)?.meta; if (!entries.has(aid) && g?.cv === READER && converted(man[0].path)) keepMade(stamp(man), g.preview || null, g.error); }
    for (const r of refs) run('INSERT INTO refs VALUES(?,?,?,?,?,?,?)', p.id, ...r); for (const c of copies) run('INSERT INTO copies VALUES(?,?,?,?,?)', p.id, ...c);
    for (const [a, n, i, s, spec] of skins) run('INSERT INTO skins VALUES(?,?,?,?,?,?)', p.id, a, n, i, s, JSON.stringify(spec));
    for (const [aid, man] of manifests) {
      if (man.some(f => bad.has(f.path))) continue; const r = rows.get(aid), h = stamp(man), isNew = !get('SELECT 1 x FROM versions WHERE asset=? AND hash=?', aid, h), had = get('SELECT 1 x FROM versions WHERE asset=?', aid);
      const m = r.meta, stats = isPack(r) ? { files: man.length, lines: m.ownLines, models: m.models.length } : { tris: m.tris, verts: m.verts, draws: m.draws, materials: m.materials?.length, textures: m.textures, width: m.width, height: m.height, seconds: m.seconds };
      fresh += record(aid, [...(past.get(aid) || []), { hash: h, files: man, date: Math.max(...man.map(f => fileOf(f.path)?.mtime || 0)), source: 'saved', stats }]); if (isNew && had) changed.push(aid); run('UPDATE versions SET stats=? WHERE asset=? AND hash=?', JSON.stringify(stats), aid, h); if (isPack(r)) run('UPDATE versions SET files=? WHERE asset=? AND hash=?', JSON.stringify(man), aid, h); // the same files, but what is shared can change
    }
  });
  const out = { project: p.id, assets: rows.size, versions: fresh, changed: changed.length, removed: gone.length, seconds: +((Date.now() - t0) / 1000).toFixed(1) };
  if (first) event(who, 'scan', `Cataloged ${p.name}: ${rows.size} assets`); else if (changed.length) event(who, 'version', `${changed.length === 1 ? `Stored a new version of ${rows.get(changed[0]).title}` : `Stored new versions of ${changed.length} assets`} in ${p.name}`, changed);
  setState('scanned', { ...(JSON.parse(get('SELECT value FROM state WHERE key=?', 'scanned')?.value || '{}')), [p.id]: Date.now() }); say(`${p.name}: ${rows.size} assets, ${fresh} versions stored, ${out.seconds}s`); return out;
}
let busy = Promise.resolve();
/** Scans run one at a time. */
export function scan(ids, opts) { const go = async () => { const out = []; for (const p of config().projects) if (!ids?.length || ids.includes(p.id)) { try { out.push(await scanProject(p, opts)); } catch (e) { out.push({ project: p.id, error: e.message }); opts?.say?.(`${p.name}: ${e.message}`); } } return out; }; const r = busy.then(go, go); busy = r.catch(() => {}); return r; }
