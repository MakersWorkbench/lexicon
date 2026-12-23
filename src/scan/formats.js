import fs from 'node:fs';
import sharp from 'sharp';
import { putBuffer, sha } from '../core/store.js';

const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1];
}
const NORMAL = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const TEX = [['pbrMetallicRoughness.baseColorTexture', 'color'], ['pbrMetallicRoughness.metallicRoughnessTexture', 'metal/rough'], ['normalTexture', 'normal'], ['occlusionTexture', 'ao'], ['emissiveTexture', 'emissive']];
const dig = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);

export function ktx2Size(b) { return b.length > 28 && b.toString('latin1', 1, 7) === 'KTX 20' ? { width: b.readUInt32LE(20), height: b.readUInt32LE(24), format: 'ktx2' } : null; }
export async function imageSize(b) {
  const k = ktx2Size(b); if (k) return k;
  try { const m = await sharp(b, { limitInputPixels: false }).metadata(); return { width: m.width, height: m.height, format: m.format, alpha: m.hasAlpha }; } catch { return { format: 'unknown' }; }
}

/** Everything a GLB says about itself, without decoding its geometry. Embedded pictures are kept in the cache by hash. */
export async function readGlb(file, keep = true) {
  const b = Buffer.isBuffer(file) ? file : fs.readFileSync(file); let j, bin = null;
  if (b.length > 20 && b.readUInt32LE(0) === 0x46546c67) {
    const l = b.readUInt32LE(12); j = JSON.parse(b.toString('utf8', 20, 20 + l)); if (b.length > 28 + l) bin = b.subarray(28 + l, 28 + l + b.readUInt32LE(20 + l));
  } else j = JSON.parse(b.toString('utf8'));
  const nodes = j.nodes || [], meshes = j.meshes || [], acc = j.accessors || [];
  const prim = p => { const n = p.indices != null ? acc[p.indices].count : acc[p.attributes.POSITION]?.count || 0, mode = p.mode ?? 4; return { tris: mode === 4 ? n / 3 | 0 : mode > 4 ? Math.max(0, n - 2) : 0, verts: acc[p.attributes.POSITION]?.count || 0 }; };
  let tris = 0, verts = 0, draws = 0, points = 0; const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]], parts = [], matUse = new Map();
  const visit = (i, m, part) => {
    const n = nodes[i]; m = mul(m, local(n));
    if (n.mesh != null) for (const p of meshes[n.mesh].primitives) {
      const c = prim(p); tris += c.tris; verts += c.verts; draws++; if (p.mode === 0) points += c.verts; part.tris += c.tris;
      if (p.material != null) { part.materials.add(p.material); matUse.set(p.material, (matUse.get(p.material) || 0) + c.tris); }
      const a = acc[p.attributes.POSITION]; if (a?.min) { const s = a.normalized ? NORMAL[a.componentType] || 1 : 1; for (let k = 0; k < 8; k++) { const v = [0, 1, 2].map(q => (k >> q & 1 ? a.max[q] : a.min[q]) / s); for (let r = 0; r < 3; r++) { const w = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]; box[0][r] = Math.min(box[0][r], w); box[1][r] = Math.max(box[1][r], w); } } }
    }
    for (const c of n.children || []) visit(c, m, part);
  };
  const scene = j.scenes?.[j.scene || 0]; let roots = scene?.nodes || nodes.map((_, i) => i), lift = ID;
  // one wrapper node around everything (gltfpack, CAD exports) is not a part
  while (roots.length === 1 && nodes[roots[0]]?.mesh == null && nodes[roots[0]]?.children?.length > 1) { lift = mul(lift, local(nodes[roots[0]])); roots = nodes[roots[0]].children; }
  for (const r of roots) { const part = { name: nodes[r].name || `node ${r}`, node: r, tris: 0, materials: new Set() }; visit(r, lift, part); if (part.tris || nodes[r].children?.length) parts.push(part); }

  const images = [];
  for (const [i, im] of (j.images || []).entries()) {
    const raw = (im.name || im.uri || `image ${i}`).replace(/^.*\//, '').replace(/#[0-9a-f]{6,}$/, ''), out = { index: i, name: raw };
    if (im.uri && !im.uri.startsWith('data:')) out.uri = decodeURIComponent(im.uri);
    else {
      let d; if (im.uri) d = Buffer.from(im.uri.split(',')[1], 'base64'); else { const v = j.bufferViews[im.bufferView]; if (!bin || v.buffer) { images.push(out); continue; } d = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); }
      Object.assign(out, await imageSize(d)); out.hash = sha(d); out.size = d.length; out.ext = out.format === 'jpeg' ? 'jpg' : out.format === 'unknown' ? 'bin' : out.format;
      if (keep) putBuffer(d, out.hash);
    }
    images.push(out);
  }
  const imageOf = t => { const x = j.textures?.[t?.index]; return x?.extensions?.KHR_texture_basisu?.source ?? x?.extensions?.EXT_texture_webp?.source ?? x?.source; };
  const materials = (j.materials || []).map((m, i) => {
    const p = m.pbrMetallicRoughness || {}, maps = {};
    for (const [k, slot] of TEX) { const s = imageOf(dig(m, k)); if (s != null) maps[slot] = s; }
    for (const [x, e] of Object.entries(m.extensions || {})) for (const [k, v] of Object.entries(e)) if (v?.index != null && imageOf(v) != null) maps[`${x.replace('KHR_materials_', '')} ${k.replace('Texture', '')}`] = imageOf(v);
    return { index: i, name: m.name || `material ${i}`, color: p.baseColorFactor || [1, 1, 1, 1], metal: p.metallicFactor ?? 1, rough: p.roughnessFactor ?? 1, emissive: m.emissiveFactor, glow: m.extensions?.KHR_materials_emissive_strength?.emissiveStrength, alpha: m.alphaMode || 'OPAQUE', twoSided: !!m.doubleSided, plain: !m.pbrMetallicRoughness, extensions: Object.keys(m.extensions || {}), maps, tris: matUse.get(i) || 0 };
  });
  return {
    tris, verts, draws, points: points || undefined, nodes: nodes.length, dims: box[0][0] < 1e8 ? box[1].map((v, i) => +(v - box[0][i]).toFixed(4)) : null, generator: j.asset?.generator, extensions: j.extensionsUsed || [],
    parts: parts.map(p => ({ ...p, materials: [...p.materials].map(i => materials[i]?.name) })), materials, images,
    animations: (j.animations || []).map((a, i) => ({ name: a.name || `clip ${i}`, seconds: +Math.max(0, ...a.samplers.map(s => acc[s.input]?.max?.[0] || 0)).toFixed(2) })), joints: Math.max(0, ...(j.skins || []).map(s => s.joints.length)),
    variants: (j.extensions?.KHR_materials_variants?.variants || []).map(v => v.name),
  };
}

