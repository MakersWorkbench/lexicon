/** Builds a GLB. Every reader ends here, so the rest of Lexicon only has to understand one kind of model. */
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, COMP = new Map([[Float32Array, 5126], [Uint32Array, 5125], [Uint16Array, 5123], [Uint8Array, 5121]]);
export const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
export const srgb = (r, g, b, a = 1) => [lin(r), lin(g), lin(b), a];
export const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], ZUP = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
export const scaled = (m, k) => m.map((v, i) => i < 12 ? v * k : v);
export const trs = ([x, y, z] = [0, 0, 0], [a, b, c, w] = [0, 0, 0, 1], [i, j, k] = [1, 1, 1]) => [(1 - 2 * (b * b + c * c)) * i, 2 * (a * b + c * w) * i, 2 * (a * c - b * w) * i, 0, 2 * (a * b - c * w) * j, (1 - 2 * (a * a + c * c)) * j, 2 * (b * c + a * w) * j, 0, 2 * (a * c + b * w) * k, 2 * (b * c - a * w) * k, (1 - 2 * (a * a + b * b)) * k, 0, x, y, z, 1];
const same = m => m.every((v, i) => Math.abs(v - ID[i]) < 1e-9);

export function openGlb(b) { const l = b.readUInt32LE(12); return { j: JSON.parse(b.toString('utf8', 20, 20 + l)), bin: b.length > 28 + l ? b.subarray(28 + l, 28 + l + b.readUInt32LE(20 + l)) : Buffer.alloc(0) }; }
export function closeGlb(j, bin) {
  for (const k of Object.keys(j)) if (Array.isArray(j[k]) && !j[k].length) delete j[k];
  const pad = (b, c) => b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4, c)]) : b; bin = pad(bin, 0); if (bin.length) j.buffers = [{ byteLength: bin.length }]; else delete j.buffers;
  const t = pad(Buffer.from(JSON.stringify(j)), 32), h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + t.length + (bin.length ? 8 + bin.length : 0), 8); h.writeUInt32LE(t.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  const q = Buffer.alloc(8); q.writeUInt32LE(bin.length, 0); q.writeUInt32LE(0x004e4942, 4); return Buffer.concat(bin.length ? [h, t, q, bin] : [h, t]);
}

