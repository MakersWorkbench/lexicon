import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { HOSTED, config, inside, project, slash } from './config.js';
import { all, db, event, get, run, tx } from './db.js';
import { blobPath, ensure, hashFile, putBuffer, sha } from './store.js';
import { redact, secretsIn } from './secrets.js';

/**
 * The toolbox: skills that teach an AI agent how to make something, and tools such as scripts, generators and programs.
 * They belong to no game, so they are kept apart from the assets, with versions of their own in the same store. Nothing here runs a tool.
 */
db.exec(`CREATE TABLE IF NOT EXISTS toolbox(id TEXT PRIMARY KEY, type TEXT, name TEXT, about TEXT, tags TEXT, meta TEXT, page TEXT, deleted INT, updated INT);
CREATE TABLE IF NOT EXISTS toolbox_versions(item TEXT, n INT, hash TEXT, date INT, label TEXT, note TEXT, author TEXT, files TEXT, PRIMARY KEY(item, n));`);
const fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '');
const MOST = 1000, HEAVIEST = 1e8, SKIP = /^(node_modules|\.git|__pycache__|\.venv|venv|\.DS_Store|Thumbs\.db)$/i, PRIVATE = /^\.env(?!\.example$)|^(secrets?|credentials?)\.\w+$|\.(pem|key|pfx|p12)$/i, HIDDEN = '[hidden]';
/** One mark for a set of files, by name and content. */
const mark = files => sha(files.map(f => `${f.path}:${f.hash}`).sort().join('\n'));
const byName = files => files.sort((a, b) => a.path.localeCompare(b.path));

/** The name and description at the top of a SKILL.md, whichever way YAML writes them. */
export function heading(text) {
  const top = text.replace(/\r\n/g, '\n').match(/^\uFEFF?---\n([\s\S]*?)\n---(?:\n|$)/)?.[1], out = {}; if (top == null) return out; const l = top.split('\n');
  for (let i = 0; i < l.length; i++) {
    const m = l[i].match(/^([\w-]+):\s*(.*)$/); if (!m) continue; let v = m[2].trim(); const more = []; while (i + 1 < l.length && (/^\s+\S/.test(l[i + 1]) || (!l[i + 1].trim() && /^\s+\S/.test(l[i + 2] || '')))) more.push(l[++i].trim());
    if (/^[|>][+-]?$/.test(v)) v = more.join(v[0] === '|' ? '\n' : ' '); else if (more.length && !/^-\s/.test(more[0])) v = [v, ...more].join(' ');
    if (/^".*"$/s.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } } else if (/^'.*'$/s.test(v)) v = v.slice(1, -1).replaceAll("''", "'"); out[m[1].toLowerCase()] = v.trim();
  }
  return out;
}
/** The page that explains an item: SKILL.md for a skill; TOOL.md, README.md or its only page for a tool. */
function pageOf(type, files) { const find = n => files.find(f => f.path.toLowerCase() === n); if (type === 'skill') return find('skill.md'); const l = files.filter(f => /\.md$/i.test(f.path)); return find('tool.md') || find('readme.md') || (l.length === 1 ? l[0] : undefined); }

const row = r => r && { ...r, tags: JSON.parse(r.tags || '[]'), meta: JSON.parse(r.meta || '{}') };
export const versions = id => all('SELECT * FROM toolbox_versions WHERE item=? ORDER BY n DESC', id).map(v => ({ ...v, files: JSON.parse(v.files) }));
function pick(r, n) { const l = versions(r.id); if (n == null) return l[0] || { n: null, files: [] }; return l.find(v => v.n === n) || fail(`${r.name} has no version ${n}. It has ${l.map(v => v.n).reverse().join(', ') || 'none'}.`, 404); }
/** An item by id, or by a name that fits only one. */
function need(ref, { gone = false } = {}) {
  const l = all('SELECT * FROM toolbox').map(row).filter(r => gone || !r.deleted), q = String(ref).trim().toLowerCase(), hit = l.find(r => r.id === q); if (hit) return hit;
  const same = l.filter(r => r.name.toLowerCase() === q || r.id.split('/')[1] === q); if (same.length > 1) fail(`"${ref}" fits ${same.map(r => r.id).join(' and ')}. Use one of those ids.`, 409); return same[0] || fail(`There is no skill or tool called "${ref}"`, 404);
}
const brief = (r, v = pick(r)) => ({ id: r.id, type: r.type, name: r.name, about: r.about, tags: r.tags, run: r.meta.run, url: r.meta.url, version: v.n, files: v.files.length, size: v.files.reduce((n, f) => n + f.size, 0), updated: r.updated });

