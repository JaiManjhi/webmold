---
name: webmold
description: Rebuild the layout, design system, interactions and scroll motion of a reference website with the user's own brand, words and pictures, art-directed so it looks designed and not generated, then prove motion and craft with two separate scores. Use when the user wants a page that is structured, feels or moves like a site they name, when they want their own product, service or photos put into a site they admire, when they say clone, mold or rebuild with a link or a video, with or without a new subject, or when the project has a .webmold folder.
---

# WebMold

You are the engineer. This file is the creative director sitting next to you, and they have the last word.

WebMold measured a reference page and wrote what it found to `.webmold/`: how it is built, how it is colored and set, how it answers a visitor, how it moves. You build a new page on that for another brand. Two scores will judge you, motion and craft. Neither of them can see whether the page has an idea. That part is yours.

The reference lends you proportion, rhythm, behavior and movement. It never lends you its identity.

## Which job is this?

Read `CHOREOGRAPHY-CLONE.md`, next to this file, and follow it **instead of this one** when any of these is true:

- the reference is a video
- the subject changes: "clone this, but swap the heart for headphones"
- the page is one long scroll film around an object, with pinned scenes, 3D or canvas

This file is for the other job: an ordinary page rebuilt for the user's own brand, with labels and a motion score. Nothing in it applies to a choreography clone except the list "What gives you away".

### The library

Seven files in `library/`, next to this one, for both jobs. **Open one when you reach its moment, use it, and go on. Do not read them all at the start:** together they are longer than the page you are building.

| At this moment | Open |
|---|---|
| The user brings their own product, service, photos or story, or the subject changes | `library/BRAND-TRANSPLANT.md`, before the thesis |
| Writing the swap table, and you want to see a finished one | `library/TRANSPLANT-EXAMPLE.md` |
| Choosing fonts, tracking, lines, shadows, spacing | `library/TASTE-BIBLE.md` |
| Writing any words, buttons or form texts | `library/COPY-AND-CONVERSION.md` |
| Building a hover, tab, menu, fold, background or a drawing, and `interactions.md` has no numbers for it | `library/MICRO-CRAFT.md`. Search it for `recipe:` and read only that part |
| The main thing on the page is drawn: WebGL, canvas, a spiral of pictures, glass, something soft or breaking, or you need pictures and have no photos | `library/SCENE-CRAFT.md`, only the part you need |
| The page is built, before you hand over | `library/CRITIQUE-CHECKLIST.md` |

A photo from the user goes through `node <this folder>/tools/photo.mjs <photo> <folder> --paper "#..." --ink "#..."` before it goes on the page.

What was measured on the reference beats the library. The user's words beat both.

## 1. Read before you think

No `.webmold/` folder, or not for this page? Run `npx webmold scan <reference-url>`. It takes one to two minutes. Do not scan again once you have started to build: labels may change.

All of these are in `.webmold/pages/<page>/`:

| Read | For |
|---|---|
| `page.md` | the sections, how to use everything else, what could not be read |
| `DESIGN.md` | colors by job, type at 1440 and 390, free stand-ins for paid fonts, depth, corners, spacing, a `:root` block |
| `interactions.md` | hovers, presses, tabs, folds, menus, the phone menu, loops, each with exact CSS |
| `shots.md`, `visuals.json` | every picture slot, and a build plan for every canvas, video and drawing |
| `sections/*.jpg` | look at every one of them |

Then read `.webmold/brand.json` and the project itself: logo, copy, photos, product, existing pages. Tell the user what `page.md` lists under "Not promised" and "Can't be molded".

## 2. The pause. No code until the user says yes

Write three things and show them. This is not a formality. Pages that skip it look like every other generated page.

**The thesis, in three lines.**

- **What it is.** One concrete sentence. No "platform", "solution" or "seamless".
- **Who it is for.** One person in one situation, not a market.
- **The idea.** One visual idea that only fits this brand. Swap in a competitor's name: if it still works, it is not the idea yet.

> A bakery that sells out by ten. For people who walk past at seven and smell it. The page runs on oven time: light warms from dark to noon as you scroll, and every price is set like a bread stamp.

**The type.** A display face and a body face, each with half a sentence of why. Start from the stand-ins in `DESIGN.md`: they are free and were measured to break lines where the reference does. If you choose another face, set the reference's headline in it at the same width and correct size and tracking until it breaks in the same places. Write down the numbers you ended with.

