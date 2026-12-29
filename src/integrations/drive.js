import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { DATA, config, slash } from '../core/config.js';
import { cleanEnv } from '../core/secrets.js';

/** A USB stick, a portable SSD, or any other folder, as a place for backups. The drive is known by a mark on it, because its letter can be another one next time. */
const HOME = 'Lexicon Backup', MARK = 'drive.json', fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); }, there = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const markOf = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, HOME, MARK), 'utf8')).id || null; } catch { return null; } };
const tops = () => { if (process.platform === 'win32') return [...'DEFGHIJKLMNOPQRSTUVWXYZABC'].map(l => `${l}:\\`).filter(there); const u = os.userInfo().username, l = process.platform === 'darwin' ? ['/Volumes'] : [`/media/${u}`, `/run/media/${u}`, '/media', '/mnt']; return l.flatMap(d => { try { return fs.readdirSync(d).map(n => path.join(d, n)); } catch { return []; } }).filter(there); };
/** Where the chosen folder is now, or null while the drive is not plugged in. */
export function find(c) { if (!c?.folder) return null; if (markOf(c.folder) === c.id) return c.folder; const rel = c.inside || ''; return tops().map(t => path.join(t, rel)).find(d => markOf(d) === c.id) || null; }
/** iCloud Drive has no sign-in for other apps. It is a folder that macOS, or iCloud for Windows, keeps in step with Apple. */
export const icloud = () => { const h = process.env.LEXICON_ICLOUD_FOLDER || path.join(os.homedir(), ...(process.platform === 'darwin' ? ['Library', 'Mobile Documents', 'com~apple~CloudDocs'] : ['iCloudDrive'])); return there(h) ? h : null; };
export const free = dir => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; };

/** Drives that are plugged in, for choosing one. Portable SSDs call themselves fixed disks on Windows, so there the way they are connected decides. */
export async function plugged() {
  const say = (dir, name) => { try { const s = fs.statfsSync(dir); return { folder: slash(dir), name: name || path.basename(dir) || slash(dir), free: s.bavail * s.bsize, size: s.blocks * s.bsize, backup: !!markOf(dir) }; } catch { return null; } };
  if (process.platform !== 'win32') { const own = fs.statSync('/').dev; return tops().filter(d => { try { return fs.statSync(d).dev !== own; } catch { return false; } }).map(d => say(d)).filter(Boolean); }
  const cmd = "$ErrorActionPreference='SilentlyContinue'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $l=@(Get-Disk | Where-Object { $_.BusType -in 'USB','SD','MMC','1394' } | Get-Partition | Where-Object DriveLetter | ForEach-Object { $v=$_ | Get-Volume; @{ letter=[string]$_.DriveLetter; name=[string]$v.FileSystemLabel } }); ConvertTo-Json -Compress -InputObject $l";
  try { const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 20000, env: cleanEnv() }); return JSON.parse(stdout || '[]').map(v => say(`${v.letter}:\\`, v.name ? `${v.name} (${v.letter}:)` : `${v.letter}:`)).filter(Boolean); } catch { return []; }
}
/** Marks a folder as the place for backups. One that was marked before, on this computer or another, keeps its mark. */
export function choose(folder) {
  const dir = path.resolve(folder); if (!there(dir)) fail(`${slash(dir)} is not there. Is the drive plugged in?`, 404); const low = p => { const r = path.resolve(p); return process.platform === 'linux' ? r : r.toLowerCase(); }, holds = (a, b) => low(b) === low(a) || low(b).startsWith(low(a).replace(/[\\/]$/, '') + path.sep), to = path.join(dir, HOME);
  if (holds(DATA, to)) fail('That is inside the library itself. Choose another drive'); const g = config().projects.find(p => holds(p.root, to)); if (g) fail(`That is inside ${g.name}, so the backup would be read as part of the game. Choose another folder`);
  let id = markOf(dir); if (!id) { id = crypto.randomBytes(12).toString('hex'); try { fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, MARK), JSON.stringify({ what: 'A backup made by Lexicon', id }, null, 2)); } catch (e) { fail(`Nothing can be written there: ${e.code}`); } }
  return { folder: dir, id, inside: path.relative(path.parse(dir).root, dir) || null, same: fs.statSync(dir).dev === fs.statSync(DATA).dev };
}

/** The same few verbs the online drives have. */
export const side = (get, gone = 'The backup drive is not plugged in') => {
  const root = () => { const d = find(get()); if (!d) fail(gone, 409); return path.join(d, HOME); }, full = id => { const r = root(), f = path.resolve(r, id); if (!f.startsWith(r + path.sep)) fail('That is outside the backup'); return f; };
  // older versions of macOS leave .NAME.icloud in place of a file that is only in iCloud for now
  const away = n => n.match(/^\.(.+)\.icloud$/)?.[1];
  return {
    async put(place, name, size, read) {
      const id = [...place, name].join('/'), to = full(id), tmp = `${to}.part`; if (size > free(root())) fail('The drive is full', 507); await fs.promises.mkdir(path.dirname(to), { recursive: true });
      // a drive can be pulled out at any moment, so a file gets its name only once all of it is safely there
      try { const h = await fs.promises.open(tmp, 'w'); try { for (let at = 0; at < size;) { const b = await read(at, Math.min(size, at + 8 * 1048576)); await h.write(b, 0, b.length, at); at += b.length; } await h.sync(); } finally { await h.close(); } await fs.promises.rename(tmp, to); }
      catch (e) { await fs.promises.rm(tmp, { force: true }).catch(() => {}); if (e.code === 'ENOSPC') fail('The drive is full', 507); if (e.code === 'EFBIG') fail('A file is too large for this drive. Drives formatted as FAT32 take files of up to 4 GB; exFAT has no such limit'); if (!find(get())) fail('The drive was unplugged. Plug it in and back up again; it goes on where it was', 409); throw e; } return { id };
    },
    async list(place) { const r = root(), d = path.join(r, ...place); let l; try { l = await fs.promises.readdir(d, { withFileTypes: true }); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } return l.map(x => ({ n: away(x.name) || x.name, d: x.isDirectory() })).filter(x => !x.n.endsWith('.part')).map(x => ({ id: [...place, x.n].join('/'), name: x.n, folder: x.d })); },
    async get(id) { const f = full(id); try { return await fs.promises.readFile(f); } catch (e) { if (e.code === 'ENOENT' && fs.existsSync(path.join(path.dirname(f), `.${path.basename(f)}.icloud`))) fail('Part of the backup is only in iCloud. In Finder, choose Download Now on the Lexicon Backup folder, then try again', 409); throw e; } },
  };
};
