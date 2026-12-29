import { BASE } from './base.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { DDSLoader } from 'three/addons/loaders/DDSLoader.js';
import { KTXLoader } from 'three/addons/loaders/KTXLoader.js';
import { PVRLoader } from 'three/addons/loaders/PVRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const fileUrl = (hash, ext) => `${BASE}/files/${hash}.${ext}`;
const SLOT = { color: ['map'], normal: ['normalMap'], rough: ['roughnessMap'], metal: ['metalnessMap'], 'metal/rough': ['roughnessMap', 'metalnessMap'], ao: ['aoMap'], emissive: ['emissiveMap'], opacity: ['alphaMap'], height: ['bumpMap'], 'clearcoat clearcoat': ['clearcoatMap'], 'sheen sheenColor': ['sheenColorMap'] };
const PACKED = { ktx2: null, dds: DDSLoader, ktx: KTXLoader, pvr: PVRLoader }; // pictures only a graphics card can unpack
const V = () => new THREE.Vector3();
export const SHADES = ['material', 'clay', 'wireframe', 'normals', 'uv', 'parts'];

export class Viewer {
  constructor(canvas, { interactive = true, size } = {}) {
    this.canvas = canvas; this.fixed = size;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !interactive });
    r.setPixelRatio(size ? 1 : Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; this.scene.environmentIntensity = 0.75;
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 5; this.scene.add(this.sun, this.sun.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000); this.holder = new THREE.Group(); this.scene.add(this.holder); this.clock = new THREE.Timer(); this.shade = 'material'; this.textures = new Map();
    this.ktx = new KTX2Loader().setTranscoderPath('/lib/three/examples/jsm/libs/basis/').detectSupport(r); this.draco = new DRACOLoader().setDecoderPath('/lib/three/examples/jsm/libs/draco/');
    if (interactive) {
      const c = this.controls = new OrbitControls(this.camera, canvas); c.enableDamping = true; c.dampingFactor = 0.09; c.addEventListener('change', () => this.touch()); c.addEventListener('start', () => { this.spin = false; this.onspin?.(false); });
      new ResizeObserver(() => { this.resize(); this.touch(); }).observe(canvas.parentElement); this.resize(); const loop = t => { if (this.dead) return; this.raf = requestAnimationFrame(loop); this.clock.update(t); this.tick(this.clock.getDelta()); }; this.raf = requestAnimationFrame(loop);
    } else { r.setSize(size, size, false); }
  }
  touch() { this.dirty = 3; }
  resize() { const b = this.canvas.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; this.renderer.setSize(b.width, b.height, false); this.camera.aspect = b.width / b.height; this.camera.updateProjectionMatrix(); }
  tick(dt) { if (this.spin) { this.holder.rotation.y += dt * 0.5; this.touch(); } if (this.mixer && this.playing) { this.mixer.update(dt); this.touch(); } this.controls.update(); if (this.dirty > 0) { this.dirty--; this.renderer.render(this.scene, this.camera); } }

  async texture(hash, ext, colour, flip) {
    const k = `${hash}|${colour}|${flip}`; let p = this.textures.get(k);
    if (!p) { p = (ext === 'ktx2' ? this.ktx.loadAsync(fileUrl(hash, ext)) : PACKED[ext] ? new PACKED[ext]().loadAsync(fileUrl(hash, ext)) : new THREE.TextureLoader().loadAsync(fileUrl(hash, ext))).then(t => { if (t.isCubeTexture || Array.isArray(t.image)) throw new Error('This is a cube map, which has no flat picture'); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (!(ext in PACKED)) t.flipY = flip; else if (t.mipmaps?.length < 2) t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }); this.textures.set(k, p); p.catch(() => this.textures.delete(k)); }
    return p;
  }
  /** A three.js material from Lexicon's description of one. */
  async material(d, flip = true) {
    const m = new THREE.MeshPhysicalMaterial(), c = d.color || [1, 1, 1, 1]; m.color.setRGB(c[0], c[1], c[2], d.linear || d.tint !== 'srgb' ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace); m.roughness = d.rough ?? 1; m.metalness = d.metal ?? 0; if (d.coat) { m.clearcoat = d.coat; m.clearcoatRoughness = 0.06; }
    if (d.emissive) { m.emissive.setRGB(...d.emissive); m.emissiveIntensity = Math.min(d.glow ?? 1, 6); } if ((c[3] ?? 1) < 1 && d.alpha !== 'OPAQUE') { m.transparent = true; m.opacity = c[3]; } if (d.alpha === 'BLEND') m.transparent = true; if (d.alpha === 'MASK') m.alphaTest = 0.5; if (d.twoSided) m.side = THREE.DoubleSide;
    await Promise.all(Object.entries(d.maps || {}).map(async ([s, t]) => { if (!SLOT[s] || !t?.hash) return; try { const x = await this.texture(t.hash, t.ext, s === 'color' || s === 'emissive' || s.includes('sheenColor'), flip); for (const k of SLOT[s]) m[k] = x; } catch (e) { console.warn('texture', s, e.message); } })); if (m.bumpMap) { if (m.normalMap) m.bumpMap = null; else m.bumpScale = 2; }
    return m;
  }
  clear() {
    this.mixer?.stopAllAction(); this.mixer = null; this.clips = []; this.holder.rotation.set(0, 0, 0);
    this.holder.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.userData.own || o.material)) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } } }); this.holder.clear(); for (const p of this.textures.values()) p.then(t => t.dispose(), () => {}); this.textures.clear(); this.model = null;
  }
  /** `view` is what /api/v1/assets/:id returns under "view". */
  async load(view, { skin = 0 } = {}) {
    const turn = this.turn = (this.turn || 0) + 1, stale = () => turn !== this.turn; let root, clips = [], variants = null;
    if (view.kind === 'material') { root = await this.swatch(view); }
    else {
      const manager = new THREE.LoadingManager(), uris = view.uris || {}, byName = new Map(view.file.ext === 'fbx' ? Object.entries(uris).map(([k, v]) => [k.split('/').pop().toLowerCase(), v]) : []), url = fileUrl(view.file.hash, view.file.ext);
      manager.setURLModifier(u => { const rel = decodeURIComponent(u.replace(location.origin, '').replace(BASE, '').replace(/^\/?(files\/)?/, '')), h = uris[rel] || byName.get(rel.split(/[\\/]/).pop().toLowerCase()); return !h ? u : h.includes('.') ? `${BASE}/files/${h}` : fileUrl(h, rel.split('.').pop()); }); manager.addHandler(/\.(tga|dds|bmp|psd|tiff?|exr|hdr)$/i, new THREE.TextureLoader(manager));
      if (view.file.ext === 'fbx') { root = await new FBXLoader(manager).loadAsync(url); clips = root.animations; }
      else if (view.file.ext === 'obj') root = await new OBJLoader(manager).loadAsync(url);
      else { const l = new GLTFLoader(manager); this.ktx.manager = manager; const k = new KTX2Loader(manager).setTranscoderPath('/lib/three/examples/jsm/libs/basis/').detectSupport(this.renderer); l.setKTX2Loader(k).setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(this.draco); l.register(noEmptyTextures); const g = await l.loadAsync(url); root = g.scene; clips = g.animations; variants = g.userData?.gltfExtensions?.KHR_materials_variants?.variants?.map(v => v.name); this.parser = g.parser; k.dispose(); }
    }
    if (stale()) return false;
    this.clear(); this.view = view; this.variants = variants; this.model = root; this.fbx = view.file && view.file.ext !== 'glb' && view.file.ext !== 'gltf';
    const strays = []; root.traverse(o => { if (o.isLight || o.isCamera) strays.push(o); }); for (const o of strays) o.removeFromParent();
    { const empty = []; root.traverse(o => { if (o.geometry && !o.geometry.attributes.position) empty.push(o); }); for (const o of empty) o.removeFromParent(); } this.dots = 0; root.traverse(o => { if (o.isPoints) this.dots += o.geometry.attributes.position.count; });
    if (view.assembly) for (const [part, list] of Object.entries(view.assembly)) { const o = root.getObjectByName(part); if (!o) continue; const g = new THREE.Group(); g.name = part; for (const { at, turn: t } of list) { const c = o.clone(); c.position.set(...at); c.rotation.set(0, t, 0); g.add(c); } o.parent.add(g); o.removeFromParent(); }
    const looks = view.looks || {}, made = new Map(), jobs = [];
    root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const l = [].concat(o.material).map(m => { const n = m.name.replace(/\.vmat$/, ''), key = m.uuid; if (made.has(key)) return made.get(key); let out = m; const look = looks[n.split('.')[0]]; if (look) { out = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: look.rough, metalness: look.metal ?? 0, clearcoat: look.coat || 0, clearcoatRoughness: 0.05 }); out.color.setRGB(...look.color); if (look.emissive) { out.emissive.setRGB(...look.emissive); out.emissiveIntensity = look.glow; } if (look.opacity) { out.transparent = true; out.opacity = look.opacity; out.depthWrite = false; } out.name = m.name; } made.set(key, out); return out; }); o.material = Array.isArray(o.material) ? l : l[0]; });
    this.holder.add(root); if (view.remap) await this.wear({ remap: view.remap }); await Promise.all(jobs); if (stale()) return false;
    if (clips?.length) { this.clips = clips; this.mixer = new THREE.AnimationMixer(root); this.play(0); this.mixer.setTime(0.01); }
    root.traverse(o => { if (o.isMesh) o.userData.own = o.material; });
    this.parts = this.topLevel(); if (view.kind === 'blend') this.stages(); if (view.layout === 'kit') this.spread(true); if (view.skins?.length) await this.wear(view.skins[skin] || view.skins[0]); this.setShade(this.shade); this.ground(); this.dotSize(); this.frame(); return true;
  }
  async swatch(view) {
    const g = new THREE.Group(), geo = { sphere: () => new THREE.SphereGeometry(1, 96, 64), cube: () => new THREE.BoxGeometry(1.5, 1.5, 1.5, 1, 1, 1), plane: () => new THREE.PlaneGeometry(2, 2), knot: () => new THREE.TorusKnotGeometry(0.7, 0.26, 220, 40) }[this.shape || 'sphere'](), m = await this.material(view.material);
    if ((this.shape || 'sphere') === 'sphere') for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k] && this.repeat !== 1) { m[k] = m[k].clone(); m[k].repeat.set(this.repeat || 2, (this.repeat || 2) / 2); }
    m.side = THREE.DoubleSide; const o = new THREE.Mesh(geo, m); g.add(o); return g;
  }
  /** Points have no size of their own, so they get one that fits how many there are. */
  dotSize() { if (this.dots) this.model.traverse(o => { if (o.isPoints) { o.material.size = this.radius * Math.min(0.05, 2.2 / Math.sqrt(this.dots)); o.material.sizeAttenuation = true; } }); }
  /** A Blender scene often stands on a studio floor far bigger than the subject. It stays visible, but framing ignores it. */
  stages() { this.holder.updateMatrixWorld(true); const l = this.parts.map(p => ({ p, b: new THREE.Box3().setFromObject(p) })).filter(i => !i.b.isEmpty()); for (const i of l) { const s = i.b.getSize(V()), rest = new THREE.Box3(); for (const o of l) if (o !== i && !o.p.userData.stage) rest.union(o.b); if (rest.isEmpty()) continue; const r = rest.getSize(V()), wide = Math.max(s.x, s.y, s.z); if (Math.min(s.x, s.y, s.z) < wide * 0.02 && wide > Math.max(r.x, r.y, r.z) * 3) i.p.userData.stage = true; } }
  topLevel() { let r = this.model; while (r.children.length === 1 && !r.children[0].isMesh && r.children[0].children.length) r = r.children[0]; return [...r.children]; }
  /** Kits hold many separate things modelled on the same spot. This sets them out on a floor so each can be seen. */
  spread(on) {
    this.kit = on; for (const p of this.parts) { p.userData.home ??= p.position.clone(); p.position.copy(p.userData.home); } if (on && this.parts.length > 1) {
      this.holder.updateMatrixWorld(true); const items = this.parts.map(p => { const b = new THREE.Box3().setFromObject(p); return { p, b, s: b.getSize(V()) }; }).filter(i => !i.b.isEmpty()).sort((a, b) => b.s.z - a.s.z), pad = items.reduce((s, i) => s + Math.max(i.s.x, i.s.z), 0) / items.length * 0.18, wide = Math.sqrt(items.reduce((s, i) => s + (i.s.x + pad) * (i.s.z + pad), 0)) * 1.35; let x = 0, z = 0, row = 0;
      for (const i of items) { if (x && x + i.s.x > wide) { x = 0; z += row + pad; row = 0; } const w = V().set(x - i.b.min.x, -i.b.min.y, z - i.b.min.z), k = i.p.parent.getWorldScale(V()), q = i.p.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); i.p.position.add(w.applyQuaternion(q).divide(k)); x += i.s.x + pad; row = Math.max(row, i.s.z); }
    } this.holder.updateMatrixWorld(true); this.touch();
  }
  bounds() { const b = new THREE.Box3(); this.holder.updateMatrixWorld(true); const see = o => { if (!o.visible) return; if (o.isMesh) b.expandByObject(o); else for (const c of o.children) see(c); }; const go = o => { if (!o.visible || (o.userData.stage && this.only !== o.name)) return; if (o.isMesh || o.isPoints || o.isLine) { const q = o.isPoints ? middle(o) : new THREE.Box3().setFromObject(o); if (!q.isEmpty()) b.union(q); } else for (const c of o.children) go(c); }; go(this.holder); if (b.isEmpty()) b.set(V().set(-1, -1, -1), V().set(1, 1, 1)); return b; }
  ground() {
    const r = this.holder.rotation.y; this.holder.rotation.y = 0; this.holder.position.set(0, 0, 0); const b = this.bounds(), c = b.getCenter(V()), s = b.getSize(V()); this.radius = Math.max(s.length() / 2, 1e-4); this.size3 = s; this.height = s.y;
    this.pivot(c, b.min.y); this.holder.rotation.y = r; const R = this.radius; this.floor.scale.setScalar(R * 14); this.floor.visible = this.view.kind !== 'material' || true; this.floor.position.y = -0.001 * R; this.sun.position.set(R * 1.3, R * 2.6, R * 1.5); const k = this.sun.shadow.camera; k.left = k.bottom = -R * 1.6; k.right = k.top = R * 1.6; k.near = R * 0.1; k.far = R * 7; k.updateProjectionMatrix();
    this.touch();
  }
  /** Turns the model about its own middle, standing on the floor. */
  pivot(c, y) { const inner = this.model; inner.position.x -= c.x; inner.position.z -= c.z; inner.position.y -= y; }
  /** Fits the whole box in view. `turning` leaves room for every angle, so a turntable does not breathe in and out. */
  frame({ yaw = -35, pitch = 18, zoom = 1, turning = false } = {}) {
    const b = this.bounds(), c = b.getCenter(V()), s = b.getSize(V()).multiplyScalar(0.5), rad = THREE.MathUtils.degToRad, e = rad(pitch), ty = Math.tan(rad(this.camera.fov / 2)), tx = ty * this.camera.aspect, face = this.view?.facing || 0; let d = 1e-4;
    for (const w of turning ? Array.from({ length: 24 }, (_, i) => i * 15) : [yaw]) {
      const a = rad(w + face), out = V().set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), side = V().set(Math.cos(a), 0, -Math.sin(a)), up = V().crossVectors(out, side);
      for (let i = 0; i < 8; i++) { const p = V().set(i & 1 ? s.x : -s.x, i & 2 ? s.y : -s.y, i & 4 ? s.z : -s.z), z = p.dot(out); d = Math.max(d, z + Math.abs(p.dot(side)) / tx, z + Math.abs(p.dot(up)) / ty); }
    }
    const a = rad(yaw + face), dir = V().set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); this.camera.position.copy(c).addScaledVector(dir, d * 1.05 / zoom); this.camera.near = Math.max(d / 200, 1e-4); this.camera.far = d * 40; this.camera.updateProjectionMatrix(); this.camera.lookAt(c); if (this.controls) { this.controls.target.copy(c); this.controls.update(); } this.touch();
  }
  mats(fn) { const seen = new Set(); this.model?.traverse(o => { if (o.isMesh) for (const m of [].concat(o.userData.own || o.material)) if (!seen.has(m)) { seen.add(m); fn(m, o); } }); }
  /** Puts a skin on: a painted sheet, a material group from the engine, or a variant stored in the file. */
  async wear(skin) {
    if (!skin) return; const t = this.wearing = (this.wearing || 0) + 1;
    if (skin.remap) { const made = {}; await Promise.all(Object.entries(skin.remap).map(async ([n, d]) => { made[n] = await this.material(d, this.fbx); made[n].name = n; })); if (t !== this.wearing) return; this.model.traverse(o => { if (!o.isMesh) return; const swap = m => { const n = m.name.replace(/\.vmat$/, ''); return made[n] || made[Object.keys(made).find(k => n.startsWith(k) || k.endsWith(n))] || m; }, own = o.userData.own || o.material; o.material = o.userData.own = Array.isArray(own) ? own.map(swap) : swap(own); }); }
    if (skin.variant != null && this.parser && this.variants) { const i = this.variants.indexOf(skin.variant), jobs = []; this.model.traverse(o => { const e = o.isMesh && o.userData.gltfExtensions?.KHR_materials_variants; if (!e) return; const hit = e.mappings.find(q => q.variants.includes(i)); if (hit) jobs.push(this.parser.getDependency('material', hit.material).then(m => { o.material = o.userData.own = m; this.parser.assignFinalMaterial(o); o.userData.own = o.material; })); }); await Promise.all(jobs); }
    if (skin.maps) { const got = await Promise.all(skin.maps.map(async q => [q, await this.texture(q.hash, q.ext || 'webp', q.slot === 'color', !!this.fbx)])); if (t !== this.wearing) return; this.mats(m => { m.userData.first ??= { map: m.map, color: m.color?.clone(), normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap }; for (const [q, tex] of got) if (m.name.replace(/\.\d+$/, '') === q.material || q.material === '*') { for (const k of SLOT[q.slot] || ['map']) m[k] = tex; if (q.slot === 'color') m.color.set(0xffffff); m.needsUpdate = true; } }); }
    if (skin.tint) this.mats(m => { if (skin.tint[m.name]) m.color.set(skin.tint[m.name]); }); this.setShade(this.shade); this.touch();
  }
  setShade(s) {
    this.shade = s; if (!this.model) return; const make = { clay: () => new THREE.MeshStandardMaterial({ color: 0xb9b6b0, roughness: 0.75, side: THREE.DoubleSide }), wireframe: () => new THREE.MeshBasicMaterial({ color: 0x3f8fd8, wireframe: true, transparent: true, opacity: 0.6 }), normals: () => new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }), uv: () => new THREE.MeshStandardMaterial({ map: checker(), roughness: 0.8, side: THREE.DoubleSide }) }; const one = make[s]?.(), ids = new Map();
    this.model.traverse(o => { if (!o.isMesh) return; const own = o.userData.own ??= o.material; if (s === 'material') o.material = own; else if (s === 'parts') { const f = m => { if (!ids.has(m.name)) ids.set(m.name, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(ids.size * 0.381966 % 1, 0.55, 0.55), roughness: 0.7, side: THREE.DoubleSide })); return ids.get(m.name); }; o.material = Array.isArray(own) ? own.map(f) : f(own); } else o.material = Array.isArray(own) ? own.map(() => one) : one; }); this.touch();
  }
  /** Show one part alone, or all of them again with null. */
  isolate(name) { for (const p of this.parts || []) p.visible = !name || p.name === name; this.model.updateMatrixWorld(true); this.only = name; this.frame(); }
  play(i) { if (!this.mixer) return; this.mixer.stopAllAction(); this.mixer.clipAction(this.clips[i]).play(); this.touch(); }
  stats() { let tris = 0, verts = 0, draws = 0; this.model.traverse(o => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; verts += g.attributes.position.count; draws += Array.isArray(o.material) ? o.material.length : 1; } }); const s = this.size3; return { tris: Math.round(tris), verts, draws, dims: [s.x, s.y, s.z].map(v => +v.toFixed(3)) }; }
  shot() { this.renderer.render(this.scene, this.camera); return this.canvas; }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.clear(); this.controls?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
