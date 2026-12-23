// Files from many engines, made here from how each format is described, then scanned like a real game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-formats-')), game = path.join(dir, 'game'), put = (f, t) => { const p = path.join(game, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
Object.assign(process.env, { LEXICON_DATA: path.join(dir, 'data'), LEXICON_CONFIG: path.join(dir, 'config.json') });
const sharp = (await import('sharp')).default, png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#c33' } }).png().toBuffer();
const bytes = (...l) => Buffer.concat(l.map(x => Buffer.isBuffer(x) ? x : typeof x === 'string' ? Buffer.from(x, 'latin1') : Array.isArray(x) ? Buffer.from(new Float32Array(x).buffer) : (() => { const b = Buffer.alloc(4); b.writeInt32LE(x); return b; })())), u16 = (...l) => Buffer.from(new Uint16Array(l).buffer), fixed = (s, n) => Buffer.concat([Buffer.from(s), Buffer.alloc(n - s.length)]);
const OBJ = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n', guid = c => c.repeat(32);

put('any/tri.obj', `mtllib tri.mtl\n${OBJ.replace('f ', 'usemtl red\nf ')}`); put('any/tri.mtl', 'newmtl red\nKd 1 0 0\n'); put('any/tri.stl', 'solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n');
put('any/cloud.ply', 'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'); put('any/notes.model', 'just some text'); put('any/data.json', '{"hello":1}');
const chunk = (id, count, size, body = Buffer.alloc(0)) => bytes(fixed(id, 20), 1999801, size, count, body);
put('unreal/tri.psk', bytes(chunk('ACTRHEAD', 0, 0), chunk('PNTS0000', 3, 12, bytes([0, 0, 0, 1, 0, 0, 0, 1, 0])), chunk('VTXW0000', 3, 16, Buffer.concat([0, 1, 2].map(i => bytes(i, [0, 0], 0)))), chunk('FACE0000', 1, 12, bytes(u16(0, 1, 2), Buffer.from([0, 0]), 1)), chunk('MATT0000', 1, 88, Buffer.concat([fixed('Skin', 64), Buffer.alloc(24)])), chunk('REFSKELT', 0, 120), chunk('RAWWEIGHTS', 0, 12)));
put('voxel/one.qb', bytes(257, 0, 0, 0, 0, 1, Buffer.from([4]), 'cube', 1, 1, 1, 0, 0, 0, Buffer.from([200, 10, 10, 255])));
put('roblox/part.rbxmx', `<roblox version="4"><Item class="Part" referent="A"><Properties><string name="Name">Crate</string><CoordinateFrame name="CFrame"><X>0</X><Y>5</Y><Z>0</Z><R00>1</R00><R01>0</R01><R02>0</R02><R10>0</R10><R11>1</R11><R12>0</R12><R20>0</R20><R21>0</R21><R22>1</R22></CoordinateFrame><Vector3 name="size"><X>4</X><Y>2</Y><Z>1</Z></Vector3><Color3uint8 name="Color3uint8">4289331200</Color3uint8></Properties></Item></roblox>`);
put('godot/project.godot', 'config_version=5\n'); put('godot/red.tres', '[gd_resource type="StandardMaterial3D" format=3]\n\n[resource]\nalbedo_color = Color(1, 0, 0, 1)\nroughness = 0.2\n');
put('godot/box.tscn', '[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Material" path="res://red.tres" id="1"]\n\n[sub_resource type="BoxMesh" id="2"]\nsize = Vector3(1, 2, 3)\nmaterial = ExtResource("1")\n\n[node name="Root" type="Node3D"]\n\n[node name="Box" type="MeshInstance3D" parent="."]\nmesh = SubResource("2")\n'); put('godot/menu.tscn', '[gd_scene format=3]\n\n[node name="Menu" type="Control"]\n');
const meta = (f, g) => put(`${f}.meta`, `fileFormatVersion: 2\nguid: ${g}\n`); put('unity/tri.obj', OBJ); meta('unity/tri.obj', guid('a')); put('unity/paint.png', png); meta('unity/paint.png', guid('b')); meta('unity/Red.mat', guid('c'));
put('unity/Red.mat', `%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!21 &2100000\nMaterial:\n  m_Name: Red\n  m_SavedProperties:\n    m_TexEnvs:\n    - _MainTex:\n        m_Texture: {fileID: 2800000, guid: ${guid('b')}, type: 3}\n        m_Scale: {x: 1, y: 1}\n        m_Offset: {x: 0, y: 0}\n    m_Floats:\n    - _Glossiness: 0.5\n    - _Metallic: 0\n    m_Colors:\n    - _Color: {r: 1, g: 1, b: 1, a: 1}\n`);
put('unity/Level.unity', `%YAML 1.1\n--- !u!23 &1\nMeshRenderer:\n  m_Materials:\n  - {fileID: 2100000, guid: ${guid('c')}, type: 2}\n`);
put('source/wall.vmt', '"LightmappedGeneric"\n{\n  "$basetexture" "wall"\n}\n'); put('source/wall.vtf', bytes('VTF\0', 7, 2, 80, u16(2, 2), 0, u16(1, 0), 0, [0, 0, 0], 0, [1], 0 /* RGBA8888 */, Buffer.from([1, 255, 255, 255, 255, 0, 0, 1]), Buffer.alloc(9), Buffer.alloc(32, 200)).subarray(0, 96));
put('web/box.babylon', JSON.stringify({ materials: [], meshes: [{ name: 'Tri', id: 't', positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], indices: [0, 1, 2], position: [0, 0, 0], rotation: [0, 0, 0], scaling: [1, 1, 1] }] })); put('panda/tri.egg', '<CoordinateSystem> { Z-Up }\n<VertexPool> p { <Vertex> 0 { 0 0 0 } <Vertex> 1 { 1 0 0 } <Vertex> 2 { 0 0 1 } }\n<Polygon> { <VertexRef> { 0 1 2 <Ref> { p } } }\n');
put('pics/red.tga', Buffer.concat([Buffer.from([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 24, 0]), Buffer.alloc(12, 90)])); put('pics/deep.bmp', (() => { const b = Buffer.alloc(54 + 16); b.write('BM'); b.writeUInt32LE(70, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(2, 18); b.writeInt32LE(2, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); return b; })());
put('closed/lights.wrl', '#VRML V2.0 utf8\nDirectionalLight { direction 0 -1 0 }\n'); put('closed/ship.j3o', Buffer.from([1, 2, 3])); put('closed/broken.dae', '<COLLADA'); put('closed/lost.fbx', 'version https://git-lfs.github.com/spec/v1\noid sha256:0\nsize 5\n');
fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ projects: [{ id: 'g', name: 'G', root: game.replaceAll('\\', '/'), sources: [], code: [''] }] }));
const { call } = await import('../src/ops.js'), lib = await import('../src/core/library.js'), { KINDS } = await import('../src/scan/kinds.js'), { rest } = await import('../src/scan/convert.js');
test.after(async () => { rest(); (await import('../src/core/db.js')).db.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });
const get = f => call('get', { id: `g:${f}` });

