// Putting an update in place: small stand-in apps in a temporary folder are swapped by the real swap.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-update-')), swap = path.join(import.meta.dirname, '..', 'src', 'core', 'swap.js');
Object.assign(process.env, { LEXICON_DATA: path.join(dir, 'data'), LEXICON_CONFIG: path.join(dir, 'config.json'), LEXICON_UPDATES: 'off' });
const free = () => new Promise(r => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)); }); });
const good = v => `import http from 'node:http'; http.createServer((q, r) => { r.end('${v}'); if (q.url === '/stop') process.exit(0); }).listen(+process.argv[2]); setTimeout(() => process.exit(0), 30000);`;
async function run(name, next) {
  const root = path.join(dir, name), at = f => path.join(root, f), port = await free(); for (const [d, code] of [['app', good('old')], ['new', next]]) if (code) { fs.mkdirSync(at(d), { recursive: true }); fs.writeFileSync(at(`${d}/main.mjs`), code); }
  fs.copyFileSync(swap, at('swap.mjs')); fs.writeFileSync(at('job.json'), JSON.stringify({ pid: 2 ** 30, app: at('app'), next: at('new'), old: at('old'), version: '9.9.9', node: process.execPath, args: [at('app/main.mjs'), String(port)], port, home: root, result: at('result.json'), tries: 2 }));
  const r = spawnSync(process.execPath, [at('swap.mjs'), at('job.json')], { timeout: 60000, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  return { result: JSON.parse(fs.readFileSync(at('result.json'), 'utf8')), running: await fetch(`http://localhost:${port}/stop`).then(x => x.text()), at };
}

test('a new version takes the place of the old one and is opened', async () => {
  const r = await run('good', good('new')); assert.equal(r.result.ok, true); assert.equal(r.result.version, '9.9.9'); assert.equal(r.running, 'new'); assert.ok(fs.existsSync(r.at('old/main.mjs')));
});
test('a new version that does not start gives way to the old one', async () => {
  const r = await run('broken', 'process.exit(3)'); assert.equal(r.result.ok, false); assert.match(r.result.problem, /did not start/); assert.equal(r.running, 'old');
});
test('when the new version cannot be moved, the old one is put back and opened', async () => {
  const r = await run('missing', null); assert.equal(r.result.ok, false); assert.match(r.result.problem, /Nothing was changed/); assert.equal(r.running, 'old');
});
test('what is new covers every version since the last one seen, and always this one', async () => {
  const { changes } = await import('../src/core/updates.js'), v = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, l = s => changes(s).releases.map(r => r.version);
  assert.deepEqual(l(), [v], 'the changelog has this version'); assert.deepEqual(l(v), [v]); assert.deepEqual(l('99.0.0'), [v]); assert.deepEqual(l('1.4.0').slice(-2), ['1.6.0', '1.5.0']); assert.ok(changes().releases[0].text.length > 40); assert.ok(!changes().releases[0].text.includes('## '));
});
test('only the window app offers to install, and agents never can', async () => {
  const { call, ops } = await import('../src/ops.js'); assert.equal((await call('update_check', { remembered: true })).install, false); await assert.rejects(call('update_install'), /cannot update itself/); assert.equal(ops.update_install.noAgent, true);
});
