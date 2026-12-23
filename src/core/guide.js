import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

/** The wiki, answered in pieces, so an agent can ask how Lexicon works instead of guessing. */
const DIR = path.join(ROOT, 'wiki'); let pages;
export function wiki() {
  return pages ??= fs.readdirSync(DIR).filter(f => f.endsWith('.md') && !f.startsWith('_')).map(f => { const text = fs.readFileSync(path.join(DIR, f), 'utf8'), name = f.slice(0, -3), sections = []; let cur = { heading: '', text: '' }, code = false; for (const l of text.split('\n')) { if (l.startsWith('```')) code = !code; if (!code && /^#{2,3} /.test(l)) { sections.push(cur); cur = { heading: l.replace(/^#+ /, ''), text: '' }; } else cur.text += l + '\n'; } sections.push(cur); return { page: name, title: name.replaceAll('-', ' '), about: text.split(/\n\s*\n/).map(s => s.trim()).find(s => s && !/^[#!<|`>-]/.test(s))?.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' '), text, sections: sections.filter(s => s.text.trim()) }; });
}
const STOP = new Set('a an and are as at be by can do does for from how i in is it lexicon me my of on or that the this to use using what when where which with you your'.split(' ')), stem = w => w.replace(/(ing|ed|es|s)$/, '');
export function guide({ question, page } = {}) {
  const l = wiki(); if (page) { const k = page.toLowerCase().replace(/[^a-z0-9]/g, ''), p = l.find(x => x.page.toLowerCase().replace(/[^a-z0-9]/g, '') === k); if (!p) throw Object.assign(new Error(`There is no page "${page}". The pages are: ${l.map(x => x.page).join(', ')}`), { status: 404 }); return { page: p.page, text: p.text }; }
  if (!question?.trim()) return { pages: l.map(p => ({ page: p.page, about: p.about })), note: 'Give a question to find the sections that answer it, or a page to read all of it.' };
  const words = [...new Set((question.toLowerCase().match(/[a-z0-9_]+/g) || []).filter(w => !STOP.has(w)).map(stem).filter(w => w.length > 1))], all = l.flatMap(p => p.sections.map(s => ({ p, s, head: `${p.title} ${s.heading}`.toLowerCase(), body: s.text.toLowerCase() }))), rare = new Map(words.map(w => [w, Math.log(1 + all.length / (1 + all.filter(x => x.head.includes(w) || x.body.includes(w)).length))]));
  const hits = all.map(x => ({ x, score: words.reduce((n, w) => n + rare.get(w) * ((x.head.includes(w) ? 4 : 0) + Math.min(3, x.body.split(w).length - 1) / (1 + x.body.length / 6000)), 0) * (/Reference$/.test(x.p.page) ? 0.45 : 1) * (words.filter(w => x.head.includes(w) || x.body.includes(w)).length / Math.max(1, words.length)) })).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  return { question, answers: hits.map(({ x }) => ({ page: x.p.page, section: x.s.heading || x.p.title, text: x.s.text.trim().slice(0, 5000) })), ...(hits.length ? {} : { pages: l.map(p => p.page), note: 'Nothing matched. Try other words, or read a page.' }) };
}
