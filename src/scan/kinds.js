import fs from 'node:fs';

/**
 * Every kind of file Lexicon keeps. `how` says what it can do with one:
 *   direct   the browser opens the file itself
 *   convert  read by Lexicon and turned into a GLB, or into a picture, to be shown
 *   picture  shown with the small picture the engine saved inside it, when there is one
 *   list     kept, versioned and searchable, without a picture
 * Sounds that a browser can play are direct, and get a picture of their shape.
 * `sniff` means other files use the same ending, so the contents decide.
 */
const K = (kind, how, engine, exts, sniff) => exts.split(' ').map(x => [x, { kind, how, engine, sniff }]);
export const KINDS = new Map([
  // models
  ...K('model', 'direct', 'Any engine', 'glb fbx vrm'), ...K('model', 'convert', 'Any engine', 'gltf obj dae stl 3mf 3ds lwo lws lxo ogex b3d ac off x3d wrl usd usda usdc usdz zae amf cob'), ...K('model', 'convert', 'Any engine', 'ply x', true),
  ...K('model', 'direct', 's&box', 'vmdl'), ...K('model', 'convert', 'Roblox', 'rbxm rbxmx rbxl rbxlx'), ...K('model', 'convert', 'Roblox, Ogre', 'mesh', true), ...K('model', 'convert', 'Unity', 'prefab asset', true), ...K('model', 'convert', 'Godot', 'tscn escn', true),
  ...K('model', 'convert', 'Source, GoldSrc, Quake', 'mdl', true), ...K('model', 'convert', 'Source', 'smd dmx', true), ...K('model', 'convert', 'Quake and id Tech', 'md2 md3 mdc md5mesh iqm'), ...K('model', 'convert', 'Unreal', 'psk pskx'), ...K('model', 'picture', 'Unreal', 'uasset', true),
  ...K('model', 'convert', 'PlayCanvas, Three.js, Minecraft Bedrock', 'json', true), ...K('model', 'convert', 'Babylon.js', 'babylon'), ...K('model', 'convert', 'libGDX', 'g3dj g3db'), ...K('model', 'convert', 'Panda3D', 'egg'), ...K('model', 'convert', 'Defold', 'model', true), ...K('model', 'convert', 'Stride', 'sdm3d'),
  ...K('model', 'convert', 'Voxel and block games', 'vox qb bbmodel blockymodel'), ...K('model', 'convert', 'Gaussian splats', 'splat spz ksplat'), ...K('model', 'convert', 'MikuMikuDance', 'pmx'), ...K('model', 'convert', 'MilkShape', 'ms3d'), ...K('model', 'convert', 'Older games', 'q3o hmp ndo'),
  ...K('model', 'list', 'Godot', 'scn'), ...K('model', 'list', 'CryEngine', 'cgf cga chr skin', true), ...K('model', 'list', 'O3DE', 'azmodel'), ...K('model', 'list', 'jMonkeyEngine', 'j3o'), ...K('model', 'list', 'Panda3D', 'bam'), ...K('model', 'list', 'Cocos2d-x', 'c3b c3t'), ...K('model', 'list', 'Gamebryo', 'nif'), ...K('model', 'list', 'GameMaker', 'd3d vbuff'), ...K('model', 'list', 'Wicked Engine', 'wiscene'), ...K('model', 'list', 'RenderWare', 'dff', true), ...K('model', 'list', 'MonoGame', 'xnb'), ...K('model', 'list', 'Alembic', 'abc', true), ...K('model', 'list', 'Quake III and id Tech 4', 'mdr mdx iqe'), ...K('model', 'list', 'Defold', 'glbc'), ...K('model', 'list', 'Model 3D', 'm3d'),
  ...K('model', 'list', 'Maya, 3ds Max, Cinema 4D, ZBrush, SketchUp, Rhino', 'ma mb max c4d ztl skp 3dm', true),
  // Blender
  ...K('blend', 'direct', 'Blender', 'blend'),
  // materials
  ...K('material', 'direct', 's&box', 'vmat tmat'), ...K('graph', 'list', 'Substance Designer, Terracraft', 'sbs tcraft'), ...K('material', 'convert', 'Unity', 'mat', true), ...K('material', 'convert', 'Godot', 'tres', true), ...K('material', 'convert', 'Source', 'vmt'), ...K('material', 'convert', 'Stride', 'sdmat'), ...K('material', 'convert', 'O3DE, Ogre', 'material', true), ...K('material', 'convert', 'Cocos Creator, CryEngine', 'mtl', true), ...K('material', 'convert', 'jMonkeyEngine', 'j3m'),
  // textures
  ...K('texture', 'direct', 'Any engine', 'png jpg jpeg webp gif avif svg ktx2'), ...K('texture', 'convert', 'Any engine', 'tga bmp psd psb tif tiff hdr exr dds pcx'), ...K('texture', 'convert', 'Source', 'vtf'), ...K('texture', 'convert', 'Aseprite', 'aseprite'), ...K('texture', 'convert', 'Aseprite, 3ds Max', 'ase', true), ...K('texture', 'convert', 'Phones and consoles', 'ktx pvr'), ...K('texture', 'list', 'Phones and consoles', 'astc basis pkm'), ...K('texture', 'list', 'Krita, GIMP, Affinity', 'kra xcf afphoto'),
  // sounds and music
  ...K('audio', 'direct', 'Any engine', 'wav mp3 ogg oga opus flac m4a aac weba'), ...K('audio', 'convert', 'Any engine', 'aif aiff'), ...K('audio', 'list', 'Any engine', 'wma mid midi sf2 sfz'), ...K('audio', 'list', 'Trackers', 'xm s3m it mod', true), ...K('audio', 'list', 'Wwise, FMOD', 'wem bnk bank fsb', true), ...K('audio', 'list', 's&box', 'sound', true), ...K('audio', 'list', 'Source 2', 'vsnd'),
  ...K('audio', 'list', 'LoopCraft, SoundCraft, Ableton Live, FL Studio, Reaper, Audacity, Cubase, Pro Tools', 'loop loopproj scsession scraft als flp rpp aup3 cpr ptx', true),
]);
export const extOf = f => f.split('.').pop().toLowerCase();
/** Pictures a browser can show as they are. */
export const WEB = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg']);
/** Pictures only a graphics card can unpack, so the renderer draws them. */
export const GPU = new Set(['ktx2', 'ktx', 'pvr']);
export const isImage = f => KINDS.get(extOf(f))?.kind === 'texture' || extOf(f) === 'ase';
export const converted = f => { const k = KINDS.get(extOf(f)); return k?.kind === 'model' && k.how === 'convert' || extOf(f) === 'ase'; };