export const counts = () => { const o = { skill: 0, tool: 0 }; for (const r of all('SELECT type, count(*) n FROM toolbox WHERE deleted=0 GROUP BY type')) o[r.type] = r.n; return o; };
const stem = w => w.length > 3 ? w.replace(/(ing|es|s)$/, '') : w;
export function search({ query = '', type, tag, deleted = false } = {}) {
  const words = (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(stem), l = all('SELECT * FROM toolbox').map(row).filter(r => !!r.deleted === deleted && (!type || r.type === type)), tags = {}; for (const r of l) for (const t of r.tags) tags[t] = (tags[t] || 0) + 1;
  const hits = l.filter(r => !tag || r.tags.includes(tag.toLowerCase())).map(r => { const at = [[8, `${r.name} ${r.id}`], [5, r.tags.join(' ')], [3, r.about || ''], [1, `${r.page || ''} ${r.meta.run || ''}`]].map(([n, s]) => [n, s.toLowerCase()]), found = words.map(w => at.reduce((n, [k, s]) => n + (s.includes(w) ? k : 0), 0)); return { r, all: found.every(Boolean), score: found.reduce((a, b) => a + b, 0) }; });
  let out = hits.filter(h => h.all), note; if (!out.length && words.length > 1) { out = hits.filter(h => h.score); if (out.length) note = 'Nothing has every word; these have some of them'; }
  out.sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name)); return { total: out.length, ...(note ? { note } : {}), tags, items: out.map(h => brief(h.r)) };
}

async function textOf(f) { const b = await ensure(f.hash); return b ? fs.readFileSync(b, 'utf8').replace(/\r\n/g, '\n') : fail(`${f.path} has not been sent to this Lexicon`, 404); }
/** Everything about one item, with its page; or one of its files as text. */
export async function read(ref, { file, version } = {}) {
  const r = need(ref), v = pick(r, version);
  if (file) { const q = slash(file).toLowerCase(), f = v.files.find(x => x.path.toLowerCase() === q) || fail(`${r.name} has no file "${file}". It has: ${v.files.map(x => x.path).slice(0, 60).join(', ')}`, 404); if (f.size > 3e6) fail(`${f.path} is too long to show`); const text = await textOf(f); if (text.includes('\0')) fail(`${f.path} is not text`); return { id: r.id, version: v.n, file: f.path, text: redact(text) }; }
  const p = pageOf(r.type, v.files), l = versions(r.id); let text = null, note; if (p) try { text = redact(await textOf(p)); } catch (e) { note = e.message; }
  return { ...brief(r, v), needs: r.meta.needs, license: r.meta.license, ...(HOSTED ? {} : { source: r.meta.source }), page: p?.path || null, text, ...(note ? { note } : {}), files: v.files, versions: l.map((x, i) => ({ n: x.n, date: x.date, label: x.label, note: x.note, author: x.author, files: x.files.length, current: i === 0 })) };
}

