import { cleanEnv } from '../core/secrets.js';
import fs from 'node:fs';
import http from 'node:http';
import sharp from 'sharp';
import { all, get, run } from '../core/db.js';
import { HOSTED } from '../core/config.js';
import { ensure, putBuffer, sha } from '../core/store.js';
import { need, rows, viewOf } from '../core/library.js';
import { isPack, picturesOf } from '../core/playable.js';
import { WEB } from '../scan/kinds.js';

const WAVE = 1; // the same for pictures of sounds
const LOOK = 6; // raise when the renderer's look changes, so pictures are made again
let browser, server, opening, idle, busy = 0; const lanes = [{ line: Promise.resolve(), count: 0 }, { line: Promise.resolve(), count: 0 }]; // heavy models in one, quick swatches in the other
/** The drawing browser goes when this program is asked to stop. Exiting closes it. */
export function stopWhenAsked() { if (stopping) return; stopping = true; for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => process.exit(0)); }
let stopping = false;
async function open() {
  stopWhenAsked(); if (browser) return; if (opening) return opening;
  return opening = (async () => {
    const [{ chromium }, { handler }] = await Promise.all([import('playwright-core'), import('../server.js')]); server = http.createServer(handler({ files: true })); await new Promise(r => server.listen(0, '127.0.0.1', r));
    const args = ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])]; let err; for (const o of [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) try { browser = await chromium.launch({ ...o, args, env: cleanEnv(), handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false }); break; } catch (e) { err = e; }
    if (!browser) { server.close(); throw new Error(`No Chrome or Edge to draw with: ${err.message.split('\n')[0]}`); }
  })().finally(() => { opening = null; });
}
async function fresh(l) { await l.page?.close().catch(() => {}); l.page = null; const p = await browser.newPage(); await p.goto(`http://127.0.0.1:${server.address().port}/render.html`); await p.waitForFunction('window.ready', null, { timeout: 20000 }); l.page = p; }
export async function closeRenderer() { clearTimeout(idle); const b = browser, s = server; browser = server = null; for (const l of lanes) l.page = null; await b?.close().catch(() => {}); s?.close(); }
/** One drawing at a time in each lane. Pages are refreshed now and then to give memory back, and the browser closes when idle. */
export function draw(view, opts) {
  const l = lanes[['material', 'texture', 'audio'].includes(view.kind) ? 1 : 0];
  const go = async () => { clearTimeout(idle); busy++; let t; try { await open(); if (!l.page || ++l.count % (l === lanes[1] ? 300 : 40) === 0) await fresh(l); return await Promise.race([l.page.evaluate(([v, o]) => window.job(v, o), [view, opts]), new Promise((_, no) => { t = setTimeout(() => no(new Error('Drawing took too long')), 60000); })]); } catch (e) { await l.page?.close().catch(() => {}); l.page = null; if (browser && !browser.isConnected()) await closeRenderer(); throw new Error(e.message.replace(/^page\.evaluate: /, '').split('\n')[0]); } finally { clearTimeout(t); if (!--busy) { idle = setTimeout(closeRenderer, 90000); idle.unref?.(); } } };
  const r = l.line.then(go, go); l.line = r.catch(() => {}); return r;
}
const un = d => Buffer.from(d.split(',')[1], 'base64');

function keyOf(r) { if (r.kind === 'texture' && (WEB.has(r.ext) || r.ext === 'ktx2')) return sha(JSON.stringify([LOOK, r.hash])); const v = viewOf(r); if (v?.kind === 'audio') return sha(JSON.stringify(['wave', WAVE, v.file.hash])); if (v?.kind === 'texture') return sha(JSON.stringify([LOOK, v.file.hash])); return v && sha(JSON.stringify([LOOK, v])); }
/** Assets whose picture is missing or out of date. */
/** What still needs a picture. Pauses often, so the window is answered while a large library is gone through. */
export async function pendingPictures(pid) {
  const have = new Map(all('SELECT asset,key FROM thumbs').map(t => [t.asset, t.key])), out = []; let t = performance.now(); for (const r of rows().values()) { if (performance.now() - t > 20) { await new Promise(setImmediate); t = performance.now(); } if ((pid && r.project !== pid) || (isPack(r) && !picturesOf(r).length)) continue; let k; try { k = keyOf(r); } catch { continue; } if (k && have.get(r.id) !== k) out.push([r, k]); }
  const rank = { map: 0, playable: 0, model: 0, blend: 1, material: 2, audio: 3, texture: 4 }; return out.sort((a, b) => rank[a[0].kind] - rank[b[0].kind]);
}
async function picture(r, key) {
  const save = o => run('INSERT OR REPLACE INTO thumbs VALUES(?,?,?,?,?,?,?,?)', r.id, key, o.still || null, o.turn || null, o.large || null, o.skins ? JSON.stringify(o.skins) : null, o.info ? JSON.stringify(o.info) : null, o.error || null);
  try {
    const flat = viewOf(r); if (flat.kind === 'texture' && WEB.has(flat.file.ext)) { const f = await ensure(flat.file.hash); return save({ still: putBuffer(await sharp(f, { limitInputPixels: false, density: 144 }).resize(384, 384, { fit: 'inside', withoutEnlargement: r.ext !== 'svg' }).webp({ quality: 84 }).toBuffer()) }); }
    const o = await draw(flat); if (flat.kind === 'audio') return save({ large: putBuffer(un(o.large)), still: putBuffer(un(o.still)), info: o.info }); if (o.large) return save({ large: putBuffer(un(o.large)), still: putBuffer(await sharp(un(o.large)).resize(384, 384, { fit: 'inside' }).webp({ quality: 84 }).toBuffer()), info: o.info });
    save({ still: putBuffer(un(o.still)), turn: o.turn && putBuffer(un(o.turn)), skins: o.skins?.map(s => putBuffer(un(s))), info: o.info });
  } catch (e) { save({ error: e.message.slice(0, 300) }); }
}
/** The cover of a map or playable that is shown by a picture of its own, made at once since no browser is needed. */
export async function cover(id) { const r = need(id), v = isPack(r) && picturesOf(r).length && viewOf(r); if (v && v.kind === 'texture' && WEB.has(v.file.ext)) await picture(r, keyOf(r)); }
let working = null;
export function pictures({ project, say = () => {} } = {}) {
  if (HOSTED) return Promise.resolve(0); if (working) return working;
  return working = (async () => { const l = await pendingPictures(project); let i = 0, done = 0; const flat = l.filter(([r]) => { const v = viewOf(r); return v?.kind === 'texture' && WEB.has(v.file.ext); }), deep = l.filter(x => !flat.includes(x)); const step = async ([r, k]) => { await picture(r, k); if (++done % 100 === 0 || done === l.length) say(`${done} of ${l.length} pictures`); };
    await Promise.all([...[deep.filter(([r]) => ['model', 'blend'].includes(r.kind)), deep.filter(([r]) => ['material', 'audio', 'texture'].includes(r.kind))].map(async q => { for (const x of q) await step(x); }), ...Array.from({ length: 4 }, async () => { while (i < flat.length) await step(flat[i++]); })]); return l.length; })().finally(() => { working = null; });
}

