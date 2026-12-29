import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { DATA, HOME, glob, inside } from '../core/config.js';
import { cleanEnv } from '../core/secrets.js';
import { hashFile, putBuffer, putFile, sha } from '../core/store.js';
import { fileSet, read } from '../scan/convert.js';
import { Files } from '../scan/files.js';
import { readGlb } from '../scan/formats.js';
import { GPU, KINDS, WEB, converted, extOf, isImage } from '../scan/kinds.js';

/**
 * Assets from a GitHub repository. Lexicon asks GitHub what is in it, downloads one at a time to show it, and brings in only what was chosen, with the files a model names and the license.
 * A public repository needs no account. A private one is read through GitHub's own program, gh, when it is signed in: Lexicon never sees the key.
 */
const API = process.env.LEXICON_GITHUB_API || 'https://api.github.com', RAW = process.env.LEXICON_GITHUB_RAW || 'https://raw.githubusercontent.com', LFS = process.env.LEXICON_GITHUB_LFS || 'https://media.githubusercontent.com/media';
const MOST = 2e9, exec = promisify(execFile), fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };
const LICENSE = /^(licen[cs]e|copying|credits?|notice|attributions?|copyright)([-_. ].*)?$/i, ODD = /[<>:"|?*\\\x00-\x1f]|[. ](\/|$)|(^|\/)(con|prn|aux|nul|com\d|lpt\d)(\.|\/|$)/i, POINTER = 'version https://git-lfs.github.com/spec/v1';
const isModel = f => { const k = KINDS.get(extOf(f)); return !!k && f.includes('.') && (k.kind === 'model' && (!k.sniff || extOf(f) === 'ply') || k.kind === 'blend'); };
/** What Lexicon would keep it as: model, blend, texture or audio. */
export const kindOf = f => isModel(f) ? KINDS.get(extOf(f)).kind : f.includes('.') && !KINDS.get(extOf(f))?.sniff && ['texture', 'audio'].includes(KINDS.get(extOf(f))?.kind) ? KINDS.get(extOf(f)).kind : null;
/** Files a model can point at. */
const isPart = f => isImage(f) || /\.(bin|mtl)$/i.test(f), url = p => p.split('/').map(encodeURIComponent).join('/');

/** owner/name, or any address of the repository, of a branch or of a folder in it. */
export function parse(text) {
  const t = String(text).trim().replace(/^git@github\.com:/i, '').replace(/^(git\+)?(https?|ssh|git):\/\/(git@)?(www\.)?/i, '').replace(/^github\.com\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, ''), m = t.match(/^([a-z\d](?:[a-z\d-]{0,38}))\/([\w.-]{1,100})(?:\/(tree|blob)\/(.+))?$/i);
  if (!m || /^\.+$/.test(m[2])) fail('Give a GitHub repository as owner/name, or its web address'); let after = m[4]; try { after &&= decodeURIComponent(after); } catch { /* leave it as typed */ } return { owner: m[1], name: m[2].replace(/\.git$/i, ''), after };
}

/** One short way to write a repository, with its folder if it names one. */
export const tidy = text => { const { owner, name, after } = parse(text); return after ? `https://github.com/${owner}/${name}/tree/${after}` : `${owner}/${name}`; };

const viaGh = async (at, raw) => (await exec('gh', ['api', at, ...(raw ? ['-H', 'Accept: application/vnd.github.raw+json'] : [])], { encoding: 'buffer', maxBuffer: 1.2e8, windowsHide: true, timeout: 300000, env: cleanEnv({ git: true, GH_PROMPT_DISABLED: '1' }) })).stdout;
async function ask(at, say) {
  let q; try { q = await fetch(`${API}/${at}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Lexicon' }, signal: AbortSignal.timeout(60000) }); } catch { fail('GitHub did not answer. Check the internet connection', 502); }
  if (q.ok) return q.json(); const full = [403, 429].includes(q.status) && (q.headers.get('x-ratelimit-remaining') === '0' || q.status === 429);
  // not there for everyone, or asked too often: someone who is signed in to gh may still see it
  if (full || q.status === 404) { if (!process.env.LEXICON_GITHUB_API) try { return JSON.parse(await viaGh(at)); } catch { /* not signed in, or not there either */ } if (full) { const until = +q.headers.get('x-ratelimit-reset') * 1000; fail(`GitHub allows only so many questions an hour without an account${until ? `. Try again after ${new Date(until).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}, or sign in with: gh auth login`, 429); } fail(say, 404); }
  fail(q.status === 409 ? 'That repository is empty. Nothing has been added to it on GitHub yet' : `GitHub answered ${q.status}`, 502);
}

/** Everything in the repository at one commit, and the assets among it. The answer is kept for ten minutes, because browsing asks again for every folder and picture. */
const seen = new Map();
export async function look({ repo, branch = '', folder = '', fresh = false }) {
  const { owner, name, after = '' } = parse(repo), key = (b, d) => [owner, name].join('/').toLowerCase() + `|${after}|${b}|${d}`, k = key(branch, folder), old = !fresh && seen.get(k); if (old && Date.now() - old.at < 6e5) return old.got;
  const got = ask1({ repo, branch: branch || undefined, folder: folder || undefined }); if (seen.size > 40) seen.delete(seen.keys().next().value); seen.set(k, { at: Date.now(), got }); try { const r = await got; seen.set([owner, name].join('/').toLowerCase() + `||${r.commit}|${r.folder || ''}`, { at: Date.now(), got }); return r; } catch (e) { seen.delete(k); throw e; }
}
async function ask1({ repo, branch, folder }) {
  const { owner, name, after } = parse(repo), base = `repos/${owner}/${name}`, about = await ask(base, `There is no public repository ${owner}/${name}. For a private one, sign in with: gh auth login`); let ref = branch, sha, dir = folder;
  if (after && !branch) { // a branch name can hold slashes, so try the shortest first
    const s = after.split('/'); for (let n = 1; n <= Math.min(s.length, 6) && !sha; n++) try { ref = s.slice(0, n).join('/'); sha = (await ask(`${base}/commits/${url(ref)}`, 'no')).sha; dir ??= s.slice(n).join('/'); } catch (e) { if (e.status !== 404 && !/answered 422/.test(e.message)) throw e; } if (!sha) fail(`${owner}/${name} has no branch in that address`, 404);
  }
  ref ||= about.default_branch; sha ||= (await ask(`${base}/commits/${url(ref)}`, `${owner}/${name} has no branch or tag called ${ref}`)).sha; dir = (dir || '').replaceAll('\\', '/').replace(/^[./]+|\/+$/g, '');
  let t = await ask(`${base}/git/trees/${sha}?recursive=1`, 'Its files could not be listed'), under = '';
  if (t.truncated && dir) { let at = sha; for (const s of dir.split('/')) { const e = (await ask(`${base}/git/trees/${at}`, 'Its files could not be listed')).tree.find(x => x.path === s && x.type === 'tree') || fail(`There is no folder ${dir} in ${owner}/${name}`, 404); at = e.sha; } t = await ask(`${base}/git/trees/${at}?recursive=1`, 'Its files could not be listed'); under = dir + '/'; }
  // links to other files, and other repositories inside this one, are left alone
  const files = new Map(t.tree.filter(x => x.type === 'blob' && x.mode !== '120000').map(x => [under + x.path, { path: under + x.path, size: x.size || 0, sha: x.sha }])), within = f => !dir || f === dir || f.startsWith(dir + '/'), items = [...files.values()].filter(f => within(f.path)).map(f => ({ ...f, kind: kindOf(f.path) })).filter(f => f.kind).sort((a, b) => a.path.localeCompare(b.path)), models = items.filter(f => ['model', 'blend'].includes(f.kind));
  if (dir && ![...files.keys()].some(within)) fail(`There is no folder ${dir} in ${owner}/${name}`, 404); const spdx = about.license?.spdx_id, license = spdx && spdx !== 'NOASSERTION' ? spdx : null, own = [...files.keys()].filter(f => LICENSE.test(f.split('/').pop()) && !isModel(f) && !isImage(f));
  return { repo: `${about.owner?.login || owner}/${about.name || name}`, web: about.html_url, about: about.description || undefined, private: !!about.private, branch: ref, commit: sha, folder: dir || undefined, license, licenseFiles: own, files, items, models, cut: !!t.truncated };
}
/** The license files at the top, and in the folders above these models. */
const licensesOf = (r, models) => { const above = new Set(['']); for (const m of models) { const s = m.path.split('/'); for (let n = 1; n < s.length; n++) above.add(s.slice(0, n).join('/')); } return r.licenseFiles.filter(f => above.has(f.split('/').slice(0, -1).join('/'))); };
export const licenseNote = (r, models = r.models, own = licensesOf(r, models)) => r.license ? `The repository is under ${r.license}. Check that this covers its models too, not only its code.` : own.length ? `GitHub does not know its license. Read ${own.slice(0, 3).join(', ')}${own.length > 3 ? ` and ${own.length - 3} more` : ''} before you publish.` : 'It has no license, so its owner keeps all rights. Ask before you publish anything made with it.';

async function fetchTo(r, f, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true }); const tmp = `${to}.${Math.random().toString(36).slice(2)}.part`;
  try {
    if (r.private) { const b = await viaGh(`repos/${r.repo}/git/blobs/${f.sha}`, true).catch(() => fail(`${f.path} could not be downloaded`, 502)); if (b.subarray(0, POINTER.length).toString() === POINTER) fail(`${f.path} is kept in Git LFS, which Lexicon can only read from public repositories. Clone it with git, then add the folder under Downloaded`, 409); fs.writeFileSync(tmp, b); }
    else {
      const get = async (base, at = `${base}/${r.repo}/${r.commit}/${url(f.path)}`) => { const q = await fetch(at, { headers: { 'user-agent': 'Lexicon' }, signal: AbortSignal.timeout(600000) }).catch(() => fail(`${f.path} could not be downloaded`, 502)); if (!q.ok) fail(`${f.path} could not be downloaded: GitHub answered ${q.status}`, 502); let n = 0; await pipeline(Readable.fromWeb(q.body), async function* (s) { for await (const c of s) { n += c.length; if (n > MOST) fail(`${f.path} is too large`); yield c; } }, fs.createWriteStream(tmp)); };
      await get(RAW); if (fs.statSync(tmp).size < 1024 && fs.readFileSync(tmp, 'utf8').startsWith(POINTER)) await get(LFS);
    }
    const { size } = fs.statSync(tmp); try { fs.renameSync(tmp, to); } catch (e) { if (!fs.existsSync(to) || fs.statSync(to).size !== size) throw e; } return size;
  } finally { fs.rmSync(tmp, { force: true }); }
}
async function each(l, n, go) { const q = [...l]; let bad; await Promise.all(Array.from({ length: n }, async () => { while (q.length && !bad) try { await go(q.shift()); } catch (e) { bad ||= e; } })); if (bad) throw bad; }

