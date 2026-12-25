import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads the facts written in a sound file: how long it is, channels, sample rate, format, loop points and name.
 * Only the headers are read where the format allows it, so a library of long recordings stays quick to scan.
 * A field that the file does not state is left out.
 */
const LATIN = b => b.toString('latin1'), clean = s => s?.replace(/\0+$/, '').replaceAll('\0', ' ').trim() || undefined;
const round = (n, d = 1000) => Number.isFinite(n) && n > 0 ? Math.round(n * d) / d : undefined;
function reader(abs) {
  const fd = fs.openSync(abs, 'r'), size = fs.fstatSync(fd).size;
  return { size, close: () => fs.closeSync(fd), at(pos, n) { const b = Buffer.alloc(Math.max(0, Math.min(n, size - pos))); return b.length ? b.subarray(0, fs.readSync(fd, b, 0, b.length, pos)) : b; } };
}
const extOf = f => f.split('.').pop().toLowerCase();

// WAV, and the larger RF64 kind
const WAVE = { 1: 'PCM', 2: 'ADPCM', 3: 'float', 6: 'A-law', 7: 'u-law', 17: 'ADPCM', 85: 'MP3' };
function wav(r) {
  const o = { codec: 'PCM' }; let pos = 12, long, frame, bytes, rate; const h = LATIN(r.at(0, 12)); if (!/^(RIFF|RF64)/.test(h) || h.slice(8) !== 'WAVE') return null;
  for (let i = 0; i < 200 && pos + 8 <= r.size; i++) {
    const c = r.at(pos, 8), id = LATIN(c.subarray(0, 4)), n = c.readUInt32LE(4), body = pos + 8;
    if (id === 'ds64') long = Number(r.at(body, 16).readBigUInt64LE(8));
    else if (id === 'fmt ') { const f = r.at(body, Math.min(n, 40)); let tag = f.readUInt16LE(0); if (tag === 0xfffe && f.length >= 26) tag = f.readUInt16LE(24); o.channels = f.readUInt16LE(2); o.rate = f.readUInt32LE(4); rate = f.readUInt32LE(8); frame = f.readUInt16LE(12); o.bits = f.readUInt16LE(14) || undefined; o.codec = WAVE[tag] ?? 'other'; }
    else if (id === 'data') { bytes = n === 0xffffffff ? long ?? r.size - body : Math.min(n, r.size - body); if (n === 0xffffffff) { pos = body + bytes + bytes % 2; continue; } }
    else if (id === 'smpl' && n >= 60) { const s = r.at(body, 60); if (s.readUInt32LE(28)) o.loop = [s.readUInt32LE(44), s.readUInt32LE(48)]; }
    else if (id === 'LIST' && n < 1e6) { const l = r.at(body, n); if (LATIN(l.subarray(0, 4)) === 'INFO') for (let p = 4; p + 8 <= l.length;) { const k = LATIN(l.subarray(p, p + 4)), m = l.readUInt32LE(p + 4), v = clean(l.subarray(p + 8, p + 8 + m).toString()); if (k === 'INAM') o.title = v; if (k === 'IART') o.artist = v; p += 8 + m + m % 2; } }
    pos = body + n + n % 2;
  }
  if (!o.rate || bytes === undefined) return null; o.seconds = o.codec === 'PCM' || o.codec === 'float' ? bytes / frame / o.rate : bytes / rate; if (o.loop) o.loop = o.loop.map(x => round(x / o.rate) ?? 0); return o;
}

