import fs from 'node:fs';
import path from 'node:path';
import { HOSTED, config, slash } from './config.js';
import { all, db, event, get, getState, run, setState, tx } from './db.js';
import { sha } from './store.js';
import { redact } from './secrets.js';

/** Obsidian vaults, kept as searchable text. Lexicon reads them and never writes to them. */
db.exec(`CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, vault TEXT, path TEXT, title TEXT, tags TEXT, aliases TEXT, links TEXT, size INTEGER, modified INTEGER, hash TEXT, body TEXT);
CREATE INDEX IF NOT EXISTS notes_vault ON notes(vault);
CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(title, aliases, tags, headings, body, tokenize = 'unicode61 remove_diacritics 2');`);
const fail = (m, status = 404) => { throw Object.assign(new Error(m), { status }); };
export const vaults = () => HOSTED ? getState('vaults') || [] : config().vaults || [];
const COLS = ['id', 'vault', 'path', 'title', 'tags', 'aliases', 'links', 'size', 'modified', 'hash', 'body'];

/** Title, tags, aliases, links and headings of a note, the way Obsidian reads them. */
export function parse(text, file) {
  const fm = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/), body = fm ? text.slice(fm[0].length) : text, meta = {}; let key;
  for (const l of (fm?.[1] || '').split(/\r?\n/)) { const k = l.match(/^([\w -]+):\s*(.*)$/), item = l.match(/^\s*-\s+(.*)$/); if (k) { key = k[1].trim().toLowerCase(); meta[key] = k[2] ? k[2].replace(/^\[|\]$/g, '').split(',') : []; } else if (item && key) meta[key].push(item[1]); }
  const tidy = l => (l || []).map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean), plain = body.replace(/```[\s\S]*?```|`[^`\n]*`/g, ' ');
  const tags = [...tidy([...(meta.tags || []), ...(meta.tag || [])].flatMap(t => t.trim().split(/\s+/))).map(t => t.replace(/^#/, '')), ...[...plain.matchAll(/(?:^|[\s(])#([\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*)/gu)].map(m => m[1])];
  return { title: tidy(meta.title)[0] || path.posix.basename(file).replace(/\.md$/i, ''), tags: [...new Set(tags.map(t => t.toLowerCase()))], aliases: tidy([...(meta.aliases || []), ...(meta.alias || [])]), links: [...new Set([...plain.matchAll(/\[\[([^\]|#^]+)[^\]]*\]\]/g)].map(m => m[1].trim()))], headings: [...plain.matchAll(/^#{1,6}\s+(.+)$/gm)].map(m => m[1]) };
}
const bare = s => s.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
function put(n) { drop(n.id); run(`INSERT INTO notes(${COLS}) VALUES(${COLS.map(() => '?')})`, ...COLS.map(c => n[c] ?? null)); const row = get('SELECT rowid r FROM notes WHERE id=?', n.id).r, l = s => JSON.parse(s || '[]').join(' '); run('INSERT INTO notes_fts(rowid,title,aliases,tags,headings,body) VALUES(?,?,?,?,?,?)', row, n.title, l(n.aliases), l(n.tags), parse(n.body, n.path).headings.join(' '), bare(n.body)); }
function drop(id) { const r = get('SELECT rowid r FROM notes WHERE id=?', id)?.r; if (r != null) { run('DELETE FROM notes_fts WHERE rowid=?', r); run('DELETE FROM notes WHERE id=?', id); } }
function walk(root, dir, hit) { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const rel = dir ? `${dir}/${e.name}` : e.name; if (e.isDirectory()) walk(root, rel, hit); else if (/\.md$/i.test(e.name)) hit(rel); } }

export function scanVault(v, { who = 'Lexicon' } = {}) {
  if (!fs.existsSync(v.root)) throw new Error(`${v.name}: ${v.root} was not found`); const known = new Map(all('SELECT id,size,modified FROM notes WHERE vault=?', v.id).map(n => [n.id, n])), first = !known.size, seen = new Set(), next = [];
  walk(v.root, '', rel => { const id = `${v.id}:${rel}`, s = fs.statSync(path.join(v.root, rel)), k = known.get(id); seen.add(id); if (s.size > 5e6 || (k && k.size === s.size && k.modified === Math.round(s.mtimeMs))) return; const body = redact(fs.readFileSync(path.join(v.root, rel), 'utf8')), p = parse(body, rel); next.push({ id, vault: v.id, path: rel, title: p.title, tags: JSON.stringify(p.tags), aliases: JSON.stringify(p.aliases), links: JSON.stringify(p.links), size: s.size, modified: Math.round(s.mtimeMs), hash: sha(body), body }); });
  const gone = [...known.keys()].filter(k => !seen.has(k)); if (next.length || gone.length) tx(() => { next.forEach(put); gone.forEach(drop); }); if (first && next.length) event(who, 'notes', `Read ${next.length} notes from ${v.name}`); return { vault: v.id, notes: seen.size, updated: next.length, removed: gone.length };
}
export const scanVaults = (ids, o) => vaults().filter(v => !ids?.length || ids.includes(v.id)).map(v => { try { return scanVault(v, o); } catch (e) { return { vault: v.id, error: e.message }; } });
export function forget(id) { tx(() => { for (const n of all('SELECT id FROM notes WHERE vault=?', id)) drop(n.id); }); }

const brief = n => ({ id: n.id, title: n.title, vault: n.vault, path: n.path, tags: JSON.parse(n.tags || '[]'), modified: n.modified });
const quote = w => `"${w.replaceAll('"', '""')}"`, terms = q => q.match(/"[^"]+"|[\p{L}\p{N}_]+/gu) || [];
export function searchNotes({ query = '', vault, tag, limit = 20, offset = 0 } = {}) {
  const where = [], args = []; if (vault) { where.push('n.vault=?'); args.push(vault); } if (tag) { const t = tag.toLowerCase().replace(/^#/, ''); where.push("EXISTS(SELECT 1 FROM json_each(n.tags) WHERE value=? OR value LIKE ? ESCAPE '\\')"); args.push(t, `${t.replace(/[%_\\]/g, '\\$&')}/%`); } const l = terms(query), and = where.length ? ` AND ${where.join(' AND ')}` : '';
  if (!l.length) { if (query.trim()) return { total: 0, items: [] }; const w = where.length ? `WHERE ${where.join(' AND ')}` : ''; return { total: get(`SELECT count(*) c FROM notes n ${w}`, ...args).c, items: all(`SELECT n.* FROM notes n ${w} ORDER BY modified DESC LIMIT ? OFFSET ?`, ...args, limit, offset).map(n => ({ ...brief(n), excerpt: bare(n.body).replace(/\s+/g, ' ').slice(0, 220) })) }; }
  const go = join => { const m = l.map(w => w[0] === '"' ? w : `${quote(w)}*`).join(join); return { total: get(`SELECT count(*) c FROM notes_fts f JOIN notes n ON n.rowid=f.rowid WHERE notes_fts MATCH ?${and}`, m, ...args).c, items: all(`SELECT n.*, snippet(notes_fts,-1,'','','…',36) x FROM notes_fts f JOIN notes n ON n.rowid=f.rowid WHERE notes_fts MATCH ?${and} ORDER BY bm25(notes_fts,12,9,6,5,1) LIMIT ? OFFSET ?`, m, ...args, limit, offset).map(n => ({ ...brief(n), excerpt: n.x.replace(/\s+/g, ' ').trim() })) }; };
  const r = go(' AND '); return r.total || l.length < 2 ? r : { ...go(' OR '), note: 'No note has every word; these have some of them' };
}
/** A note by id, or by a title, alias or path that fits only one. */
export function note(ref) {
  let n = get('SELECT * FROM notes WHERE id=?', ref); if (!n) { const q = String(ref).replace(/^\[\[|\]\]$/g, '').replace(/\.md$/i, '').toLowerCase(), l = all("SELECT * FROM notes WHERE lower(title)=? OR lower(path)=? OR lower(path) LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM json_each(aliases) WHERE lower(value)=?)", q, `${q}.md`, `%/${q.replace(/[%_\\]/g, '\\$&')}.md`, q); if (l.length > 1) fail(`"${ref}" fits ${l.length} notes. Use one of these ids: ${l.slice(0, 8).map(x => x.id).join(', ')}`, 409); n = l[0] || fail(`No note called "${ref}". Search for it first to get its id.`); }
  const same = all('SELECT id,title,path,aliases FROM notes WHERE vault=?', n.vault), low = new Map(); for (const x of same) for (const k of [x.path.replace(/\.md$/i, ''), x.title, path.posix.basename(x.path).replace(/\.md$/i, ''), ...JSON.parse(x.aliases || '[]')]) if (!low.has(k.toLowerCase())) low.set(k.toLowerCase(), x.id);
  const names = new Set([...low].filter(([, id]) => id === n.id).map(([k]) => k)), v = vaults().find(x => x.id === n.vault);
  return { ...brief(n), aliases: JSON.parse(n.aliases || '[]'), text: n.body, links: Object.fromEntries(JSON.parse(n.links || '[]').map(l => [l, low.get(l.toLowerCase()) || null])), backlinks: all('SELECT n.id,n.title FROM notes n WHERE n.vault=? AND n.id<>? AND EXISTS(SELECT 1 FROM json_each(n.links) WHERE lower(value) IN (SELECT value FROM json_each(?)))', n.vault, n.id, JSON.stringify([...names])).map(x => ({ ...x })), obsidian: v && !HOSTED ? `obsidian://open?vault=${encodeURIComponent(path.basename(v.root))}&file=${encodeURIComponent(n.path)}` : null };
}
/** Notes that name an asset by its title or file name. */
export function mentions(r) { if (!get('SELECT 1 x FROM notes LIMIT 1')) return []; const l = [...new Set([r.title, r.path && r.name].filter(s => s && s.length > 3 && terms(s).length))]; if (!l.length) return []; return all('SELECT n.* FROM notes_fts f JOIN notes n ON n.rowid=f.rowid WHERE notes_fts MATCH ? ORDER BY bm25(notes_fts,12,9,6,5,1) LIMIT 20', l.map(quote).join(' OR ')).map(brief); }
export const noteTags = () => all('SELECT value tag, count(*) n FROM notes, json_each(notes.tags) GROUP BY value ORDER BY n DESC LIMIT 200').map(x => ({ ...x }));
export const vaultsInfo = () => vaults().map(v => ({ id: v.id, name: v.name, ...(HOSTED ? {} : { root: slash(v.root) }), notes: get('SELECT count(*) c FROM notes WHERE vault=?', v.id).c }));
export const outgoing = () => ({ vaults: vaults().map(({ id, name }) => ({ id, name })), notes: all(`SELECT ${COLS} FROM notes`) });
export function incoming({ vaults: l, notes }) { tx(() => { run('DELETE FROM notes_fts'); run('DELETE FROM notes'); notes.forEach(put); setState('vaults', l); }); }
