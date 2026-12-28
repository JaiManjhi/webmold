# Critique checklist

Run this before you hand over a transplant. It takes about fifteen minutes and finds what tests cannot. Look at **1440 x 900** and **390 x 844**, in a real browser, scrolling with the wheel and by touch, not only in still pictures.

**The rule: name the three worst flaws, with place and number, and fix them. Then look again.** "It looks good" is not a result. If you cannot find three, you are looking at your intention and not at the page. Go to section 6.

## 1. Has the old subject left?

- [ ] Search the finished file for every name and field word of the reference. `film-check.mjs --not "Name,word,word"` does it for the page. Also search the source: words in comments and file names come back later
- [ ] Alt texts, page title, description, share picture, favicon, form labels, error texts, button in the success message
- [ ] Hide the words. Do the shapes still tell the old story? Closed soft blobs are cells, thin rings are planets, hexagons are chemistry
- [ ] Hide the pictures. Could these words stand on a rival's page?
- [ ] Icons drawn for the old field: a flask, a ship, a leaf
- [ ] The reference's own typeface, logo, pictures, sentences: none of them
- [ ] Every section has a reason in the new subject. Say it aloud for each one

## 2. Do the photos belong?

- [ ] Put all pictures side by side. Same white, same black, same warmth, same grain?
- [ ] No white box on a page that is not white. Compare the corner of the picture with the canvas: the numbers must be equal
- [ ] No hard cut-out edge, no light fringe, no missing contact shadow
- [ ] Shadows in the pictures and light on the page come from the same side
- [ ] Nothing stretched. Same ratios in the same row
- [ ] Shown at half its pixels or smaller. Zoom to 200%: still sharp?
- [ ] Text over a picture: measure the contrast at the **lightest** spot under the letters, 4.5 to 1 for text, 3 to 1 from 24 px
- [ ] Captions stand on paper, not on the picture
- [ ] No gray placeholder, no stock photo that pretends to be theirs

## 3. Is the layout made for this content?

- [ ] The new object has room for *its* shape. No wire, strap or handle touches a word, at every scroll position
- [ ] Headlines break where the meaning breaks, on both sizes
- [ ] No single word alone on a last line of a headline
- [ ] Left edges line up. Draw one vertical line down the page: what misses it by 1 to 6 px is a mistake
- [ ] Every size set in `vw` was checked after the font changed
- [ ] The accent appears only where the reference allowed it. Count the places
- [ ] Removed sections left no hole and no double gap
- [ ] Everything that was measured from pixels (offsets, sticky tops) still fits the new heights

## 4. The phone

- [ ] No sideways scrolling: `document.documentElement.scrollWidth` equals the window's width
- [ ] What you must tap is at least 44 px high, with 8 px between neighbours. 24 px is the legal floor, not a goal
- [ ] Fields use 16 px text or more, or the phone zooms in
- [ ] The first screen shows what it is, for whom, and the action, without scrolling
- [ ] Sections are closer together than on the wide page: about 60% of the space
- [ ] Nothing depends on hover. Whatever a hover reveals is visible or reachable by tap
- [ ] Pinned scenes use `100svh`, so the address bar does not make them jump
- [ ] Pictures have their own crop for the phone
- [ ] The menu opens, closes with Escape, and gives the focus back

## 5. Motion and loading

- [ ] Scroll down, then up, slowly. The same place gives the same picture
- [ ] **Scroll through a scene before you judge it.** Some effects start only on the way. After a jump they look still or wrong
- [ ] Measure timing at every frame. Sampling every fourth frame made one effect look four times slower than it was
- [ ] Between two scenes: is anything from the old one still crossing the new one?
- [ ] Hovers answer in 0.1 to 0.2 s. No hover flickers at the edge of its own element
- [ ] Click the first button with a real mouse click. An invisible layer above it catches clicks, and no test that calls `click()` notices
- [ ] Fonts: no jump when they arrive. The fallback has nearly the same width, or the text waits
- [ ] First visit, second visit, reload in the middle of the page
- [ ] `prefers-reduced-motion`: loops stop, content stays, nothing is invisible
- [ ] With scripts blocked, the words are still there, or the page says why not
- [ ] Keyboard only: you always see where you are, and the order makes sense

## 6. When you cannot find three flaws

1. **Beside the reference.** Same size, same place in the scroll, two windows. Compare *rows of frames* through each change, not one still. This found about ten faults on a site that had passed every other check.
2. **Blur your eyes,** or shrink the picture to 200 px wide. Where does the eye land first? Is it what matters?
3. **Upside down, or in gray.** Holes in the balance show.
4. **Read the page as the buyer.** What is it, what does it cost, why this one, what do I press? Time the answers.
5. **Look at the seams:** first second, last scroll, the change between scenes, 1024 and 768 wide, a very long name in a field.
6. **Look at what was hardest to build.** You are most forgiving there.

## 7. Write it down

```
1. Phone, "How it holds on": the wires hang over the heading at 42% scroll.  Fixed: a third more room, object about a quarter smaller.
2. Wide, photo in the figure: caption dark on mid green, picture flat.        Fixed: caption on paper, whites raised to the canvas.
3. Wide, background waves: closed soft shapes, still read as cells.           Fixed: rings from the tool, bent by two chips.
```

Those three are real, from `TRANSPLANT-EXAMPLE.md`. Give the user the same list, and one line on what is still weak and what was not tested. Never give a likeness in percent: nothing measures it.
