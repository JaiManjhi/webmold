# Taste bible

How well-made pages are actually set: type, lines, depth, space, and what they leave out.

The numbers marked **measured** were read from live pages in Chrome at 1440 x 900 on 2026-12-28: Apple (AirPods Pro, iPhone, MacBook Pro), Linear (home, Method), Stripe, Stripe Press, Vercel, Raycast, Framer, Resend, Family, Teenage Engineering, Nothing, Klim, Swiss Typefaces, Lusion, Are.na, rauno.me. Nineteen pages. They describe those pages on that day. They are not laws.

**The reference always wins over this file.** If `DESIGN.md` or your `BRIEF.md` holds a measured value, use it. Come here when the reference is silent, when you must swap a font, or when something looks wrong and you cannot say why.

## 1. Type

### Tracking belongs to the font, not to the size

The usual advice is "the larger the type, the tighter the tracking". That is half of it. Every font is drawn with its own space between letters. What good pages have in common is the width a letter ends up with, tracking included:

| Headline (measured) | Font's own letter | Tracking | Ends at |
|---|---|---|---|
| Apple, 96px | 0.456em | -0.015em | **0.441** |
| Linear, 72px | 0.464 | -0.020 | **0.444** |
| Stripe, 48px | 0.462 | -0.020 | **0.442** |
| Framer, 54px | 0.472 | -0.040 | **0.432** |
| Lusion, 144px | 0.472 | -0.020 | **0.452** |
| Vercel, 64px | 0.479 | -0.060 | **0.419** |

"Font's own letter" is the average width of one character in a line of English, as a share of the font size. So:

```
headline tracking = 0.44 - own letter width     (0.42 is tight, 0.46 is calm)
body tracking     = 0.48 - own letter width     (measured: 0.46 to 0.49)
```

This is why -0.04em looks sharp on one font and crushed on another. SF Pro Display and PP Neue Montreal are already drawn narrow. Geist, Inter and most Google fonts are not, so they need more.

Measure your font once, in the console of any page that has loaded it:

```js
const s = 'The quick brown fox jumps over the lazy dog and runs home again', c = document.createElement('canvas').getContext('2d');
c.font = '600 1000px "Hanken Grotesk"'; c.measureText(s).width / s.length / 1000   // 0.4727, so -0.033em for a headline
```

The rule is for upright sans faces in sentence case, 40px and up. Capitals, wide, condensed and serif faces: copy the reference's line, set it at the same width, and correct until it breaks in the same places. Under 14px, never go below 0. Small capitals and mono labels get +0.02 to +0.08em.

### Line height falls as size grows (measured)

| Size | Line height, the middle half of the pages | |
|---|---|---|
| 64px and up | 1.0 to 1.05 | 0.9 only for capitals, which have nothing below the line |
| 40 to 63px | 1.0 to 1.12 | |
| 22 to 32px | 1.1 to 1.28 | the size people get wrong: 1.5 here looks like a blown-up paragraph |
| 15 to 19px | 1.3 to 1.5 | short blocks sit near 1.35. Go to 1.5 or 1.6 only where people really read |
| 11 to 14px | 1.33 to 1.43 | in a table row the row height does this work |

### Weight and scale

- **No headline measured was heavier than 600.** From 40px up they ran 300, 350, 400, 450, 500, 510, 590, 600. Size does the shouting. Bold at 64px says the size was not trusted. A reference that shouts (posters, capitals, sport) is the exception, and there the weight is the idea.
- Headline to body is 3 to 6 times. Stripe 48 to 16, Vercel 64 to 16, Apple 80 to 17, Resend 96 to 18. At 2 times nobody sees a hierarchy.
- About nine sizes on a whole page, drawings of the product included. Two sizes within 15% of each other are one size with a mistake in it.
- One family does the job on most pages, two at most, plus a mono.

### Line length

