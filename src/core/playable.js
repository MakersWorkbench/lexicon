import fs from 'node:fs';
import { all } from './db.js';
import { blobPath, ensure, has } from './store.js';
import { redact, secretsIn } from './secrets.js';
import { list, pick } from './versions.js';

/** Working with a playable: its files, its code, what changed between two versions, and what another game has to give it. */
const TEXT = /\.(m?[jt]sx?|c[jt]s|vue|svelte|luau?|cs|gd|py|rs|c|cc|cpp|cxx|h|hh|hpp|prefab|tscn|json5?|jsonc|csv|txt|md|xml|ya?ml|toml|ini|css|s[ac]ss|html?|glsl|vert|frag|wgsl|hlsl|shader|gdshader|fx|tres|vmdl|vmat|gltf|svg|obj|mtl)$/i;
export const isText = f => TEXT.test(f);
/** Files that are code or data, as opposed to art and sound. These leave this computer only when someone asks for it. */
export const isWork = f => ['code', 'data', 'test', 'recipe'].includes(f.role);
/** Playables and maps: many files kept together, with the code that runs them. */
export const isPack = r => r?.kind === 'playable' || r?.kind === 'map';
/** Pictures of a map, or of what something procedural made. The first one is its cover. */
export const picturesOf = r => r.meta.map?.pictures || r.meta.procedural?.pictures || [];
/** The files that go into another game. What a map was built with, and its pictures, stay behind unless asked for. */
export const travels = (files, recipe) => recipe ? files : files.filter(f => !['recipe', 'picture'].includes(f.role));
/** Stored code and data that holds a key, in any version: fingerprint to path. These never leave this computer. */
export function withKeys() { const seen = new Set(), out = new Map(); for (const v of all("SELECT files FROM versions WHERE asset LIKE '%:~play/%'")) for (const f of JSON.parse(v.files)) if (isWork(f) && !seen.has(f.hash)) { seen.add(f.hash); if (has(f.hash) && secretsIn(fs.readFileSync(blobPath(f.hash), 'latin1')).length) out.set(f.hash, f.path); } return out; }
const now = r => { const l = list(r.id); return l.find(v => v.hash === r.hash) || l[0]; };
export const versionOf = (r, n) => (n ? pick(r.id, n) : now(r)) || { files: [], n: null };

async function textOf(f) { const b = await ensure(f.hash); if (!b) throw Object.assign(new Error(`The code of ${f.path} is not in this copy of Lexicon`), { status: 404 }); return fs.readFileSync(b, 'utf8').replace(/\r\n/g, '\n'); }
/** One file of it as text, with keys hidden, or the list of files that can be read. */
export async function codeOf(r, { file, version, from, to } = {}) {
  const v = versionOf(r, version), l = v.files.filter(f => isText(f.path)); if (!file) return { id: r.id, title: r.title, version: v.n, files: l.map(f => ({ path: f.path, role: f.role, shared: f.shared, size: f.size })) };
  const q = file.toLowerCase(), hit = l.filter(f => f.path.toLowerCase() === q), f = hit[0] || (l.filter(x => x.path.toLowerCase().endsWith('/' + q)).length === 1 && l.find(x => x.path.toLowerCase().endsWith('/' + q))); if (!f) throw Object.assign(new Error(`${r.title} has no file "${file}" to read. It has: ${l.map(x => x.path).slice(0, 40).join(', ')}`), { status: 404 });
  if (f.size > 3e6) throw Object.assign(new Error(`${f.path} is too long to show`), { status: 400 }); const all = redact(await textOf(f)).split('\n'), a = Math.max(1, from || 1), b = Math.min(all.length, to || all.length); return { id: r.id, version: v.n, file: f.path, lines: all.length, from: a, to: b, text: all.slice(a - 1, b).join('\n') };
}

