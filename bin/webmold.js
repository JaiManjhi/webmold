#!/usr/bin/env node
import * as commands from '../src/commands.js';
import { Refusal } from '../src/browser.js';
import { bold, dim, hush } from '../src/print.js';

const HELP = `
    ${bold('webmold')}  ${dim('Keep the motion. Swap the brand. See the proof.')}

    init                          Teach your coding agent to use WebMold in this folder
    scan <reference>              Read how a page is built and how it moves
    check <reference> <yours>     Score your page against the live reference: motion, and craft apart
    compare <a> <b>               Film two pages side by side

    ${dim('<yours> is an address such as http://localhost:3000, or a folder with an index.html.')}
    ${dim('check --section 03 measures one section while you build.')}
    ${dim('compare --mobile makes a vertical film of both pages on phones.')}
    ${dim('compare works for any two pages. With a scan of the first, the film carries both scores.')}
`;
// 0 fine, 1 the check found failures in the motion (craft is printed and saved, but never changes this number), 2 could not do it, 3 the page did not wake up and is worth another try, 4 only one screen size was read
const [name, ...args] = process.argv.slice(2), command = ['init', 'scan', 'check', 'compare'].includes(name) ? commands[name] : null;
if (!command || args.includes('--help')) { console.log(HELP); process.exitCode = !name || /^(--?)?h(elp)?$/.test(name) || command ? 0 : 2; }
else try { process.exitCode = await command(args); } catch (error) {
  hush(); console.error(`\n    ${error instanceof Refusal ? error.message : error.code === 'ERR_INVALID_URL' ? `That is not a web address: ${error.input}` : `WebMold hit a problem: ${error.stack}`}\n`);
  process.exitCode = error.code === 'page_not_ready' ? 3 : 2;
}