// AIFF
const extended = b => { const e = b.readUInt16BE(0) & 0x7fff, m = Number(b.readBigUInt64BE(2)); return m * 2 ** (e - 16383 - 63); };
function aiffParts(r) {
  const h = LATIN(r.at(0, 12)); if (!h.startsWith('FORM') || !/AIF[FC]/.test(h.slice(8))) return null; const o = { type: 'NONE' };
  for (let pos = 12, i = 0; i < 200 && pos + 8 <= r.size; i++) {
    const c = r.at(pos, 8), id = LATIN(c.subarray(0, 4)), n = c.readUInt32BE(4), body = pos + 8;
    if (id === 'COMM') { const f = r.at(body, Math.min(n, 24)); o.channels = f.readUInt16BE(0); o.frames = f.readUInt32BE(2); o.bits = f.readUInt16BE(6); o.rate = extended(f.subarray(8, 18)); if (f.length >= 22) o.type = LATIN(f.subarray(18, 22)); }
    else if (id === 'SSND') { const skip = r.at(body, 4).readUInt32BE(0); o.data = body + 8 + skip; o.bytes = Math.min(n - 8 - skip, r.size - o.data); }
    else if (id === 'NAME') o.title = clean(r.at(body, Math.min(n, 400)).toString()); else if (id === 'AUTH') o.artist = clean(r.at(body, Math.min(n, 400)).toString());
    pos = body + n + n % 2;
  }
  return o.rate && o.data ? o : null;
}
const aiff = r => { const a = aiffParts(r); return a && { seconds: a.frames / a.rate, rate: a.rate, channels: a.channels, bits: a.bits, codec: ['NONE', 'sowt', 'twos', 'in24', 'in32'].includes(a.type) ? 'PCM' : a.type.trim(), title: a.title, artist: a.artist }; };
/** Browsers do not open AIFF, so the same samples are written as a WAV. Nothing is lost. */
export function aiffToWav(abs) {
  const r = reader(abs); try {
    const a = aiffParts(r); if (!a) throw new Error('This is not an AIFF sound'); const float = /^fl32$/i.test(a.type), little = a.type === 'sowt'; if (!float && !['NONE', 'sowt', 'twos', 'in24', 'in32'].includes(a.type)) throw new Error(`This AIFF is packed as ${a.type.trim()}, which Lexicon cannot play`);
    const size = Math.ceil(a.bits / 8), frame = size * a.channels, d = Buffer.from(r.at(a.data, Math.min(a.bytes, a.frames * frame)));
    if (size === 1) for (let i = 0; i < d.length; i++) d[i] ^= 128; else if (!little) { const whole = d.subarray(0, d.length - d.length % size); if (size === 2) whole.swap16(); else if (size === 4) whole.swap32(); else for (let i = 0; i < whole.length; i += 3) { const t = whole[i]; whole[i] = whole[i + 2]; whole[i + 2] = t; } }
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length + d.length % 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(float ? 3 : 1, 20); h.writeUInt16LE(a.channels, 22); h.writeUInt32LE(Math.round(a.rate), 24); h.writeUInt32LE(Math.round(a.rate) * frame, 28); h.writeUInt16LE(frame, 32); h.writeUInt16LE(size * 8, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); return Buffer.concat(d.length % 2 ? [h, d, Buffer.alloc(1)] : [h, d]);
  } finally { r.close(); }
}

