import crypto from 'node:crypto';
import { all, db, get, run, tx } from './db.js';

/**
 * The people of a hosted Lexicon. An invite link works once and makes a member; each browser, app or agent of a member holds a key of its own.
 * Only fingerprints of invites and keys are stored, so a copy of the database lets nobody in.
 */
db.exec(`
CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, name TEXT, role TEXT, created INT);
CREATE TABLE IF NOT EXISTS member_keys(id TEXT PRIMARY KEY, member TEXT, hash TEXT UNIQUE, label TEXT, created INT, seen INT);
CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, hash TEXT UNIQUE, member TEXT, name TEXT, role TEXT, created INT, expires INT);
`);
export const ROLES = ['viewer', 'editor', 'admin'];
/** What a role may do: 1 look and download, 2 organize and send games, 3 manage people and remove games. The two shared tokens keep the rights they always had. */
export const rank = role => ({ reader: 1, viewer: 1, editor: 2, admin: 3, owner: 3 }[role] || 0);
export const level = o => o.level || (o.read ? 1 : 2);
const DAY = 864e5, id = () => crypto.randomBytes(6).toString('hex'), secret = () => crypto.randomBytes(32).toString('base64url'), print = s => crypto.createHash('sha256').update(s).digest('hex');
const fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); }, tidy = s => String(s || '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
const named = (name, except) => { const n = tidy(name).slice(0, 40); if (!n) fail('Give a name'); if (['you', 'owner', 'agent', 'lexicon', 'sync'].includes(n.toLowerCase())) fail(`"${n}" is a name Lexicon uses itself. Choose another`); if (all('SELECT id,name FROM members').some(m => m.id !== except && m.name.toLowerCase() === n.toLowerCase())) fail(`There is already a member called ${n}`, 409); return n; };
export const member = ref => all('SELECT * FROM members').find(m => m.id === ref || m.name.toLowerCase() === String(ref).toLowerCase()) || fail(`No member "${ref}"`, 404);

/** Who holds this key, or null. */
export function identify(key) {
  if (!/^lxk_[\w-]{43}$/.test(key || '')) return null; const k = get('SELECT k.id key,k.seen,m.id,m.name,m.role FROM member_keys k JOIN members m ON m.id=k.member WHERE k.hash=?', print(key)); if (!k) return null;
  if (Date.now() - (k.seen || 0) > 6e5) run('UPDATE member_keys SET seen=? WHERE id=?', Date.now(), k.key); return { key: k.key, id: k.id, name: k.name, role: k.role };
}
export function invite({ name, role = 'editor', who }) {
  const m = who ? member(who) : null, n = m ? m.name : named(name), code = secret(), v = { id: id(), expires: Date.now() + 7 * DAY }; run('DELETE FROM invites WHERE expires<? OR lower(name)=lower(?)', Date.now(), n);
  run('INSERT INTO invites VALUES(?,?,?,?,?,?,?)', v.id, print(code), m?.id || null, n, m?.role || role, Date.now(), v.expires); return { ...v, name: n, role: m?.role || role, code };
}
const open = code => get('SELECT * FROM invites WHERE hash=? AND expires>?', print(String(code || '')), Date.now()) || fail('This invite has been used, was canceled or is more than 7 days old. Ask for a new one.', 410);
export const peek = code => { const v = open(code); return { name: v.name, role: v.role, expires: v.expires }; };
export function addKey(who, label) { const key = `lxk_${secret()}`; run('INSERT INTO member_keys VALUES(?,?,?,?,?,?)', id(), who, print(key), tidy(label).slice(0, 60) || 'Browser', Date.now(), Date.now()); return key; }
/** Uses up an invite. */
export const accept = (code, label) => tx(() => { const v = open(code); run('DELETE FROM invites WHERE id=?', v.id); let m = v.member && get('SELECT * FROM members WHERE id=?', v.member); if (v.member && !m) fail('This member was removed', 410); if (!m) { m = { id: id(), name: named(v.name), role: v.role }; run('INSERT INTO members VALUES(?,?,?,?)', m.id, m.name, m.role, Date.now()); } return { key: addKey(m.id, label), name: m.name, role: m.role, joined: !v.member }; });
/** People and roles are for everyone to see; keys only for the member who holds them and for admins. */
export function list(me, admin) {
  const keys = all('SELECT id,member,label,created,seen FROM member_keys ORDER BY created'); return { you: me ? { id: me.id, name: me.name, role: me.role } : null, members: all('SELECT * FROM members ORDER BY created').map(m => ({ id: m.id, name: m.name, role: m.role, joined: m.created, ...(admin || m.id === me?.id ? { keys: keys.filter(k => k.member === m.id).map(({ member: _, ...k }) => ({ ...k, ...(k.id === me?.key ? { current: true } : {}) })) } : {}) })), ...(admin ? { invites: all('SELECT id,name,role,member,expires FROM invites WHERE expires>? ORDER BY created', Date.now()).map(({ member: m, ...v }) => ({ ...v, returning: !!m })) } : {}) };
}
export function setRole(ref, role) { const m = member(ref); run('UPDATE members SET role=? WHERE id=?', role, m.id); run('UPDATE invites SET role=? WHERE member=?', role, m.id); return { ...m, role }; }
export function remove(ref) { const m = member(ref); tx(() => { run('DELETE FROM member_keys WHERE member=?', m.id); run('DELETE FROM invites WHERE member=?', m.id); run('DELETE FROM members WHERE id=?', m.id); }); return m; }
export function cancel(ref) { const v = get('SELECT * FROM invites WHERE id=? OR lower(name)=lower(?)', ref, ref) || fail(`No open invite "${ref}"`, 404); run('DELETE FROM invites WHERE id=?', v.id); return v; }
export function dropKey(k, me, admin) { const o = get('SELECT * FROM member_keys WHERE id=?', k); if (!o || (!admin && o.member !== me?.id)) fail('No such key', 404); run('DELETE FROM member_keys WHERE id=?', k); return o; }
