import fs from 'node:fs';
import path from 'node:path';
import { isImage } from './kinds.js';

/** Finds files by the many ways engines name them: a path beside the file, from the project, on someone else's computer, by GUID, or only a name. */
export class Files {
  constructor({ root, files, base = '', over = null }) { this.root = root; this.base = base; this.over = over; this.list = files; this.low = new Map(files.map(f => [f.toLowerCase(), f])); this.names = null; this.ids = null; }
  abs(rel) { return this.over?.[rel] || path.join(this.root, rel); }
  /** `image` also accepts the same picture saved as another type. A leading "?" means only the name is known, without its ending. */
  find(ref, from = '', { image = false } = {}) {
    if (!ref) return null; if (!this.names) { this.names = new Map(); for (const f of this.list) { const b = f.split('/').pop().toLowerCase(); for (const k of isImage(f) ? [b, `?${b.replace(/\.\w+$/, '')}`] : [b]) (this.names.get(k) || this.names.set(k, []).get(k)).push(f); } }
    let r = String(ref).replaceAll('\\', '/').replace(/^(res|file|package|asset):\/+/i, '').replace(/^\/Game\//, 'Content/'); const guess = r.startsWith('?'); if (guess) return this.near(this.names.get(r.toLowerCase()), r, from);
    const dir = from.split('/').slice(0, -1).join('/'); r = r.replace(/^\/+/, ''); for (const b of [dir, '', this.base]) { const hit = this.low.get(path.posix.normalize(b ? `${b}/${r}` : r).toLowerCase()); if (hit) return hit; }
    const name = r.split('/').pop().toLowerCase(); return this.near(this.names.get(name), r, from) || (image ? this.near(this.names.get(`?${name.replace(/\.\w+$/, '')}`), r, from) : null);
  }
  near(l, ref, from) {
    if (!l?.length) return null; if (l.length === 1) return l[0]; const a = ref.toLowerCase().split('/').reverse(), f = from.toLowerCase().split('/'), score = x => { const s = x.toLowerCase().split('/'), t = [...s].reverse(); let n = 1, k = 0; while (n < a.length && n < t.length && a[n] === t[n]) n++; while (k < s.length && s[k] === f[k]) k++; return n * 100 + k * 2 - s.length * 0.1; }; return [...l].sort((x, y) => score(y) - score(x))[0];
  }
  /** Unity and Cocos name files by an id kept in a .meta file beside each one. */
  guid(id) {
    if (!id) return null; if (!this.ids) { this.ids = new Map(); for (const f of this.list) { if (!f.endsWith('.meta')) continue; try { const t = fs.readFileSync(this.abs(f), 'utf8').slice(0, 4000), g = t.match(/^guid: ([\da-f]{32})/m)?.[1] || t.match(/"uuid"\s*:\s*"([\w-]+)"/)?.[1]; if (g) this.ids.set(g, f.slice(0, -5)); } catch { /* went away */ } } } const f = this.ids.get(id); return f && this.low.has(f.toLowerCase()) ? f : null;
  }
  /** Any of the shapes a material may name a texture in. */
  map(v, from) {
    let f = v?.guid ? this.guid(v.guid) : v?.uuid ? this.guid(v.uuid) : typeof v === 'string' ? this.find(v, from, { image: true }) : null;
    if (f && /\.sdtex$/i.test(f)) f = this.find(fs.readFileSync(this.abs(f), 'utf8').match(/^Source: !file (.+)$/m)?.[1].trim(), f, { image: true }); return f && isImage(f) ? f : null;
  }
}
