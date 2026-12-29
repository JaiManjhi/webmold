# Transplant example

Two real ones. The first is complete: a clinical biotech page became the page of a pocket tool for people who debug circuit boards. Everything here was built, measured and checked. The numbers come from the two finished sites, not from a plan.

Read this when you write the swap table of a new brief. Copy the way of thinking, not the answers.

---

# 1. Printed hearts become a debugging tool

**Reference:** our own study of [a concept by Władysław for Zajno](https://dribbble.com/shots/26344236-Website-for-a-Medical-Futuristic-Project), a page for a fictional lab that prints organs. The study stood too close to the concept, so we took it down, and the original's headline and labels are left out here. Under "Before" is the study. Cold gray canvas, cobalt lines, a chrome heart that turns into white print while a hole in a sheet of tissue melts open around it, a drawn person whose chest receives the heart, a product table.

**New subject:** *Ostrel Tap*, a made-up tool the size of a matchbox. It clips sixteen wires onto a circuit board and records all night, because some faults show up once in nine hours.

**The one sentence that decided everything:** *The page is one capture. It starts with noise in a hole in a circuit board and ends with names in a table.*

## What stayed and what moved

1,669 lines of source. **1,003 carried over, 666 new or changed.**

| Part | Lines | New or changed |
|---|---|---|
| Scroll engine, outline tracer, grain, state object | about 180 | 21, for names and three anchor points |
| The two films, wide and phone | 166 | 29, nearly all sizes and positions |
| Layout and interface styles | 328 | 62 |
| Scene code, bars, form | 223 | 47 |
| Page and words | 205 | 80 |
| Melting shapes, waves, plates | 116 | 67 |
| The tool: shape, surface, lettering | 305 | 224 |
| The drawing | 143 | 136 |

The film is reusable. The object, the drawings and the words are the work.

## Palette

| Role | Before | After | Why | Contrast on canvas |
|---|---|---|---|---|
| Canvas | `#B9BCBE` | `#C5C8BF` | The gray of an equipment case. A little green in it, so the accent belongs | |
| Ink | `#111214` | `#11140F` | Same darkness, same tint | 9.8, now 11.0 |
| Accent | `#0F3BD6` cobalt | `#0A4D33` | The green of solder mask. It *is* the subject | 4.2, now 5.8 |
| Second text | ink at 68% | ink at 72% | Darker, because the old one was close to the limit | 4.8, now 5.7 |
| Hairline | ink at 14% | the same | Hairlines are a ratio, not a color | 1.31, both |

The accent kept its jobs: leader lines, labels, links, the stamp, the drawing, the first column. It got no new ones. The tool itself is black, and the only bright green on the page is its lamp and its display.

## Type

| Role | Before | After | What had to be corrected |
|---|---|---|---|
| Headline | Archivo 800, 118% wide, capitals, -0.045em | Special Gothic Expanded One, capitals, -0.03em | One weight only, so `font-synthesis: none`. The line is fitted to the page by script: 83 px became 106 px |
| Labels, text, numbers | JetBrains Mono 550 | Spline Sans Mono 500 | Both are 0.6 em wide, so paragraphs kept their line breaks |

**The trap:** the table title was set in `vw`. The wider face pushed it 4 px past the edge of the phone. The page scrolled sideways, and no picture showed it. The check did.

## Centrepiece

| | Heart | Tool |
|---|---|---|
| Raw state | Chrome with collars | Bare milled aluminium, with the fine arcs a cutter leaves |
| Finished state | White print, climbing from below | Matte black anodising, climbing from the wires to the port. Then the lettering appears and the display wakes |
| Proportion | 1 to 1.3 | 1 to 2 with its wires |
| Built as | Distance field turned into a mesh, 3D file | Bevelled slabs, a turned ring with 90 teeth, four screws, sixteen bent tubes, all in code |
| Detail only an owner knows | Three seams | A green gasket in the seam, pin numbers 0 to 15, time marks from 1 µs to 9 h around the ring |
| Loop | Beats | The lamp blinks once every 1.8 seconds |

**What the shape forced.** Resting size from 16% to 13% of the window's height. On the phone, the empty place for it grew from 118 to 158 `vw`. The seat in the drawing got larger, 60 units where the heart had 36, or the display would have been a dot.

**Two faults on the way.** The ring's walls were wound inside out, so you could see through it. And the first black was `#0D0E0D`, which showed no form at all. Matte black in a photo is a dark gray with light falling across it: the paint went to twice that brightness, with a soft fall-off from the upper left.

## Line art and backgrounds

| Before | Its job | After |
|---|---|---|
| Tissue with a hole, three lobes melting into one | You look *through* a layer at the object | Solder mask. The openings over a chip, its pads and tracks, run together into one milled pocket with round corner reliefs |
| Loose cells on a ring | Texture at the edge | Plated holes, some with a second ring |
| Degrees 000 to 330 | Something is measured | The same ring. It needed no change, only a reason |
| Three organ slices, 01 02 03 | The process | Read, sort, name: sixteen wave forms, then only their edges, then labelled boxes |
| Drawn person | The object finds its place | Drawn circuit board. Tracks walk round the tool, a crystal, a coil, a folded antenna |
| Vessels | The object is connected | Sixteen leads. **Each clip of the 3D tool ends exactly on a drawn pad**, because the drawing is computed from the same numbers as the tool |
| A cell that grows behind the figure | The payoff | Rings of radio noise from the tool, bent by two chips |

**The leak:** the first version of the last row used waves from three places that cancel each other out. Correct physics, and it drew closed soft blobs. Everyone would have seen cells. The shape has to *say* the new subject, not only be explained by it.

## Photo

The reference had an X-ray: pale bones on black, in a thin frame, as proof. The tool got a picture of itself on a workbench. There was no real product, so the picture is a render made to look like a phone photo, with a warm lamp, an orange table and a bright green board. It clashed with everything, which was the point.

| Step | Effect |
|---|---|
| Lightness only, then black and white points stretched | The orange table goes pale |
| Black to ink `#11140F`, middle to a gray green, white to the canvas `#C5C8BF` | The table becomes the page. The frame seems to look into it |
| Same 1 px frame as the X-ray, square corners | It is the same slot |
| Caption moved from the picture onto a strip of canvas | It was dark on mid green before |
| The page's grain runs over it | One surface |

The filter is recipe `inks` in `BRAND-TRANSPLANT.md`. `tools/photo.mjs` writes the same treatment into a file.

## Table

| | Column 1 | Column 2 | Column 3 | Column 4 |
|---|---|---|---|---|
| Before: a title of eight letters | Name | Description | Release Date | Status, with a gauge |
| After: **Decoders** | Decoder | What it reads | Release Date | Status, with a gauge |

Same widths, same row height, four rows, both titles eight letters long. The stages became the stages of that trade: *Shipping, Final Testing, Field Trials, First Captures*. One row says what it does **not** do ("Full speed only, at first"), and that makes the other three believable.

## Words

| Slot | Before | After | Words, characters, lines |
|---|---|---|---|
| Headline | Names the subject and the promise | The bug left a trace | 4, 22, 1 and 5, 20, 1 |
| Label | Asks why this exists | Why you / never saw it | two lines, both |
| Paragraph | A donor heart has about four hours to reach its patient. A printed one starts with a blood draw from the person who needs it, so there is no race and no mismatch. | Some faults show up once in nine hours and last two microseconds. The Tap stays on the board all night and keeps every edge, so nobody has to be looking. | 33, 162, 6 and 30, 153, 5 |
| Note | Six heads lay down muscle, vessel and valve in one pass. | Only the edges are stored, so nine hours fit in a pocket. | 11, 56, 3 and 12, 57, 3 |
| Status, corner | Says what is on the screen | Watching sixteen wires | true in that scene |
| Action | Verb and thing | Reserve a Tap | same shape |
| Button in the form | Print my slip | Hold my place | |

The paragraph keeps the *argument*, not the sentence: a problem with a number, then what is different, then what you no longer have to worry about.

**The trap:** a find-and-replace of the noun came first, to save time. It produced "a donor tool has about four hours to reach its patient". Every sentence was then written again from the facts.

## The three worst flaws, found by looking

1. **Phone, "How it holds on".** The wires hung over the heading. More room, smaller object.
2. **Wide, photo.** Caption unreadable, picture flat. Caption on canvas, whites raised.
3. **Wide, background.** Still cells. Redrawn.

## Still weak

The bench photo is a render, and up close it looks like one. A real photo would be stronger. The tool's display cannot be read on a phone. Nothing was tested on a real phone, in Safari or in Firefox.

---

# 2. Freight becomes headphones, in short

**Reference:** the live site of a freight company: a container carried through the whole page by crane, truck and ship. **New subject:** matte-black studio headphones by a made-up brand. Here the colors stayed exactly as they were, because the user asked for it. Only the things moved.

| In the reference | Its job | After |
|---|---|---|
| Container, end view, then long side | Carried through the whole film | Headphones, side view, then front view, hanging by the headband |
| Truck | Carries it past the words | A pale tray with a black drive unit |
| Road | The way there | A belt with dashes and a corner |
| Speed in km/h | The scroll made visible | Belt speed in cm/s |
| Ship with colored boxes and a wake | Hard work, far away | A mixing desk from above. The wake is the left and the right wave form |
| Plane | Pulls the next page in | Giant headphones on their side. The headband is the edge that cuts the page |
| Logos of airlines | Who works with them | Invented studios, drawn marks, and the page says they are invented. **For a real brand: real names, or no wall** |
| World map in dots | Where | The measured sound curve in dots |
| Portraits beside the quotes | Who says it | The voice print of each quote. No invented faces |

What it taught:

- **A material can need a helper.** Black headphones on a black belt vanish. In the reference a pale container solved that. So the tray under them became the pale part.
- **One object can hide in another's role.** The plane, the container and the truck were three objects. Headphones play two of the three, at two sizes.
- **It passed every check and was still wrong in about ten places.** Only filming both pages side by side showed it: the loading screen, the menu, the timing of the lists. Look at rows of frames through each change.