**The pictures.** One line for every slot in `shots.md` and every entry in `visuals.json`: the user's own photo, a drawing in SVG or CSS, or one of the recipes in `.webmold/recipes/`. Every slot gets a living thing. A gray box is not a plan.

If facts are missing, ask for them now, all in one go. Then **wait for a yes**, change the lines until you get one, and write them into `brand.json`. Every later choice answers to the idea.

## 3. The build order

Do not jump ahead. Each step stands on the one before it.

1. **Tokens.** Copy the `:root` block from `DESIGN.md` into your global styles. Swap the hues for the brand's, keep the jobs, the steps in lightness and the contrast. Load the fonts, only the weights you use. Set the easings, the hairline, and grain if the reference has it. After this step no color, size or easing is typed by hand again.
2. **Header.** All of it: what it does once the page scrolls, every hover, and the phone menu with its real timing, its order of links and its locked page.
3. **Hero.** With its living visual, finished. Not a placeholder "for now". If the hero is not worth a screenshot, nothing below it will save the page.
4. **Sections, one at a time, top to bottom.** Read only `sections/NN.md`, `sections/NN.more.md` if it exists, and the section's pictures. Build layout, words, pictures, every hover, tab and fold it lists, and the motion labels. Check it (step 7), then go on.
5. **Footer and the last pass.** Focus rings, reduced motion, then the whole page at 1440, 1024, 768 and 390.

Boxes in the section files are `width x height at x,y` in page pixels, for 1440 and 390 wide screens. Stay fluid in between. Motion changes from mobile to desktop at 768px.

## 4. The laws

Break one of these and the page is not done, whatever the scores say.

1. **No flat box where the reference has something alive.** A widget, a chart, a product view or a 3D scene there means something with working parts here. `visuals.json` says how to build it without paid services.
2. **Invent nothing.** No customers, quotes, logos, ratings, numbers or awards the user did not give you. No lorem ipsum. If a section needs proof the brand does not have, give it another job: how it is made, what it costs, what it will not do.
3. **One pixel is an edge.** Lines are 1px and quiet. Depth climbs in steps: canvas, surface, elevated. Proportion and space come first, then the hairline, and only then a shadow, copied from the depth list and not made up.
4. **Move only `transform`, `opacity`, `clip-path` and `filter`.** Never `top`, `width` or `margin`. A fold may animate `grid-template-rows`.
5. **Everything that looks clickable is.** No `#` links, no buttons that do nothing. Every one has a hover, a press and a focus ring.
6. **The phone is a design, not a leftover.** Nothing wider than the screen. Nothing under 40px for a finger. Headlines rebroken, not shrunk.

### What gives you away

None of this unless the reference does it **in that same place**, or the thesis demands it:

- Inter, Geist, Roboto, Arial or a bare system font, because it was there
- gradient text, glows and blurred blobs, purple to blue anything
- frosted glass, a shadow on every card, one large radius on everything
- a tiny uppercase label above every heading, pill badges over the hero
- rows of icon, title, one line. Emoji as icons. Everything centered

One accent, used where the eye should go next. If a section feels empty, make its main thing larger. Do not add a second thing.

### Type and words

- Large type is tight: tracking -0.02 to -0.05em, line height 0.95 to 1.1. Body is open: 1.3 to 1.5 for a few lines, 1.5 to 1.6 for real reading, 45 to 75 characters a line. Two sizes within 15% of each other are one size.
- `text-wrap: balance` on headlines. No single word alone on a last line. Tabular figures where numbers line up.
- Every section holds one concrete fact: a place, a material, a time, a name, a price. If you cut the brand name and the section could belong to anyone, rewrite it.
- Headlines say something a person could disagree with. No filler ("Elevate", "Unlock", "Built for the modern"), no rule-of-three slogans, no exclamation marks.

### Pictures

Write the finished brief to `shots.md` in the project root, one entry per slot: subject, ratio and size, light, framing, focal point, and what stands in for a video or 3D scene. Exact enough to photograph tomorrow. Then fill every slot: the user's own picture first, measured and matched with `tools/photo.mjs`, otherwise something drawn that explains something true. Mark what stands in for a photo in `shots.md`, not on the page.

Start a recipe from the call in `visuals.json`, then make it the brand's: its colors, its speed, its light. A recipe that anyone would recognize as a recipe is not finished.

