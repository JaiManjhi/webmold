# Scene craft

For pages where the main thing is drawn: WebGL, canvas, pictures made in code. Everything here was used on at least one of twelve finished pages and kept because it worked. Look up the part you need, and leave the rest.

**In this file:** read the scene · spirals and shelves · one thing that travels · material and light · soft things · breaking things · day and night · giant words · pictures without photos · the pointer · speed · the quiet version

## Read the scene before you build it

1. Put stills of the reference on one sheet, the same step apart, before you tune anything. One every 60 px of scroll, or one every 200 ms. The order of events shows up at once, and the order is what people remember.
2. Write the scene as a table of poses, one row for each place: `[place, x, y, z, turn, size]`. One table for each object. Build from the table.
3. Tune in this order: what happens when, then how dark, then how big. Measure the darkest and the lightest spot of the reference before you place a light.
4. If the scan says little because everything is inside one canvas, say so. Read the page's own public code for curves and times, and check them by eye in a film-strip. Do not report a motion score for it.

## Spirals, shelves and walls of pictures

- A spiral is five numbers: radius, distance of the eye, width of a card in degrees, step in degrees, step in height. Read them off one still.
- Give every card the same **area**, not the same width. Then tall and wide pictures weigh the same.
- One card is one step of the scroll with its own ease: `i + smoothstep(rest)`. Even turning feels like a screensaver.
- Cards bend with the speed of the scroll, across and along, and straighten by themselves (about .9 of the bend left after each frame).
- The cards at the back are 15 % greyer and 15 % closer to the background. Without that the front does not come forward.
- Several views of one set (shelf, grid, spiral): one rectangle for each picture and view. Changing the view is `mix(what is on screen now, goal, ease)`. It can be interrupted at any moment and never jumps.
- Words that stand on the page in front of moving cards: let the cards go pale behind them. Work it out in the card's own shader, from the rectangle of the words. A haze over the whole canvas also eats the centrepiece.

## One thing that travels

- Move one object through the page, not three pictures of it. Same tin, same lantern, same hippo in every section.
- Recolour instead of reloading: a variant is a set of numbers, blended in about 1.1 s.
- In front of the page and behind the text needs two layers: the canvas behind, and the same object once more above, only for the moments it crosses a word.
- Centre what people look at, not the box. An animal with a long nose sits half a step to the other side.
- Links in the menu of a one-canvas page need real places with ids. They then work from the keyboard and from outside.

## Material and light

- **Glass can only bend what is in the same scene.** If the word behind it is HTML, draw the word once more into a small canvas at half size and give that to the glass. Use the same font file, size and place.
- Rainbow edges: take about 16 samples along one direction and let red, green and blue use different ones. The weights of each colour add up to one, or white turns green.
- Clear film on a white page disappears. What brings it back: darker at the edge where you look along it (about half), its own seams, and one bright window reflected in it.
- Shiny plastic is its reflections: a few large soft lights with dark gaps. Then seams, and slight puckers at the seams.
- A dark page is black with one soft band of light. Lines behind the object stay at about 5 % brightness.
- Glow, inner light and exploded views add up. Halve the inner light first, then look again.
- Noise around a circle is fed with its direction (cos, sin), on a globe with the point on the globe. An angle gives a seam.
- Fine scratches in straight lines on a shiny surface are the borders of noise cells. The well-known `fract(sin(x) * 43758.5453)` is not exact on every graphics chip. Use a whole-number hash (`uint`, WebGL2) and the lines are gone.

## Soft things

- Cloth, balloons, cushions: run a small cloth simulation **once, on your computer**, and save the result. Sew the shape from a pattern, blow air in, and seams and wrinkles come by themselves.
- Save a few stages (full, half full, a heap) and mix them on the page. Blowing up is then one number from 0 to 1. Small parts fill last.
- Pressing is a dent that follows the finger, a shallow one for hover and a deep one for a press. The air has to go somewhere: swell the parts far from the finger. Let go: one spring, a little too far, then rest.
- Every limb is a short chain with its own delay. The faster the page moves, the larger the swing.
- Physics runs in fixed steps of 1/60 s, at most three a frame. Then it is the same at 60 and at 145 frames a second, and in a film.

## Breaking things

- The cracks start at the exact point of the click. Otherwise it is a slideshow.
- Four beats: blow, a short hold with the cracks standing, the fall, the new picture already behind. The hold makes it heavy.
- The pieces carry the old picture with them. Never fade it out first. Each material breaks in its own way.
- A second press finishes the first at once. Never queue, never ignore.

## Day and night

- Night is another light, not the same picture with its colours turned over. Switch off the sun, put lamps **inside** the object, and let that light fall on the things around it.
- Something else changes as well, and it has a reason: the ropes come off, the thing drifts.
- Show the other world in a small live window while the pointer is on the switch. It draws the same scene a second time, 300 by 150.
- Ground colour and text colour change together, at about 6 a second. Check contrast in both.

## Giant words

- Three steps of depth: word, object, one small line in front.
- A variable font can grow from thin to heavy while it rises, one letter 55 ms after the other. A word about air that fills up says what it means.
- Lines that hug the outline of an object: measure the left and the right edge of the object for each row of 12 px, place each line 46 px away from it, and let it follow softly. On a phone, leave them straight.
- When a giant word passes under the menu, `mix-blend-mode: difference` keeps the menu readable. The bar needs a parent with a real background colour, or white text stays white.
- A list or a wall of names never fades in as one block. Every line rolls up out of its own slot, top to bottom, 17 to 22 ms apart, and leaves faster than it came (.95 s in, .32 s out).

## Pictures without photos

- A small path tracer on your own graphics card makes studio photographs from code: one sun, one large soft lamp, a lens with blur. About 200 passes, then smooth only where two halves of the work disagree. Free, and nobody else has the picture.
- One colour for the whole set, one other colour for the thing. Fourteen pictures made like that belong together and can still be told apart at 150 px.
- **Posters:** render a mask through the same lens (object red, surroundings green). Then the name can stand behind the object and behind the roofs, as if it had been there. Stretch each line to the full width.
- Every picture gets a second one from another side, for the opened view. One camera position more, and the place is real.
- Numbers in the text come from the model. If the volume says the thing cannot fly, the text says it stands.
- Render in strips, or the graphics driver stops the job.

## The pointer

- One small word on the pointer says what will happen: Open, Press, Pop. After the third press the word has done its job and stays away.
- Put the lens of the picture into the script too, or a click near the edge hits the wrong card.
- A press decides at once what it means: on the object it is a dent, on a card an opening, beside both a scroll.
- Sound starts with the visitor's first yes, never before. Read every sound with a meter: nothing above .7, and no sound four times louder than its neighbours.

## Speed

- Test on the weakest graphics chip you have. Aim for 60 frames a second there.
- Measure the time until the page opens. Bake at home what does not change. Warm up every shader behind the opening.
- Let the page lower its own resolution when frames take longer than 21 ms, and raise it again when there is room.
- Blur by reading small copies of the picture (mip levels), several samples a level. One sample a level shows squares.

## The quiet version

Two checks before you hand over, both in a real browser:

1. **Motion switched off:** the opening is skipped, letters simply stand there, nothing sways. Everything can still be reached.
2. **No WebGL:** the same pictures and texts as an ordinary page that scrolls. Pictures keep their shape (`height: auto`), and controls that do nothing now are gone.