// MP3 and AAC streams
const V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], RATES = [44100, 48000, 32000], AAC = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
function mp3Frame(b, p) {
  if (p + 4 > b.length || b[p] !== 0xff || (b[p + 1] & 0xe0) !== 0xe0) return null; const v = b[p + 1] >> 3 & 3, layer = b[p + 1] >> 1 & 3, kb = b[p + 2] >> 4, s = b[p + 2] >> 2 & 3; if (v === 1 || layer !== 1 || kb === 0 || kb === 15 || s === 3) return null;
  const one = v === 3, rate = RATES[s] / (one ? 1 : v === 2 ? 2 : 4), kbps = (one ? V1 : V2)[kb], samples = one ? 1152 : 576; return { rate, kbps, samples, channels: b[p + 3] >> 6 === 3 ? 1 : 2, one, size: Math.floor(samples / 8 * kbps * 1000 / rate) + (b[p + 2] >> 1 & 1) };
}
function id3(b, o) {
  const v = b[3], end = Math.min(b.length, 10 + synch(b, 6)); let p = 10; if (v < 3) return; const text = d => { const e = d[0], t = d.subarray(1); return clean(e === 1 || e === 2 ? new TextDecoder(e === 2 || t[0] === 0xfe ? 'utf-16be' : 'utf-16le').decode(t[0] >= 0xfe ? t.subarray(2) : t) : e === 3 ? t.toString() : LATIN(t)); };
  while (p + 10 <= end && b[p]) { const k = LATIN(b.subarray(p, p + 4)), n = v === 4 ? synch(b, p + 4) : b.readUInt32BE(p + 4); if (n <= 0 || p + 10 + n > end) break; if (k === 'TIT2') o.title = text(b.subarray(p + 10, p + 10 + n)); if (k === 'TPE1') o.artist = text(b.subarray(p + 10, p + 10 + n)); p += 10 + n; }
}
const synch = (b, p) => (b[p] & 127) << 21 | (b[p + 1] & 127) << 14 | (b[p + 2] & 127) << 7 | b[p + 3] & 127;
function mp3(r) {
  const o = { codec: 'MP3' }, h = r.at(0, 10); let start = 0; if (LATIN(h.subarray(0, 3)) === 'ID3') { start = 10 + synch(h, 6); id3(r.at(0, Math.min(start, 1 << 18)), o); }
  const b = r.at(start, 1 << 16); let p = 0, f; for (; p < b.length - 4; p++) { f = mp3Frame(b, p); if (f && (p + f.size + 4 > b.length || mp3Frame(b, p + f.size))) break; f = null; } if (!f) return null;
  o.rate = f.rate; o.channels = f.channels; const x = p + 4 + (f.one ? f.channels === 1 ? 17 : 32 : f.channels === 1 ? 9 : 17), mark = LATIN(b.subarray(x, x + 4)); let frames, trim = 0;
  if ((mark === 'Xing' || mark === 'Info') && b.readUInt32BE(x + 4) & 1) { frames = b.readUInt32BE(x + 8); const flags = b.readUInt32BE(x + 4); const lame = x + 8 + 4 + (flags & 2 ? 4 : 0) + (flags & 4 ? 100 : 0) + (flags & 8 ? 4 : 0); if (lame + 24 <= b.length && /^(LAME|Lav[fc])/.test(LATIN(b.subarray(lame, lame + 4)))) trim = (b[lame + 21] << 4 | b[lame + 22] >> 4) + ((b[lame + 22] & 15) << 8 | b[lame + 23]); }
  else if (LATIN(b.subarray(p + 36, p + 40)) === 'VBRI') frames = b.readUInt32BE(p + 50);
  const bytes = r.size - start - p; if (frames) o.seconds = (frames * f.samples - trim) / f.rate; else { const all = r.at(start + p, Math.min(bytes, 1 << 28)); let q = 0, n = 0, g; while ((g = mp3Frame(all, q))) { n++; q += g.size; } o.seconds = n * f.samples / f.rate; }
  return o;
}
function aac(r) {
  const h = r.at(0, 10), b = r.at(LATIN(h.subarray(0, 3)) === 'ID3' ? 10 + synch(h, 6) : 0, 1 << 28), o = { codec: 'AAC' }; let p = 0, n = 0;
  while (p + 7 <= b.length && b[p] === 0xff && (b[p + 1] & 0xf6) === 0xf0) { const size = (b[p + 3] & 3) << 11 | b[p + 4] << 3 | b[p + 5] >> 5; if (size < 7) break; if (!n) { o.rate = AAC[b[p + 2] >> 2 & 15]; o.channels = (b[p + 2] & 1) << 2 | b[p + 3] >> 6; } n += (b[p + 6] & 3) + 1; p += size; }
  if (!n || !o.rate) return null; o.seconds = n * 1024 / o.rate; return o;
}

