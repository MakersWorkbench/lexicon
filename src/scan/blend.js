import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { all, get, run } from '../core/db.js';
import { config, ROOT } from '../core/config.js';
import { cleanEnv } from '../core/secrets.js';
import { blobPath, has, putFile, hashFile } from '../core/store.js';

/** The Blender named in config.json, or the newest one found where Blender usually installs itself. */
let found; export function findBlender() {
  const own = config().blender; if (own) return fs.existsSync(own) ? own : null; if (found !== undefined) return found;
  const ls = (d, f) => { try { return fs.readdirSync(d).filter(x => /blender/i.test(x)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })).map(x => path.join(d, x, f)); } catch { return []; } };
  const l = process.platform === 'win32' ? ls(path.join(process.env.ProgramFiles || 'C:/Program Files', 'Blender Foundation'), 'blender.exe') : process.platform === 'darwin' ? ls('/Applications', 'Contents/MacOS/Blender') : [...(process.env.PATH || '').split(':').map(d => path.join(d, 'blender')), '/snap/bin/blender', ...ls('/opt', 'blender')];
  return found = l.find(f => fs.existsSync(f)) || null;
}
/** Opens a copy of a .blend in the background, with its scripts switched off, and keeps a description and a GLB preview of it. */
async function inspect(hash, original) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-')), j = path.join(tmp, 'info.json'), g = path.join(tmp, 'preview.glb');
  try {
    // opened from its own folder when unchanged, so textures beside it are found; Blender never writes to it
    const src = original && fs.existsSync(original) && await hashFile(original) === hash ? original : blobPath(hash);
    const code = await new Promise((ok, no) => { const c = spawn(findBlender(), ['-b', '--factory-startup', '--disable-autoexec', src, '-P', path.join(ROOT, 'src', 'scan', 'blend_inspect.py'), '--', j, g], { stdio: 'ignore', windowsHide: true, env: cleanEnv() }), t = setTimeout(() => c.kill(), 240000); c.on('error', no); c.on('exit', x => { clearTimeout(t); ok(x); }); });
    if (!fs.existsSync(j)) throw new Error(`Blender stopped before it could read the file (code ${code})`);
    const info = JSON.parse(fs.readFileSync(j, 'utf8')); let prev = null; if (fs.existsSync(g)) { prev = await hashFile(g); await putFile(g, prev); }
    run('INSERT OR REPLACE INTO blends VALUES(?,?,?,?)', hash, JSON.stringify(info), prev, info.exportError || null);
  } catch (e) { run('INSERT OR REPLACE INTO blends VALUES(?,?,?,?)', hash, null, null, e.message); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
export const pendingBlends = () => all("SELECT a.id,a.hash,a.path,a.project,a.size FROM assets a LEFT JOIN blends b ON b.hash=a.hash WHERE a.kind='blend' AND b.hash IS NULL GROUP BY a.hash ORDER BY a.size").filter(b => has(b.hash));
export async function inspectBlends({ say = () => {}, lanes = 3, only } = {}) {
  if (!findBlender()) { say('Blender was not found; set "blender" in config.json'); return 0; }
  const l = pendingBlends().filter(b => !only || only.includes(b.id)); let i = 0;
  await Promise.all(Array.from({ length: lanes }, async () => { while (i < l.length) { const b = l[i++], p = config().projects.find(x => x.id === b.project); await inspect(b.hash, p && path.join(p.root, b.path)); const r = get('SELECT error FROM blends WHERE hash=?', b.hash); say(`${b.path}${r.error ? `: ${r.error}` : ''}`); } })); return l.length;
}
export const inspectVersion = hash => get('SELECT 1 x FROM blends WHERE hash=?', hash) ? null : inspect(hash);
