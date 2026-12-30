# webmold

**Keep the motion. Swap the brand. See the proof.**

<img src="docs/bilge-pair.webp" width="100%" alt="Left, the original site of ChainGPT: a robot turns, then a cube shows one product after another. Right, our version, Bilge & Daughters: an octopus in a brass diving helmet turns, then holds one job after another. Both scroll in step.">

<sub>**Left, the original:** [chaingpt.org](https://www.chaingpt.org/), by ChainGPT. **Right, ours:** Bilge & Daughters, a made-up firm that repairs things under water. The words, octopus, pictures, colors and code are ours, the layout and motion were learned from the original. Motion 64 of 64 scenes, craft 93%. The 3D is not scored, and the scan could not prove 28 more scenes. ChainGPT is not connected to WebMold. [All five pairs](#five-pages-five-other-brands)</sub>

The motion check and proof video for AI-built websites. Your coding agent reads how a page is built, how it answers a visitor and how it moves, then builds yours with your own brand, words and pictures. WebMold measures both pages and films them side by side.

In your project folder:

```
npx webmold init
```

Then tell Claude Code, Cursor or Codex:

> Rebuild linear.app for my brand with the webmold skill.

It runs on your computer, with the Chrome or Edge you already have and Node 22 or newer. No account, no server, no API key.

Want changes that are not in an npm release yet? Run `npm install --save-dev github:JaiManjhi/webmold` first, then the same command.

## Five pages, five other brands

A coding agent built every page on the right. The first one is at the top of this page, the last one is under [Your own product in it](#your-own-product-in-it).

<img src="docs/oddglove-pair.webp" width="100%" alt="Left, the original site of Trevor Noah: a cut-out head is peeled off the page like a sticker, then the page tears open. Right, our version, Odd Glove: a suitcase with a face is peeled off, and the page tears the same way.">

<sub>**Left, the original:** [trevornoah.com](https://www.trevornoah.com/), built by [OFF+BRAND](https://www.itsoffbrand.com/). **Right, ours:** Odd Glove, a made-up lost property office. The words, suitcase, pictures, colors and code are ours, the layout and motion were learned from the original. It is mostly 3D and was rebuilt by eye, so only 3 scenes could be scored. All 3 match, craft 96%. Neither Trevor Noah nor OFF+BRAND is connected to WebMold, and neither recommends it.</sub>

<img src="docs/pfft-pair.webp" width="100%" alt="Left, the original site by SOLAR Digital: a statue, a train and a map for a metro that Odesa does not have. Right, our version, Pfft: a statue of a pigeon, capsules in a glass pipe and a map for a tube post that no town has.">

<sub>**Left, the original:** [metro.solardigital.com.ua](https://metro.solardigital.com.ua/), by [SOLAR Digital](https://solardigital.com.ua/). **Right, ours:** Pfft, a made-up tube post for a made-up town. The words, pigeon, pictures, map and code are ours, the layout and motion were learned from the original. Motion 126 of 128 scenes, craft 94%. The original lays itself out differently from visit to visit, and on some of them we scored far lower. SOLAR Digital is not connected to WebMold.</sub>

<img src="docs/ostrel-pair.webp" width="100%" alt="Left, the original concept by Zajno: a metal heart turns white and lands in the drawing of a chest. Right, our version, Ostrel: a metal tool turns black and lands in the drawing of a circuit board. Both move in step.">

<sub>**Left, the original:** [a concept by Władysław for Zajno](https://dribbble.com/shots/26344236-Website-for-a-Medical-Futuristic-Project), with 3D by Mike and animation by Vito. **Right, ours:** Ostrel(Tap), a made-up tool that finds faults on circuit boards. Its words, colors, tool, drawings and code are ours, its layout and scroll were learned from the original. Both are 3D, so there is no score. Zajno is not connected to WebMold.</sub>

These pictures are short cuts. The whole films, and the same pages on a phone, are in [site/films](site/films) and on the website (`npm run site`).

## Four commands

| | |
|---|---|
| `init` | Teaches your coding agent how to read a scan and how to design with it. Keeps scans out of git. |
| `scan <reference>` | Reads the design system, the interactions and the motion at desktop and phone size. Writes a report you can open, a `DESIGN.md`, and a shot list for your own pictures. One to two minutes, longer on a heavy page. |
| `check <reference> <yours>` | Gives your page two separate scores next to the live reference, motion and craft, tries its hovers and menus, and says what is off and by how much. |
| `compare <a> <b>` | Films two pages side by side. With a scan the film carries both scores. Any other two pages work too, marked "Not scored". `--mobile` makes a tall film of both pages on phones. |

`<yours>` is an address such as `http://localhost:3000`, or a folder with an `index.html`.

## Your own product in it

`init` also installs a small library for the hard half of the job: putting your product, photos and story into a layout that was made for someone else.

> Clone `<link>` with the webmold skill and transplant my own brand into it. My photos, facts and prices are in ./my-product. Use only those facts.

- **Facts first.** Every number, quote and logo slot is filled with something true, or it goes.
- **Photos that fit.** A small tool measures each photo and matches its background and light to the page.
- **A new object gets new proportions,** and backgrounds are checked so they do not tell the old brand's story.
- **A video works too.** The skill has its own path for a page you only have as a screen recording.

<img src="docs/noctave-pair.webp" width="100%" alt="Left, the original site of United Carriers: a crane loads a container onto a truck, then a ship crosses the sea. Right, our version, Noctave: the same crane, truck and ship move a pair of headphones.">

<sub>**Left, the original:** [unitedcarriers.com](https://unitedcarriers.com), built by [Bearplus](https://bear.plus/) and designed by Kenny Ho for United Carriers. **Right, ours:** Noctave Works, made-up headphones. The brand, words, pictures, 3D models and code are ours, the structure, motion, type scale and colors were learned from the original. Neither Bearplus nor United Carriers is connected to WebMold.</sub>

This part is new. We have tried it on brands we made up, not yet on a real product. A coding agent wrote all five pages. The Zajno original is their own video, the other four are our screen recordings of the live sites. `compare` films two pages like this for you, with your scores on it. Ostrel and Noctave were never scored against the design they learned from.

## What a scan leaves you

Everything is in `.webmold/pages/<page>/`.

| | |
|---|---|
| `report.html` | Four tabs: the motion timeline, live samples of every interaction, the design system, and what to draw or photograph. |
| `DESIGN.md` | Colors by job with their contrast, type at both sizes, free stand-ins for paid fonts, depth, corners, spacing and a `:root` block. It follows the open [DESIGN.md](https://github.com/google-labs-code/design.md) format, so other tools can read it too. |
| `interactions.md` | Hovers, presses, tabs, folds, menus, the phone menu and loops, each with CSS. |
| `visuals.json`, `shots.md` | A build plan for every canvas, video and drawing, and a brief for every picture. |
| `sections/` | One file per section for your agent. |

## What the scores mean

**Motion.** A scene is one thing that moves: a header that stays, a block that holds still, a picture that follows the scroll, a list that takes turns, a card that fades in.

A scene matches when distance, position and curve are within 5% of the live page, and waits between parts are within 0.12 seconds. Your first full score is saved for good, next to the latest one.

**Craft.** Type sizes and line heights, section heights, columns, container and sides next to the reference, at 1440 and 390 px. Contrast of 4.5 to 1, nothing wider than the phone, nothing too small for a finger. Missing pictures, empty boxes, dead links. And the habits that give a generated page away: a default font nobody chose, purple glows, gradient headlines, filler. It is the share of checks that pass, rounded down, and it is never added to the motion score.

Craft finds mistakes. It cannot tell you whether the page is any good.

## Limits

| | |
|---|---|
| **Pages it has never seen** | 37 of 57 scenes proven (65%) in our last test on five new sites. 3 were missed without a warning. On the 14 sites we practiced on it is 89%. |
| **3D, canvas and video** | Can't be molded. You get the size, the mood and a brief for something of your own. |
| **Loops, self-running demos, small drawings** | Listed when found, not promised. |
| **Interactions** | Only what is safe to try: nothing that leaves the page, sends a form or writes to a server. One tab, one fold, one menu and one phone menu per page. |
| **Your colors, words and pictures** | Not compared. They are yours. |
| **The film** | Starts after the opening animation. `check` covers the opening. |

Look at the reference yourself before you trust a scan. What WebMold could not read is in the report, in plain words.

More answers, a comparison with other ways to do this, and the list of what is scored are in [docs/FAQ.md](docs/FAQ.md).

## What you may take

Structure, rhythm and motion. Nothing else. A page's words, name, logo, pictures, videos and fonts stay where they are. The skill tells your agent so, and `check` points out sentences, pictures and the brand name if they were left behind.

Scans and films show someone else's site. `init` adds `.webmold/` to your `.gitignore`. If you publish a film of a page that is not yours, ask its makers first. At the very least name them, link to them, and take it down when they say so.

**Is something here too close to your work, or would you rather not be named?** [Open a removal request on GitHub](https://github.com/JaiManjhi/webmold/issues/new?title=Removal%20request&body=Which%20picture%2C%20film%20or%20page%20is%20it%20about%3F%0A%0A%0AWhat%20is%20yours%3F%20A%20link%20to%20your%20work%20is%20enough.%0A%0A%0AShould%20we%20take%20it%20down%2C%20or%20change%20the%20credit%3F%0A) with the link. It needs a free GitHub account, and anyone can read it. We take it offline first and talk about it second.

## Working on WebMold

```
npm install
npm test
npm run site
```

`npm run site` opens the landing page in `site/`. Our own practice page is at `/practice-page`: scan it and you should get 28 of 28 scenes.

[MIT](LICENSE). The original pages in the films above belong to their makers and are not covered by it.
