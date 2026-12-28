// Prepares a project: the instructions for coding agents, each in the folder its agent looks in, and a line that keeps scans out of git.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const from = new URL('../skill/', import.meta.url), all = (dir, end) => readdirSync(new URL(dir, from)).filter(file => file.endsWith(end)).map(file => dir + file);
const SKILL = ['SKILL.md', 'CHOREOGRAPHY-CLONE.md', ...all('tools/', '.mjs'), ...all('library/', '.md')].map(file => [file, readFileSync(new URL(file, from), 'utf8')]);
const read = path => existsSync(path) ? readFileSync(path, 'utf8') : null;
const PLACES = [['Claude Code', '.claude'], ['Cursor', '.cursor'], ['Codex', '.agents']];

/** Returns [{ name, file, done }], where done is written, updated, unchanged or kept. A skill of the same name that is not ours is kept. */
export function init(folder) {
  return [...PLACES.map(([name, home]) => {
    const place = `${home}/skills/webmold/`, file = `${place}SKILL.md`, old = read(join(folder, file));
    if (old !== null && !/^# WebMold$/m.test(old)) return { name, file, done: 'kept' };
    const changed = SKILL.filter(([part, text]) => read(join(folder, place, part)) !== text);
    for (const [part, text] of changed) { const path = join(folder, place, part); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); }
    return { name, file, done: old === null ? 'written' : changed.length ? 'updated' : 'unchanged' };
  }), ignore(folder)];
}

/** Scans hold pictures of someone else's site, so git must never take them along. What is already in the file stays as it is. */
function ignore(folder) {
  const path = join(folder, '.gitignore'), old = read(path), row = { name: 'Git', file: '.gitignore' };
  if (old !== null && old.split(/\r?\n/).some(line => /^\/?\.webmold(\/|\/\*{1,2})?$/.test(line.trim()))) return { ...row, done: 'unchanged' };
  const end = old?.includes('\r\n') ? '\r\n' : '\n', before = old ? old + (old.endsWith('\n') ? '' : end) + end : '';
  writeFileSync(path, `${before}# WebMold scans hold pictures of the reference site${end}.webmold/${end}`); return { ...row, done: old === null ? 'written' : 'updated' };
}
