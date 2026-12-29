// Writes the broken twin of Tiffle: the same page with the two mistakes people make when they rebuild motion by eye.
// 1. The four cards arrive together.  2. The pinned block lets go early.  Run: node make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const from = (f) => readFileSync(new URL(`../tiffle/${f}`, import.meta.url), 'utf8'), to = (f, text) => writeFileSync(new URL(f, import.meta.url), text);
const motion = JSON.parse(from('motion.json')); let changed = 0;
for (const view of Object.values(motion.views)) for (const scene of view.scenes) if (scene.delays?.length === 4) { scene.delays = [0, 0, 0, 0]; changed++; }
if (changed !== 2) throw new Error(`expected the cards on both sizes, found ${changed}`);
to('motion.json', JSON.stringify(motion));
to('index.html', from('index.html').replace('href="style.css"', 'href="../tiffle/style.css"').replaceAll('src="p', 'src="../tiffle/p')
  .replace('</head>', '<meta name="robots" content="noindex">\n<style>.js .track { height: 290svh !important; }</style>\n</head>'));