/** Valve material: "Key" "Value" lines. */
export function readVmat(text) {
  const kv = {}; for (const m of text.matchAll(/^\s*"([^"]+)"\s+"([^"]*)"/gm)) kv[m[1]] = m[2];
  const vec = s => (s?.match(/-?[\d.]+/g) || []).map(Number), maps = {};
  for (const [k, slot] of [['TextureColor', 'color'], ['TextureNormal', 'normal'], ['TextureRoughness', 'rough'], ['TextureMetalness', 'metal'], ['TextureAmbientOcclusion', 'ao'], ['TextureTranslucency', 'opacity'], ['TextureSelfIllumMask', 'emissive']]) if (kv[k] && !kv[k].startsWith('[')) maps[slot] = kv[k];
  const tint = vec(kv.g_vColorTint); return { shader: kv.shader, color: tint.length >= 3 ? [...tint.slice(0, 3), 1] : [1, 1, 1, 1], metal: +(kv.g_flMetalness ?? 0), rough: 1, maps, tint: 'srgb' };
}
/** Valve model: which mesh files it draws and which materials (and material groups, its skins) it wears. */
export function readVmdl(text) {
  const remaps = s => [...s.matchAll(/from\s*=\s*"([^"]+)"\s*to\s*=\s*"([^"]+)"/g)].map(m => ({ from: m[1], to: m[2] }));
  const meshes = [...text.matchAll(/filename\s*=\s*"([^"]+\.(?:fbx|obj|dmx|vmesh))"/gi)].map(m => m[1]);
  const groups = text.split(/_class\s*=\s*"(?=DefaultMaterialGroup|MaterialGroup")/).slice(1).map(s => ({ name: s.startsWith('Default') ? 'Default' : s.match(/name\s*=\s*"([^"]+)"/)?.[1] || 'Skin', remaps: remaps(s.split(/_class\s*=/)[0]) }));
  const filter = text.match(/exception_list\s*=\s*\[([^\]]*)\]/)?.[1]; const only = filter ? [...filter.matchAll(/"([^"]+)"/g)].map(m => m[1]) : [];
  return { meshes: [...new Set(meshes)], groups, only, scale: +(text.match(/import_scale\s*=\s*([\d.]+)/)?.[1] || 1) };
}
export function readTmat(text) {
  const j = JSON.parse(text), maps = {}; for (const [k, v] of Object.entries(j)) { if (typeof v !== 'string' || !/\.(png|jpg|tga|webp)$/i.test(v)) continue; const n = k.toLowerCase(); const slot = n.includes('albedo') || n.includes('color') ? 'color' : n.includes('normal') ? 'normal' : n.includes('rough') ? 'rough' : n.includes('height') ? 'height' : /ao|occlusion/.test(n) ? 'ao' : null; if (slot) maps[slot] = v; }
  return { shader: 's&box terrain', color: [1, 1, 1, 1], metal: 0, rough: 1, maps };
}

const SUFFIX = [['color', 'basecolor|base_color|albedo|diffuse|diff|color|col'], ['normal', 'normal|nor_gl|nor|nrm'], ['rough', 'roughness|rough'], ['metal', 'metallic|metalness|metal'], ['ao', 'ambientocclusion|ao|occlusion'], ['height', 'displacement|height|disp'], ['emissive', 'emissive|emission'], ['opacity', 'opacity|alpha']];
const SUF = new RegExp(`^(.+?)[_\\- ](${SUFFIX.map(s => s[1]).join('|')})(?:[_\\-]\\d+k)?$`, 'i');
/** "Bog water_normal" is the normal map of "Bog water". */
export function mapOf(stem) { const m = stem.match(SUF); if (!m) return null; return { base: m[1], slot: SUFFIX.find(s => s[1].split('|').includes(m[2].toLowerCase()))[0] }; }