// Ogg Vorbis, Opus and FLAC, which share the way names are written
function comments(b, p, o) {
  try { p += 4 + b.readUInt32LE(p); const n = Math.min(b.readUInt32LE(p), 200); p += 4; const all = {}; for (let i = 0; i < n && p + 4 <= b.length; i++) { const m = b.readUInt32LE(p), t = b.subarray(p + 4, p + 4 + m).toString(), at = t.indexOf('='); if (at > 0) all[t.slice(0, at).toUpperCase()] = t.slice(at + 1); p += 4 + m; }
    o.title = clean(all.TITLE); o.artist = clean(all.ARTIST); const s = Number(all.LOOPSTART), e = Number(all.LOOPEND ?? s + Number(all.LOOPLENGTH)); if (all.LOOPSTART !== undefined && e > s) o.loop = [s, e].map(x => round(x / o.rate) ?? 0); } catch { /* a damaged name is no reason to lose the rest */ }
}
function ogg(r) {
  const b = r.at(0, 1 << 16); if (LATIN(b.subarray(0, 4)) !== 'OggS') return null; const p = 27 + b[26], id = LATIN(b.subarray(p, p + 8)), o = {}; let skip = 0;
  if (id.startsWith('\x01vorbis')) { o.codec = 'Vorbis'; o.channels = b[p + 11]; o.rate = b.readUInt32LE(p + 12); } else if (id === 'OpusHead') { o.codec = 'Opus'; o.channels = b[p + 9]; o.rate = 48000; skip = b.readUInt16LE(p + 10); } else if (id.startsWith('\x7fFLAC')) { o.codec = 'FLAC'; const s = p + 13 + 4; o.rate = b.readUIntBE(s + 10, 3) >> 4; o.channels = (b[s + 12] >> 1 & 7) + 1; } else return null;
  if (o.codec !== 'FLAC') { const mark = o.codec === 'Opus' ? 'OpusTags' : '\x03vorbis', c = b.indexOf(mark, p, 'latin1'); if (c > 0) comments(b, c + mark.length, o); }
  const serial = b.readUInt32LE(14); for (let span = 1 << 16; ; span *= 8) { const from = Math.max(0, r.size - span), t = r.at(from, span); for (let at = t.lastIndexOf('OggS'); at >= 0; at = at ? t.lastIndexOf('OggS', at - 1) : -1) if (at + 27 <= t.length && t.readUInt32LE(at + 14) === serial) { const g = t.readBigInt64LE(at + 6); if (g > 0n) { o.seconds = (Number(g) - skip) / o.rate; return o; } } if (!from) return o; }
}
function flac(r) {
  const h = r.at(0, 10); let pos = LATIN(h.subarray(0, 3)) === 'ID3' ? 10 + synch(h, 6) : 0; if (LATIN(r.at(pos, 4)) !== 'fLaC') return null; pos += 4; const o = { codec: 'FLAC' };
  for (let i = 0; i < 100; i++) { const c = r.at(pos, 4); if (c.length < 4) break; const n = c.readUIntBE(1, 3), type = c[0] & 127; if (type === 0) { const s = r.at(pos + 4, 34); o.rate = s.readUIntBE(10, 3) >> 4; o.channels = (s[12] >> 1 & 7) + 1; o.bits = ((s[12] & 1) << 4 | s[13] >> 4) + 1; o.seconds = ((s[13] & 15) * 2 ** 32 + s.readUInt32BE(14)) / o.rate; } if (type === 4 && n < 1e6) comments(r.at(pos + 4, n), 0, o); if (c[0] & 128) break; pos += 4 + n; }
  return o.rate ? o : null;
}