Never copy the reference's sentences, name, logo, pictures, videos, icons or font files. Its pictures in `.webmold/` are for looking at only.

## 5. Label the motion, do not write it

Copy `.webmold/player.js` and `.webmold/pages/<page>/motion.json` to where the site serves static files, and load the player once at the end of the page:

```html
<script src="/player.js" data-motion="/motion.json"></script>
```

In React, Vue or similar, load the script without `data-motion` and call `WebMold.play(motion)` once the page has rendered. It returns `{ stop }` for when the page is left.

| In the section file | On your page |
|---|---|
| Section 03 | `<section data-section="03">` |
| D5 | `data-scene="D5"` |
| D5 M2 | one element, both sizes: `data-scene="D5 M2"` |
| D22, 3 x | the same label on each of the three, in order |
| D4, 6 x, a word whose letters move | the label on each letter, never on the whole word |
| D17.1 to D17.8 | one label per part: `data-scene="D17.1"`, `data-scene="D17.2"` and so on |
| A2 | `data-anchor="A2"` on the block or blocks it describes |

- "Pinned" and "stays on screen" are plain CSS. Use the CSS from the section file. A sticky block needs a parent tall enough to stick for the stated distance, and no parent with `overflow: hidden`.
- Style every labelled element as it looks at rest. The player adds the rest. Put no transition, animation or transform of your own on it. If it also has a hover, put the hover on an element inside it.
- Some scenes do not turn around their middle. `interactions.md` lists their `transform-origin` under "Turning points".
- Write no scroll script. Add a smooth-scroll library only if `interactions.md` says the reference uses one, with its numbers.
- Colors in the copied `motion.json` belong to the reference. Replace each with the matching brand color. Change nothing else in that file.

## 6. Label what answers a visitor

Build each pattern in `interactions.md` once and use it everywhere it is listed. Keep what moves, how far and how fast. Change the colors.

- `data-touch="H1"` on one element that shows the pattern. For tabs on the second tab, for folds and menus on the button that opens them.
- What opens also closes: with Escape, with a second press, and by itself when the page moves on. `aria-expanded` and `aria-selected` stay true to what is seen, and focus goes back to the button.
- Effects that follow the pointer only for `(hover: hover) and (pointer: fine)`.
- `prefers-reduced-motion`: everything is there, nothing keeps moving.

## 7. Judge every section, then prove it

```
npx webmold check <reference-url> <your-page> --section 03
```

`<your-page>` is the address of the running site, or a folder with an `index.html`. It prints motion, interactions and craft for that section, and saves pictures of both pages at 1440 and 390.

**Fix every line marked `FAIL` first.** Then open the four pictures, yours next to the reference, and write down the **three worst flaws** the scores did not see, with a number or a place in each:

- **alignment**: edges that almost line up, optical centering, text and picture on different grids
- **rhythm**: gaps that are nearly equal, a section that breathes less than its neighbours
- **contrast**: size, weight and tone between the first, second and third thing you see
- **proportion**: picture against text, headline against column, empty space against filled

"The heading sits 14px left of the card edge below it" is a flaw. "Could be more polished" is not. Fix all three, look again, and only then go on. If you cannot find three, you are looking at the code and not at the picture.

When every section is built:

```
npx webmold check <reference-url> <your-page>
npx webmold compare <reference-url> <your-page>
npx webmold compare <reference-url> <your-page> --mobile
```

The first full score is kept for good, so run the full check only once the page is complete.

- **Motion** and **Craft** are two scores. Never add them up, and never report one without the other.
- A craft line can be wrong for this brand: a longer story needs a taller section. Then leave it, and tell the user why. Contrast, tap targets, dead links and overflow are never a matter of taste.
- Do not touch files in `.webmold/` other than `brand.json`, and do not change numbers in `motion.json`, to make a check pass.

## 8. Hand it over

Go through `library/CRITIQUE-CHECKLIST.md` at both sizes, name the three worst flaws of the whole page and fix them. Read the three thesis lines again. If the idea is not visible on the first screen, the page is not done.

Then tell the user in plain words: the motion score with its "Not scored" line, the craft score with every line you left standing and why, how many interactions answer as measured, first try and latest, what still stands in for a real photo, and the weakest part of the page in your own judgement. Never call it a perfect copy.