/** A path inside an item. Nothing may point out of its folder, on any system. */
function tidy(p) { const s = slash(String(p)).replace(/^(\.\/)+/, ''); if (!s || s.length > 240 || s.startsWith('/') || /[<>:"|?*\x00-\x1f]/.test(s) || s.split('/').some(x => !x || x === '.' || x === '..' || /[. ]$/.test(x))) fail(`"${p}" is not a path that works inside a folder`); return s; }
/** The files in a zip, which is also what a .skill file is. Sizes are checked while unpacking, since a zip can lie about them. */
function unzip(b, name) {
  const bad = () => fail(`${name} is not a zip file that can be read`); let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) bad(); const n = b.readUInt16LE(e + 10); let at = b.readUInt32LE(e + 16), room = HEAVIEST; const files = [], left = [];
  try {
    for (let i = 0; i < n; i++) {
      if (b.readUInt32LE(at) !== 0x02014b50) bad(); const flags = b.readUInt16LE(at + 8), how = b.readUInt16LE(at + 10), crc = b.readUInt32LE(at + 16), size = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), mode = b.readUInt32LE(at + 38) >>> 16, start = b.readUInt32LE(at + 42), p = slash(b.toString('utf8', at + 46, at + 46 + nl)); at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
      if (p.endsWith('/') || p.split('/').some(x => SKIP.test(x) || x === '__MACOSX')) continue; if (PRIVATE.test(path.posix.basename(p)) || (mode & 0xf000) === 0xa000) { left.push(p); continue; } if (flags & 1) fail(`${name} has a password`); if (files.length >= MOST) fail(`${name} holds more than ${MOST} files`);
      const from = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28), raw = b.subarray(from, from + size); let data; if (how === 0) data = Buffer.from(raw); else if (how === 8) { try { data = zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, room) }); } catch (x) { if (x.code === 'ERR_BUFFER_TOO_LARGE') fail(`${name} holds more than 100 MB`); bad(); } } else bad(); room -= data.length; if (room < 0) fail(`${name} holds more than 100 MB`); if (zlib.crc32(data) !== crc) fail(`${p} in ${name} is damaged`); files.push({ path: tidy(p), data });
    }
  } catch (x) { if (x instanceof RangeError) bad(); throw x; }
  while (files.length && files.every(f => f.path.includes('/') && f.path.split('/')[0] === files[0].path.split('/')[0])) for (const f of files) f.path = f.path.slice(f.path.indexOf('/') + 1); return { files, left };
}
/** A download often holds a skill in a folder of its own with extras beside it. The skill's folder becomes the top, and the extras stay with it. */
function hoist(files) {
  const l = files.filter(f => /(^|\/)skill\.md$/i.test(f.path)); if (l.length !== 1 || !l[0].path.includes('/')) return; const pre = l[0].path.slice(0, l[0].path.lastIndexOf('/') + 1); for (const f of files) if (f.path.startsWith(pre)) f.path = f.path.slice(pre.length);
  const seen = new Set(); for (const f of files) { const k = f.path.toLowerCase(); if (seen.has(k)) fail(`Two files would both be ${f.path}. Choose the folder with the SKILL.md instead`); seen.add(k); }
}
/** The files of a folder, a zip or .skill file, or one file. Links inside it are not followed, and private files are left out and named. */
function fromDisk(from) {
  const root = path.resolve(from), s = fs.statSync(root, { throwIfNoEntry: false }) || fail(`${root} is not there`, 404), files = [], left = []; let size = 0;
  const add = (abs, rel) => { size += fs.statSync(abs).size; if (files.length >= MOST || size > HEAVIEST) fail(`${root} holds more than ${MOST} files or 100 MB. Choose the folder of one skill or tool`); files.push({ path: tidy(rel), data: fs.readFileSync(abs) }); };
  if (s.isFile()) { if (PRIVATE.test(path.basename(root))) fail('That file is private, so it was not stored'); if (/\.(zip|skill)$/i.test(root)) { if (s.size > HEAVIEST) fail(`${root} is over 100 MB`); return { ...unzip(fs.readFileSync(root), path.basename(root)), root, packed: true }; } add(root, path.basename(root)); return { files, left, root }; }
  if (path.parse(root).root === root || root === os.homedir()) fail('Choose one folder, not a whole drive or home folder');
  const walk = (dir, pre) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (SKIP.test(e.name)) continue; const rel = pre + e.name; if (e.isDirectory()) walk(path.join(dir, e.name), `${rel}/`); else if (!e.isFile() || PRIVATE.test(e.name)) left.push(rel); else add(path.join(dir, e.name), rel); } }; walk(root, ''); return { files, left, root };
}
/** Keeps the store's "remove leftovers" away from these files, also in versions of Lexicon from before the toolbox. */
const hold = files => { for (const f of files) run('INSERT OR REPLACE INTO filecache VALUES(?,?,0,?,NULL)', `toolbox:${f.hash}`, f.size, f.hash); };
function put(r) { run('INSERT OR REPLACE INTO toolbox VALUES(?,?,?,?,?,?,?,?,?)', r.id, r.type, r.name, r.about || null, JSON.stringify(r.tags || []), JSON.stringify(r.meta || {}), r.page || null, r.deleted ? 1 : 0, r.updated ?? Date.now()); }
function addVersion(id, files, { label, note, who }) { const n = (get('SELECT max(n) n FROM toolbox_versions WHERE item=?', id)?.n || 0) + 1; run('INSERT INTO toolbox_versions VALUES(?,?,?,?,?,?,?,?)', id, n, mark(files), Date.now(), label || null, note || null, who, JSON.stringify(files)); hold(files); return n; }

