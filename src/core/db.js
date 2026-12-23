import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA } from './config.js';

export const db = new DatabaseSync(path.join(DATA, 'lexicon.db'), { timeout: 15000 });
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=OFF;
-- rebuilt by every scan
CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY, project TEXT, kind TEXT, name TEXT, title TEXT, path TEXT, ext TEXT, size INT, hash TEXT,
  created INT, created_src TEXT, modified INT, category TEXT, usage TEXT, meta TEXT);
CREATE INDEX IF NOT EXISTS assets_project ON assets(project, kind);
CREATE TABLE IF NOT EXISTS links(project TEXT, src TEXT, dst TEXT, rel TEXT, note TEXT, PRIMARY KEY(src,dst,rel));
CREATE INDEX IF NOT EXISTS links_dst ON links(dst);
CREATE TABLE IF NOT EXISTS refs(project TEXT, asset TEXT, kind TEXT, how TEXT, file TEXT, line INT, text TEXT);
CREATE INDEX IF NOT EXISTS refs_asset ON refs(asset);
CREATE TABLE IF NOT EXISTS copies(project TEXT, asset TEXT, path TEXT, role TEXT, size INT);
CREATE INDEX IF NOT EXISTS copies_asset ON copies(asset);
CREATE TABLE IF NOT EXISTS skins(project TEXT, asset TEXT, name TEXT, ord INT, source TEXT, spec TEXT);
CREATE INDEX IF NOT EXISTS skins_asset ON skins(asset);
CREATE TABLE IF NOT EXISTS filecache(path TEXT PRIMARY KEY, size INT, mtime REAL, hash TEXT, meta TEXT);
CREATE TABLE IF NOT EXISTS thumbs(asset TEXT PRIMARY KEY, key TEXT, still TEXT, turn TEXT, large TEXT, skins TEXT, info TEXT, error TEXT);
CREATE TABLE IF NOT EXISTS blends(hash TEXT PRIMARY KEY, info TEXT, preview TEXT, error TEXT);
-- kept for good
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, asset TEXT, n INT, hash TEXT, size INT, date INT, source TEXT, label TEXT, note TEXT, files TEXT, stats TEXT, author TEXT, UNIQUE(asset, n));
CREATE INDEX IF NOT EXISTS versions_asset ON versions(asset);
CREATE TABLE IF NOT EXISTS curation(asset TEXT PRIMARY KEY, title TEXT, status TEXT, favorite INT, notes TEXT, layout TEXT, source TEXT, tags TEXT, updated INT);
CREATE TABLE IF NOT EXISTS collections(id TEXT PRIMARY KEY, name TEXT, about TEXT, items TEXT, deleted INT, updated INT);
CREATE TABLE IF NOT EXISTS own_skins(asset TEXT, name TEXT, spec TEXT, PRIMARY KEY(asset, name));
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, at INT, who TEXT, what TEXT, text TEXT, assets TEXT);
CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY, value TEXT);
`);
const st = new Map();
const prep = sql => { let s = st.get(sql); if (!s) st.set(sql, s = db.prepare(sql)); return s; };
export const all = (sql, ...a) => prep(sql).all(...a);
export const get = (sql, ...a) => prep(sql).get(...a);
export const run = (sql, ...a) => prep(sql).run(...a);
let depth = 0;
export function tx(fn) {
  if (depth) return fn();
  db.exec('BEGIN IMMEDIATE'); depth++;
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { depth--; }
}
export const setState = (k, v) => run('INSERT INTO state VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));
export const getState = k => { const r = get('SELECT value FROM state WHERE key=?', k); return r ? JSON.parse(r.value) : null; };
/** Everything worth telling the person goes here; the GUI shows it live, whichever process wrote it. */
export function event(who, what, text, assets = []) {
  run('INSERT INTO events(at,who,what,text,assets) VALUES(?,?,?,?,?)', Date.now(), who, what, text, JSON.stringify(assets.slice(0, 200)));
}
