// Shows the landing page on this computer: npm run site. Stop it with Ctrl C.
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hostPage } from './src/host.js';

const { url } = await hostPage(fileURLToPath(new URL('site', import.meta.url)));
console.log(`\n    The landing page is open at ${url}\n    Stop it with Ctrl C.\n`);
if (!process.argv.includes('--quiet')) exec({ win32: `start "" "${url}"`, darwin: `open "${url}"` }[process.platform] ?? `xdg-open "${url}"`);