/** Names of the files a model or material asks for. They are written as they are in the file, whatever its format, so looking for each known name works for all of them. */
function asksFor(abs, from, find, names) {
  if (fs.statSync(abs).size > 3e8) return []; let t = fs.readFileSync(abs).toString('latin1'); const out = new Set();
  if (/\.(gltf|obj|mtl|dae)$/i.test(from)) { t = Buffer.from(t, 'latin1').toString('utf8'); if (t.includes('%')) try { t += t.replace(/%[\da-f]{2}(?:%[\da-f]{2})*/gi, x => { try { return decodeURIComponent(x); } catch { return x; } }); } catch { /* as it was */ } }
  const low = t.toLowerCase(), wide = low.includes('\0') ? low.replaceAll('\0', '') : null;
  for (const [n, l] of names) { let i = low.indexOf(n), s = low; if (i < 0 && wide) { i = wide.indexOf(n); s = wide; } while (i > 0 && /[\w-]/.test(s[i - 1])) i = s.indexOf(n, i + 1); if (i < 0) continue; const before = s.slice(Math.max(0, i - 160), i).match(/[\w./\\ -]*$/)[0].trim().split(/\s/).pop() || ''; const hit = l.length === 1 ? l[0] : find.find(before + n, from); if (hit) out.add(hit); }
  return [...out];
}