| Where | Characters | |
|---|---|---|
| Text beside a picture, in a card, under a headline | 30 to 50 | measured on Stripe, Family, Apple, Resend |
| Something people sit and read | 55 to 70 | measured on Are.na; 50 to 75 is also what [Baymard](https://baymard.com/blog/line-length-readability) found |
| Hard limit | 80 | [WCAG 1.4.8](https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html) |

Set `max-width` in `ch` on the text, never on the section. `1ch` is the width of a zero, which is wider than an average letter: a line holds about a fifth more characters than the number says, so `44ch` is roughly 52.

### Pairing

A pair works when the two faces **disagree about one thing and agree about the rest**. Same x-height, same darkness, different job.

| Pair | Why it holds | Where |
|---|---|---|
| Neutral sans + mono | same skeleton, the mono says "measured by a machine" | specs, labels, numbers, times, table heads. Never paragraphs |
| High-contrast serif + quiet sans | the serif has a voice, the sans has none | Resend, Linear Method, Stripe Press |
| Wide or squared display + mono | both look built, the mono calms it down | hardware, racing, audio |
| One family, two weights | nothing to disagree about, so space must do the work | Vercel, Stripe |

Two neutral sans faces together look like an accident. So do two faces with personality.

A mono at the same size as the sans looks larger and lighter. Set it at 0.88 to 0.94 of the sans size, one weight up, and line it up on the baseline, not in the middle: `align-items: baseline`.

### Small things that show

- `text-wrap: balance` on headlines, `pretty` on paragraphs. Then look: a break in the wrong place is still wrong. `Active Noise / Cancellation` keeps its sense, `The world's best / in-ear` does not.
- `font-variant-numeric: tabular-nums` wherever a number changes or sits above another one.
- Hang the punctuation: `text-indent: -0.4em` on a headline that starts with a quotation mark.
- Large type starts right of its box, because the letter has air built in. Pull it back by about 0.05em or it will not line up with the paragraph below: `margin-left: -0.05em`. Check with a ruler, letters differ.
- A label in a button is centered by its line box, not by its letters, so capitals often sit a pixel too high. `text-box: trim-both cap alphabetic` cures it in Chrome and Safari. Elsewhere nothing happens, so keep the padding sane without it.
- `font-synthesis: none`. A browser-made bold is visible from across the room.

### Free faces for paid ones

**Measured** on the makers' own pages, or on a page that uses the font, against the free fonts in WebMold's table. The first number multiplies the font size. The second is added to the reference's tracking, in em. With both applied, a headline breaks close to where the original breaks. "Close" and "near" say how little had to be forced. They say nothing about the drawing of the letters, so set one headline and look.

| Paid | First choice | Second choice | Match |
|---|---|---|---|
| **PP Neue Montreal** 400 | Special Gothic, 1.01, 0 | Archivo, 0.96, +0.003 | close |
| **PP Neue Montreal** 600 | Special Gothic, 1.01, +0.003 | Archivo, 0.97, +0.007 | close |
| **PP Neue Montreal Text** 400 | Rethink Sans, 1.02, -0.001 | Albert Sans, 1.02, +0.001 | close |
| **Söhne** 400 | Radio Canada Big, 0.99, +0.004 | Archivo, 0.99, +0.011 | close |
| **Söhne** 600 | Archivo, 0.99, +0.002 | Special Gothic, 1.04, -0.002 | close |
| **SF Pro Display** 600 | Radio Canada Big, 0.98, -0.004 | Archivo, 0.98, -0.008 | close |
| **SF Pro Text** 400 | Golos Text, 0.99, -0.003 | Public Sans, 1.01, +0.004 | close |
| **GT America** 400 | Instrument Sans, 0.98, +0.002 | Hanken Grotesk, 1.01, -0.005 | close |
| **GT America** 600 | Albert Sans, 1.00, 0 | Hanken Grotesk, 1.01, +0.008 | close |
| **Suisse Int'l** 400 | Libre Franklin, 1.02, -0.001 | Hubot Sans, 1.03, +0.003 | close |
| **Aeonik** 400 | Instrument Sans, 1.00, -0.004 | Public Sans, 0.98, -0.002 | close |
| **Unica77** 400 | Hubot Sans, 0.99, +0.002 | Libre Franklin, 0.98, -0.003 | close |
| **ABC Monument Grotesk** 400 | Instrument Sans, 0.98, -0.003 | Funnel Sans, 1.00, -0.006 | close |
| **ABC Favorit** 400 | Bricolage Grotesque, 0.96, +0.001 | Epilogue, 0.94, -0.002 | close |
| **Founders Grotesk** 500 | Darker Grotesque, 1.08, +0.010 | Outfit, 0.93, 0 | close, near |
| **Circular** 400 | Outfit, 1.01, +0.001 | DM Sans, 0.95, +0.006 | close |
| **Euclid Circular B** 400 | Kumbh Sans, 1.02, -0.006 | Lexend, 0.95, +0.006 | close |
| **Berkeley Mono** 400 | IBM Plex Mono, 1.01, -0.004 | Chivo Mono, 1.01, -0.004 | close |
| **Söhne Mono** 400 | Roboto Mono, 0.99, +0.008 | IBM Plex Mono, 1.02, -0.009 | close |
| **GT America Mono** 400 | Space Mono, 1.01, +0.002 | Red Hat Mono, 1.02, +0.008 | close |
| **Suisse Int'l Mono** 400 | DM Mono, 1.08, 0 | Azeret Mono, 0.98, +0.010 | close |
| **Tiempos Headline** 400 | Playfair Display, 1.02, -0.021 | Hedvig Letters Serif, 1.01, -0.029 | near |
| **Canela** 400 | Playfair Display, 0.93, -0.011 | Gloock, 0.94, -0.025 | near |
| **PP Editorial New** 400 | Instrument Serif, 1.04, +0.047 | Cormorant Garamond, 1.12, -0.034 | loose |

Founders Grotesk is a small face: swapped at 1.0, everything looks one step too large. For the serifs there is no free twin. Choose by the voice you want, then correct size and tracking until the headline breaks in the same places.

Not measured, because no page showed them in full: Graphik, Druk, ABC Diatype, Styrene, Neue Haas Grotesk. For these, `npx webmold scan` on a page that uses the font gives the same two numbers.

Inter, Geist and Roboto are missing on purpose. They are good fonts and they are what a page gets when nobody chose.

## 2. Lines, surfaces, light

### One hairline rule for both modes

**Measured:** the everyday line on Linear, Raycast, Framer, Stripe, Family and Are.na has a contrast of **1.10 to 1.20** against what is behind it. The stronger one, for inputs and hovered cards, sits at **1.35 to 1.5**. Light or dark makes no difference. The ink of the page at low strength gets you there in both:

```css
:root {
  --ink: #111; --canvas: #fff;
  --line:        color-mix(in srgb, var(--ink)  8%, transparent);  /* 1.16 to 1.22 */
  --line-strong: color-mix(in srgb, var(--ink) 16%, transparent);  /* 1.37 to 1.59 */
}
```

| Canvas and ink | 8% gives | 16% gives |
|---|---|---|
| `#08090A`, white | 1.18 | 1.52 |
| `#111`, white | 1.22 | 1.59 |
| `#FFF`, `#111` | 1.18 | 1.41 |
| paper `#F4F1EA`, `#171512` | 1.18 | 1.40 |
| mid gray `#B9BCBE`, `#111` | 1.16 | 1.37 |

- A line of the page's own ink stays right when the surface changes. A fixed gray does not: `#E5E5E5` disappears on paper and glares on black.
- On a mid-gray canvas a schematic line may go to 45% or to the accent. There the line is the picture, not an edge.
- One pixel. Two pixels mean "selected". Three pixels mean nobody looked.
- A line separates, or a gap separates. Not both, plus a background, plus a shadow.

### Text has three strengths, not six

| | Contrast (measured) | On near-black, white at | On white, `#111` at |
|---|---|---|---|
| Main | 15 to 20 | 90 to 100% | 95 to 100% |
| Second: paragraphs under headlines, table text | 5.5 to 9.5 | 51 to 70% | 64 to 78% |
| Third: captions, units, times | 4.5 to 6 | 46 to 53% | 58 to 66% |

4.5 is the floor for anything a person needs to read, 3 for type from 24px ([WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)). Some of the pages above go under it. That is their mistake, not a licence.

**On a mid-gray canvas there is almost no room.** On `#B9BCBE` with `#111`, 4.5 needs 66% and full ink only reaches about 10. Use two strengths there, 100% and 74%, and let size make the third.

### Depth climbs in three steps

| Step | Dark | Light |
|---|---|---|
| canvas | the page | the page |
| surface: a panel, a card | white at 2 to 4% | white, if the canvas is off-white. Otherwise ink at 2 to 3% |
| elevated: a menu, a dialog | white at 6 to 9% | white, plus the shadow below |

In the dark, height is **light**: higher means lighter, and the top edge catches a line. `inset 0 1px 0 rgb(255 255 255 / 6%)`. A black shadow on black does nothing. In the light, height is **shadow**.

A shadow that holds up has two parts and no color of its own:

```css
--lift: 0 1px 1px rgb(0 0 0 / 4%), 0 12px 24px -12px rgb(0 0 0 / 18%);            /* a card that rises */
--float: 0 0 0 1px var(--line), 0 2px 4px rgb(0 0 0 / 4%), 0 24px 48px -20px rgb(0 0 0 / 28%);  /* a menu, a dialog */
```

The first part is the contact: small, dark, close. The second is the room: large, soft, pulled in with a negative spread so that it only shows below. Eight of the nineteen pages have **no** box shadow anywhere: Teenage Engineering, Klim, Nothing, Swiss Typefaces, rauno.me and all three from Apple. A card at rest does not need one either. A shadow is an event.

### Grain

Only over light that fades: a gradient, a lit background, a photo that was graded. Its one job is to stop bands in the gradient and to give the surface a tooth. 3 to 6% strength, still, about as large as one pixel. On a flat color it is dirt. The recipe is in `MICRO-CRAFT.md`.

### Never add these unless the reference has them in that same place

| | How often (measured, 19 pages) |
|---|---|
| Gradient text | on 4 pages, and on 3 of those in 3 places or fewer |
| Blurred color blobs, made with a CSS filter | on 1 page |
| Emoji as icons | on none. Three pages have emoji: in a customer's quote, in a footer line, in a feature that is about emoji |
| A headline heavier than 600 | on none |
| Capitals on more than 10% of all texts | on 4 pages, and there they are the whole voice: Teenage Engineering, Nothing, Stripe Press, Lusion |

Capitals are a decision for the whole page or they are nothing. One tiny capital label over every heading is the most common sign that nobody decided.

## 3. Space and pace

**Measured:** the usual gap between two things on a page is 45 to 115px. The large gaps, the ones that say "new thought", are **200 to 330px**, and 400 or more on Apple's AirPods page, Raycast and Klim. That ratio is the rhythm: the large ones are 2.5 to 5 times the usual one. Pages that feel cheap use 80px everywhere.

```css
--gap-inside: clamp(1rem, 1.4vw, 1.5rem);    /* label to headline, headline to text */
--gap-block:  clamp(2.5rem, 5vw, 5rem);      /* text to picture */
--gap-scene:  clamp(6rem, 17vw, 16rem);      /* thought to thought */
```

- **Closer to what it belongs to.** The space above a heading is at least twice the space below it.
- **Vary the height.** Sections run from about 40 to 150% of the screen. If three in a row have the same height, one is wrong. Resend goes 100, 63, 144, 107, 114, 151.
- **The hero has one thing.** On nearly every page above: one headline of one or two lines, at most two lines of text, one or two buttons and **one** picture. The rest of the screen is almost one color. If the picture is good, give it half the area or more.
- **Air belongs on one side.** 50 left and 50 right is a frame. 20 and 80 is a composition. Of all lines at 28px and up, four in five are set left. Centered is for a page with one object on an axis, like Teenage Engineering's.
- **Loud, quiet, loud.** After a dense table comes one sentence with a screen to itself. After a full-bleed picture comes text. Two dense sections in a row are one section nobody edited.

### A dense table that stays calm

- Rows 56 to 72px for text, 40 to 48px for pure data. First column in full ink, the rest at 65%.
- Lines between rows only, at `--line`. No lines between columns, no stripes, no box around it.
- Numbers right-aligned and tabular, with the unit at half strength. Words left. Never centered.
- The head is small, mono or medium, at 60%. It labels. It does not shout.
- One column may be uneven on purpose: wide description, narrow date. Equal columns are a spreadsheet.
- Hover marks the row by dimming the others to 45% or drawing its line in full ink. Not both.

### Picture and text side by side

Line them up on something real: the top of the picture with the top of the **capitals** (not of the text box), or the picture's horizon with the text's baseline. Columns of 5 and 7, or 4 and 8, out of 12. A 6 and 6 split needs a reason.

## 4. Do this, not that

| | Not that | Do this |
|---|---|---|
| Empty section | add a badge, a second button, three icons | make the main thing 30% larger, or cut the section |
| Card grid | three equal cards: icon, title, one line | one large, two small. Or a list with lines. Or no cards, only columns |
| Card padding | 24px on every side at every size | 1.5 times more at the side where the text starts than between its lines; a picture touches the edge |
| Corners | 16px on everything | outer radius = inner radius + the padding between them. Buttons, cards and inputs each have one radius |
| Accent color | on buttons, icons, links, headings and lines | in one job. If it marks the button, nothing else has it |
| Black and white | `#000` text on `#FFF`, everywhere | a tinted near-black and a tinted near-white, both from the same hue |
| Gray text on color | gray | the ink or the canvas at 70%, so it takes the color behind it |
| Dark mode | light mode upside down | fewer saturated colors, weight one step down, height by light |
| Icons | a set at 24px in colored circles | none. Or drawn to the text: height of the capitals, stroke as thick as the letters |
| Hover on a card | lift 8px, grow 1.05, add a shadow | one change: the line darkens, or the picture inside moves 2%, or the arrow goes 3px |
| Hover on a text link | change the color | the underline: grow it from the left, or let it go from 30 to 100% |
| Button press | nothing | `scale: .97` in 0.1s |
| Things appearing | everything rises 40px and fades in | the headline, once. The rest is there. Or whatever the reference does |
| Logo wall | twelve gray logos you do not have | leave it out. See `BRAND-TRANSPLANT.md` |
| Picture in a page | rounded, with a shadow, tilted | square, flush, full width of its columns, with a caption that says something |
| Fake product view | gray bars and circles | real words, real numbers, one row in a state that tells a story |

## 5. When it looks wrong and you do not know why

Go through this in order. The first one that answers yes is usually it.

1. Do two things almost line up? Make them line up, or move them clearly apart.
2. Are two sizes, weights or gaps nearly equal? Merge them or double the difference.
3. Squint. Is there one thing that comes first? If there are three, take the contrast off two.
4. Take away the accent color. Does the page still work? If not, the layout was leaning on it.
5. Is every text block the same width? Break one.
6. Cover the logo. Whose page is it? If it could be anyone's, the problem is the idea, not the spacing.
