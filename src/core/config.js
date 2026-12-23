import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './secrets.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** The installed app is replaced by each update, so everything of yours is kept outside it. */
export const APP = fs.existsSync(path.join(ROOT, 'app.json'));
export const HOME = process.env.LEXICON_HOME ? path.resolve(process.env.LEXICON_HOME) : APP ? path.join(os.homedir(), 'Lexicon') : ROOT;
export const DATA = process.env.LEXICON_DATA ? path.resolve(process.env.LEXICON_DATA) : path.join(HOME, 'data');
export const CONFIG_FILE = process.env.LEXICON_CONFIG ? path.resolve(process.env.LEXICON_CONFIG) : path.join(HOME, 'config.json');
for (const d of ['store', 'thumbs', 'cache']) fs.mkdirSync(path.join(DATA, d), { recursive: true });

export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
export const HOSTED = process.env.LEXICON_MODE === 'hosted';
let cached, stamp = 0, hostedProjects = () => [];
export const provideProjects = fn => { hostedProjects = fn; };
/** Local installs read config.json. A hosted Lexicon has no game folders: its projects arrive with the catalog that is pushed to it. */
export function config() {
  if (HOSTED) return { projects: hostedProjects() };
  if (!fs.existsSync(CONFIG_FILE)) fs.writeFileSync(CONFIG_FILE, JSON.stringify({ port: 4747, projects: [] }, null, 2));
  const m = fs.statSync(CONFIG_FILE).mtimeMs;
  if (!cached || m !== stamp) { cached = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); stamp = m; }
  return cached;
}
export const project = id => config().projects.find(p => p.id === id);
export function saveConfig(next) {
  if (HOSTED) throw new Error('A hosted Lexicon has no local settings file');
  const tmp = CONFIG_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2)); fs.renameSync(tmp, CONFIG_FILE); cached = null;
}

export const slash = p => p.replaceAll('\\', '/');
export const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Small glob: ** any depth, * within a folder, {a,b} alternatives. */
export function glob(pattern) {
  const one = pattern.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\{([^}]*)\}/g, (_, l) => `(?:${l.split(',').join('|')})`)
    .replace(/\*\*\//g, '\u0001').replace(/\*\*/g, '\u0002').replace(/\*/g, '[^/]*').replace(/\u0001/g, '(?:.*/)?').replace(/\u0002/g, '.*');
  return new RegExp(`^${one}$`, 'i');
}
/** Absolute path of `rel` inside `root`, or null when it would step outside. */
export function inside(root, rel) {
  const abs = path.resolve(root, rel), r = path.relative(path.resolve(root), abs);
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)) ? abs : null;
}