/** Some exports name textures that have no picture behind them. The model still opens, without those. */
function noEmptyTextures(parser) {
  const j = parser.json, empty = new Set((j.textures || []).flatMap((t, i) => [t.source, ...Object.values(t.extensions || {}).map(e => e.source)].some(n => j.images?.[n] && (j.images[n].uri || j.images[n].bufferView != null)) ? [] : [i]));
  const clean = o => { for (const [k, v] of Object.entries(o || {})) if (v && typeof v === 'object') { if (/Texture$/.test(k) && empty.has(v.index)) delete o[k]; else clean(v); } }; if (empty.size) j.materials?.forEach(clean);
  return { name: 'LEXICON_no_empty_textures' };
}
/** Scans have stray points far away. The box holds all but the outermost ones. */
function middle(o) { const p = o.geometry.attributes.position, n = p.count, step = Math.max(1, n / 20000 | 0), b = new THREE.Box3(), v = V(), l = [[], [], []]; for (let i = 0; i < n; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); l[0].push(v.x); l[1].push(v.y); l[2].push(v.z); } l.forEach((a, k) => { a.sort((x, y) => x - y); const c = 'xyz'[k], e = n > 5000 ? a.length * 0.02 | 0 : 0; b.min[c] = a[e]; b.max[c] = a[a.length - 1 - e]; }); return b; }
let board; function checker() { if (board) return board; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${(x * 8 + y) * 5.6} 45% ${(x + y) % 2 ? 72 : 42}%)`; g.fillRect(x * 64, y * 64, 64, 64); g.fillStyle = '#fff'; g.font = '600 20px sans-serif'; g.fillText('ABCDEFGH'[x] + (y + 1), x * 64 + 18, y * 64 + 39); } board = new THREE.CanvasTexture(c); board.colorSpace = THREE.SRGBColorSpace; board.wrapS = board.wrapT = THREE.RepeatWrapping; return board; }
