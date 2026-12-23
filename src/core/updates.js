import fs from 'node:fs';
import path from 'node:path';
import { APP, HOSTED, ROOT, VERSION, config } from './config.js';
import { event, getState, setState } from './db.js';

/** Asks GitHub which release is newest. Nothing about this computer or library is sent, and nothing is installed. */
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), REPO = String(PKG.repository?.url || PKG.repository || '').match(/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?$/)?.[1];
const FEED = process.env.LEXICON_UPDATES_URL || (REPO && `https://api.github.com/repos/${REPO}/releases/latest`), DAY = 864e5;
export const automatic = () => !/^(off|0|false|no)$/i.test(process.env.LEXICON_UPDATES || '') && config().updates !== false;
/** Whether version a comes after b. A pre-release such as 1.2.0-beta comes before 1.2.0. */
export function newer(a, b) { const p = v => { const m = String(v).trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?(-[\w.-]+)?/); return m && [+m[1], +m[2], +(m[3] || 0), m[4] ? 0 : 1]; }, x = p(a), y = p(b); if (!x || !y) return false; for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
const steps = () => HOSTED ? ['Redeploy this Lexicon from the new release. The library on its volume is kept.'] : APP ? ['Close Lexicon', `Run the install command from https://github.com/${REPO}#install again. Your library is kept`, 'Open Lexicon again'] : fs.existsSync(path.join(ROOT, '.git')) ? ['Close Lexicon', 'git pull', 'npm install', 'Open Lexicon again'] : ['Close Lexicon', 'Download the new release and copy it over this folder. Keep your config.json, adapters and data', 'npm install', 'Open Lexicon again'];
export function status() { const s = getState('updates') || {}, available = newer(s.latest, VERSION); return { current: VERSION, latest: s.latest || null, available, checked: s.checked || null, automatic: automatic(), ...(s.error ? { problem: s.error } : {}), ...(s.note ? { note: s.note } : {}), ...(available ? { released: s.released, url: s.url, changes: s.changes, steps: steps() } : {}) }; }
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
export function follow() { const go = () => { if (automatic() && Date.now() - (getState('updates')?.checked || 0) > DAY) check().catch(() => {}); }; setTimeout(go, 5000).unref(); setInterval(go, 36e5).unref(); }
