// How the commands write to the terminal. People get color, symbols and one line that keeps moving. Agents and files get plain words.
const live = Boolean(process.stdout.isTTY), color = live && !process.env.NO_COLOR, paint = code => t => color ? `\x1b[${code}m${t}\x1b[0m` : `${t}`;
export const dim = paint(2), bold = paint(1), red = paint(31), green = paint(32), yellow = paint(33);
export const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const secs = ms => `${Math.round(ms / 1000)}s`;

// The old Windows console has no check mark in its font.
const rich = process.platform !== 'win32' || process.env.WT_SESSION || process.env.TERM_PROGRAM, SIDE = 4, LABEL = 18;
const MARKS = live ? { ok: green(rich ? '✓' : '√'), bad: red(rich ? '✕' : '×'), no: dim(rich ? '✕' : '×'), odd: yellow('!'), none: dim('·') } : { ok: 'ok', bad: 'FAIL', no: '-', odd: '!', none: '-' }, WIDE = live ? 1 : 4;
const mark = name => name ? MARKS[name] + ' '.repeat(WIDE - (live ? 1 : MARKS[name].length)) : ' '.repeat(WIDE);
const room = () => Math.min(100, process.stdout.columns || 100);
/** Breaks a text at the spaces. */
function fold(text, width) { const rows = ['']; for (const w of String(text).split(' ')) { if (rows.at(-1) && rows.at(-1).length + w.length + 1 > width) rows.push(w); else rows[rows.length - 1] += (rows.at(-1) ? ' ' : '') + w; } return rows; }

const print = text => { hush(); console.log(text); };
export const gap = () => print('');
export const title = (name, about) => print(`\n${' '.repeat(SIDE)}${bold(name)}  ${dim(about)}\n`);
/** One big fact, and what it means below it. */
export function headline(fact, meaning) { print(`${' '.repeat(SIDE)}${bold(fact)}`); if (meaning) for (const row of fold(meaning, room() - SIDE)) print(`${' '.repeat(SIDE)}${dim(row)}`); }
/** `mark  label  text`, with everything below everything else. `mark` is ok, bad, no, odd, none or empty. */
export function row(name, label, text = '', soft = '') {
  const start = SIDE + WIDE + 2 + LABEL, rows = fold(text, Math.max(30, room() - start)), head = `${' '.repeat(SIDE)}${mark(name)}  ${label.padEnd(LABEL - 1)} `;
  rows.forEach((words, i) => print(`${i ? ' '.repeat(start) : head}${words}${soft && i === rows.length - 1 ? dim(`  ${soft}`) : ''}`.trimEnd()));
}
export const next = (text, command) => print(`\n${' '.repeat(SIDE)}${bold('Next')}  ${text}${command ? `\n${' '.repeat(SIDE + 6)}${command}` : ''}\n`);

// ---------- the line that keeps moving ----------
let busy = null;
/** What is going on right now. Only a terminal shows it, and the next real line takes its place. */
export function status(text, share = null) {
  if (!live) return; busy ??= { begun: Date.now(), timer: setInterval(draw, 1000).unref() }; busy.text = text; busy.share = share; draw();
}
function draw() {
  const bar = busy.share === null ? '' : `  ${bold('━'.repeat(Math.round(busy.share * 24)))}${dim('━'.repeat(24 - Math.round(busy.share * 24)))} ${String(Math.round(busy.share * 100)).padStart(3)}%`;
  process.stdout.write(`\r\x1b[2K${' '.repeat(SIDE)}${MARKS.none}  ${busy.text}${bar}${dim(`  ${secs(Date.now() - busy.begun)}`)}`);
}
export function hush() { if (!busy) return; clearInterval(busy.timer); busy = null; process.stdout.write('\r\x1b[2K'); }
