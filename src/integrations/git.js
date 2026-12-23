import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { inside, project } from '../core/config.js';
import { bundle, need } from '../core/library.js';
import { list } from '../core/versions.js';
import { cleanEnv, redact, refuseSecrets } from '../core/secrets.js';
const exec = promisify(execFile);
const sh = async (cmd, args, cwd) => { try { return (await exec(cmd, args, { cwd, maxBuffer: 1 << 26, windowsHide: true, timeout: 180000, env: cleanEnv({ git: true, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1' }) })).stdout.trim(); } catch (e) { throw new Error(redact((e.stderr || e.message).trim().split('\n').slice(0, 6).join('\n'))); } };
const git = (repo, ...a) => sh('git', ['-c', 'core.quotepath=off', ...a], repo);
export const gh = (repo, ...a) => sh('gh', a, repo);

/** The repository a file belongs to. Games here often keep it in a subfolder. */
function repoOf(p, rel) { let d = path.dirname(inside(p.root, rel)); while (d.length >= p.root.length) { if (fs.existsSync(path.join(d, '.git'))) return d; const up = path.dirname(d); if (up === d) break; d = up; } return null; }
function filesOf(ref) { const r = need(ref), p = project(r.project); if (!r.path) throw new Error(`${r.title} lives inside a model; commit the model`); const set = new Map(); for (const f of list(r.id)[0]?.files || []) { const abs = inside(p.root, f.path), repo = repoOf(p, f.path); if (!fs.existsSync(abs)) continue; if (repo) (set.get(repo) || set.set(repo, []).get(repo)).push(path.relative(repo, abs).replaceAll('\\', '/')); else (set.get(null) || set.set(null, []).get(null)).push(f.path); } return { r, p, set }; }
const WORD = { '??': 'not in git', '!!': 'ignored by git', M: 'changed', A: 'added', D: 'deleted', R: 'renamed' };

export async function status(ref) {
  const { r, set } = filesOf(ref), out = []; for (const [repo, files] of set) { if (!repo) { out.push({ repo: null, files: files.map(f => ({ path: f, state: 'not in a repository' })) }); continue; }
    const s = await git(repo, 'status', '--porcelain', '--ignored', '--', ...files), at = new Map(s.split('\n').filter(Boolean).map(l => [l.slice(3).replace(/^"|"$/g, ''), l.slice(0, 2)])), branch = await git(repo, 'branch', '--show-current').catch(() => ''), remote = await git(repo, 'remote', 'get-url', 'origin').catch(() => null);
    const log = await git(repo, 'log', '-8', '--format=%h%x09%aI%x09%an%x09%s', '--', ...files).catch(() => ''); out.push({ repo, branch, remote: remote?.replace(/\/\/[^@/]+@/, '//'), files: files.map(f => { const c = at.get(f); return { path: f, state: c ? WORD[c.trim()] || WORD[c.trim()[0]] || c : [...at].some(([k, v]) => k.endsWith('/') && f.startsWith(k) && v) ? WORD[[...at].find(([k]) => k.endsWith('/') && f.startsWith(k))[1]] : 'committed' }; }), log: log.split('\n').filter(Boolean).map(l => { const [commit, date, author, subject] = l.split('\t'); return { commit, date, author, subject }; }) }); }
  return { asset: r.id, title: r.title, repositories: out };
}
/** Commits only the named assets' own files. Anything else that is changed or staged is left alone. */
export async function commit(refs, message, branch) {
  const by = new Map(), titles = []; for (const x of refs) { const { r, set } = filesOf(x); titles.push(r.title); for (const [repo, f] of set) if (repo) (by.get(repo) || by.set(repo, new Set()).get(repo)) && f.forEach(q => by.get(repo).add(q)); }
  if (!by.size) throw new Error('None of these files are inside a git repository'); const out = [];
  for (const [repo, set] of by) { const files = [...set]; for (const f of files) refuseSecrets(f, fs.readFileSync(path.join(repo, f))); if (branch) await git(repo, 'switch', '-c', branch).catch(() => git(repo, 'switch', branch)); await git(repo, 'add', '--', ...files); if (!await git(repo, 'diff', '--cached', '--name-only', '--', ...files)) { out.push({ repo, commit: null, note: 'Nothing had changed' }); continue; } await git(repo, 'commit', '-m', message || `Update ${titles.slice(0, 3).join(', ')}`, '--only', '--', ...files); out.push({ repo, branch: await git(repo, 'branch', '--show-current'), commit: await git(repo, 'rev-parse', '--short', 'HEAD'), files }); } return out;
}
export async function push(ref) { const { set } = filesOf(ref), out = []; for (const repo of set.keys()) if (repo) { const b = await git(repo, 'branch', '--show-current'); await git(repo, 'push', '-u', 'origin', b); out.push({ repo, branch: b, remote: (await git(repo, 'remote', 'get-url', 'origin')).replace(/\/\/[^@/]+@/, '//') }); } return out; }
const firstRepo = ref => { const { set, r } = filesOf(ref), repo = [...set.keys()].find(Boolean); if (!repo) throw new Error(`${r.title} is not inside a git repository`); return repo; };
export async function pullRequest(ref, { title, body, draft = true }) { const repo = firstRepo(ref); return { url: await gh(repo, 'pr', 'create', '--title', title, '--body', body || '', ...(draft ? ['--draft'] : [])) }; }
/** Attaches packed assets to a GitHub release, making the release when there is none under that tag. */
export async function release(refs, { tag, title, notes, repo: named }) {
  const cwd = named ? os.tmpdir() : firstRepo(refs[0]), R = named ? ['-R', named] : [], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-rel-'));
  try { const files = []; for (const x of refs) { const b = await bundle(x), f = path.join(dir, b.name); refuseSecrets(b.name, b.data); fs.writeFileSync(f, b.data); files.push(f); } const there = await gh(cwd, 'release', 'view', tag, ...R).then(() => true, () => false); if (there) await gh(cwd, 'release', 'upload', tag, ...files, ...R); else await gh(cwd, 'release', 'create', tag, ...files, '--draft', '--title', title || tag, '--notes', notes || '', ...R); return { tag, draft: !there, files: files.map(f => path.basename(f)), url: await gh(cwd, 'release', 'view', tag, '--json', 'url', '-q', '.url', ...R) }; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
export async function account() { const [g, h] = await Promise.all([sh('git', ['--version']).catch(() => null), sh('gh', ['auth', 'status']).then(t => t, e => e.message)]); return { git: g, github: h ? /Logged in to (\S+) account (\S+)/.exec(h)?.slice(1).join(' as ') || 'not signed in; run: gh auth login' : 'gh is not installed' }; }
