// Builds the apps: Node, Lexicon and what it needs, for each system.
// node packaging/build.js [win-x64 mac-arm64 mac-x64 linux-x64 linux-arm64]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '..'), OUT = path.join(ROOT, 'dist'), { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), WIN = process.platform === 'win32';
const targets = process.argv.length > 2 ? process.argv.slice(2) : ['win-x64', 'mac-arm64', 'mac-x64', 'linux-x64', 'linux-arm64'], NODE = 'https://nodejs.org/dist/latest-v24.x/', NAMES = { win: 'win32', mac: 'darwin', linux: 'linux' };
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: WIN && cmd === 'npm' }), tar = WIN ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', sha = b => crypto.createHash('sha256').update(b).digest('hex');
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); }, put = (f, t, mode) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t, { mode }); };
const sums = new Map((await get(`${NODE}SHASUMS256.txt`)).toString().trim().split('\n').map(l => l.split(/\s+/).reverse())), release = [...sums.keys()].find(n => n.endsWith('-linux-x64.tar.gz')).replace('-linux-x64.tar.gz', '');
/** Node from nodejs.org, checked against its published checksum. */
async function node(name) { const b = await get(NODE + name); if (sha(b) !== sums.get(name)) throw new Error(`${name} does not match its checksum`); return b; }

fs.mkdirSync(OUT, { recursive: true });
for (const t of targets) {
  const [os, cpu] = t.split('-'), work = path.join(OUT, t), top = os === 'mac' ? 'Lexicon.app' : 'Lexicon', base = path.join(work, top), res = os === 'mac' ? path.join(base, 'Contents', 'Resources') : base, app = path.join(res, 'app');
  fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(app, { recursive: true });
  for (const f of ['src', 'web', 'wiki', '.claude/skills', 'package.json', 'package-lock.json', 'LICENSE', 'NOTICE', 'CHANGELOG.md']) if (fs.existsSync(path.join(ROOT, f))) fs.cpSync(path.join(ROOT, f), path.join(app, f), { recursive: true });
  put(path.join(app, 'app.json'), JSON.stringify({ version, target: t }));
  run('npm', ['ci', '--omit=dev', '--no-fund', '--no-audit', '--ignore-scripts', `--os=${NAMES[os]}`, `--cpu=${cpu}`, ...(os === 'linux' ? ['--libc=glibc'] : [])], app);
  if (!fs.existsSync(path.join(app, 'node_modules', '@img', `sharp-${NAMES[os]}-${cpu}`))) throw new Error(`The picture library for ${t} was not installed`);

  // Type definitions, source maps and second builds are never read when Lexicon runs, and thousands of small files unpack slowly.
  const thin = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (/^(dist-types|dist-es)$/.test(e.name) || f.endsWith(path.join('three', 'src'))) fs.rmSync(f, { recursive: true }); else thin(f); } else if (/\.(d\.[cm]?ts|map)$/.test(e.name)) fs.rmSync(f); } }; thin(path.join(app, 'node_modules'));
  const own = f => fs.readFileSync(path.join(HERE, f), 'utf8').replaceAll('\r', '').replaceAll('@VERSION@', version), icon = (f, to) => fs.copyFileSync(path.join(HERE, 'icons', f), path.join(to, f));
  const pack = `${release}-${os === 'mac' ? 'darwin' : 'linux'}-${os === 'win' ? 'x64' : cpu}`; put(path.join(work, 'node.tgz'), await node(`${pack}.tar.gz`)); fs.mkdirSync(path.join(res, 'node'));
  run(tar, ['-xzf', 'node.tgz', '-C', path.relative(work, path.join(res, 'node')), '--strip-components=1', `${pack}/LICENSE`, ...(os === 'win' ? [] : [`${pack}/bin/node`])], work);
  if (os === 'win') { put(path.join(res, 'node', 'node.exe'), await node(`win-${cpu}/node.exe`)); put(path.join(base, 'bin', 'lexicon.cmd'), own('lexicon.cmd').replaceAll('\n', '\r\n')); icon('lexicon.ico', base); }
  else put(path.join(res, 'bin', 'lexicon'), own('lexicon.sh'), 0o755);
  if (os === 'mac') { put(path.join(base, 'Contents', 'Info.plist'), own('Info.plist')); put(path.join(base, 'Contents', 'MacOS', 'Lexicon'), own('mac-app.sh'), 0o755); icon('lexicon.icns', res); }
  if (os === 'linux') { put(path.join(base, 'lexicon.desktop'), own('lexicon.desktop')); icon('lexicon.png', base); }

  const file = path.join(OUT, `lexicon-${t}.${os === 'win' ? 'zip' : 'tar.gz'}`); fs.rmSync(file, { force: true });
  if (os === 'win' && !WIN) run('zip', ['-qr', file, top], work); else run(tar, [os === 'win' ? '-acf' : '-czf', path.relative(work, file), top], work);
  console.log(`${path.basename(file)} ${(fs.statSync(file).size / 1e6).toFixed(0)} MB`);
}
for (const f of ['install.ps1', 'install.sh']) fs.copyFileSync(path.join(HERE, f), path.join(OUT, f));
fs.writeFileSync(path.join(OUT, 'SHA256SUMS'), fs.readdirSync(OUT).filter(f => /^lexicon-.*\.(zip|gz)$/.test(f)).sort().map(f => `${sha(fs.readFileSync(path.join(OUT, f)))}  ${f}\n`).join(''));