export class Out {
  /** `pixels` keeps small textures crisp. */
  constructor({ pixels = false } = {}) { this.j = { asset: { version: '2.0', generator: 'Lexicon' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], accessors: [], bufferViews: [], animations: [] }; this.bin = []; this.at = 0; this.notes = []; if (pixels) this.j.samplers = [{ magFilter: 9728, minFilter: 9728 }]; this.shapes = new Map(); this.kept = new Map(); }
  get empty() { return !this.j.meshes.length; }
  view(b) { const v = { buffer: 0, byteOffset: this.at, byteLength: b.length }, p = (4 - b.length % 4) % 4; this.bin.push(b); if (p) this.bin.push(Buffer.alloc(p)); this.at += b.length + p; return this.j.bufferViews.push(v) - 1; }
  accessor(a, type, box) {
    const n = SIZE[type], o = { bufferView: this.view(Buffer.from(a.buffer, a.byteOffset, a.byteLength)), componentType: COMP.get(a.constructor), count: a.length / n, type }; if (a instanceof Uint8Array && type !== 'SCALAR') o.normalized = true;
    if (box) { o.min = Array(n).fill(Infinity); o.max = Array(n).fill(-Infinity); for (let i = 0; i < a.length; i++) { const k = i % n, v = a[i]; if (v < o.min[k]) o.min[k] = v; if (v > o.max[k]) o.max[k] = v; } } return this.j.accessors.push(o) - 1;
  }
  image(src) { const k = typeof src === 'string' ? src : src.key || src.name; if (k && this.kept.has(k)) return this.kept.get(k); const im = typeof src === 'string' ? { uri: src } : { name: src.name || 'image', mimeType: src.mime || 'image/png', bufferView: this.view(src.data) }; this.j.images.push(im); const t = this.j.textures.push({ source: this.j.images.length - 1, ...(this.j.samplers && { sampler: 0 }) }) - 1; if (k) this.kept.set(k, t); return t; }
  material({ name = 'Material', color = [1, 1, 1, 1], metal = 0, rough = 0.8, emissive, alpha, two = true, maps = {} } = {}) {
    const p = { baseColorFactor: [color[0], color[1], color[2], color[3] ?? 1].map(v => Math.min(1, Math.max(0, +v || 0))), metallicFactor: Math.min(1, Math.max(0, +metal || 0)), roughnessFactor: Math.min(1, Math.max(0, Number.isFinite(+rough) ? +rough : 0.8)) }, m = { name: String(name), pbrMetallicRoughness: p }; if (two) m.doubleSided = true;
    if (maps.color) p.baseColorTexture = { index: this.image(maps.color) }; if (maps['metal/rough']) { p.metallicRoughnessTexture = { index: this.image(maps['metal/rough']) }; } if (maps.normal) m.normalTexture = { index: this.image(maps.normal) }; if (maps.ao) m.occlusionTexture = { index: this.image(maps.ao) }; if (maps.emissive) m.emissiveTexture = { index: this.image(maps.emissive) };
    if (emissive?.some(v => v)) m.emissiveFactor = emissive.slice(0, 3).map(v => Math.min(1, Math.max(0, v))); if (alpha === 'BLEND' || (!alpha && p.baseColorFactor[3] < 0.999)) m.alphaMode = 'BLEND'; else if (alpha === 'MASK') m.alphaMode = 'MASK'; return this.j.materials.push(m) - 1;
  }
  /** Parts of a mesh: { pos, nor, uv, col, idx, mat, mode, variants }. Lists may be plain arrays. */
  mesh(name, prims) {
    const f = a => a instanceof Float32Array ? a : Float32Array.from(a), out = [];
    for (const p of prims) {
      if (!p.pos?.length) continue; const pos = f(p.pos), n = pos.length / 3; for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) pos[i] = 0;
      const q = { attributes: { POSITION: this.accessor(pos, 'VEC3', true) } }; if (p.nor?.length === n * 3) q.attributes.NORMAL = this.accessor(f(p.nor), 'VEC3'); if (p.uv?.length === n * 2) q.attributes.TEXCOORD_0 = this.accessor(f(p.uv), 'VEC2'); if (p.col?.length === n * 4) q.attributes.COLOR_0 = this.accessor(p.col instanceof Uint8Array ? p.col : f(p.col), 'VEC4');
      if (p.idx?.length) { let i = p.idx; for (const v of i) if (!(v < n)) throw new Error('The file points at vertices it does not have'); i = n > 65535 ? Uint32Array.from(i) : Uint16Array.from(i); q.indices = this.accessor(i, 'SCALAR'); }
      if (p.mat != null) q.material = p.mat; if (p.mode != null) q.mode = p.mode;
      if (p.variants?.length > 1) { const l = new Map(); p.variants.forEach((m, v) => (l.get(m) || l.set(m, []).get(m)).push(v)); q.extensions = { KHR_materials_variants: { mappings: [...l].map(([material, variants]) => ({ material, variants })) } }; } out.push(q);
    }
    return out.length ? this.j.meshes.push({ name: String(name || 'mesh'), primitives: out }) - 1 : null;
  }
  variants(names) { (this.j.extensions ??= {}).KHR_materials_variants = { variants: names.map(name => ({ name })) }; this.j.extensionsUsed = ['KHR_materials_variants']; }
  /** Adds a node under `parent`, or at the top. */
  node({ name, matrix, mesh }, parent) { const o = { name: String(name || 'node') }; if (matrix && !same(matrix)) o.matrix = matrix.map(v => Number.isFinite(v) ? v : 0); if (mesh != null) o.mesh = mesh; const i = this.j.nodes.push(o) - 1; if (parent == null) this.j.scenes[0].nodes.push(i); else (this.j.nodes[parent].children ??= []).push(i); return i; }
  /** Another GLB, put in as one part. `wear(name, index)` may give a material of this one to use instead; `only` keeps the nodes it says yes to. */
  append(glb, { name, matrix, parent, wear, only } = {}) {
    const { j, bin } = openGlb(glb), o = this.j, k = { v: o.bufferViews.length, a: o.accessors.length, i: o.images.length, t: o.textures.length, m: o.materials.length, s: o.meshes.length, n: o.nodes.length }, base = this.at; this.bin.push(bin); this.at += bin.length; const p = (4 - this.at % 4) % 4; if (p) { this.bin.push(Buffer.alloc(p)); this.at += p; }
    for (const v of j.bufferViews || []) o.bufferViews.push({ ...v, buffer: 0, byteOffset: (v.byteOffset || 0) + base }); for (const a of j.accessors || []) o.accessors.push({ ...a, ...(a.bufferView != null && { bufferView: a.bufferView + k.v }), sparse: undefined }); for (const i of j.images || []) o.images.push({ ...i, ...(i.bufferView != null && { bufferView: i.bufferView + k.v }) });
    const near = t => { const q = j.samplers?.[t.sampler]; if (!q) return {}; (o.samplers ??= []).push(q); return { sampler: o.samplers.length - 1 }; }; for (const t of j.textures || []) o.textures.push({ source: t.source + k.i, ...near(t) }); const shift = x => { for (const [q, v] of Object.entries(x)) if (v && typeof v === 'object') { if (/Texture$/.test(q) && v.index != null) v.index += k.t; else shift(v); } return x; }; for (const m of j.materials || []) o.materials.push(shift(structuredClone(m)));
    const worn = (j.materials || []).map((m, i) => wear?.(m.name, i) ?? i + k.m); for (const m of j.meshes || []) o.meshes.push({ name: m.name, primitives: m.primitives.map(q => ({ ...q, extensions: undefined, targets: undefined, attributes: Object.fromEntries(Object.entries(q.attributes).filter(([s]) => !/^(JOINTS|WEIGHTS)/.test(s)).map(([s, a]) => [s, a + k.a])), ...(q.indices != null && { indices: q.indices + k.a }), ...(q.material != null ? { material: worn[q.material] } : wear ? { material: wear('', 0) ?? undefined } : {}) })) });
    const keep = i => !only || only(j.nodes[i]) || (j.nodes[i].children || []).some(keep); for (const n of j.nodes || []) o.nodes.push({ ...n, skin: undefined, weights: undefined, extensions: undefined, camera: undefined, ...(n.mesh != null && { mesh: n.mesh + k.s }), ...(n.children && { children: n.children.filter(keep).map(c => c + k.n) }) }); if (only) for (const [i, n] of (j.nodes || []).entries()) if (n.mesh != null && !only(n)) delete o.nodes[i + k.n].mesh;
    const top = this.node({ name, matrix }, parent), kids = (j.scenes?.[j.scene || 0]?.nodes || []).filter(keep).map(i => i + k.n); if (kids.length) o.nodes[top].children = kids; return top;
  }
  shape(kind, mat, { variants } = {}) { const k = `${kind}|${mat}`; if (!this.shapes.has(k)) this.shapes.set(k, this.mesh(kind, [{ ...SHAPES[kind](), mat, variants }])); return this.shapes.get(k); }
  glb() { return closeGlb(this.j, Buffer.concat(this.bin)); }
}
/** Joins flat polygons into triangles, with one normal each. `faces` are lists of corner points. */
function flat(faces) { const o = { pos: [], nor: [], uv: [], idx: [] }; for (const f of faces) { const [a, b, c] = f, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, s = o.pos.length / 3; f.forEach((p, i) => { o.pos.push(...p); o.nor.push(...n.map(v => v / l)); o.uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 0 : 1); }); for (let i = 2; i < f.length; i++) o.idx.push(s, s + i - 1, s + i); } return o; }
function turned(profile, seg = 32) { // a line of [radius, height, normal radius, normal height] turned about Y
  const o = { pos: [], nor: [], uv: [], idx: [] }, w = profile.length; for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2; profile.forEach(([r, y, nr, ny], i) => { o.pos.push(Math.cos(a) * r, y, Math.sin(a) * r); o.nor.push(Math.cos(a) * nr, ny, Math.sin(a) * nr); o.uv.push(s / seg, i / (w - 1)); }); } for (let s = 0; s < seg; s++) for (let i = 0; i < w - 1; i++) { const q = s * w + i; o.idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } return o;
}
const h = 0.5, P = (x, y, z) => [x * h, y * h, z * h], arc = (r, y, a, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [Math.cos(t) * r, y + Math.sin(t) * r, Math.cos(t), Math.sin(t)]; });
/** Simple shapes one unit across, centred. */
export const SHAPES = {
  box: () => flat([[P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], [P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], [P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)]]),
  wedge: () => flat([[P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(1, -1, -1), P(-1, -1, -1), P(-1, 1, 1), P(1, 1, 1)], [P(1, -1, 1), P(1, -1, -1), P(1, 1, 1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)]]),
  corner: () => flat([[P(1, -1, 1), P(1, -1, -1), P(1, 1, -1)], [P(1, -1, -1), P(-1, -1, -1), P(1, 1, -1)], [P(-1, -1, 1), P(1, -1, 1), P(1, 1, -1)], [P(-1, -1, -1), P(-1, -1, 1), P(1, 1, -1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)]]),
  sphere: () => turned(arc(h, 0, -Math.PI / 2, Math.PI / 2, 20)),
  cylinder: () => turned([[0, -h, 0, -1], [h, -h, 0, -1], [h, -h, 1, 0], [h, h, 1, 0], [h, h, 0, 1], [0, h, 0, 1]]),
  cone: () => turned([[0, -h, 0, -1], [h, -h, 0, -1], [h, -h, 0.89, 0.45], [0, h, 0.89, 0.45]]),
  capsule: () => turned([...arc(h, -h, -Math.PI / 2, 0, 8), ...arc(h, h, 0, Math.PI / 2, 8)]),
  plane: () => ({ pos: [-h, 0, h, h, 0, h, h, 0, -h, -h, 0, -h], nor: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uv: [0, 1, 1, 1, 1, 0, 0, 0], idx: [0, 1, 2, 0, 2, 3] }),
  quad: () => ({ pos: [-h, -h, 0, h, -h, 0, h, h, 0, -h, h, 0], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 1, 1, 1, 1, 0, 0, 0], idx: [0, 1, 2, 0, 2, 3] }),
  torus: () => { const o = { pos: [], nor: [], uv: [], idx: [] }, A = 32, B = 14; for (let i = 0; i <= A; i++) for (let k = 0; k <= B; k++) { const a = i / A * 6.28318531, b = k / B * 6.28318531, r = 0.375 + Math.cos(b) * 0.125; o.pos.push(Math.cos(a) * r, Math.sin(b) * 0.125, Math.sin(a) * r); o.nor.push(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)); o.uv.push(i / A, k / B); } for (let i = 0; i < A; i++) for (let k = 0; k < B; k++) { const q = i * (B + 1) + k; o.idx.push(q, q + 1, q + B + 1, q + 1, q + B + 2, q + B + 1); } return o; },
};
/** Reads numbers and text from a file, front to back. */
export class Bytes {
  constructor(b, at = 0) { this.b = b; this.at = at; }
  /** Moves on by an amount that may itself have been read from here. */
  skip(n) { this.at += n; }
  get left() { return this.b.length - this.at; }
  u8() { return this.b.readUInt8(this.at++); } i8() { return this.b.readInt8(this.at++); }
  u16() { const v = this.b.readUInt16LE(this.at); this.at += 2; return v; } i16() { const v = this.b.readInt16LE(this.at); this.at += 2; return v; }
  u32() { const v = this.b.readUInt32LE(this.at); this.at += 4; return v; } i32() { const v = this.b.readInt32LE(this.at); this.at += 4; return v; }
  f32() { const v = this.b.readFloatLE(this.at); this.at += 4; return v; } f64() { const v = this.b.readDoubleLE(this.at); this.at += 8; return v; }
  many(n, k = 'f32') { if (n < 0 || n > 2e8) throw new Error('The file is damaged'); return Array.from({ length: n }, () => this[k]()); }
  take(n) { if (n < 0 || n > this.left) throw new Error('The file ends too early'); const v = this.b.subarray(this.at, this.at + n); this.at += n; return v; }
  text(n) { return this.take(n).toString('latin1').replace(/\0[\s\S]*$/, ''); }
  zero(at = this.at) { const e = this.b.indexOf(0, at); return this.b.toString('latin1', at, e < 0 ? this.b.length : e); }
}
