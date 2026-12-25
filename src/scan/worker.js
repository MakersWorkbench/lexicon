// Scans on a thread of its own, so the window and the API keep answering while a large game is read.
import { parentPort } from 'node:worker_threads';
import { scanProject } from './scan.js';

let turn = Promise.resolve();
parentPort.on('message', ({ id, project, who }) => {
  turn = turn.then(async () => { try { parentPort.postMessage({ id, ok: await scanProject(project, { who, say: text => parentPort.postMessage({ id, say: text }) }) }); } catch (e) { parentPort.postMessage({ id, error: e.message, status: e.status }); } });
});
