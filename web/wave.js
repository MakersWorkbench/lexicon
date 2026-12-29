import { BASE } from './base.js';
/** Decodes a sound, measures it and draws its shape. The renderer uses this to make pictures, and the window uses it for versions that have none. */
const fileUrl = f => `${BASE}/files/${f.hash}.${f.ext}`, db = v => v > 0 ? +(20 * Math.log10(v)).toFixed(1) : null;

/** Very long recordings are read at a lower rate, so that an hour of audio does not fill the memory. */
export async function decode(file, seconds = 0) {
  const r = await fetch(fileUrl(file)); if (!r.ok) throw new Error('The sound could not be fetched'); const data = await r.arrayBuffer();
  try { return await new OfflineAudioContext(1, 1, seconds > 1200 ? 12000 : seconds > 600 ? 24000 : 48000).decodeAudioData(data); } catch { throw new Error('This browser cannot play the sound. It may be damaged'); }
}

/** How loud people hear it, in LUFS, measured the way streaming services do (ITU-R BS.1770). */
export function loudness(b) {
  const rate = b.sampleRate, chans = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
  const shelf = (() => { const f = 1681.974450955533, g = 3.999843853973347, q = 0.7071752369554196, k = Math.tan(Math.PI * f / rate), vh = 10 ** (g / 20), vb = vh ** 0.4996667741545416, a = 1 + k / q + k * k; return [(vh + vb * k / q + k * k) / a, 2 * (k * k - vh) / a, (vh - vb * k / q + k * k) / a, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a]; })();
  const pass = (() => { const f = 38.13547087602444, q = 0.5003270373238773, k = Math.tan(Math.PI * f / rate), a = 1 + k / q + k * k; return [1, -2, 1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a]; })();
  const hop = Math.round(rate / 10), n = Math.max(1, Math.floor(b.length / hop)), power = new Float64Array(n);
  chans.forEach((x, c) => {
    const weight = chans.length > 4 && c > 3 ? 1.41 : chans.length > 5 && c === 3 ? 0 : 1; let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0;
    for (let i = 0; i < b.length; i++) { const v = x[i], s = shelf[0] * v + shelf[1] * a1 + shelf[2] * a2 - shelf[3] * b1 - shelf[4] * b2, o = s - 2 * b1 + b2 - pass[3] * c1 - pass[4] * c2; a2 = a1; a1 = v; b2 = b1; b1 = s; c2 = c1; c1 = o; const k = i / hop | 0; if (k < n) power[k] += weight * o * o; }
  });
  const blocks = []; if (n < 4) blocks.push(power.reduce((s, v) => s + v, 0) / b.length); else for (let i = 0; i + 4 <= n; i++) blocks.push((power[i] + power[i + 1] + power[i + 2] + power[i + 3]) / (4 * hop));
  const lufs = p => -0.691 + 10 * Math.log10(p), mean = l => l.reduce((s, v) => s + v, 0) / l.length, heard = blocks.filter(p => p > 0 && lufs(p) > -70); if (!heard.length) return null; const floor = lufs(mean(heard)) - 10; return +lufs(mean(heard.filter(p => lufs(p) > floor))).toFixed(1);
}

export function measure(b) {
  let peak = 0, first = -1; const chans = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
  for (let i = 0; i < b.length; i++) for (const c of chans) { const v = Math.abs(c[i]); if (v > peak) peak = v; if (first < 0 && v > 0.001) first = i; }
  const silent = peak < 0.001; return { seconds: +b.duration.toFixed(3), peak: db(peak), loudness: silent ? null : loudness(b), lead: silent ? null : +(first / b.sampleRate).toFixed(3), silent: silent || undefined };
}

/** The loudest and the average level in each of `n` slices, from 0 to 1. */
export function shape(b, n) {
  const chans = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), out = []; let top = 0;
  for (let k = 0; k < n; k++) { const from = Math.floor(k * b.length / n), to = Math.max(from + 1, Math.floor((k + 1) * b.length / n)); let hi = 0, sum = 0; for (const c of chans) for (let i = from; i < to && i < c.length; i++) { const v = Math.abs(c[i]); if (v > hi) hi = v; sum += v * v; } out.push([hi, Math.sqrt(sum / ((to - from) * chans.length))]); top = Math.max(top, hi); }
  return top ? out.map(([h, r]) => [h / top, r / top]) : out;
}

/** White on nothing, so the page can tint it to match its theme. */
export function draw(b, width, height, step) {
  const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d'), n = Math.floor(width / step), l = shape(b, n), w = Math.max(1, step * 0.62), mid = height / 2, bar = (x, h, a) => { g.globalAlpha = a; const t = Math.max(w, h * (height - 8)); g.beginPath(); g.roundRect(x, mid - t / 2, w, t, w / 2); g.fill(); };
  g.fillStyle = '#fff'; l.forEach(([hi, rms], i) => { const x = i * step + (step - w) / 2; bar(x, hi, 0.45); bar(x, rms, 1); }); return c;
}

/** What the renderer asks for: a small picture for lists, a wide one for the player, and the measurements. */
export async function job(view) { const b = await decode(view.file, view.seconds); return { still: draw(b, 384, 384, 12).toDataURL('image/webp', 0.9), large: draw(b, 1600, 360, 5).toDataURL('image/webp', 0.9), info: measure(b) }; }