test('models from many engines are read into something the viewer can show', async () => {
  await call('scan'); for (const [f, tris] of Object.entries({ 'any/tri.obj': 1, 'any/tri.stl': 1, 'unreal/tri.psk': 1, 'voxel/one.qb': 12, 'roblox/part.rbxmx': 12, 'godot/box.tscn': 12, 'web/box.babylon': 1, 'panda/tri.egg': 1 })) { const d = await get(f); assert.equal(d.details.tris, tris, f); assert.equal(d.view.kind, 'model', f); assert.equal(d.view.file.ext, 'glb', f); }
  assert.deepEqual((await get('godot/box.tscn')).details.dims, [1, 2, 3]); assert.deepEqual((await get('roblox/part.rbxmx')).details.dims, [4, 2, 1]);
});
test('files that only share an ending are left out, and closed formats are listed without a complaint', async () => {
  const ids = new Set(lib.rows().keys()); for (const f of ['any/notes.model', 'any/data.json', 'godot/menu.tscn']) assert.ok(!ids.has(`g:${f}`), f); const s = await get('closed/ship.j3o'); assert.equal((await get('closed/lights.wrl')).details.empty, true); assert.equal(s.view, null); const bad = lib.problems().filter(p => p.type === 'will not open').map(p => p.id); assert.ok(!bad.includes('g:closed/ship.j3o')); assert.ok(bad.includes('g:closed/broken.dae'));
});
test('engine materials find their textures, and scenes count as use', async () => {
  const m = await get('unity/Red.mat'); assert.equal(m.view.material?.maps?.color?.id ?? m.textures?.[0]?.id, 'g:unity/paint.png'); assert.ok(m.uses.some(u => u.file === 'unity/Level.unity'), 'the Unity scene uses it'); assert.equal((await get('source/wall.vmt')).kind, 'material'); assert.ok((await get('godot/red.tres')).usedByAssets.some(a => a.id === 'g:godot/box.tscn') || (await get('godot/red.tres')).uses.length);
});
test('pictures that browsers cannot open get one they can', async () => { for (const f of ['pics/red.tga', 'pics/deep.bmp']) { const d = await get(f); assert.equal(d.view.file.ext, 'webp', f); assert.equal(d.details.width, 2, f); } });
test('a model is read again when a file it uses changes, and its old version can still be seen', async () => {
  const v = (await get('any/tri.obj')).versionList.length; put('any/tri.mtl', 'newmtl red\nKd 0 0 1\n'); await call('scan'); const d = await get('any/tri.obj'); assert.equal(d.versionList.length, v + 1); const old = await call('get', { id: 'g:any/tri.obj', version: 1 }); assert.equal(old.view.file.ext, 'glb'); assert.notEqual(old.view.file.hash, d.view.file.hash);
  await call('scan'); assert.equal((await get('any/tri.obj')).versionList.length, v + 1);
});
test('the wiki names every kind of file', () => { const t = fs.readFileSync(new URL('../wiki/File-Formats.md', import.meta.url), 'utf8'); assert.deepEqual([...KINDS.keys()].filter(x => !t.includes(`\`.${x}\``) && !t.includes(` \`.${x}\` `)), []); });
