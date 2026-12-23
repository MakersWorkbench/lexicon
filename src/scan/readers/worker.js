/** Reads foreign files away from the rest of Lexicon. A damaged file can hang or crash this thread, and nothing else notices. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { parentPort } from 'node:worker_threads';
import sharp from 'sharp';
import { Files } from '../files.js';
import { GPU, extOf, isImage } from '../kinds.js';
import * as M from './models.js';
import * as I from './images.js';
import * as S from './scenes.js';
import { ID, Out, closeGlb, openGlb, scaled } from './out.js';
import { roblox, robloxMesh } from './roblox.js';
import { mdl } from './source.js';

const MARK = 'lexicon-file:', LIMIT = 400e6, NOTHING = 'There is nothing to show in this file'; let assimp;
/** A repository cloned without Git LFS holds small notes where the big files should be. */
const lfs = b => { if (b.length < 300 && b.toString('latin1', 0, 40).startsWith('version https://git-lfs')) throw new Error('This is only a Git LFS placeholder. Run "git lfs pull" in the project to get the real file'); return b; };
const png = (d, w, h) => sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();

class Job {
  constructor(files, rel) { this.files = files; this.rel = rel; this.deps = new Map(); this.missing = new Set(); this.notes = []; this.made = new Map(); this.deep = 0; }
  note(rel) { if (!this.deps.has(rel)) { const s = fs.statSync(this.files.abs(rel)); this.deps.set(rel, [s.size, s.mtimeMs]); } return rel; }
  bytes(rel) { this.note(rel); const f = this.files.abs(rel); if (fs.statSync(f).size > LIMIT) throw new Error('This file is too big to open'); return lfs(fs.readFileSync(f)); }
  guid(g) { const f = this.files.guid(g); if (f) { try { this.note(`${f}.meta`); } catch { /* found another way */ } } return f; }
  /** A material's description, with its textures found. */
  async material(ref, from) {
    const f = typeof ref === 'string' && this.files.find(ref, from); if (!f) return null; let d; try { d = S.readMaterial(f, this.bytes(f)); } catch { return null; } if (!d) return null;
    if (d.include) { const up = await this.material(d.include, f); if (up) d = { ...up, ...d, maps: { ...up.maps, ...d.maps } }; } const maps = {}; for (const [k, v] of Object.entries(d.maps)) { if (typeof v === 'string' && v.startsWith(MARK)) { maps[k] = v; continue; } const t = this.files.map(v, f); if (v?.guid && t) this.guid(v.guid); if (t) maps[k] = MARK + t; else if (typeof v === 'string') this.missing.add(v); } return { name: f.split('/').pop().replace(/\.\w+$/, ''), ...d, maps };
  }
  /** Another model this one places. */
  async model(ref, from) {
    const f = this.files.find(ref, from); if (!f) { this.missing.add(ref); return null; } if (this.made.has(f)) return this.made.get(f); if (this.deep > 6) return null; this.made.set(f, null); this.deep++;
    try { const g = await this.convert(f); if (!g) return null; const { j } = openGlb(g); if ((j.extensionsRequired || []).some(x => /draco|meshopt|quantization/.test(x))) { this.notes.push(`${f} is compressed, so it is left out of this picture`); return null; } let k = 1; const meta = this.files.list.includes(`${f}.meta`) && fs.readFileSync(this.files.abs(`${f}.meta`), 'utf8'), own = meta && +meta.match(/^\s*globalScale: ([\d.]+)/m)?.[1]; if (own) k = own; const r = { glb: g, unity: scaled(ID, k), cm: ID, meshes: (j.nodes || []).filter(n => n.mesh != null).map(n => n.name || '') }; this.made.set(f, r); return r; } catch (e) { this.notes.push(`${f}: ${e.message}`); return null; } finally { this.deep--; }
  }
  async convert(rel) {
    const b = this.bytes(rel), x = extOf(rel), stem = rel.split('/').pop().replace(/\.\w+$/, ''), dir = rel.split('/').slice(0, -1).join('/'), t = b.toString('latin1', 0, 300);
    const ctx = { stem, read: n => { const f = this.files.find(dir ? `${dir}/${n}` : n, rel); return f && f.toLowerCase() === (dir ? `${dir}/${n}` : n).toLowerCase() ? this.bytes(f) : null; }, material: r => this.material(r, rel), model: r => this.model(r, rel), guid: g => this.guid(g) }; let o;
    switch (x) {
      case 'gltf': return this.finish(this.gltf(b, rel), rel); case 'glb': case 'vrm': return this.finish(b, rel);
      case 'rbxm': case 'rbxmx': case 'rbxl': case 'rbxlx': o = await roblox(b, { mesh: async id => { const f = this.files.find(`${id}.mesh`, rel); if (!f) return null; try { return robloxMesh(this.bytes(f)); } catch (e) { this.notes.push(`${f}: ${e.message}`); return null; } } }); break;
      case 'mesh': if (t.startsWith('version ')) { const m = robloxMesh(b); o = new Out(); o.node({ name: stem, mesh: o.mesh(stem, [{ ...m.prim, mat: o.material({ name: 'Mesh' }) }]) }); } break;
      case 'mdl': if (t.startsWith('IDST') && b.readInt32LE(4) >= 44) o = await mdl(b, ctx); else o = await this.assjson(b, rel); break;
      case 'vox': o = M.vox(b); break; case 'qb': o = M.qb(b); break; case 'bbmodel': o = M.bbmodel(b); break; case 'blockymodel': o = M.blockymodel(b, ctx); break; case 'babylon': o = M.babylon(b); break; case 'g3dj': case 'g3db': o = M.g3d(b); break; case 'egg': o = M.egg(b); break; case 'psk': case 'pskx': o = M.psk(b); break; case 'dmx': o = M.dmx(b); break; case 'x3d': o = M.x3d(b); break;
      case 'json': { const j = JSON.parse(b.toString('utf8').replace(/^\uFEFF/, '')); o = j['minecraft:geometry'] ? M.bedrock(j, ctx) : M.threeJson(j); break; }
      case 'prefab': o = await S.unityPrefab(b, ctx); if (!o) return null; break; case 'asset': o = S.unityMesh(b.toString('utf8')); if (!o) return null; break; case 'tscn': case 'escn': o = await S.godotScene(b, ctx); if (!o) return null; break;
      case 'model': o = await S.defoldModel(b, ctx); break; case 'sdm3d': o = await S.strideModel(b, ctx); break;
      case 'wrl': o = await (await import('./three.js')).vrml(b); break; case 'usd': case 'usda': case 'usdc': case 'usdz': o = await (await import('./three.js')).usd(b); break; case 'splat': case 'spz': case 'ksplat': o = await (await import('./three.js')).splat(b, x, d => zlib.gunzipSync(d)); break;
      case 'ply': if (/property float f_dc_0/.test(b.toString('latin1', 0, 4000))) o = await (await import('./three.js')).splat(b, x); break;
    }
    if (o) { this.notes.push(...o.notes); if (o.empty) throw new Error(NOTHING); return this.finish(o.glb(), rel); }
    let g; try { g = await this.assimp(b, rel, 'glb2'); } catch (e) { if (e.message === NOTHING || !e.wrote) throw e; g = (await this.assjson(b, rel)).glb(); } if (x === 'fbx') { const k = unit(b) / 100; if (k !== 1) { const { j, bin } = openGlb(g), s = j.scenes[j.scene || 0]; j.nodes.push({ name: 'Units', scale: [k, k, k], children: s.nodes }); s.nodes = [j.nodes.length - 1]; g = closeGlb(j, bin); } } return this.finish(g, rel);
  }
  async assimp(b, rel, to) {
    assimp ??= createRequire(import.meta.url)('assimpjs')(); const a = await assimp, seen = new Map(), get = n => { const k = n.replace(/^\.\//, ''); if (!seen.has(k)) { const f = this.files.find(k, rel); seen.set(k, f && !isImage(f) ? f : null); } return seen.get(k); };
    // a crash leaves the engine unusable, so the next file gets a new one
    let r; try { r = a.ConvertFile(rel.split('/').pop(), to, new Uint8Array(b), n => !!get(n), n => { const f = get(n); return new Uint8Array(!f ? 0 : f === rel ? b : this.bytes(f)); }); } catch { assimp = null; throw new Error('The file is damaged, or uses something Lexicon does not know'); }
    if (!r.IsSuccess() || !r.FileCount()) throw Object.assign(new Error('The model could not be read. It may be damaged, or use a version Lexicon does not know'), { wrote: r.GetErrorCode() === 'export_error' }); const out = Buffer.from(r.GetFile(0).GetContent()); if (to === 'glb2') { const { j } = openGlb(out); if (!j.meshes?.length) throw new Error(NOTHING); } return out;
  }
  async assjson(b, rel) { return M.assjson(JSON.parse((await this.assimp(b, rel, 'assjson')).toString('utf8')), png); }
  /** A .gltf and its .bin files, in one piece. */
  gltf(b, rel) {
    const j = JSON.parse(b.toString('utf8')); if (!Array.isArray(j.buffers || [])) throw new Error('This is glTF 1.0. Export it again as glTF 2.0'); const parts = [], at = []; let n = 0; for (const [i, q] of (j.buffers || []).entries()) { let d = null; if (q.uri?.startsWith('data:')) d = Buffer.from(q.uri.slice(q.uri.indexOf(',') + 1), 'base64'); else if (q.uri) { const f = this.files.find(decodeURIComponent(q.uri), rel); if (!f) throw new Error(`${q.uri} is not beside it`); d = this.bytes(f); } at[i] = n; if (d) { const p = (4 - d.length % 4) % 4; parts.push(d, Buffer.alloc(p)); n += d.length + p; } }
    for (const v of j.bufferViews || []) { v.byteOffset = (v.byteOffset || 0) + at[v.buffer || 0]; v.buffer = 0; const e = v.extensions?.EXT_meshopt_compression || v.extensions?.KHR_meshopt_compression; if (e) { e.byteOffset = (e.byteOffset || 0) + at[e.buffer || 0]; e.buffer = 0; } } return closeGlb(j, Buffer.concat(parts));
  }
  /** Finds the pictures a model names. Ones that are nowhere are taken out, so the model still opens. */
  finish(glb, rel) {
    const { j, bin } = openGlb(glb); if (!j.images?.length) return glb; let touched = false; const lost = new Set();
    for (const [i, im] of j.images.entries()) { if (!im.uri || im.uri.startsWith('data:') || im.uri.startsWith(MARK)) continue; let u = im.uri; try { u = decodeURIComponent(u); } catch { /* not encoded */ } const f = this.files.find(u, rel, { image: true }); touched = true; if (f && isImage(f)) im.uri = MARK + f; else { lost.add(i); if (!/^\?|^\$|^<|texture_dummy|^(none|default|white|black)$/i.test(u) && /\.\w{2,5}$/.test(u)) this.missing.add(u.split(/[\\/]/).pop()); } }
    if (lost.size) { const gone = new Set((j.textures || []).flatMap((t, i) => lost.has(t.source ?? -1) && !t.extensions ? [i] : [])), clean = o => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') { if (/Texture$/.test(k) && gone.has(v.index)) delete o[k]; else clean(v); } }; for (const m of j.materials || []) clean(m); for (const i of lost) j.images[i] = { name: j.images[i].name || 'missing', mimeType: 'image/png', bufferView: undefined, lost: true }; prune(j); } return touched ? closeGlb(j, bin) : glb;
  }
}
/** Takes out pictures that were not found and the textures that used them. */
function prune(j) { const im = new Map(), tx = new Map(), images = [], textures = []; j.images.forEach((q, i) => { if (!q.lost) im.set(i, images.push(q) - 1); }); (j.textures || []).forEach((t, i) => { if (t.source == null || im.has(t.source)) tx.set(i, textures.push({ ...t, ...(t.source != null && { source: im.get(t.source) }), ...(t.extensions && { extensions: Object.fromEntries(Object.entries(t.extensions).map(([k, e]) => [k, e.source != null ? { ...e, source: im.get(e.source) } : e])) }) }) - 1); }); const fix = o => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') { if (/Texture$/.test(k) && v.index != null) { if (tx.has(v.index)) v.index = tx.get(v.index); else delete o[k]; } else fix(v); } }; for (const m of j.materials || []) fix(m); j.images = images; j.textures = textures; }
/** How many centimetres one unit of an FBX file is. */
function unit(b) { const i = b.indexOf('UnitScaleFactor', 0, 'latin1'); if (i < 0) return 100; if (b.toString('latin1', 0, 18) !== 'Kaydara FBX Binary') return +(b.toString('latin1', i, i + 120).match(/"",\s*"?[^\d"]*"?,?\s*([\d.]+)/)?.[1] || 1); const d = b.indexOf('D', i + 15 + 5 + 6 + 5 + 6, 'latin1'); const v = d > 0 && d < i + 80 ? b.readDoubleLE(d + 1) : 1; return v > 0 && v < 1e6 ? v : 1; }
const enc = p => p.split('/').map(s => s === '..' ? s : encodeURIComponent(s)).join('/');

const OPS = {
  /** Any model as a GLB, with what it depends on. */
  async model(files, { rel }) {
    const job = new Job(files, rel); let glb = null, error; try { glb = await job.convert(rel); } catch (e) { error = e.message.replace(/^THREE\.\w+: */, ''); }
    const empty = !glb && !error || error === NOTHING; if (error === NOTHING) error = undefined;
    if (glb) { const { j, bin } = openGlb(glb); let any = false; for (const im of j.images || []) if (im.uri?.startsWith(MARK)) { any = true; im.uri = enc(path.posix.relative(path.posix.dirname(rel), im.uri.slice(MARK.length))); } if (any) glb = closeGlb(j, bin); }
    job.deps.delete(rel); return { glb, error, empty, skip: empty && /\.(prefab|asset|tscn|escn)$/i.test(rel), deps: Object.fromEntries(job.deps), missing: [...job.missing].slice(0, 40), notes: [...new Set(job.notes)].slice(0, 6) };
  },
  /** A picture browsers cannot open, as WebP. */
  async image(files, { rel, ext = extOf(rel) }) {
    const f = files.abs(rel); if (fs.statSync(f).size < 300) lfs(fs.readFileSync(f)); if (GPU.has(ext)) return gpuSize(fs.readFileSync(f), ext); if (fs.statSync(f).size > LIMIT) throw new Error('This picture is too big to open'); let src, t;
    if (ext === 'tif' || ext === 'tiff') src = sharp(f, { limitInputPixels: false }); else { const b = fs.readFileSync(f); t = ext === 'dds' ? I.dds(b) : ext === 'vtf' ? I.vtf(b) : ext === 'bmp' ? I.bmp(b) : ext === 'pcx' ? I.pcx(b) : ext === 'psd' || ext === 'psb' ? I.psd(b) : ext === 'aseprite' || ext === 'ase' ? I.aseprite(b, M.inflate) : await (await import('./three.js')).light(b, ext); if (t.gpu) return { width: t.width, height: t.height, gpu: true }; if (!(t.width > 0 && t.height > 0 && t.width * t.height < 4e8)) throw new Error('This picture is damaged'); src = sharp(t.rgba, { raw: { width: t.width, height: t.height, channels: 4 }, limitInputPixels: false }); }
    const { data, info } = await src.resize(2048, 2048, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 90 }).toBuffer({ resolveWithObject: true }), m = t || await sharp(f, { limitInputPixels: false }).metadata(); return { width: m.width || info.width, height: m.height || info.height, webp: data, alpha: t ? !(await sharp(data).stats()).isOpaque : m.hasAlpha };
  },
  async uasset(files, { rel }) { const u = S.readUasset(fs.readFileSync(files.abs(rel))); if (!u.picture) return u; try { return { ...u, picture: await sharp(u.picture).webp({ quality: 90 }).toBuffer() }; } catch { return { ...u, picture: null }; } },
};
function gpuSize(b, ext) { if (ext === 'pvr') return b.readUInt32LE(0) === 0x03525650 ? { width: b.readUInt32LE(28), height: b.readUInt32LE(24), gpu: true } : { width: b.readUInt32LE(8), height: b.readUInt32LE(4), gpu: true }; if (b.toString('latin1', 1, 7) === 'KTX 20') return { width: b.readUInt32LE(20), height: b.readUInt32LE(24), gpu: true }; return { width: b.readUInt32LE(36), height: b.readUInt32LE(40), gpu: true }; }

const sets = new Map();
parentPort.on('message', async m => {
  if (m.files) { sets.set(m.key, new Files(m.files)); return; } if (m.drop) { sets.delete(m.drop); return; }
  try { const r = await OPS[m.op](sets.get(m.key), m.input); parentPort.postMessage({ id: m.id, ok: r }); } catch (e) { parentPort.postMessage({ id: m.id, error: (e.message || String(e)).replace(/^THREE\.\w+: */, '') }); }
});
