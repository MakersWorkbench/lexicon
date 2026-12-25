// A made-up game with sounds, named the way real games name them: put together while the code runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-audio-')), game = path.join(dir, 'game'); process.env.LEXICON_DATA = path.join(dir, 'data'); process.env.LEXICON_CONFIG = path.join(dir, 'config.json');
const G = (f, t) => { const to = path.join(game, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, t); };
/** A tone as WAV samples. `lead` is silence before it, and `loop` writes loop points. */
function wav(seconds, { hz = 440, rate = 8000, channels = 1, lead = 0, level = 0.5, loop } = {}) {
  const n = Math.round(seconds * rate), d = Buffer.alloc(n * channels * 2); for (let i = 0; i < n; i++) for (let c = 0; c < channels; c++) d.writeInt16LE(i < lead * rate ? 0 : Math.round(Math.sin(i / rate * hz * 2 * Math.PI) * level * 32767), (i * channels + c) * 2);
  const chunk = (id, b) => { const h = Buffer.alloc(8); h.write(id); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); }, f = Buffer.alloc(16); f.writeUInt16LE(1, 0); f.writeUInt16LE(channels, 2); f.writeUInt32LE(rate, 4); f.writeUInt32LE(rate * channels * 2, 8); f.writeUInt16LE(channels * 2, 12); f.writeUInt16LE(16, 14);
  const s = Buffer.alloc(60); if (loop) { s.writeUInt32LE(1, 28); s.writeUInt32LE(loop[0] * rate, 44); s.writeUInt32LE(loop[1] * rate, 48); } const all = Buffer.concat([Buffer.from('WAVE'), chunk('fmt ', f), ...(loop ? [chunk('smpl', s)] : []), chunk('data', d)]); return chunk('RIFF', all);
}
/** The same samples as AIFF, which keeps them the other way round. */
function aiff(w, rate = 8000) { const at = w.indexOf('data') + 8, d = Buffer.from(w.subarray(at)).swap16(), comm = Buffer.alloc(26); comm.write('COMM'); comm.writeUInt32BE(18, 4); comm.writeUInt16BE(1, 8); comm.writeUInt32BE(d.length / 2, 10); comm.writeUInt16BE(16, 14); const e = Math.floor(Math.log2(rate)); comm.writeUInt16BE(16383 + e, 16); comm.writeBigUInt64BE(BigInt(rate) << BigInt(63 - e), 18); const h = Buffer.alloc(16); h.write('SSND'); h.writeUInt32BE(d.length + 8, 4); const f = Buffer.alloc(12); f.write('FORM'); f.writeUInt32BE(4 + comm.length + h.length + d.length, 4); f.write('AIFF', 8); return Buffer.concat([f, comm, h, d]); }

