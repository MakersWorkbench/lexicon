import path from 'node:path';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { all, get, run, tx, event } from './db.js';
import { inside, project } from './config.js';
import { blobPath, ensure, has, hashFile, putBuffer, putFile, sha } from './store.js';
const exec = promisify(execFile);

/** A version is every file an asset needs: the model and the textures beside it, each by hash. */
export const stamp = files => files.length === 1 ? files[0].hash : sha(files.map(f => `${f.path}:${f.hash}`).sort().join('\n'));

/** Files versions that are not on record yet. Older ones found together on the first visit are numbered by date; after that numbers only grow, so "v3" always means the same thing. */
export function record(asset, list) {
  const known = new Set(all('SELECT hash FROM versions WHERE asset=?', asset).map(v => v.hash)); let n = get('SELECT max(n) n FROM versions WHERE asset=?', asset)?.n || 0, added = 0;
  for (const v of [...list].sort((a, b) => a.date - b.date)) {
    if (known.has(v.hash)) continue; known.add(v.hash);
    run('INSERT INTO versions(asset,n,hash,size,date,source,label,note,files,stats,author) VALUES(?,?,?,?,?,?,?,?,?,?,?)', asset, ++n, v.hash, v.files.reduce((s, f) => s + f.size, 0), Math.round(v.date), v.source, v.label || null, v.note || null, JSON.stringify(v.files), v.stats ? JSON.stringify(v.stats) : null, v.author || null); added++;
  }
  return added;
}

/** What git remembers about a project: when each path was first and last committed, and every blob it ever had. */
export async function gitHistory(root) {
  const repos = [root, ...fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(root, d.name))].filter(d => { try { return fs.statSync(path.join(d, '.git')).isDirectory(); } catch { return false; } });
  const out = new Map();
  for (const repo of repos) {
    let text; try { text = (await exec('git', ['-C', repo, '-c', 'core.quotepath=off', 'log', '--raw', '--no-abbrev', '--no-renames', '--format=%x01%H%x02%aI%x02%an%x02%s'], { maxBuffer: 1 << 28, windowsHide: true })).stdout; } catch { continue; }
    const pre = path.relative(root, repo).replaceAll('\\', '/'); let c;
    for (const l of text.split('\n')) {
      if (l[0] === '\x01') { const [h, d, a, s] = l.slice(1).split('\x02'); c = { commit: h, date: Date.parse(d), author: a, subject: s }; }
      else if (l[0] === ':') { const [m, f] = l.split('\t'), rel = pre ? `${pre}/${f}` : f, e = out.get(rel) || out.set(rel, { repo, revs: [] }).get(rel); e.revs.push({ ...c, blob: m.split(' ')[3] }); }
    }
  }
  return out; // revs run newest first
}
async function gitBlob(repo, id) {
  const key = `git:${id}`, hit = get('SELECT hash,size FROM filecache WHERE path=?', key); if (hit && has(hit.hash)) return hit;
  const { stdout } = await exec('git', ['-C', repo, 'cat-file', 'blob', id], { encoding: 'buffer', maxBuffer: 1 << 30, windowsHide: true });
  if (stdout.length < 200 && stdout.toString('utf8').startsWith('version https://git-lfs')) return null;
  const hash = putBuffer(stdout); run('INSERT OR REPLACE INTO filecache VALUES(?,?,?,?,NULL)', key, stdout.length, 0, hash); return { hash, size: stdout.length };
}
/** Past versions of an asset from git, given its main file and the files it depends on now. */
export async function fromGit(git, files) {
  const main = git.get(files[0].path); if (!main) return [];
  const moments = new Map(); for (const f of files) for (const r of git.get(f.path)?.revs || []) moments.set(r.commit, r);
  const out = [];
  for (const m of [...moments.values()].sort((a, b) => b.date - a.date).slice(0, 60)) {
    const set = [];
    for (const f of files) { const g = git.get(f.path), r = g?.revs.find(x => x.date <= m.date); if (!r || /^0+$/.test(r.blob)) { if (f === files[0]) { set.length = 0; break; } continue; } const b = await gitBlob(g.repo, r.blob); if (!b) continue; set.push({ ...f, hash: b.hash, size: b.size }); }
    if (set.length) out.push({ hash: stamp(set), files: set, date: m.date, source: 'git', label: m.commit.slice(0, 8), note: m.subject, author: m.author });
  }
  return out;
}

export const list = asset => all('SELECT * FROM versions WHERE asset=? ORDER BY n DESC', asset).map(v => ({ ...v, files: JSON.parse(v.files), stats: v.stats ? JSON.parse(v.stats) : null }));
export const pick = (asset, n) => { const l = list(asset), v = l.find(x => x.n === +n); if (!v) throw new Error(`${asset} has no version ${n}. It has ${l.length ? l.map(x => x.n).reverse().join(', ') : 'none'}.`); return v; };

/** Puts an old version's files back in the game folder. What is there now is stored first, so this can always be undone. `keep` names files to leave as they are, and `also` files to store first that the old version may not have. */
export async function restore(asset, n, who, { keep = new Set(), also = [] } = {}) {
  const v = pick(asset, n), pid = asset.split(':')[0], p = project(pid); if (!p?.root || !fs.existsSync(p.root)) throw new Error('The game folder is not on this computer');
  const now = [], back = v.files.filter(f => !keep.has(f.path) || !fs.existsSync(inside(p.root, f.path) || '')), all = [...also, ...back.filter(f => !also.some(a => a.path === f.path))];
  for (const f of all) { const to = inside(p.root, f.path); if (!to) throw new Error('That path is outside the project'); if (back.includes(f) || back.some(b => b.path === f.path) ? !await ensure(back.find(b => b.path === f.path).hash) : false) throw new Error(`The stored copy of ${f.path} is missing`); if (fs.existsSync(to)) { const h = await hashFile(to); await putFile(to, h); now.push({ ...f, hash: h, size: fs.statSync(to).size }); } }
  if (now.length) tx(() => record(asset, [{ hash: stamp(now), files: now, date: Date.now(), source: 'saved', label: 'Before restoring', note: `Saved automatically before going back to version ${n}` }]));
  for (const f of back) { const to = inside(p.root, f.path), tmp = `${to}.lexicon.tmp`; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(blobPath(f.hash), tmp); fs.renameSync(tmp, to); }
  event(who, 'restore', `Restored ${asset} to version ${n}`, [asset]);
  return { asset, restored: n, files: back.map(f => f.path), ...(back.length < v.files.length ? { left: v.files.filter(f => !back.includes(f)).map(f => f.path) } : {}), undo: now.length ? get('SELECT n FROM versions WHERE asset=? AND hash=?', asset, stamp(now))?.n : null };
}