/** Makes an item, or changes one. What is left out stays as it was. Every change to its files is a new version. */
export async function save(i, who) {
  const old = i.id ? need(i.id) : null; if (old && i.type && i.type !== old.type) fail(`${old.name} is a ${old.type}`);
  const disk = i.path ? fromDisk(i.path) : null; if (disk && (old?.type || i.type) !== 'tool') hoist(disk.files); const alone = disk && !disk.packed && fs.statSync(disk.root).isFile(), type = old?.type || i.type || (disk?.files.some(f => /^skill\.md$/i.test(f.path)) ? 'skill' : disk ? 'tool' : fail('Say whether it is a skill or a tool'));
  let files = disk ? disk.files : old ? pick(old).files : []; if (alone && type === 'skill') { if (!/\.md$/i.test(files[0].path)) fail('A skill is a folder with a SKILL.md, or one Markdown page'); files[0].path = 'SKILL.md'; }
  const change = (p, text) => { const at = files.find(f => f.path.toLowerCase() === p.toLowerCase()), was = at && (at.data || (fs.existsSync(blobPath(at.hash)) ? fs.readFileSync(blobPath(at.hash)) : null)); if (text.includes(HIDDEN) && was && !was.includes(HIDDEN)) fail(`Part of ${p} is shown as ${HIDDEN}, so saving this text would lose it. Change the file in its folder, then save the folder`); files = [...files.filter(f => f !== at), { path: at?.path || p, data: Buffer.from(text) }]; };
  for (const f of i.files || []) change(tidy(f.path), f.text); if (i.remove) for (const p of i.remove) { const q = tidy(p).toLowerCase(); if (!files.some(f => f.path.toLowerCase() === q)) fail(`It has no file "${p}"`, 404); files = files.filter(f => f.path.toLowerCase() !== q); }
  if (i.text != null) change(pageOf(type, files)?.path || (type === 'skill' ? 'SKILL.md' : 'README.md'), i.text);
  const page = pageOf(type, files), bytes = f => f.data || (fs.existsSync(blobPath(f.hash)) ? fs.readFileSync(blobPath(f.hash)) : fail(`The stored copy of ${f.path} is missing`)); let text = page ? bytes(page).toString('utf8') : '', top = page ? heading(text) : {};
  const folder = disk && !alone ? path.basename(disk.root).replace(disk.packed ? /\.\w+$/ : /$^/, '') : null, name = (i.name ?? old?.name ?? top.name ?? folder ?? (alone ? path.parse(disk.root).name : '')).trim(); if (!name) fail('Give it a name');
  if (type === 'skill') {
    if (!page) fail('A skill needs a SKILL.md, or its instructions as text'); const about = top.description || i.about || old?.about; if (!about) fail('A skill needs a description that says when to use it. Give it as about');
    if (!top.name || !top.description) { const rest = text.replace(/^\uFEFF?---\r?\n([\s\S]*?\r?\n)?---(?:\r?\n|$)/, ''), own = text.length === rest.length ? '' : text.slice(text.indexOf('\n') + 1).split(/\r?\n---/)[0]; text = `---\n${top.name ? '' : `name: ${slug(name)}\n`}${top.description ? '' : `description: ${JSON.stringify(about)}\n`}${own ? `${own}\n` : ''}---\n\n${rest.trimStart()}`; page.data = Buffer.from(text); top = heading(text); }
  }
  const id = old?.id || `${type}/${slug(type === 'skill' && !i.name ? top.name : name) || fail('That name has no letters or numbers in it')}`, there = old || row(get('SELECT * FROM toolbox WHERE id=?', id)); if (!old && there && !there.deleted) fail(`${id} is already here. To change it, give its id`, 409);
  const kept = there?.meta || {}, meta = { run: i.run ?? kept.run, needs: i.needs ?? kept.needs, url: i.url ?? kept.url, license: i.license ?? kept.license ?? top.license, source: disk ? slash(disk.root) : kept.source }; for (const k of Object.keys(meta)) if (!meta[k]) delete meta[k]; if (!files.length && !meta.url && !meta.run) fail('Give the tool files, a web address or the way to run it');
  if (files.length > MOST || files.reduce((n, f) => n + (f.data?.length ?? f.size), 0) > HEAVIEST) fail(`That is more than ${MOST} files or 100 MB`);
  // Everything is looked at before anything is stored, so a key never reaches the store.
  for (const f of files) if (f.data) { const s = secretsIn(f.data.toString('latin1')); if (s.length) fail(`${f.path} looks like it contains ${s[0]}, so nothing was stored. Take it out of the file first`, 422); } for (const s of [i.run, i.about, i.needs, i.url]) if (s && secretsIn(s).length) fail('That looks like it contains a key, so nothing was stored', 422);
  files = byName(files.map(f => f.data ? { path: f.path, hash: putBuffer(f.data), size: f.data.length } : f)); const before = there && pick(there), isNew = !there || there.deleted, moved = files.length ? !before?.n || before.hash !== mark(files) : !!before?.n; let n = before?.n ?? null;
  const next = { id, type, name, about: type === 'skill' ? top.description : i.about ?? there?.about ?? '', tags: i.tags ? [...new Set(i.tags.map(t => t.trim().toLowerCase()).filter(Boolean))].sort() : there?.tags || [], meta, page: page ? redact(text).slice(0, 200000) : null, deleted: 0 };
  tx(() => { if (moved) n = addVersion(id, files, { label: i.label, note: i.note, who }); put(next); }); event(who, 'toolbox', `${isNew ? 'Added' : 'Changed'} the ${type} ${name}${moved && !isNew ? `, version ${n}` : ''}`); return { id, type, name, version: n, isNew: !!isNew, newVersion: moved, files: files.length, ...(disk?.left.length ? { leftOut: disk.left } : {}) };
}
/** Goes back to an earlier version by making it the newest, or brings back a deleted item. */
export async function restore(ref, n, who) {
  const r = need(ref, { gone: true }), now = pick(r), v = pick(r, n); if (!r.deleted && (n == null || now.hash === v.hash)) fail(`${r.name} is already like that`); let made = now.n; const p = pageOf(r.type, v.files), text = p ? await textOf(p) : '';
  tx(() => { if (v.hash !== now.hash) made = addVersion(r.id, v.files, { label: `Back to version ${v.n}`, who }); put({ ...r, about: r.type === 'skill' && p ? heading(text).description || r.about : r.about, page: p ? redact(text).slice(0, 200000) : null, deleted: 0, updated: Date.now() }); }); event(who, 'toolbox', r.deleted ? `Brought back the ${r.type} ${r.name}` : `Took ${r.name} back to version ${v.n}`); return { id: r.id, version: made };
}
export function remove(ref, who) { const r = need(ref); put({ ...r, deleted: 1, updated: Date.now() }); event(who, 'toolbox', `Deleted the ${r.type} ${r.name}`); return { deleted: r.id }; }