/** Which of the assets were asked for: paths, file names or patterns. Every model when none are named. */
export function choose(r, wanted, all) {
  if (!wanted?.length) { if (!r.models.length) fail(`There are no models Lexicon knows in ${r.folder ? `${r.folder} of ` : ''}${r.repo}`, 404); if (!all && r.models.length > 100) fail(`${r.repo} has ${r.models.length} models. Say which ones, name a folder, or ask for all of them`); return r.models; }
  const out = new Map(); for (const w of wanted) { const q = w.replaceAll('\\', '/').replace(/^\.?\//, ''), re = /[*{]/.test(q) && glob(q), hit = r.items.filter(m => re ? re.test(m.path) : m.path.toLowerCase() === q.toLowerCase()), l = hit.length || re ? hit : r.items.filter(m => m.path.toLowerCase().endsWith('/' + q.toLowerCase())); if (!l.length) fail(`${r.repo} has no asset ${w}`, 404); for (const m of l) out.set(m.path, m); } return [...out.values()];
}
export const homeFor = repo => path.join(HOME, 'imports', repo.replace('/', '-').toLowerCase());

/** Downloads the models with everything they name, in the same places beside each other. A file that is already there stays, unless `replace` is set. */
export async function bring(r, models, dir, { also = [], replace = false, most = MOST, license = true, say = () => {} } = {}) {
  const full = () => fail(`That is more than ${most / 1e6 | 0} MB. Choose fewer`, 413);
  const parts = [...r.files.keys()].filter(isPart), find = new Files({ root: dir, files: parts }), names = new Map(); for (const f of parts) { const b = f.split('/').pop().toLowerCase(); (names.get(b) || names.set(b, []).get(b)).push(f); }
  const more = also.map(glob), want = new Map(models.map(m => [m.path, m])); for (const f of r.files.values()) if (more.some(g => g.test(f.path))) want.set(f.path, f);
  // the license at the top, and those in the folders above each model
  if (license) for (const f of licensesOf(r, models)) want.set(f, r.files.get(f));
  const got = [], kept = [], skipped = [], done = new Set(); let bytes = 0, queue = [...want.values()];
  while (queue.length) {
    const size = bytes + queue.reduce((n, f) => n + f.size, 0); if (size > most) full(); const next = new Set();
    await each(queue, 6, async f => {
      done.add(f.path); const to = !ODD.test(f.path) && inside(dir, f.path); if (!to) { skipped.push(f.path); return; }
      if (fs.existsSync(to) && !replace) kept.push(f.path); else { bytes += await fetchTo(r, f, to); got.push(f.path); say(`${got.length} files downloaded`); } if (bytes > most) full();
      if (isModel(f.path) || /\.mtl$/i.test(f.path)) for (const p of asksFor(to, f.path, find, names)) if (!done.has(p)) next.add(p);
    });
    queue = [...next].filter(p => !done.has(p)).map(p => r.files.get(p));
  }
  return { got: got.sort(), kept: kept.sort(), skipped, bytes };
}

// ---- looking before choosing: files go to a cache that empties itself, and nothing joins the library
const CACHE = path.join(DATA, 'cache', 'github'), WEEK = 7 * 864e5; let swept = 0;
function sweep() { if (Date.now() - swept < 36e5) return; swept = Date.now(); let l = []; try { l = fs.readdirSync(CACHE); } catch { return; } for (const d of l) { const f = path.join(CACHE, d); try { if (Date.now() - fs.statSync(f).mtimeMs > WEEK) fs.rmSync(f, { recursive: true, force: true }); } catch { /* in use */ } } }
const homeOf = r => { sweep(); const d = path.join(CACHE, sha(Buffer.from(`${r.repo.toLowerCase()}@${r.commit}`)).slice(0, 16)); fs.mkdirSync(d, { recursive: true }); return d; };
const itemOf = (r, f) => r.items.find(x => x.path === f) || fail(`${r.repo} has no asset ${f}`, 404), keep = async abs => putFile(abs, await hashFile(abs));
/** A picture as the window can show it. */
async function shownAs(abs, rel, set) { const x = extOf(rel); if (WEB.has(x) || GPU.has(x)) return { hash: await keep(abs), ext: x }; const o = await read('image', set, { rel }); return o.webp ? { hash: putBuffer(Buffer.from(o.webp)), ext: 'webp' } : null; }
/** What the viewer needs to show one asset of a repository that is not in the library. */
const opening = new Map();
/** Two that ask for the same asset at once share one download. The second tries by itself when the first gave up, since it may allow a larger file. */
export async function preview(r, file, most = 3e8) {
  const k = `${homeOf(r)}|${file}`, first = opening.get(k); if (first) try { return await first; } catch { /* try again below */ }
  const go = open(r, file, most); opening.set(k, go); try { return await go; } finally { if (opening.get(k) === go) opening.delete(k); }
}
async function open(r, file, most) {
  const it = itemOf(r, file), dir = homeOf(r), none = why => ({ path: file, kind: it.kind, size: it.size, view: null, why }); if (it.kind === 'blend') return none('Blender files can be looked at after you import them.'); if (KINDS.get(extOf(file)).how === 'list') return none(`Lexicon keeps .${extOf(file)} files, but cannot show them.`);
  const o = await bring(r, [it], dir, { license: false, most }), all = [...o.got, ...o.kept]; if (!all.includes(file)) return none('This computer cannot store a file with that name.'); const abs = path.join(dir, file), set = fileSet({ root: dir, files: all }), name = file.split('/').pop(), out = view => ({ path: file, kind: it.kind, size: fs.statSync(abs).size, with: all.filter(f => f !== file), view });
  if (it.kind === 'audio') return /^(wav|mp3|og[ga]|opus|flac|m4a|aac|weba)$/.test(extOf(file)) ? out({ kind: 'audio', file: { hash: await keep(abs), ext: extOf(file), name } }) : none('This kind of sound can be played after you import it.');
  if (it.kind === 'texture') { const f = await shownAs(abs, file, set); return f ? out({ kind: 'texture', file: { ...f, name } }) : none('This picture could not be read.'); }
  const uris = {}, add = async (uri, rel) => { try { const f = all.includes(rel) && await shownAs(path.join(dir, rel), rel, set); if (f) uris[uri] = `${f.hash}.${f.ext}`; } catch { /* shown without it */ } };
  let main = { hash: null, ext: extOf(file), name }; if (converted(file)) { const g = await read('model', set, { rel: file }); if (!g.glb) return none(g.error || 'This file has no shapes of its own to show.'); const glb = Buffer.from(g.glb); main = { hash: putBuffer(glb), ext: 'glb', name }; for (const im of (await readGlb(glb)).images) if (im.uri) await add(im.uri, path.posix.normalize(`${path.posix.dirname(file)}/${im.uri}`)); }
  else { main.hash = await keep(abs); if (extOf(file) === 'fbx') for (const f of all.filter(isImage)) await add(f, f); else if (/^(glb|vrm)$/.test(extOf(file))) for (const im of (await readGlb(abs, false)).images) if (im.uri) await add(im.uri, path.posix.normalize(`${path.posix.dirname(file)}/${im.uri}`)); }
  return out({ kind: 'model', file: main, uris, skins: [] });
}
/** A small picture of one asset, made once for each commit. Large models have none until someone opens them. */
const making = new Map();
export function thumb(r, file) {
  const f = path.join(homeOf(r), `${sha(Buffer.from(file)).slice(0, 20)}.thumb`); if (fs.existsSync(f)) return Promise.resolve(f); if (making.has(f)) return making.get(f);
  const go = (async () => {
    const it = itemOf(r, file); if (!['model', 'texture'].includes(it.kind)) fail('There is no picture of this', 404); const p = await preview(r, file, 25e6); if (!p.view) fail(p.why, 404); const { default: sharp } = await import('sharp'); let b;
    if (p.view.kind === 'texture' && WEB.has(p.view.file.ext)) { const { blobPath } = await import('../core/store.js'); b = await sharp(blobPath(p.view.file.hash), { density: 144 }).resize(384, 384, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer(); }
    else { const { draw } = await import('../render/render.js'), o = await draw(p.view); b = await sharp(Buffer.from((o.still || o.large).split(',')[1], 'base64')).resize(384, 384, { fit: 'inside' }).webp({ quality: 84 }).toBuffer(); }
    const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, b); fs.renameSync(tmp, f); return f;
  })().finally(() => making.delete(f)); making.set(f, go); return go;
}