/** Lines added and removed, with a few unchanged lines around them. Very different files are shown as all old, then all new. */
export function diff(a, b, around = 3) {
  const A = a.split('\n'), B = b.split('\n'); let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const x = A.slice(s, A.length - e), y = B.slice(s, B.length - e), n = x.length, m = y.length, max = Math.min(n + m, 1500), trace = []; let v = new Map([[1, 0]]), end = -1;
  for (let d = 0; d <= max && end < 0; d++) { trace.push(new Map(v)); for (let k = -d; k <= d; k += 2) { let i = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1)) ? v.get(k + 1) ?? 0 : (v.get(k - 1) ?? 0) + 1, j = i - k; while (i < n && j < m && x[i] === y[j]) { i++; j++; } v.set(k, i); if (i >= n && j >= m) { end = d; break; } } }
  let ops = []; if (end < 0) ops = [...x.map(t => ['-', t]), ...y.map(t => ['+', t])]; else { let i = n, j = m; for (let d = end; d > 0; d--) { const w = trace[d], k = i - j, pk = k === -d || (k !== d && (w.get(k - 1) ?? -1) < (w.get(k + 1) ?? -1)) ? k + 1 : k - 1, pi = w.get(pk) ?? 0, pj = pi - pk; while (i > pi && j > pj && i > 0 && j > 0 && x[i - 1] === y[j - 1]) { ops.push([' ', x[--i]]); j--; } if (i === pi) ops.push(['+', y[--j]]); else ops.push(['-', x[--i]]); } while (i > 0) { ops.push([' ', x[--i]]); } ops.reverse(); }
  const full = [...A.slice(0, s).map(t => [' ', t]), ...ops, ...A.slice(A.length - e).map(t => [' ', t])], keep = new Uint8Array(full.length); full.forEach((o, i) => { if (o[0] !== ' ') for (let q = Math.max(0, i - around); q <= Math.min(full.length - 1, i + around); q++) keep[q] = 1; });
  const hunks = []; let oldLine = 1, newLine = 1, h = null; full.forEach(([c, t], i) => { if (keep[i]) { if (!h) hunks.push(h = { old: oldLine, new: newLine, lines: [] }); h.lines.push(c + t); } else h = null; if (c !== '+') oldLine++; if (c !== '-') newLine++; });
  return { added: ops.filter(o => o[0] === '+').length, removed: ops.filter(o => o[0] === '-').length, hunks };
}
/** What changed in every file between two versions. */
export async function changes(a, b, { limit = 4000 } = {}) {
  const A = new Map(a.files.map(f => [f.path, f])), B = new Map(b.files.map(f => [f.path, f])), out = []; let room = limit;
  for (const p of new Set([...B.keys(), ...A.keys()])) {
    const x = A.get(p), y = B.get(p); if (x?.hash === y?.hash) continue; const o = { file: p, role: (y || x).role, shared: (y || x).shared, change: !x ? 'added' : !y ? 'removed' : 'changed' }; out.push(o); if (!isText(p) || (x?.size || 0) > 1.5e6 || (y?.size || 0) > 1.5e6) continue;
    try { const d = diff(x ? redact(await textOf(x)) : '', y ? redact(await textOf(y)) : ''); if (x && y && !d.added && !d.removed) { out.pop(); continue; } o.added = d.added; o.removed = d.removed; if (o.change !== 'changed') continue; const n = d.hunks.reduce((s, h) => s + h.lines.length, 0); if (n <= room) { room -= n; o.hunks = d.hunks; } else o.long = true; } catch (e) { o.note = e.message; }
  }
  return out;
}

/** The folder all its files share, so that a copy keeps them in the same places beside each other. */
export function baseOf(files) { const l = files.map(f => f.path.split('/').slice(0, -1)); let n = 0; while (l.every(s => s.length > n && s[n] === l[0][n])) n++; return l[0].slice(0, n).join('/'); }

