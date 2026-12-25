// Puts a downloaded update in place of the app. Lexicon copies this file and Node outside the app folder and runs it there, because Windows does not
// let a running program replace itself. It uses nothing but Node, and never touches the library. Run: node swap.mjs job.json
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), wait = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/** A virus scanner can hold new files for a moment, so a move is tried for a while. */
async function move(from, to) { for (let i = 0; ; i++) try { return fs.renameSync(from, to); } catch (e) { if (i >= job.tries) throw e; await wait(500); } }
const tell = (ok, problem) => fs.writeFileSync(job.result, JSON.stringify({ ok, version: job.version, at: Date.now(), ...(problem ? { problem } : {}) }));
/** Opens Lexicon. Resolves to false when it stops with an error before it answers. */
async function open() {
  const c = spawn(job.node, job.args, { cwd: job.home, detached: true, stdio: 'ignore', windowsHide: true }); let failed = false; c.on('error', () => { failed = true; }); c.on('exit', code => { if (code) failed = true; }); c.unref();
  for (let i = 0; i < 120 && !failed; i++) { if (await fetch(`http://localhost:${job.port}/healthz`, { signal: AbortSignal.timeout(2000) }).then(r => r.ok, () => false)) return true; await wait(500); } return !failed;
}

for (let i = 0; i < 60 && alive(job.pid); i++) await wait(500);
let kept = false;
try {
  await move(job.app, job.old); kept = true; await move(job.next, job.app); tell(true);
  if (!await open()) { await move(job.app, job.next); await move(job.old, job.app); kept = false; tell(false, `Lexicon ${job.version} did not start, so the version you had was put back.`); await open(); }
} catch (e) {
  let back = true; if (kept) try { await move(job.old, job.app); } catch { back = false; }
  tell(false, `The new version could not be put in place (${e.code || e.message}). ${back ? 'Nothing was changed.' : `Run the install command again. The version you had is in ${job.old}.`}`); if (back) await open();
}
