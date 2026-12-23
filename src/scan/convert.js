import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { cleanEnv } from '../core/secrets.js';

/** Raise when a reader changes what it makes, so every model is read again. */
export const READER = 2;
const LANES = 2, lanes = [], line = []; let count = 0, resting;
function start(l) {
  const w = l.worker = new Worker(new URL('./readers/worker.js', import.meta.url), { env: cleanEnv(), resourceLimits: { maxOldGenerationSizeMb: 4096 }, stdout: true, stderr: true }); w.unref(); l.sent = new Set();
  w.on('message', m => { if (l.job?.id !== m.id) return; const j = l.job; l.job = null; clearTimeout(l.timer); m.error ? j.no(new Error(m.error)) : j.ok(m.ok); next(); });
  const gone = e => { if (l.worker !== w) return; l.worker = null; const j = l.job; l.job = null; clearTimeout(l.timer); j?.no(new Error(e?.code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'This file needs more memory than Lexicon allows' : 'The file could not be read. It may be damaged')); next(); }; w.on('error', gone); w.on('exit', () => gone());
}
function next() {
  clearTimeout(resting); if (!line.length && lanes.every(l => !l.job)) { resting = setTimeout(rest, 20000); resting.unref(); return; }
  while (line.length) {
    let l = lanes.find(x => !x.job); if (!l) { if (lanes.length >= LANES) return; lanes.push(l = {}); } const j = line.shift(); l.job = j; if (!l.worker) start(l); l.worker.ref(); if (!l.sent.has(j.set.key)) { l.worker.postMessage({ key: j.set.key, files: j.set.files }); l.sent.add(j.set.key); }
    l.timer = setTimeout(() => { const w = l.worker; l.worker = null; l.job = null; w?.terminate(); j.no(new Error('Reading this file took too long')); next(); }, j.wait); l.worker.postMessage({ id: j.id, key: j.set.key, op: j.op, input: j.input });
  }
}
/** Closes the readers. They start again when they are needed. */
export function rest() { clearTimeout(resting); for (const l of lanes) if (!l.job) { const w = l.worker; l.worker = null; w?.terminate(); } }
/** Files that readers may look in. `over` maps a path to a stored copy, for old versions. */
let sets = 0; export const fileSet = files => ({ key: ++sets, files });
export const read = (op, set, input, wait = 90000) => new Promise((ok, no) => { line.push({ id: ++count, op, set, input, wait, ok: v => { for (const l of lanes) if (!l.job) l.worker?.unref(); ok(v); }, no }); next(); });
/** An old version, read from its stored files. */
export function oldSet(files, blobPath) { const over = Object.fromEntries(files.map(f => [f.path, blobPath(f.hash)])); return fileSet({ root: path.resolve('.'), files: files.map(f => f.path), over }); }
