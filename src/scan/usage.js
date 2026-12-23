import fs from 'node:fs';
import path from 'node:path';
import { slash } from '../core/config.js';
import { redact } from '../core/secrets.js';
import { ALWAYS, KINDS, madeByEngine } from './kinds.js';

const CODE = /\.(m?[jt]sx?|cjs|cs|luau?|gd|razor|s?css|html|py|json|scene|prefab|vmdl|vmat|tmat|toml|sbproj|tscn|tres|cpp|cc|cxx|hpp|hh|h|rs|java|kt|go|hx|gml|yy|ron|xml|ya?ml|ini|vue|svelte|collection|script|gui|model|material|vmt|qc|vmf|sdscene|sdprefab|sdm3d|j3m|urdf|gdshader)$/i;
const SKIP = /(^|\/)(node_modules|\.git|\.claude|dist[^/]*|__pycache__|obj|bin|\.sbox|tests?|docs|worktrees)(\/|$)/i;
const EXT = [...KINDS.keys()].filter(x => !['json', 'asset', 'model', 'skin', 'off', 'mat', 'ac', 'x'].includes(x)).sort((a, b) => b.length - a.length).join('|');

/** Reads a project's code once and answers "where is this asset mentioned?". */
export function codeIndex(p) {
  const files = [], root = p.root;
  const walk = rel => {
    const abs = path.join(root, rel); let s; try { s = fs.statSync(abs); } catch { return; }
    if (s.isDirectory()) { if (rel && SKIP.test(rel + '/')) return; const l = fs.readdirSync(abs), own = madeByEngine(l); for (const e of l) if (!own.has(e) && !ALWAYS.has(e)) walk(rel ? `${rel}/${e}` : e); }
    else if (CODE.test(rel) && s.size < 1.5e6 && !/\.gen\.|(^|[\/.])(secrets?|credentials?)\.|package-lock|manifest\.json$|sourcemap/.test(rel)) files.push({ rel: slash(rel), abs });
  };
  for (const c of p.code || ['']) walk(c);
  const names = new Map(), quoted = new Map(), loaders = {}, words = new Map(), imports = new Map(), chunks = [];
  const add = (m, k, v) => { const l = m.get(k); if (!l) m.set(k, [v]); else if (l.length < 400) l.push(v); };
  for (const f of files) {
    const text = fs.readFileSync(f.abs, 'utf8'), lines = text.split(/\r?\n/), script = f.rel.endsWith('.py'); imports.set(f.rel, new Set());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]; if (line.length > 40000) continue; const at = { file: f.rel, line: i + 1, script, raw: line };
      for (const m of line.matchAll(new RegExp(`(["'\`(])([^"'\`()]*?[^"'\`()/]\\.(?:${EXT}))(?![a-z0-9])`, 'gi'))) {
        const ref = m[2]; if (ref.includes('${') || /[{%]/.test(ref)) { const ext = ref.split('.').pop().toLowerCase(); (loaders[ext] ??= []).push(at); }
        else { const base = ref.split('/').pop().toLowerCase(); add(names, base, { ...at, ref: slash(ref).replace(/^\w+:\/+/, '').replace(/^(\.\.?\/)+|^\//g, '') }); }
      }
      for (const m of line.matchAll(/[\w-]+\.(?:glb|vmdl|vmat|blend)\b/gi)) { const b = m[0].toLowerCase(); if (!names.get(b)?.some(x => x.file === f.rel && x.line === i + 1)) add(names, b, { ...at, ref: m[0], loose: true }); }
      for (const m of line.matchAll(/["'`]([\w][\w ./-]{0,70})["'`]/g)) add(quoted, m[1].toLowerCase(), at);
      for (const m of line.matchAll(/`([^`]*\$\{[^`]*)`/g)) chunks.push({ ...at, tpl: m[1].toLowerCase() });
      if (/\.luau?$/.test(f.rel)) for (const m of line.matchAll(/\b[A-Z][A-Za-z0-9]{2,}\b/g)) add(words, m[0], at);
      const im = line.match(/from\s+['"]\.\/?([^'"]+)['"]/); if (im) imports.get(f.rel).add(path.basename(im[1]).replace(/\.\w+$/, '').toLowerCase());
    }
  }
  const clip = a => { const t = redact(a.raw.trim()); return t.length > 200 ? t.slice(0, 200) + '…' : t; };
  const kindOf = a => a.script || /(^|\/)(tools|scripts)\//.test(a.file) ? 'script' : /\.(scene|prefab|tscn|collection|vmf|sdscene|sdprefab)$/.test(a.file) ? 'scene' : /\.(vmdl|vmat|tmat|json|tres|vmt|qc|ya?ml|xml|model|material|sdm3d|ini)$/.test(a.file) ? 'data' : 'code';
  const near = (ext, a) => (loaders[ext] || []).some(l => !l.script && (l.file === a.file || imports.get(l.file)?.has(path.basename(a.file).replace(/\.\w+$/, '').toLowerCase())));

  return {
    files: files.length, names, quoted, loaders,
    /** Every mention of one file. `peers` counts files in the project with the same file name, so "car.glb" is never credited to the wrong car. */
    find(rel, peers, dirs = []) {
      const base = rel.split('/').pop(), ext = base.split('.').pop().toLowerCase(), stem = base.slice(0, -(ext.length + 1)), low = rel.toLowerCase(), out = [], seen = new Set();
      const push = (a, how) => { const k = `${a.file}:${a.line}`; if (seen.has(k) || a.file === rel || out.length >= 60) return; seen.add(k); out.push({ kind: kindOf(a), how, file: a.file, line: a.line, text: clip(a) }); };
      for (const a of names.get(base.toLowerCase()) || []) { const r = a.ref.toLowerCase(); if (low.endsWith('/' + r) || low === r ? r.includes('/') || peers < 2 : peers < 2) push(a, 'by file name'); }
      if (loaders[ext] || dirs.length) {
        const parent = rel.split('/').slice(-2, -1)[0] || '', tail = rel.split('/').slice(1, -1).join('/').toLowerCase();
        if (tail && !/^(art|artsource|tools|livery)/i.test(rel)) for (const a of quoted.get(tail) || []) if (!a.script && (tail.includes('/') || quoted.get(stem.toLowerCase())?.some(q => q.file === a.file && q.line === a.line))) push(a, 'by folder');
        for (const k of [stem, `${parent}/${stem}`]) for (const a of quoted.get(k.toLowerCase()) || []) if (!a.script && near(ext, a) && (peers < 2 || (tail && a.raw.toLowerCase().includes(tail)))) push(a, 'by name, joined at run time');
      }
      if (stem.length > 3) for (const c of chunks) if (!c.script && new RegExp(`/${stem.replace(/[^\w]/g, '.')}(?![\\w-])`, 'i').test(c.tpl) && /\.(webp|png|jpe?g|ktx2)$/.test(low)) push(c, 'by name, joined at run time');
      return out;
    },
    /** Roblox looks assets up by instance name. */
    word(name) { return (words.get(name) || []).slice(0, 40).map(a => ({ kind: 'code', how: 'by instance name', file: a.file, line: a.line, text: clip(a) })); },
    quote(s) { return (quoted.get(s.toLowerCase()) || []).filter(a => !a.script); },
  };
}

/** Unity and Cocos scenes name files by an id. Each file counts once for each asset it uses. */
export function* idRefs(root, every, find) {
  const unity = /\.(unity|prefab|asset|mat|controller|overrideController|playable|spriteatlas|terrainlayer)$/i, cocos = /\.(scene|prefab|fire|mtl)$/i;
  for (const f of every) {
    if (!unity.test(f) && !cocos.test(f)) continue; const abs = path.join(root, f); let t; try { if (fs.statSync(abs).size > 40e6) continue; t = fs.readFileSync(abs, 'utf8'); } catch { continue; } const yaml = t.startsWith('%YAML'); if (!yaml && !t.includes('"__uuid__"')) continue;
    const seen = new Set(), kind = /\.(unity|scene|prefab|fire)$/i.test(f) ? 'scene' : 'data'; let line = 1, at = 0;
    for (const m of t.matchAll(yaml ? /guid: ([\da-f]{32})/g : /"__uuid__": *"([\w-]+)/g)) { if (seen.has(m[1])) continue; seen.add(m[1]); const target = find.guid(m[1]); if (!target || target === f) continue; for (; at < m.index; at++) if (t.charCodeAt(at) === 10) line++; const s = t.slice(t.lastIndexOf('\n', m.index) + 1, m.index + 60).split('\n')[0].trim(); yield { target, kind, how: 'by its id', file: f, line, text: s.slice(0, 200) }; }
  }
}