export function head(abs, n = 1200) { const fd = fs.openSync(abs, 'r'); try { const b = Buffer.alloc(n), got = fs.readSync(fd, b, 0, n, 0); return b.subarray(0, got); } finally { fs.closeSync(fd); } }
const model = { kind: 'model', how: 'convert' }, material = { kind: 'material', how: 'convert' }, listed = { kind: 'model', how: 'list' }, sound = { kind: 'audio', how: 'list' };
/** Endings that several programs share. Returns what the file is, or null when it is nothing Lexicon keeps. */
export function sniff(abs) {
  const x = extOf(abs), b = head(abs), t = b.toString('latin1'), text = !/[\x00-\x08]/.test(t.slice(0, 400));
  switch (x) {
    case 'ply': return t.startsWith('ply') ? model : null;
    case 'x': return t.startsWith('xof ') ? model : null;
    case 'mesh': return /^version \d\.\d\d/.test(t) || t.includes('[MeshSerializer') ? model : t.startsWith('RSRC') ? listed : null;
    case 'prefab': return t.startsWith('%YAML') ? model : null;
    case 'asset': return t.startsWith('%YAML') && /^Mesh:/m.test(t) ? model : null;
    case 'tscn': case 'escn': return t.startsWith('[gd_scene') ? model : null;
    case 'mdl': { const v = b.length > 8 && b.readInt32LE(4), id = t.slice(0, 4); return ['IDPO', 'MDL2', 'MDL3', 'MDL4', 'MDL5', 'MDL7'].includes(id) || (id === 'IDST' && v >= 6) ? model : null; }
    case 'smd': return /^\s*(\/\/[^\n]*\n\s*)*version\s+1/.test(t) ? model : null;
    case 'dmx': return /<!--\s*dmx encoding \w+ \d+ format (model|dmx)/.test(t) ? model : null;
    case 'json': return /"minecraft:geometry"\s*:/.test(t) || /"type"\s*:\s*"(Object|BufferGeometry)"/.test(t) && /"(generator|metadata)"/.test(t) || /^\s*\{\s*"model"\s*:\s*\{\s*"version"/.test(t) ? model : null;
    case 'model': return text && /^\s*mesh:\s*"/m.test(t) ? model : null;
    case 'cgf': case 'cga': case 'chr': case 'skin': return /^(CryTek|CrCh|#ivo)/.test(t) ? listed : null;
    case 'dff': return b.length > 12 && b.readUInt32LE(0) === 0x10 ? listed : null;
    case 'abc': return t.startsWith('Ogawa') || t.startsWith('\x89HDF') ? listed : null;
    case 'ma': return t.startsWith('//Maya') ? listed : null;
    case 'mb': return /^FOR[48]/.test(t) ? listed : null;
    case 'max': return t.startsWith('\xd0\xcf\x11\xe0') ? listed : null;
    case 'c4d': case 'ztl': case 'skp': case '3dm': return text ? null : listed;
    case 'mat': return t.startsWith('%YAML') && /^Material:/m.test(t) ? material : null;
    case 'tres': return /^\[gd_resource type="(\w*Material3?D?|ShaderMaterial)"/.test(t) ? material : null;
    case 'material': return /"materialType"/.test(t) || (text && /^\s*(abstract )?material\s+\S/m.test(t)) ? material : null;
    case 'mtl': return /"cc\.Material"/.test(t) || /^\s*(<\?xml[^>]*>\s*)?<Material\b/.test(t) ? material : null;
    case 'ase': return b.length > 6 && b.readUInt16LE(4) === 0xa5e0 ? { kind: 'texture', how: 'convert' } : t.includes('*3DSMAX_ASCIIEXPORT') ? model : null;
    case 'uasset': return b.length > 8 && b.readUInt32LE(0) === 0x9e2a83c1 ? { kind: 'model', how: 'picture' } : null;
    case 'xm': return t.startsWith('Extended Module') ? sound : null;
    case 's3m': return t.slice(44, 48) === 'SCRM' ? sound : null;
    case 'it': return t.startsWith('IMPM') ? sound : null;
    case 'mod': return /^(M[.!]K[.!]|FLT[48]|[468]CHN|\d\dCH)$/.test(t.slice(1080, 1084)) ? sound : null;
    case 'wem': case 'bank': return /^RIF[FX]/.test(t) ? sound : null;
    case 'bnk': return t.startsWith('BKHD') ? sound : null;
    case 'fsb': return t.startsWith('FSB') ? sound : null;
    case 'sound': return /^\s*\{/.test(t) && /"Sounds"\s*:/.test(fs.readFileSync(abs, 'utf8').slice(0, 20000)) ? sound : null;
    case 'loop': case 'loopproj': case 'scsession': case 'scraft': return /^(\uFEFF|\xef\xbb\xbf)?\s*\{/.test(t) || t.startsWith('PK\x03\x04') ? sound : null;
    case 'als': return b[0] === 0x1f && b[1] === 0x8b ? sound : null;
    case 'flp': return t.startsWith('FLhd') ? sound : null;
    case 'rpp': return t.startsWith('<REAPER_PROJECT') ? sound : null;
    case 'aup3': return t.startsWith('SQLite format 3') ? sound : null;
    case 'cpr': return t.startsWith('RIFF') ? sound : null;
    case 'ptx': return text ? null : sound;
    default: return KINDS.get(x);
  }
}
/** Folders an engine fills by itself. Nothing in them is anyone's work. */
export const ALWAYS = new Set(['node_modules', '.git', '.claude', '__pycache__', '.sbox', 'obj', 'bin', '.playwright-mcp', '.vscode', '.godot', '.import', '.idea', '.vs', 'DerivedDataCache']);
export function madeByEngine(names) {
  const n = new Set(names), out = [];
  if (n.has('Assets') && n.has('ProjectSettings')) out.push('Library', 'Temp', 'Logs', 'UserSettings', 'Build', 'Builds'); if (names.some(x => x.endsWith('.uproject'))) out.push('Intermediate', 'Saved', 'Binaries');
  if (n.has('Cargo.toml')) out.push('target'); if (n.has('assets') && n.has('settings') && n.has('package.json') && (n.has('profiles') || n.has('extensions') || n.has('creator.d.ts'))) out.push('library', 'temp', 'local', 'build'); if (n.has('game.project')) out.push('build', '.internal'); return new Set(out);
}