const ANGLES = { default: {}, front: { yaw: 0, pitch: 5 }, back: { yaw: 180, pitch: 5 }, left: { yaw: -90, pitch: 5 }, right: { yaw: 90, pitch: 5 }, top: { yaw: 0, pitch: 89 }, low: { yaw: -35, pitch: 2 } };
/** Pictures for an agent to look at: any skin, version, part, shading and angle. */
export async function look(ref, { angles = ['default'], skin, version, part, shading, size = 640, layout } = {}) {
  const r = need(ref); if (version && !HOSTED) await (await import('../scan/old.js')).prepare(r, version); const view = viewOf(r, version); if (!view) throw new Error(r.kind === 'blend' ? 'This Blender file has no preview yet' : r.kind === 'audio' ? 'Lexicon keeps this file but cannot play it, so there is no waveform' : 'There is nothing to draw for this one');
  if (view.kind === 'audio') { const b = !version && r.large ? await ensure(r.large) : HOSTED ? null : un((await draw(view)).large); if (!b) throw new Error('No picture has been made of this yet'); return [{ angle: 'waveform', data: await sharp(b).resize(size, size, { fit: 'inside' }).flatten({ background: '#33383d' }).webp({ quality: 86 }).toBuffer() }]; }
  if (view.kind === 'texture' || HOSTED) { const h = view.kind === 'texture' && WEB.has(view.file.ext) ? view.file.hash : r.large || r.still || r.thumb; if (!h) throw new Error('No picture has been made of this yet'); const b = await sharp(await ensure(h), { limitInputPixels: false }).resize(size, size, { fit: 'inside' }).webp().toBuffer(); return [{ angle: 'flat', data: b }]; }
  let s = 0; if (skin != null && view.skins) { s = typeof skin === 'number' || /^\d+$/.test(skin) ? +skin : view.skins.findIndex(x => x.name.toLowerCase() === String(skin).toLowerCase()); if (!view.skins[s]) throw new Error(`No skin "${skin}". It has: ${view.skins.map((x, i) => `${i} ${x.name}`).join(', ')}`); }
  if (part && r.meta.parts && !r.meta.parts.some(p => p.name === part)) throw new Error(`No part "${part}". Some it has: ${r.meta.parts.slice(0, 20).map(p => p.name).join(', ')}`);
  const o = await draw(view, { skin: s, part, shade: shading, layout, size, shots: angles.map(a => typeof a === 'string' ? ANGLES[a] || {} : a) }); return Promise.all(o.shots.map(async (d, i) => ({ angle: typeof angles[i] === 'string' ? angles[i] : 'custom', data: await sharp(un(d)).flatten({ background: '#8b8f94' }).webp({ quality: 86 }).toBuffer() })));
}
/** Several assets on one labelled sheet. */
export async function sheet(refs, cell = 256) {
  const l = refs.map(need), cols = Math.ceil(Math.sqrt(l.length)), h = cell + 26, esc = s => s.replace(/[<&>]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' })[c]);
  const parts = await Promise.all(l.map(async (r, i) => { const x = i % cols * cell, y = (i / cols | 0) * h, o = []; if (r.thumb) o.push({ input: await sharp(await ensure(r.thumb)).resize(cell, cell, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: x, top: y }); o.push({ input: Buffer.from(`<svg width="${cell}" height="26"><text x="${cell / 2}" y="18" font-family="Segoe UI, sans-serif" font-size="13" fill="#fff" text-anchor="middle">${i + 1}. ${esc(r.title.slice(0, 30))}</text></svg>`), left: x, top: y + cell }); return o; }));
  return sharp({ create: { width: cols * cell, height: Math.ceil(l.length / cols) * h, channels: 3, background: '#565b61' } }).composite(parts.flat()).webp({ quality: 86 }).toBuffer();
}
