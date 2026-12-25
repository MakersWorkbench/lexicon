import { Worker } from 'node:worker_threads';
import { cleanEnv } from '../core/secrets.js';
import { scanWith } from './scan.js';

/** From here on, every scan this process asks for runs on a second thread, one after another. Returns a function that ends it. */
export function scanInBackground() {
  const jobs = new Map(); let worker = null, count = 0;
  const start = () => {
    const w = worker = new Worker(new URL('./worker.js', import.meta.url), { env: cleanEnv() }); w.unref();
    w.on('message', m => { const j = jobs.get(m.id); if (!j) return; if (m.say != null) return j.say?.(m.say); jobs.delete(m.id); m.error ? j.no(Object.assign(new Error(m.error), m.status && { status: m.status })) : j.ok(m.ok); });
    // a thread that dies fails its scans, and the next scan starts a new one
    const gone = e => { if (worker !== w) return; worker = null; for (const j of jobs.values()) j.no(new Error(`The scan stopped: ${e?.message || 'its thread closed'}`)); jobs.clear(); }; w.on('error', gone); w.on('exit', () => gone());
  };
  scanWith((project, { say, who } = {}) => new Promise((ok, no) => { if (!worker) start(); const id = ++count; jobs.set(id, { ok, no, say }); worker.postMessage({ id, project, who }); }));
  return async () => { scanWith(null); await worker?.terminate(); };
}