/** Puts an item to work: in a game, or a skill in every project. A file already there is replaced only when it is an untouched copy of a stored version. */
export async function use(ref, { project: pid, folder, everywhere, version } = {}, who) {
  const r = need(ref), v = pick(r, version), own = r.id.split('/')[1]; if (!v.files.length) fail(`${r.name} has no files. ${[r.meta.url && `Get it from ${r.meta.url}`, r.meta.run && `Run it with: ${r.meta.run}`].filter(Boolean).join('. ')}`); if (!!pid === !!everywhere) fail('Give a game, or everywhere for a skill in every project');
  let root, dir; if (everywhere) { if (r.type !== 'skill') fail('Only a skill can go in every project. Choose a game for a tool'); if (folder) fail('A folder is for a game'); root = os.homedir(); dir = path.join(root, '.claude', 'skills', own); } else { const p = project(pid) || fail(`No project "${pid}"`, 404); if (p.downloaded) fail(`${p.name} is a pack of downloaded assets, not a game`); root = p.root; if (!fs.existsSync(root)) fail('The game folder is not on this computer', 404); dir = inside(root, folder || (r.type === 'skill' ? `.claude/skills/${own}` : `tools/${own}`)) || fail('That folder is outside the game'); }
  const known = new Map(); for (const x of versions(r.id)) for (const f of x.files) (known.get(f.path) || known.set(f.path, new Set()).get(f.path)).add(f.hash); const same = [], plan = [], changed = [];
  // A link on the way could lead out of the game, so the real place is what counts.
  let up = dir; while (!fs.existsSync(up)) up = path.dirname(up); const real = fs.realpathSync(up), base = fs.realpathSync(root); if (!everywhere && real !== base && !real.startsWith(base + path.sep)) fail('That folder leads out of the game');
  for (const f of v.files) { const to = inside(dir, f.path) || fail('A file would land outside the folder'), s = fs.lstatSync(to, { throwIfNoEntry: false }); if (!s) { plan.push({ f, to }); continue; } const h = s.isFile() ? await hashFile(to) : null; if (h === f.hash) same.push(f.path); else if (h && known.get(f.path).has(h)) plan.push({ f, to, over: true }); else changed.push(f.path); }
  if (changed.length) fail(`${changed.slice(0, 8).join(', ')} in ${slash(dir)} ${changed.length === 1 ? 'is' : 'are'} already there and different from every stored version, so nothing was copied. Save that folder to the toolbox first, or choose another folder`, 409); for (const x of plan) x.from = await ensure(x.f.hash) || fail(`The stored copy of ${x.f.path} is missing`);
  for (const x of plan) { fs.mkdirSync(path.dirname(x.to), { recursive: true }); if (x.over) { const t = `${x.to}.lexicon.tmp`; fs.copyFileSync(x.from, t); fs.renameSync(t, x.to); } else fs.copyFileSync(x.from, x.to, fs.constants.COPYFILE_EXCL); }
  event(who, 'toolbox', `Put the ${r.type} ${r.name} in ${everywhere ? 'every project' : project(pid).name}`); return { id: r.id, version: v.n, folder: slash(dir), copied: plan.map(x => x.f.path), alreadyThere: same, run: r.meta.run, needs: r.meta.needs, next: r.type === 'skill' ? 'Start a new agent session there to use it' : undefined };
}

