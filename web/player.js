import { BASE } from './base.js';
import { decode, draw } from './wave.js';
/** One sound plays at a time, wherever it was started. The volume here is only this page's own. */
const el = new Audio(); el.preload = 'metadata'; let now = null, points = null, ticking = false;
const SVG = { play: 'M4 2.5v11l9-5.5z', pause: 'M4 2.5h3v11H4zM9 2.5h3v11H9z' }, icon = k => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${SVG[k]}"/></svg>`;
const make = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...kids); return e; };
try { el.volume = Math.min(1, Math.max(0, Number(localStorage.volume ?? 0.8))); } catch { /* keep the usual volume */ }

/** 0.42 s, 12 s or 3:05. `exact` keeps the hundredths of short sounds. */
export function clock(s, exact) { if (s == null || !Number.isFinite(s)) return ''; if (s < 60) return `${exact ? +s.toFixed(2) : s < 10 ? s.toFixed(1) : Math.round(s)} s`; const t = Math.round(s), m = Math.floor(t / 60) % 60, h = Math.floor(t / 3600); return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(t % 60).padStart(2, '0')}`; }
const playing = k => now === k && !el.paused;
function load(key) { if (now === key) return; el.pause(); now = key; points = null; el.loop = false; el.src = `${BASE}/files/${key}`; }
const start = () => el.play().catch(e => { if (e.name !== 'AbortError') window.dispatchEvent(new CustomEvent('sound-failed')); });
export function toggleSound(key = now) { if (!key) return; if (playing(key)) return el.pause(); load(key); if (el.ended) el.currentTime = 0; start(); }
/** Stops what is playing, unless it is the sound that is about to be shown. */
export function stopSound(except) { if (now && now !== except) { el.pause(); el.removeAttribute('src'); el.load(); now = null; sync(); } }

const paint = b => { const on = playing(b.dataset.play); b.setAttribute('aria-pressed', on); b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${b.dataset.name}`); };
function sync() { document.querySelectorAll('[data-play]').forEach(paint); if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
function tick() {
  if (points && el.loop && !el.paused && el.currentTime >= points[1]) el.currentTime = points[0] + (el.currentTime - points[1]);
  const at = el.duration ? el.currentTime / el.duration : 0; document.querySelectorAll('[data-play]').forEach(b => { const w = b.dataset.stage ? b.closest('.deck') : b.closest('.card'); w?.style.setProperty('--at', b.dataset.play === now ? at : 0); if (b.dataset.stage && b.dataset.play === now) w.dispatchEvent(new Event('moved')); });
  if (el.paused) ticking = false; else requestAnimationFrame(tick);
}
for (const e of ['play', 'pause', 'ended', 'seeked', 'loadedmetadata']) el.addEventListener(e, sync);

/** The button on a card. */
export function soundButton(a) { const b = make('button', { className: 'play', onclick: () => toggleSound(a.play) }); b.dataset.play = a.play; b.dataset.name = a.title; paint(b); return b; }

/** The player on an asset's own page: its shape, which can be clicked or dragged, and the controls. */
export function soundStage(stage, d) {
  const v = d.view, key = `${v.file.hash}.${v.file.ext}`; const part = v.loop?.length === 2 && v.loop[1] > v.loop[0] ? v.loop : null; let again = d.autoTags?.includes('loop') || false;
  /** Puts this sound back in the player if another one was started since. */
  const mine = () => { load(key); points = part; el.loop = again; }; mine();
  const wave = make('div', { className: 'wave' }), head = make('i'), strip = make('div', { className: 'strip', role: 'slider', tabindex: '0', 'aria-label': `Position in ${d.title}`, 'aria-valuemin': '0' }, wave, head), time = make('time'), button = make('button', { className: 'btn', onclick: () => { mine(); toggleSound(key); } }); button.dataset.play = key; button.dataset.name = d.title; button.dataset.stage = '1';
  const repeat = make('button', { className: 'btn', textContent: 'Loop', onclick: () => { again = !again; mine(); repeat.setAttribute('aria-pressed', again); } }); repeat.setAttribute('aria-pressed', again);
  const loud = make('input', { type: 'range', min: '0', max: '1', step: '0.01', 'aria-label': 'Volume in Lexicon', oninput: () => { el.volume = Number(loud.value); try { localStorage.volume = loud.value; } catch { /* not kept */ } } }); loud.value = el.volume;
  const row = make('div', { className: 'row' }, button, time, repeat, make('label', {}, 'Volume', loud)), deck = make('div', { className: 'deck' }, strip, row); stage.append(deck); paint(button);
  const length = () => Number.isFinite(el.duration) ? el.duration : v.seconds || 0, show = () => { const s = length(), at = now === key ? el.currentTime : 0; head.style.left = `${s ? at / s * 100 : 0}%`; time.textContent = `${clock(at, s < 60) || '0 s'} / ${clock(s, s < 60)}`; strip.setAttribute('aria-valuemax', s.toFixed(2)); strip.setAttribute('aria-valuenow', at.toFixed(2)); strip.setAttribute('aria-valuetext', `${clock(at, true)} of ${clock(s, true)}`); };
  const seek = s => { mine(); el.currentTime = Math.min(Math.max(0, s), length()); sync(); }, from = e => { const b = strip.getBoundingClientRect(); seek((e.clientX - b.left) / b.width * length()); };
  strip.addEventListener('pointerdown', e => { if (!length()) return; strip.setPointerCapture(e.pointerId); from(e); strip.addEventListener('pointermove', from); const done = () => strip.removeEventListener('pointermove', from); strip.addEventListener('pointerup', done, { once: true }); strip.addEventListener('pointercancel', done, { once: true }); });
  strip.addEventListener('keydown', e => { const by = { ArrowRight: 0.05, ArrowLeft: -0.05 }[e.key]; if (by) { e.preventDefault(); seek(el.currentTime + by * length()); } if (e.key === 'Home') { e.preventDefault(); seek(0); } });
  deck.addEventListener('moved', show); el.addEventListener('loadedmetadata', () => { if (now === key) show(); }, { once: true });
  if (part && v.seconds) for (const p of part) { const m = make('i', { className: 'edge', title: 'Loop point' }); m.style.left = `${p / v.seconds * 100}%`; strip.append(m); }
  el.addEventListener('error', () => { if (now === key && stage.isConnected) deck.replaceChildren(make('p', { textContent: 'This sound would not play. It may be damaged.' })); }, { once: true });
  const mask = url => wave.style.setProperty('--wave', `url("${url}")`); if (v.large) mask(`${BASE}/files/${v.large}.webp`); else { wave.hidden = true; const wait = make('p', { textContent: 'Reading the sound' }); strip.append(wait); decode(v.file, v.seconds).then(b => { mask(draw(b, 1600, 360, 5).toDataURL('image/webp', 0.9)); wave.hidden = false; wait.remove(); }).catch(e => { wait.textContent = e.message; }); }
  show(); if (!document.activeElement?.closest('#asset')) strip.focus({ preventScroll: true }); // or Space would still press the button on the card behind
}
