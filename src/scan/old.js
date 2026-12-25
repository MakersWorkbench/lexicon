import { get, run } from '../core/db.js';
import { blobPath, ensure, putBuffer } from '../core/store.js';
import { pick } from '../core/versions.js';
import { GPU, WEB, converted, extOf, isImage } from './kinds.js';
import { oldSet, read } from './convert.js';
import { aiffToWav } from './audio.js';

const save = (h, preview, error) => run('INSERT OR REPLACE INTO blends VALUES(?,NULL,?,?)', h, preview, error || null), known = h => get('SELECT 1 x FROM blends WHERE hash=?', h);
/** Gets an earlier version ready to look at. Versions of files that need converting are converted the first time someone asks. */
export async function prepare(r, n) {
  if (n && r.kind === 'audio' && /^aiff?$/.test(r.ext)) { const h = pick(r.id, n).files[0].hash, f = !known(h) && await ensure(h); if (f) try { save(h, putBuffer(aiffToWav(f))); } catch (e) { save(h, null, e.message); } return; }
  if (!n || !['model', 'texture'].includes(r.kind) || r.ext === 'uasset') return; const v = pick(r.id, n), files = v.files.filter(f => f.role !== 'format'), odd = files.filter(f => isImage(f.path) && !WEB.has(extOf(f.path)) && !GPU.has(extOf(f.path)) && !known(f.hash)), model = r.kind === 'model' && converted(files[0].path) && !known(v.hash);
  if (!odd.length && !model) return; for (const f of files) if (!await ensure(f.hash)) return; const set = oldSet(files, blobPath);
  for (const f of odd) try { const o = await read('image', set, { rel: f.path }); if (o.webp) save(f.hash, putBuffer(Buffer.from(o.webp))); } catch (e) { save(f.hash, null, e.message); }
  if (model) try { const o = await read('model', set, { rel: files[0].path }); save(v.hash, o.glb ? putBuffer(Buffer.from(o.glb)) : null, o.error); } catch (e) { save(v.hash, null, e.message); }
}