G('public/sfx/crash1.wav', wav(0.5)); G('public/sfx/crash2.wav', wav(0.6)); G('public/sfx/loop_wind.wav', wav(3, { channels: 2, loop: [0.5, 2.5] })); G('public/sfx/forgotten.wav', wav(0.4, { hz: 300 })); G('public/sfx/nothing.wav', wav(1, { level: 0 })); G('public/sfx/late.wav', wav(1, { lead: 0.3 })); G('public/sfx/broken.wav', 'not a sound at all');
G('public/voice/hello.1a2b3c4d.wav', wav(0.7, { hz: 200 })); G('public/music/night-drive.wav', wav(4)); G('art/music/masters/night-drive-master.wav', wav(4, { channels: 2 })); G('art/music/projects/night-drive.scsession', JSON.stringify({ name: 'night-drive', clips: ['Audio Files/1.wav', 'Audio Files/2.wav'] })); G('art/music/projects/Audio Files/1.wav', wav(1, { hz: 100 })); G('art/music/projects/Audio Files/2.wav', wav(1, { hz: 150 })); G('art/notes/readme.loop', 'just text, not music'); G('art/bell.aif', aiff(wav(1, { hz: 600 })));
G('builds/v1/sfx/crash1.wav', wav(0.9)); G('builds/v1/other/crash2.wav', wav(0.9));
for (const f of ['v1/sfx/crash1.wav', 'v1/other/crash2.wav']) fs.utimesSync(path.join(game, 'builds', f), 1.6e9, 1.6e9);
G('src/sfx.js', "const TAKES = { crash: 2 }, LOOPS = { wind: 1 }, ONE = ['late', 'nothing'];\nconst names = [...Object.keys(LOOPS).map(k => 'loop_' + k), ...ONE];\nfetch(`/sfx/${name}.wav`);\n// 'forgotten' was here once\n");
G('src/voice.js', "import { say } from './lines.js';\naudio.src = `${base()}voice/${id}.${code(text)}.wav`;\nconst song = new Audio('/music/night-drive.wav');\n"); G('src/lines.js', "export const say = [{ id: 'hello', text: 'Hi' }];\n");
fs.writeFileSync(process.env.LEXICON_CONFIG, JSON.stringify({ port: 0, projects: [{ id: 'game', name: 'Game', engine: 'test', root: game.replaceAll('\\', '/'), sources: ['public', 'art'], history: ['builds'], code: ['src'] }] }));
const { call } = await import('../src/ops.js'), { soundInfo, aiffToWav, audioCategory, pieceOf } = await import('../src/scan/audio.js'), get = f => call('get', { id: `game:${f}` }); await call('scan', {});
(await import('sharp')).default.cache(false); // or Windows keeps the pictures open
let server; test.after(async () => { server?.close(); const { closeRenderer } = await import('../src/render/render.js'); await closeRenderer(); const { db } = await import('../src/core/db.js'); db?.close?.(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

test('a sound knows its length, channels and loop points', async () => {
  const d = await get('public/sfx/loop_wind.wav'); assert.equal(d.kind, 'audio'); assert.equal(d.seconds, 3); assert.equal(d.channels, 2); assert.deepEqual(d.details.loop, [0.5, 2.5]); assert.ok(d.autoTags.includes('loop') && d.autoTags.includes('stereo')); assert.equal(d.view.kind, 'audio');
});
test('an AIFF sound keeps every sample in the copy that browsers can play', async () => {
  const w = wav(1, { hz: 600 }), made = aiffToWav(path.join(game, 'art/bell.aif')); assert.deepEqual(made.subarray(44), w.subarray(w.indexOf('data') + 8)); assert.equal(soundInfo(path.join(game, 'art/bell.aif')).seconds, 1); assert.match((await get('art/bell.aif')).play, /^[0-9a-f]{32}\.wav$/);
});
test('folders decide what a sound is for, then its name, then its length', () => {
  assert.equal(audioCategory('public/music/engine.mp3', 3), 'music'); assert.equal(audioCategory('public/voice/hit.mp3', 3), 'voice'); assert.equal(audioCategory('audio/menu-click.mp3', 0.2), 'interface sound'); assert.equal(audioCategory('audio/a.mp3', 90), 'music'); assert.equal(audioCategory('audio/a.mp3', 2), 'sound effect'); assert.equal(pieceOf('masters/Night Drive (x)-master.wav'), 'night-drive-(x)');
});
test('sounds that code names while it runs count as used, and forgotten ones do not', async () => {
  for (const f of ['sfx/crash1.wav', 'sfx/crash2.wav', 'sfx/loop_wind.wav', 'sfx/late.wav', 'voice/hello.1a2b3c4d.wav', 'music/night-drive.wav']) assert.equal((await get(`public/${f}`)).usage, 'used', f); const d = await get('public/sfx/forgotten.wav'); assert.equal(d.usage, 'unused'); assert.deepEqual(d.uses, []); assert.ok((await get('public/sfx/crash1.wav')).uses.some(u => u.file === 'src/sfx.js' && u.line === 1));
});
test('music is linked to its master and its project, and recordings stay inside the project', async () => {
  const song = await get('public/music/night-drive.wav'), master = await get('art/music/masters/night-drive-master.wav'), project = await get('art/music/projects/night-drive.scsession'); assert.equal(master.usage, 'source'); assert.deepEqual(master.source.map(s => s.id), [project.id]); assert.equal(project.category, 'music project'); assert.equal(project.recordings, 2); assert.equal(project.view, null); assert.equal(project.versionList[0].files.length, 3); assert.equal(song.category, 'music');
  await assert.rejects(get('art/music/projects/Audio Files/1.wav'), /No asset/); await assert.rejects(get('art/notes/readme.loop'), /No asset/);
  await call('link_source', { id: song.id, blend: master.id }); assert.deepEqual((await get('public/music/night-drive.wav')).source.map(s => s.id), [master.id]); await assert.rejects(call('link_source', { id: song.id, blend: song.id }), /not another sound/);
});
test('old builds give earlier versions, only from a folder with the same name', async () => {
  const d = await get('public/sfx/crash1.wav'); assert.equal(d.versionList.length, 2); assert.equal((await get('public/sfx/crash2.wav')).versionList.length, 1); const k = await call('compare_versions', { id: d.id, from: 1, to: 2 }); assert.deepEqual(k.figures.seconds, { from: 0.9, to: 0.5 });
  await call('copy_to_project', { id: d.id, project: 'game', folder: 'copied' }); assert.deepEqual(fs.readFileSync(path.join(game, 'copied/crash1.wav')), fs.readFileSync(path.join(game, 'public/sfx/crash1.wav')));
});
test('sounds are found by kind, everyday words and length', async () => {
  const ids = async q => (await call('search', q)).items.map(x => x.title); assert.ok((await ids({ kind: ['audio'] })).length >= 11); assert.equal((await ids({ query: 'kind:sound', sort: 'longest', limit: 1 }))[0].startsWith('Night drive'), true); assert.ok((await ids({ query: 'gust wind loop' })).includes('Loop wind')); assert.deepEqual(await ids({ category: ['voice'] }), ['Hello']); assert.equal((await call('overview')).projects[0].counts.audio, (await call('search', { kind: ['audio'] })).total);
});
test('a player can ask for a piece of a sound', async () => {
  const { handler } = await import('../src/server.js'); server = http.createServer(handler()); await new Promise(r => server.listen(0, '127.0.0.1', r)); const d = await get('public/sfx/crash1.wav'), at = `http://127.0.0.1:${server.address().port}/files/${d.play}`, whole = Buffer.from(await (await fetch(at)).arrayBuffer()), ask = range => fetch(at, { headers: { range } });
  const a = await ask('bytes=10-19'); assert.equal(a.status, 206); assert.equal(a.headers.get('content-type'), 'audio/wav'); assert.equal(a.headers.get('content-range'), `bytes 10-19/${whole.length}`); assert.deepEqual(Buffer.from(await a.arrayBuffer()), whole.subarray(10, 20)); assert.deepEqual(Buffer.from(await (await ask('bytes=-5')).arrayBuffer()), whole.subarray(-5)); assert.equal((await ask(`bytes=${whole.length}-`)).status, 416); assert.equal(whole.length, d.size);
});
test('a waveform is drawn, and silence, late starts and damage are reported', async t => {
  try { const { pictures } = await import('../src/render/render.js'); await pictures(); } catch (e) { return t.skip(e.message); } const d = await get('public/sfx/late.wav'); if (d.renderError && /No Chrome/.test(d.renderError)) return t.skip(d.renderError);
  assert.ok(d.thumb); assert.ok(Math.abs(d.details.peak + 6) < 0.3, `peak ${d.details.peak}`); assert.ok(Math.abs(d.details.lead - 0.3) < 0.01); assert.ok(d.details.loudness < -6 && d.details.loudness > -14, `loudness ${d.details.loudness}`); const { images } = await call('view', { id: d.id }); assert.equal(images[0].label, 'waveform');
  const p = (await call('problems', { project: 'game' })).items, has = (type, name) => p.some(x => x.type === type && x.id.endsWith(name)); assert.ok(has('silent', 'nothing.wav')); assert.ok(has('late sound', 'late.wav')); assert.ok(has('will not open', 'broken.wav')); assert.ok(has('unused', 'forgotten.wav')); assert.ok(!has('unused', 'night-drive-master.wav'));
});
