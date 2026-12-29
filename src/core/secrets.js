import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * Keys and tokens. Nothing here is written to disk in the clear, put on a command line, or handed to a program that does not need it.
 * Any secret in the environment can come from a file instead: LEXICON_TOKEN_FILE=/run/secrets/token, the way Docker and Kubernetes give them.
 */
const NAMES = ['LEXICON_TOKEN', 'LEXICON_READ_TOKEN', 'LEXICON_REMOTE_TOKEN', 'LEXICON_GOOGLE_CLIENT_SECRET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN'];
for (const n of NAMES) { const f = process.env[`${n}_FILE`]; if (f && !process.env[n]) { try { process.env[n] = fs.readFileSync(f, 'utf8').trim(); } catch (e) { throw new Error(`${n}_FILE could not be read: ${e.code}`); } } }

const SECRET = /(^AWS_|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE_KEY|API_?KEY|ACCESS_KEY|CONNECTION_STRING|DATABASE_URL)/i, GIT = /^(GH|GITHUB)_(ENTERPRISE_)?TOKEN$/;
/** The environment for another program, without secrets. git and gh keep only their own sign-in. */
export const cleanEnv = ({ git = false, ...more } = {}) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !SECRET.test(k) || (git && GIT.test(k)))), ...more });

// Shapes that are a secret and nothing else.
const SURE = [['a private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z]+ )*PRIVATE KEY-----|$)/g], ['an AWS key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g], ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/g], ['an API key', /\b(?:sk-(?:ant-|proj-|svcacct-)?[A-Za-z0-9_-]{32,}|sk_live_[A-Za-z0-9]{20,}|rk_live_[A-Za-z0-9]{20,}|AIza[\w-]{35}|glpat-[\w-]{20,}|npm_[A-Za-z0-9]{36}|xox[abpors]-[\w-]{20,})/g], ['a Lexicon key', /\blxk_[\w-]{43}/g], ['a signed-in session', /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{20,}/g]];
const LIKELY = /((?:password|passwd|secret|token|api[_ -]?key|access[_ -]?key|client[_ -]?secret)["'`]?\s*[:=]\s*["'`]?)(?=[^\s"'`,;]*\d)([^\s"'`,;(){}[\]<>]{8,})/gi, MASK = '[hidden]';
/** Text with every recognizable secret, and every one this Lexicon was given, replaced. */
export function redact(text) {
  if (typeof text !== 'string' || !text) return text; let s = text; for (const n of NAMES) { const v = process.env[n]; if (v?.length >= 8) s = s.replaceAll(v, MASK); }
  for (const [, re] of SURE) s = s.replace(re, MASK); return s.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@:]*:[^\s/@]+@/gi, `$1${MASK}@`).replace(/([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|access_token|token|key)=)[^&\s"']+/gi, `$1${MASK}`).replace(LIKELY, `$1${MASK}`);
}
/** Names each kind of secret found in a text. */
export const secretsIn = text => SURE.filter(([, re]) => { re.lastIndex = 0; const hit = re.test(text); re.lastIndex = 0; return hit; }).map(x => x[0]);
/** Stops a file that holds a key from leaving this computer. */
export function refuseSecrets(name, data) { const s = data.toString('latin1'); for (const [what, re] of SURE) { re.lastIndex = 0; if (re.test(s)) { re.lastIndex = 0; throw Object.assign(new Error(`${name} looks like it contains ${what}, so it was not sent or committed. Take it out of the file first.`), { status: 422 }); } } }

// ---- tokens for hosted Lexicons, kept by the operating system
const NAME = /^[\w-]{1,60}$/, TOKEN = /^[\w.~+/=-]{8,3800}$/, run = (cmd, args, input) => execFileSync(cmd, args, { input, encoding: 'utf8', windowsHide: true, timeout: 60000, env: cleanEnv(), stdio: ['pipe', 'pipe', 'ignore'] }).trim();
const ps = (verb, input) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Add-Type -AssemblyName System.Security; $b = [Convert]::FromBase64String([Console]::In.ReadToEnd()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${verb}($b, $null, 'CurrentUser'))`], input);
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } }, seen = new Map();
export const WHERE = { win32: 'encrypted for your Windows account', darwin: 'your macOS keychain', linux: 'your desktop keyring' }[process.platform];
/** Any text, such as the long sign-ins of Google and Microsoft, in the letters every keychain takes. */
export const keepText = (dir, name, text) => { try { return keep(dir, name, Buffer.from(text).toString('base64url')); } catch (e) { throw new Error(e.message.replace(/^The token/, 'The sign-in').replace(/ Set LEXICON_REMOTE.*$/, '')); } }, recallText = (dir, name) => { const t = recall(dir, name); return t && Buffer.from(t, 'base64url').toString(); };
export function forget(dir, name) { if (!NAME.test(name)) return; seen.delete(name); try { if (process.platform === 'win32') { const f = path.join(dir, 'secrets.json'), { [name]: _, ...rest } = read(f); fs.writeFileSync(f, JSON.stringify(rest), { mode: 0o600 }); } else if (process.platform === 'darwin') run('security', ['delete-generic-password', '-s', 'lexicon', '-a', name]); else run('secret-tool', ['clear', 'service', 'lexicon', 'account', name]); } catch { /* it was not there */ } }
export function keep(dir, name, token) {
  if (!NAME.test(name)) throw new Error('Use letters, numbers, - and _ in the name'); if (!TOKEN.test(token)) throw new Error('That does not look like a token'); const f = path.join(dir, 'secrets.json');
  try {
    if (process.platform === 'win32') fs.writeFileSync(f, JSON.stringify({ ...read(f), [name]: ps('Protect', Buffer.from(token).toString('base64')) }), { mode: 0o600 });
    else if (process.platform === 'darwin') run('security', ['-i'], `add-generic-password -U -s lexicon -a ${name} -w ${token}\n`); else run('secret-tool', ['store', '--label=Lexicon', 'service', 'lexicon', 'account', name], token);
  } catch { throw new Error('The token could not be put in this computer\'s secure storage, so it was not saved. Set LEXICON_REMOTE_TOKEN or LEXICON_REMOTE_TOKEN_FILE instead.'); } seen.delete(name); return WHERE;
}
export function recall(dir, name) {
  if (!NAME.test(name)) return null; if (seen.has(name)) return seen.get(name); let t = null;
  try { if (process.platform === 'win32') { const v = read(path.join(dir, 'secrets.json'))[name]; t = v ? Buffer.from(ps('Unprotect', v), 'base64').toString() : null; } else t = (process.platform === 'darwin' ? run('security', ['find-generic-password', '-s', 'lexicon', '-a', name, '-w']) : run('secret-tool', ['lookup', 'service', 'lexicon', 'account', name])) || null; } catch { t = null; } if (t) seen.set(name, t); return t;
}
