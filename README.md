# webmold

**Keep the motion. Swap the brand. See the proof.**

<img src="docs/ostrel-pair.webp" width="100%" alt="Left, the original concept by Zajno: a metal heart turns white and lands in the drawing of a chest. Right, our version, Ostrel: a metal tool turns black and lands in the drawing of a circuit board. Both move in step.">

<sub>**Left, the original:** [a concept by Władysław for Zajno](https://dribbble.com/shots/26344236-Website-for-a-Medical-Futuristic-Project), with 3D by Mike and animation by Vito. **Right, ours:** Ostrel(Tap), a made-up tool that finds faults on circuit boards. Its words, colors, tool, drawings and code are ours, its layout and scroll were learned from the original. Both are 3D, so there is no score. Zajno is not connected to WebMold.</sub>

The motion check and proof video for AI-built websites. Your coding agent reads how a page is built, how it answers a visitor and how it moves, then builds yours with your own brand, words and pictures. WebMold measures both pages and films them side by side.

In your project folder:

```
npm install --save-dev github:JaiManjhi/webmold
npx webmold init
```

Then tell Claude Code, Cursor or Codex:

> Rebuild linear.app for my brand with the webmold skill.

It runs on your computer, with the Chrome or Edge you already have and Node 22 or newer. No account, no server, no API key. Once WebMold is on npm, `npx webmold init` alone will do.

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

This part is new. We have tried it on brands we made up, not yet on a real product. A coding agent wrote both of our pages. The first original is Zajno's own video, the second is our screen recording of the live site. `compare` makes a plainer one, with your scores on it. Neither page was scored against the design it learned from.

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

## What you may take

Structure, rhythm and motion. Nothing else. A page's words, name, logo, pictures, videos and fonts stay where they are. The skill tells your agent so, and `check` points out sentences, pictures and the brand name if they were left behind.

Scans and films show someone else's site. `init` adds `.webmold/` to your `.gitignore`. If you publish a film of a page that is not yours, ask its makers first. At the very least name them, link to them, and take it down when they say so.

**Is something here too close to your work, or would you rather not be named?** Write to `[REMOVAL EMAIL, to be added before launch]` with the link. We take it offline first and talk about it second.

## Working on WebMold

```
npm install
npm test
npm run site
```

`npm run site` opens the landing page in `site/`. Our own practice page is at `/practice-page`: scan it and you should get 28 of 28 scenes.

[MIT](LICENSE). The two original films above belong to their makers and are not covered by it.