/** What a playable needs from the game it goes into. */
export function connect(r) {
  const n = r.meta.needs || {}, sh = Object.entries(r.meta.shares || {}).filter(([f]) => isText(f)).map(([file, k]) => ({ file, games: k > 1 ? k : undefined }));
  return { start: n.start || [], calledFrom: r.meta.called || [], packages: n.packages || [], expects: n.around || [], shared: sh, notIncluded: [...(n.loads || []).map(file => ({ file, why: 'another game that this code starts. Copy it as well, or take it out of the code' })), ...(n.more || []).map(file => ({ file, why: 'only mentioned, so left out' })), ...(n.left || []).map(file => ({ file, why: 'taken out by hand' })), ...(n.missing || []).map(file => ({ file, why: 'asked for, but not in the game folder' }))], namedWhileRunning: n.joined || [] };
}
/** The values a setting can take, in words. */
export const range = s => s.choices?.length ? `one of ${s.choices.join(', ')}` : s.from != null && s.to != null ? `from ${s.from} to ${s.to}` : s.from != null ? `${s.from} or more` : s.to != null ? `up to ${s.to}` : '';
/** The same as a page to go with a copy. */
export function connectText(r, v) {
  const c = connect(r), m = r.meta.map, g = r.meta.procedural, o = [`# ${r.title}: what to connect`, '', `Copied from ${r.project}${v?.n ? `, version ${v.n}` : ''}. The files keep the folders they had beside each other, so they still find one another.`, ''], add = (t, l) => { if (l.length) o.push(`## ${t}`, '', ...l, ''); };
  if (m) {
    add('The place', [['Where', m.place], ['Size', m.size], ['Scale', m.scale]].filter(x => x[1]).map(([k, t]) => `- ${k}: ${t}`));
    add('Credits and licenses', m.sources?.length ? ['Keep these with the map. Where a credit is given, show it to players.', '', ...m.sources.map(s => `- ${s.what}: ${s.url ? `[${s.from}](${s.url})` : s.from}. License: ${s.license || 'not known, so check before you publish'}.${s.credit ? ` Credit: "${s.credit}"` : ''}`)] : g?.onlyCode ? ['It is made only by its code. No outside sources are written down.'] : ['No sources are written down for this map. Check where its data came from before you publish.']);
    add('Good to know', (m.tips || []).map(t => `- ${t}`));
  }
  if (g) {
    const say = v => `\`${String(v).replaceAll('`', "'")}\``;
    add('Make one', [...(g.call ? ['```', g.call, '```', ''] : []), ...(g.seed != null ? [`- Seed: ${say(g.seed)}`] : []), ...(g.repeats != null ? [g.repeats ? '- The same seed and settings always make the same result.' : '- The same seed can make a different result each time.'] : [])]);
    add('Settings', (g.settings || []).map(s => `- ${say(s.name)}${s.value != null ? `: ${say(s.value)}` : ''}${range(s) ? `, ${range(s)}` : ''}${s.about ? `. ${s.about}` : ''}`));
    add('Results worth keeping', (g.results || []).map(x => `- ${x.name}: ${[x.seed != null && `seed ${say(x.seed)}`, ...Object.entries(x.settings || {}).map(([k, v]) => `${k} ${say(v)}`)].filter(Boolean).join(', ') || 'the usual settings'}${x.about ? `. ${x.about}` : ''}`));
  }
  add('Start it', [...c.start.map(s => `- \`${s}\``), ...(c.calledFrom.length ? ['', 'The game it came from does it like this:', '', ...c.calledFrom.map(x => `- \`${x.file}:${x.line}\`: \`${x.text.replaceAll('`', "'")}\``)] : [])]);
  add('Install', c.packages.map(p => `- ${p.name}${p.version ? ` ${p.version}` : ''}`)); add('It expects', c.expects.map(x => `- ${x}`));
  add('Shared with the rest of that game', c.shared.length ? ['These came along because the code uses them. If your game has its own, such as a wallet or a score list, change the code to use yours.', '', ...c.shared.map(x => `- \`${x.file}\`${x.games ? `, used by ${x.games} games` : ''}`)] : []);
  add('Not included', c.notIncluded.map(x => `- \`${x.file}\`: ${x.why}`)); add('Files it names while running', c.namedWhileRunning.length ? ['Lexicon cannot tell which files these turn into. Check that they are there.', '', ...c.namedWhileRunning.map(x => `- \`${x.replaceAll('`', '')}\``)] : []); return o.join('\n');
}
