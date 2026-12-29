import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { APP, DATA, HOME, HOSTED, ROOT, VERSION, config } from './config.js';
import { event, getState, setState } from './db.js';
import { cleanEnv } from './secrets.js';

/** Asks GitHub which release is newest. Nothing about this computer or library is sent, and nothing is installed until you choose Update now. */
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), REPO = String(PKG.repository?.url || PKG.repository || '').match(/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?$/)?.[1];
const FEED = process.env.LEXICON_UPDATES_URL || (REPO && `https://api.github.com/repos/${REPO}/releases/latest`), DAY = 864e5;
export const automatic = () => !/^(off|0|false|no)$/i.test(process.env.LEXICON_UPDATES || '') && config().updates !== false;
/** Whether version a comes after b. A pre-release such as 1.2.0-beta comes before 1.2.0. */
export function newer(a, b) { const p = v => { const m = String(v).trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?(-[\w.-]+)?/); return m && [+m[1], +m[2], +(m[3] || 0), m[4] ? 0 : 1]; }, x = p(a), y = p(b); if (!x || !y) return false; for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
/** What the versions after SINCE brought, newest first, from the changelog that comes with Lexicon. Without SINCE, or when nothing is newer, only this version. */
export function changes(since) {
  let t = ''; try { t = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'); } catch { /* shown without it */ } const all = t.split(/^## /m).slice(1).map(s => ({ version: s.split(/\r?\n/, 1)[0].trim(), text: s.replace(/^.*\r?\n/, '').trim() })).filter(r => !newer(r.version, VERSION));
  const l = since ? all.filter(r => newer(r.version, since)) : []; return { version: VERSION, releases: l.length ? l : all.filter(r => r.version === VERSION) };
}
const steps = () => HOSTED ? ['Redeploy this Lexicon from the new release. The library on its volume is kept.'] : APP ? ['Open Lexicon and choose Update now', `Or close Lexicon and run the install command from https://github.com/${REPO}#install again. Your library is kept`] : fs.existsSync(path.join(ROOT, '.git')) ? ['Close Lexicon', 'git pull', 'npm install', 'Open Lexicon again'] : ['Close Lexicon', 'Download the new release and copy it over this folder. Keep your config.json, adapters and data', 'npm install', 'Open Lexicon again'];
export function status() { const s = getState('updates') || {}, available = newer(s.latest, VERSION); return { current: VERSION, latest: s.latest || null, available, checked: s.checked || null, automatic: automatic(), install: !!app, started: STARTED, ...(work ? { installing: work } : {}), ...(getState('updated') ? { result: getState('updated') } : {}), ...(s.error ? { problem: s.error } : {}), ...(s.note ? { note: s.note } : {}), ...(available ? { released: s.released, url: s.url, changes: s.changes, steps: steps() } : {}) }; }

// ---- installing: everything is fetched, checked and unpacked while Lexicon is open. It closes only for the swap, which swap.js does.
const STARTED = Date.now(), WIN = process.platform === 'win32', MAC = process.platform === 'darwin', RESULT = path.join(DATA, 'updated.json');
/** The folder the app is in, and the folder beside it where an update is made ready. */
const place = () => { const dir = MAC ? path.resolve(ROOT, '..', '..', '..') : path.dirname(ROOT); return { dir, inner: MAC ? path.join('Contents', 'Resources') : '', stage: `${dir}.update` }; };
let app = null, work = null;
/** The window app can close and open itself again, so only it offers to install. Told by app.js: { port, args }. */
export const installable = a => { app = APP ? a : null; };
const fail = (m, status = 409) => { throw Object.assign(new Error(m), { status }); };
const wipe = async stage => { if (!fs.existsSync(stage)) return; if (!fs.existsSync(path.join(stage, 'lexicon-update'))) fail(`${stage} holds something else, so the update cannot be made ready there.`); for (const f of fs.readdirSync(stage)) if (f !== 'lexicon-update') await fs.promises.rm(path.join(stage, f), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); await fs.promises.rm(stage, { recursive: true, force: true }); };
/** Other programs that run this app's Node, such as an agent's MCP server. They would lose Lexicon halfway through. */
async function others() {
  const run = promisify(execFile), o = { windowsHide: true, timeout: 20000, env: cleanEnv({ LEXICON_NODE: process.execPath }) };
  const { stdout } = WIN ? await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:LEXICON_NODE } | ForEach-Object { $_.Id }; exit 0'], o) : await run('ps', ['-axo', 'pid=,args='], { ...o, maxBuffer: 1e8 });
  return stdout.split('\n').map(l => l.trim()).filter(l => l && (WIN || l.replace(/^\d+\s+/, '').startsWith(`${process.execPath} `))).map(l => parseInt(l)).filter(n => n && n !== process.pid).length;
}
async function alone() { if (await others()) fail('Another program is using Lexicon, most likely an agent such as Claude. Close it, wait a moment and try again.'); }
/** One file of the release, written to disk as it arrives. Returns its checksum. */
async function fetchTo(from, name, to, step) {
  const hash = crypto.createHash('sha256'), out = fs.createWriteStream(to), stop = new AbortController(); let t; const awake = () => { clearTimeout(t); t = setTimeout(() => stop.abort(new Error('The download stopped. Check your connection and try again.')), 60000); };
  try {
    awake(); let source, size = 0; if (/^https?:/.test(from)) { const r = await fetch(`${from}/${name}`, { headers: { 'user-agent': 'Lexicon' }, signal: stop.signal }); if (!r.ok) throw new Error(`${name} could not be downloaded: the server answered ${r.status}`); source = r.body; size = +r.headers.get('content-length'); } else { source = fs.createReadStream(path.join(from, name)); size = fs.statSync(path.join(from, name)).size; }
    let done = 0; for await (const c of source) { awake(); hash.update(c); done += c.length; if (size) step?.(done / size); if (!out.write(c)) await new Promise((ok, no) => { out.once('drain', ok); out.once('error', no); }); }
    await new Promise((ok, no) => { out.once('error', no); out.end(ok); }); return hash.digest('hex');
  } catch (e) { out.destroy(); throw e.message === 'fetch failed' ? new Error('The download could not be reached. Check your connection and try again.') : e; } finally { clearTimeout(t); }
}
async function prepare(version) {
  const { dir, inner, stage } = place(), { target } = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')), name = `lexicon-${target}.${WIN ? 'zip' : 'tar.gz'}`, from = process.env.LEXICON_FROM || `https://github.com/${REPO}/releases/download/v${version}`, at = f => path.join(stage, f);
  await wipe(stage); fs.mkdirSync(at('new'), { recursive: true }); fs.writeFileSync(at('lexicon-update'), 'Lexicon makes updates ready here and removes this folder afterwards.\n');
  work = { version, stage: 'download', done: 0 }; await fetchTo(from, 'SHA256SUMS', at('SHA256SUMS')); const want = fs.readFileSync(at('SHA256SUMS'), 'utf8').split('\n').map(l => l.trim().split(/\s+/)).find(l => l[1] === name)?.[0];
  if (!want || await fetchTo(from, name, at(name), done => { work.done = done; }) !== want) throw new Error('The download is damaged. Nothing was changed. Try again.');
  work = { version, stage: 'unpack' }; await promisify(execFile)(WIN ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', ['-xf', at(name), '-C', at('new')], { windowsHide: true, env: cleanEnv() });
  const next = at(path.join('new', MAC ? 'Lexicon.app' : 'Lexicon')), got = JSON.parse(fs.readFileSync(path.join(next, inner, 'app', 'app.json'), 'utf8')).version; if (got !== version) throw new Error(`The download holds Lexicon ${got}, not ${version}. Nothing was changed.`);
  const node = at(path.basename(process.execPath)); await fs.promises.copyFile(process.execPath, node); fs.chmodSync(node, 0o755); fs.copyFileSync(path.join(import.meta.dirname, 'swap.js'), at('swap.mjs'));
  fs.writeFileSync(at('job.json'), JSON.stringify({ pid: process.pid, app: dir, next, old: at('old'), version, node: process.execPath, args: app.args, port: app.port, home: HOME, result: RESULT, tries: 40 }));
  await alone(); work = { version, stage: 'restart' };
  const c = spawn(node, [at('swap.mjs'), at('job.json')], { cwd: os.tmpdir(), detached: true, stdio: 'ignore', windowsHide: true }); await new Promise((ok, no) => { c.once('spawn', ok); c.once('error', no); }); c.unref();
  // long enough for the window to hear about it
  setTimeout(() => process.exit(0), 1500);
}
export async function install() {
  const s = status(); if (!app) fail(APP ? 'Open Lexicon and choose Update now there.' : `This copy of Lexicon cannot update itself. ${steps().join('. ')}.`); if (!s.available) fail('You have the newest version'); if (work && !work.problem) return s;
  work = { version: s.latest, stage: 'check' }; try { await alone(); } catch (e) { work = null; throw e; }
  prepare(s.latest).catch(e => { work = { version: s.latest, problem: e.message }; wipe(place().stage).catch(() => {}); }); return status();
}
/** After a restart: notes how the update went, and clears what it left behind. */
function settle() {
  if (!APP) return; if (fs.existsSync(RESULT)) { try { const r = JSON.parse(fs.readFileSync(RESULT, 'utf8')); setState('updated', r); event('Lexicon', 'update', r.ok ? `Lexicon was updated to ${r.version}` : `Lexicon was not updated. ${r.problem}`); } catch { /* half written */ } fs.rmSync(RESULT, { force: true }); }
  let n = 0; const t = setInterval(() => { if (work) return clearInterval(t); wipe(place().stage).then(() => clearInterval(t), () => { if (++n > 5) clearInterval(t); }); }, 15000); t.unref();
}
let running;
export function check() {
  return running ??= (async () => {
    const old = getState('updates') || {}, now = Date.now(); if (!FEED) throw Object.assign(new Error('package.json names no GitHub repository to check'), { status: 409 });
    try {
      const r = await fetch(FEED, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Lexicon' }, signal: AbortSignal.timeout(10000) });
      if (r.status === 404) setState('updates', { checked: now, note: 'No release has been published yet' });
      else {
        if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub is limiting requests from this network. Try again in an hour.' : `GitHub answered ${r.status}`);
        const j = await r.json(), latest = String(j.tag_name || '').replace(/^v/, ''); if (!/^\d+\.\d+/.test(latest)) throw new Error('The newest release has no version number');
        setState('updates', { checked: now, latest, released: Date.parse(j.published_at) || null, url: /^https:\/\//.test(j.html_url) ? j.html_url : null, changes: String(j.body || '').slice(0, 8000) }); if (newer(latest, VERSION) && old.latest !== latest) event('Lexicon', 'update', `Lexicon ${latest} is available`);
      }
    } catch (e) { setState('updates', { ...old, checked: now, error: /fetch failed|timeout|aborted/i.test(e.message) ? 'GitHub could not be reached' : e.message }); }
    return status();
  })().finally(() => { running = null; });
}
/** While the server runs: a little after it starts, then once a day. */
export function follow() { const go = () => { if (automatic() && Date.now() - (getState('updates')?.checked || 0) > DAY) check().catch(() => {}); }; if (app) settle(); setTimeout(go, 5000).unref(); setInterval(go, 36e5).unref(); }
