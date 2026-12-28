# Copy and conversion

Words that fit the reference's rhythm and are true of the user's product. Write them after the facts table in `BRAND-TRANSPLANT.md`, before the layout is finished. Placeholder text hides layout faults.

## 1. Measure the rhythm, then write to it

For every text slot of the reference, note four numbers in the brief: **words, characters, lines, longest line**. Write to the same line count, and stay within 15% of the characters.

| Slot | Reference | Yours |
|---|---|---|
| Headline, one line across the page | "Future of human organs", 4 words, 22 characters | "The bug left a trace", 5 words, 20 characters |
| Small label, two lines | "Why we / print them" | "Why you / never saw it" |
| Paragraph beside the figure | 33 words, 162 characters, 6 lines | 30 words, 153 characters, 5 lines |
| Table title | "Pipeline", 8 letters | "Decoders", 8 letters |

- Count **characters** for headlines and labels: width decides the line break. Count **words** for paragraphs.
- Break headlines by meaning: "The bug / left a / trace", never "The bug left / a trace". Set the breaks for wide and for phone. Use `text-wrap: balance` for the ones you do not set and `text-wrap: pretty` for paragraphs.
- Take the rhythm, never the sentence. "The future of X" with a new X is still their sentence.
- Three short lines in the reference carry a beat. If yours needs one long line, the fact is not sharp enough yet.

## 2. Where a sentence comes from

Start from a fact, then say what it means for one person on one day.

| Fact | Weak | Strong |
|---|---|---|
| Records for nine hours, stores only changes | Powerful long-term recording | It stays on the board all night and keeps every edge, so nobody has to be looking |
| Panels leave the shop finished | Premium quality craftsmanship | Your kitchen is unusable for two days, not three weeks |
| Replies within a day, by the owner | World-class support | Write before noon and Priya answers the same day |

Tests, in this order:

1. **Swap test.** Put a rival's name in. Still true? Rewrite.
2. **Opposite test.** Would anyone claim the opposite? Nobody sells "low quality", so "high quality" says nothing.
3. **Phone test.** Say it aloud to a friend. If you would not say it, do not print it.
4. **Proof test.** Underline each claim. Point to the fact. No fact, no claim.

## 3. Never print these

| Phrase | Why it fails | What to do instead |
|---|---|---|
| Unleash, unlock, supercharge, empower, elevate | No picture, no fact | Name the action: "find", "cut", "send" |
| Next-gen, cutting-edge, revolutionary, state-of-the-art | A claim about you, not about them | The number that made you say it |
| Seamless, effortless, frictionless | Everyone says it, nobody believes it | "Two clips and one cable" |
| Streamline your workflow | Which one? | "Send the invoice from the job site" |
| Your all-in-one platform for | A list of nothing | The one thing it does first |
| Built for the modern team, crafted with care | Filler | Who, by name: "For repair shops with two to ten people" |
| It's not just X, it's Y | The most common machine pattern | Say Y |
| X. Y. Z. (three one-word sentences) | Rhythm in place of content | One sentence with a verb |
| Trusted by thousands | Unproven | A real number with a date, or nothing |
| Say goodbye to, imagine a world where, in today's fast-paced world | Warm-up | Start with the second sentence |
| Ready to get started? | Asks for nothing | The action with its result: "Reserve one. Pay when it ships" |

Also: no exclamation marks, no emoji as bullets, no question the reader will answer with "no", at most one adjective for each noun, no em dashes as decoration. Sentence case, unless the reference sets capitals.

## 4. How a founder writes

- Verbs before nouns. "It finds the wire", not "wire detection functionality".
- Numbers in digits with units, and honest odd ones: 96 g, not "under 100 g".
- Say what it does not do. One limit makes the other sentences believable: "Full speed only, at first".
- "You" for the reader, "we" only when people did something.
- One idea for each sentence. 8 to 18 words, then a short one.
- The words of the trade, spelled the way the trade spells them. A wrong unit loses the one reader who matters.

## 5. Actions

**One main action on the page.** It has the same words everywhere: header, middle, end. The second action is a quiet link and is for people who are not ready. A third does not exist.

| Business | Main | Second |
|---|---|---|
| Product in stock | Buy the Eight, ₹14,900 | See all measurements |
| Product before launch | Reserve one | How reserving works |
| Software | Import a file | Read the docs |
| Service | Book a visit | See a finished kitchen |
| Person | Send your brief | Read two projects |

- A button says what happens when it is pressed: verb and thing, two to four words. "Submit", "Learn more" and "Get started" say nothing. People scan links without the text around them, and "Learn more" is the same link five times.
- Put the doubt beside the button, in one line: price, time, or what happens next. Only what is true. "No card needed", "Ships 4 March", "Takes two minutes".
- No fake pressure: no timers that restart, no "3 people are looking at this", no "only 2 left" unless there are two.
- The order that works on most pages: what it is, what it looks like in use, how it works, proof, price or terms, the hard questions, the action again.

## 6. Trust, honestly

Strongest first. Use the highest one you really have.

1. The product doing the thing on the page: a demo, a recording, real output
2. Measured facts with units, and who measured
3. A named customer with exact words and permission
4. Terms that cost you something: returns, repair, guarantee, with the days written out
5. The people: name, face, town
6. How to reach a human: address, phone, hours

With none of these yet, a young company can still say what is finished and what is not, and by when. That is trust too.

## 7. Small words

**Forms.** A label above every field, always visible. A placeholder is an example, not a label, because it disappears while typing. Ask only for what you use today. Say why if it is not obvious: "Phone, only for the courier".

**Errors.** Beside the field, what is wrong and how to fix it, no blame: "That address is missing something, such as the @ or the ending." Not "Invalid input". Never wipe what was typed.

**Success.** Say what happened and what comes next: "Booked for Tuesday, 14:00. A mail with the address is on its way."

**Empty.** Say what will be here and how to fill it: "No recordings yet. Clip on and press Hold."

**Loading.** Name the thing: "Reading 9 hours of wire 5". Under a second, show nothing.

**Status readouts.** The small text in the corners of technical references is often noise. Make each one true: the place in the page, the hour at the workshop, the version, the date of the last batch. In the example, the footer names what the visitor sees: "Filling memory", "Tap seated".

**Captions.** What it is and where or when: "The bench in Pune, March". Not "Our process".

**Alt texts.** One sentence about what the picture proves. Decoration gets `alt=""`. Check them last: they are where the old subject survives.

**The page title and description.** Name, what it is, and the reason to click, in 60 and 150 characters. This is the most read line of the page.

## 8. Last pass

- [ ] Read only the headlines from top to bottom. Do they tell the story alone?
- [ ] Read only the buttons and links. Do you know where each one goes?
- [ ] Every number has a unit and a source in the brief
- [ ] The old subject's words are gone: `film-check.mjs --not "word,word"` looks for them
- [ ] Nothing on the banned list
- [ ] Read it aloud once, on the phone, with a thumb
