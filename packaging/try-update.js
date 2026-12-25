// Presses Update now in an installed app, with made-up newer versions: one that works and one that does not start.
// It leaves the app changed, so it is for a test computer. Run: node packaging/try-update.js APP_FOLDER DIST_FOLDER
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const [dir, dist] = process.argv.slice(2).map(f => path.resolve(f)), WIN = process.platform === 'win32', MAC = process.platform === 'darwin', inner = MAC ? 'Contents/Resources' : '', top = MAC ? 'Lexicon.app' : 'Lexicon', node = path.join(dir, inner, 'node', WIN ? 'node.exe' : 'bin/node');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-try-')), { target } = JSON.parse(fs.readFileSync(path.join(dir, inner, 'app/app.json'), 'utf8')), name = `lexicon-${target}.${WIN ? 'zip' : 'tar.gz'}`, tar = WIN ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', wait = ms => new Promise(r => setTimeout(r, ms));
const PORT = 4790, api = (at, body) => fetch(`http://localhost:${PORT}/api/v1${at}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json(), () => null);
const need = (ok, what) => { if (!ok) throw new Error(what); console.log(`ok: ${what}`); };
let offered; const feed = http.createServer((q, r) => r.end(JSON.stringify({ tag_name: `v${offered}`, body: 'A test' }))); await new Promise(r => feed.listen(0, '127.0.0.1', r));

/** A release holding the built app under another version number. */
function make(version, broken) {
  const work = path.join(tmp, version), out = path.join(tmp, `release-${version}`); fs.mkdirSync(work); fs.mkdirSync(out); execFileSync(tar, ['-xf', path.join(dist, name), '-C', work]);
  for (const f of ['app.json', 'package.json']) { const at = path.join(work, top, inner, 'app', f); fs.writeFileSync(at, JSON.stringify({ ...JSON.parse(fs.readFileSync(at, 'utf8')), version })); }
  if (broken) fs.writeFileSync(path.join(work, top, inner, 'app/src/app.js'), 'process.exit(3);\n');
  execFileSync(tar, [WIN ? '-acf' : '-czf', path.join(out, name), top], { cwd: work }); fs.writeFileSync(path.join(out, 'SHA256SUMS'), `${crypto.createHash('sha256').update(fs.readFileSync(path.join(out, name))).digest('hex')}  ${name}\n`);
}
function offer(version) { fs.rmSync(path.join(tmp, 'release'), { recursive: true, force: true }); fs.renameSync(path.join(tmp, `release-${version}`), path.join(tmp, 'release')); offered = version; }
async function update() {
  const u = await api('/ops/update_check', {}); need(u.available && u.install, `${offered} is offered`); const s = await api('/ops/update_install', {}); need(!s.error, `the update starts ${s.error || ''}`);
  for (let i = 0; i < 240; i++) { await wait(500); const n = await api('/ops/update_check', { remembered: true }); if (n?.installing?.problem) throw new Error(n.installing.problem); if (n && n.started !== u.started) return { ...n.result, now: (await api('/')).version }; } throw new Error('Lexicon did not come back');
}
let code = 0;
try {
  // Packing holds this script up for long enough that Lexicon closes an idle connection, so both are packed before it opens.
  make('99.0.0'); make('99.0.1', true); offer('99.0.0'); spawn(node, [path.join(dir, inner, 'app/src/app.js'), '--no-window'], { cwd: dir, detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, PORT, LEXICON_HOME: path.join(tmp, 'home'), LEXICON_FROM: path.join(tmp, 'release'), LEXICON_UPDATES_URL: `http://127.0.0.1:${feed.address().port}/` } }).unref();
  for (let i = 0; i < 60 && !await api('/'); i++) await wait(500);
  const good = await update(); need(good.ok && good.now === '99.0.0', `updated, and ${good.now} is open`);
  offer('99.0.1'); const bad = await update(); need(!bad.ok && bad.now === '99.0.0', `a version that does not start is taken back: ${bad.problem}`);
  for (let i = 0; i < 40 && fs.existsSync(`${dir}.update`); i++) await wait(1000); need(!fs.existsSync(`${dir}.update`), 'nothing is left beside the app');
} catch (e) { console.error(`FAILED: ${e.message}`); code = 1; }
try { if (WIN) execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:LEXICON_NODE } | Stop-Process -Force'], { env: { ...process.env, LEXICON_NODE: node } }); else execFileSync('pkill', ['-f', node]); } catch { /* already closed */ }
process.exit(code);