// M4A
function m4a(r) {
  const o = {}; let sound = false;
  const walk = (from, to, depth) => { for (let p = from, i = 0; p + 8 <= to && i < 500; i++) {
    const h = r.at(p, 16); if (h.length < 8) return; let n = h.readUInt32BE(0), skip = 8; const id = LATIN(h.subarray(4, 8)); if (n === 1 && h.length === 16) { n = Number(h.readBigUInt64BE(8)); skip = 16; } if (n === 0) n = to - p; if (n < skip) return; const body = p + skip, end = Math.min(to, p + n);
    if (['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'ilst'].includes(id) && depth < 8) walk(body, end, depth + 1); else if (id === 'meta') walk(body + 4, end, depth + 1);
    else if (id === 'mvhd') { const b = r.at(body, 32), v = b[0]; o.seconds = v ? Number(b.readBigUInt64BE(24)) / b.readUInt32BE(20) : b.readUInt32BE(16) / b.readUInt32BE(12); } else if (id === 'hdlr') { if (LATIN(r.at(body + 8, 4)) === 'soun') sound = true; }
    else if (id === 'stsd') { const b = r.at(body, 44), k = LATIN(b.subarray(12, 16)); if (['mp4a', 'alac', 'Opus', 'fLaC'].includes(k)) { o.codec = { mp4a: 'AAC', alac: 'Apple Lossless', fLaC: 'FLAC' }[k] ?? k; o.channels = b.readUInt16BE(32); o.rate = b.readUInt16BE(40) || undefined; } }
    else if (depth && /^\xa9(nam|ART)$/.test(id)) { const v = clean(r.at(body + 16, Math.min(end - body - 16, 400)).toString()); if (id.endsWith('nam')) o.title = v; else o.artist = v; }
    p += n;
  } }; walk(0, r.size, 0); return sound ? o : null;
}

const READ = { wav, aif: aiff, aiff, mp3, ogg, oga: ogg, opus: ogg, flac, m4a, aac: r => aac(r) ?? m4a(r) };
/** Facts from the file, or null when the ending is not one it reads. `error` is set when the contents are not what the ending says. */
export function soundInfo(abs, ext = extOf(abs)) {
  const read = READ[ext]; if (!read) return null; const r = reader(abs);
  try { const o = read(r); if (!o) return { error: 'The contents do not match the file ending, or the file is damaged' }; o.seconds = round(o.seconds); if (o.seconds) o.kbps = Math.round(r.size * 8 / o.seconds / 1000); for (const k in o) if (o[k] === undefined) delete o[k]; return o; } catch { return { error: 'The sound could not be read. It may be damaged' }; } finally { r.close(); }
}

/** What a sound is for. The nearest folder that says so wins, then the file name, then the length. */
const GROUPS = [
  ['voice', /^(voices?( (work|samples?|lines?|takes?))?|voice ?overs?|vo|speech|dialog(ue)?s?|narration|narrator|barks?|announcers?|lines)$/, /\b(voice|voiceover|vo|speech|dialog(ue)?|narrat(ion|or)|announcer)\b/],
  ['ambience', /^(ambien(ce|ces|t)|ambi|atmos(phere)?s?|environment sounds?|room ?tones?)$/, /\b(ambien(ce|t)|atmos(phere)?|room ?tone|birdsong|crickets)\b/],
  ['music', /^(music|musics|songs?|bgm|soundtracks?|sound ?tracks?|ost|scores?|themes?|jingles?|stingers?|tunes?)$/, /\b(music|song|bgm|soundtrack|ost|theme|jingle|anthem|waltz|remix)\b/],
  ['interface sound', /^(ui|interface|menus?|hud|gui)$/, /\b(ui|menu|button|hover|click|tick|notification)\b/],
  ['sound effect', /^(sfx|fx|effects?|sound ?effects?|sounds? ?fx|foley|soundfx|one ?shots?)$/, /\b(sfx|foley|explosion|blast|engine|impact|hit|crash|whoosh|gun|shot|footsteps?|skid|splash|thud|boom)\b/],
];
export const AUDIO_KINDS = GROUPS.map(g => g[0]);
export const words = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[-_.\s]+/g, ' ').trim();
export function audioCategory(rel, seconds) {
  const parts = rel.replaceAll('\\', '/').split('/'), name = words(parts.pop().replace(/\.[^.]+$/, ''));
  for (const p of parts.reverse()) { const w = words(p), g = GROUPS.find(g => g[1].test(w)); if (g) return g[0] === 'sound effect' && GROUPS[3][2].test(name) && /^(ui|menu)\b/.test(name) ? 'interface sound' : g[0]; }
  return GROUPS.find(g => g[2].test(name))?.[0] ?? (seconds >= 45 ? 'music' : 'sound effect');
}
/** Two files with the same one of these are the same piece at different stages: a master, a project and the file the game loads. */
export const pieceOf = f => words(path.basename(f).replace(/\.[^.]+$/, '')).replace(/ (master(ed)?|final|mix(down)?|bounce|export)$/, '').replaceAll(' ', '-');

/** Files that hold a piece of music as it is worked on, with the recordings they name. */
export const MUSIC_PROJECTS = new Set('loop loopproj scsession scraft aup3 rpp flp als ptx cpr'.split(' '));
export function recordingsIn(abs) {
  if (!['loop', 'loopproj', 'scsession', 'scraft', 'rpp'].includes(extOf(abs)) || fs.statSync(abs).size > 2e7) return [];
  const t = fs.readFileSync(abs, 'utf8'), out = new Set(); for (const m of t.matchAll(/"([^"\r\n]{1,300}\.(?:wav|aiff?|flac|mp3|ogg|opus|m4a))"/gi)) out.add(m[1].replaceAll('\\\\', '/').replaceAll('\\', '/')); return [...out];
}