/** Skills on this computer: in the home folder and in each game. Says which the toolbox has. */
export async function found() {
  const places = [], add = (dir, where) => places.push({ dir, where }); for (const d of ['.claude', '.agents', '.codex']) add(path.join(os.homedir(), d, 'skills'), 'Every project'); for (const p of config().projects) if (p.root) for (const d of ['.claude', '.agents']) add(path.join(p.root, d, 'skills'), p.name); const out = new Map(), have = new Map(all("SELECT * FROM toolbox WHERE type='skill' AND deleted=0").map(row).map(r => [r.id, versions(r.id).map(v => v.hash)]));
  for (const { dir, where } of places) { let l; try { l = fs.readdirSync(dir); } catch { continue; } for (const n of l) { const root = path.join(dir, n); if (!fs.existsSync(path.join(root, 'SKILL.md'))) continue; try { const { files } = fromDisk(root), top = heading(files.find(f => /^skill\.md$/i.test(f.path)).data.toString('utf8')), id = `skill/${slug(top.name || n)}`, h = mark(files.map(f => ({ path: f.path, hash: sha(f.data) }))), k = `${id}:${h}`, at = have.get(id); if (out.has(k)) { const o = out.get(k); if (!o.where.includes(where)) o.where.push(where); continue; } out.set(k, { id, name: top.name || n, about: top.description || '', path: slash(root), where: [where], files: files.length, size: files.reduce((s, f) => s + f.data.length, 0), state: !at ? 'new' : at[0] === h ? 'stored' : at.includes(h) ? 'older' : 'changed' }); } catch (e) { out.set(root, { id: null, name: n, about: '', path: slash(root), where: [where], state: 'unreadable', problem: e.message }); } } }
  return { items: [...out.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

/** One download with all its files, in a folder of its own, the way Claude takes a skill. */
export async function pack(ref, n) { const r = need(ref), v = pick(r, n), own = r.id.split('/')[1], files = []; if (!v.files.length) fail(`${r.name} has no files to download`); for (const f of v.files) files.push({ name: `${own}/${f.path}`, file: await ensure(f.hash) || fail(`${f.path} has not been sent to this Lexicon`, 404) }); return { name: `${own}-v${v.n}.zip`, files }; }
/** Stored files of every version, for the store's checks and for sending. */
export const stored = () => all('SELECT * FROM toolbox_versions').flatMap(v => JSON.parse(v.files).map(f => ({ asset: v.item, version: v.n, file: f.path, hash: f.hash })));
/** The records, to go to a backup or a hosted copy. Folders of this computer stay behind. */
export const outgoing = () => ({ items: all('SELECT * FROM toolbox').map(r => { const m = JSON.parse(r.meta || '{}'); delete m.source; return { ...r, meta: JSON.stringify(m) }; }), versions: all('SELECT * FROM toolbox_versions') });
const COLS = ['id', 'type', 'name', 'about', 'tags', 'meta', 'page', 'deleted', 'updated'], VCOLS = ['item', 'n', 'hash', 'date', 'label', 'note', 'author', 'files'];
/** Takes records in. `whole` replaces what is here, as a push does; otherwise only what is missing is added. */
export function incoming(o, whole) { let n = 0; tx(() => { if (whole) { run('DELETE FROM toolbox'); run('DELETE FROM toolbox_versions'); } for (const r of o.items || []) { if (get('SELECT 1 x FROM toolbox WHERE id=?', r.id)) continue; run(`INSERT INTO toolbox VALUES(${COLS.map(() => '?')})`, ...COLS.map(c => r[c] ?? null)); for (const v of (o.versions || []).filter(v => v.item === r.id)) { run(`INSERT OR IGNORE INTO toolbox_versions VALUES(${VCOLS.map(() => '?')})`, ...VCOLS.map(c => v[c] ?? null)); hold(JSON.parse(v.files)); } n++; } }); return n; }
