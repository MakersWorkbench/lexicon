// Lexicon as a desktop app: its own window, and nothing left running once that window is closed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HOME, config } from './core/config.js';
import { cleanEnv } from './core/secrets.js';

const E = process.env, port = +E.PORT || config().port || 4747, url = `http://localhost:${port}`, quiet = process.argv.includes('--no-window'), updated = process.argv.includes('--updated'), say = m => { fs.appendFileSync(path.join(HOME, 'lexicon.log'), `${new Date().toISOString()} ${m}\n`); console.error(m); };
// Opened from a shortcut, the app carries on without the terminal that started it.
if (process.argv.includes('--detach')) { spawn(process.execPath, ['--disable-warning=ExperimentalWarning', import.meta.filename], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); process.exit(0); }
// Windows does not let a folder be replaced while a program started in it is running, so neither this nor anything it opens stays in the app's folder.
process.chdir(HOME);
const browsers = { win32: [E.PROGRAMFILES, E['PROGRAMFILES(X86)'], E.LOCALAPPDATA].filter(Boolean).flatMap(d => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(f => path.join(d, f))),
  darwin: ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].flatMap(n => ['/Applications', `${E.HOME}/Applications`].map(d => `${d}/${n}.app/Contents/MacOS/${n}`)),
  linux: (E.PATH || '').split(':').flatMap(d => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map(n => path.join(d, n))) }[process.platform] || [];
/** Chrome or Edge without tabs or an address bar. Any other browser opens an ordinary tab. */
function show() {
  const b = browsers.find(f => fs.existsSync(f)), [cmd, args] = b ? [b, [`--app=${url}`, `--user-data-dir=${path.join(HOME, 'window')}`, '--no-first-run', '--no-default-browser-check', '--window-size=1500,950']] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  const c = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: !b, env: cleanEnv() }); c.on('error', e => say(e.message)); c.unref(); return b ? c : null;
}
const there = await fetch(`${url}/healthz`, { signal: AbortSignal.timeout(2000) }).then(r => r.json(), () => null);
if (there?.name === 'Lexicon') { if (!quiet) show(); process.exit(0); }
fs.rmSync(path.join(HOME, 'lexicon.log'), { force: true });
try {
  const { start, watching } = await import('./server.js'); (await import('./core/updates.js')).installable({ port, args: ['--disable-warning=ExperimentalWarning', import.meta.filename, '--updated', ...(quiet ? ['--no-window'] : [])] }); await start({ port });
  // After an update the window that asked for it is still open and comes back by itself.
  let w = quiet || updated ? null : show(); if (updated && !quiet) setTimeout(() => { if (!watching()) w = show(); }, 12000);
  // An open window holds a live connection. When there has been none for a while, the app is done.
  if (!quiet) { let seen = false, gone = 0; setInterval(() => { if (watching()) { seen = true; gone = 0; } else if (seen && ++gone >= 10) { try { w?.kill(); } catch { /* already closed */ } process.exit(0); } }, 2000); }
} catch (e) { say(e.message); process.exit(1); }
