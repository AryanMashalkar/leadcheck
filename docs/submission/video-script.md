# Demo video: script and shot list (about 2:40)

Record at 1920x1080, browser zoom 100%, a private window, the live link, **Load sample** (0 API calls, works without a key). Speak slowly; every figure below is in the repo and reproducible with `npm run eval`.

**Rule for the video:** say only what the screen shows. If a number is not on this page, do not say it.

| Time | On screen | Voice-over |
|---|---|---|
| 0:00 | Landing page, hero and the calendly / basecamp specimen | "Founders qualify leads by reading websites. AI can read them faster, but an AI will quote a page that does not say what it claims. LeadCheck stops that." |
| 0:15 | Click **Load sample**, tick **Trap mode** | "It reads public company sites only, never people, and runs on free models." |
| 0:25 | Step 2, blind call: pick Fit / Not fit for two companies | "First I guess, before I see any evidence. My guesses are signed into the run, so I cannot change them after." |
| 0:40 | Reveal evidence board; show the filter pills | "Riskiest leads come first. A struck quote, an unclear verdict, and clashes with my own guess." |
| 0:55 | Open basecamp.com: red STRUCK quote and its note "Struck: wrong chunk" | "The model proposed a quote. Code checked it against the page and struck it, because those words are not in the passage the model was shown." |
| 1:15 | Open the passage on the planted quote, click **This quote is planted** | "One quote on this board is invented, to keep me checking. These words are not in the passage, so I flag it." |
| 1:25 | Devil's-advocate card, then an Unclear lead; click Approve (disabled) | "Unclear can never be approved. I have to edit or reject, with a written reason." |
| 1:40 | Try to download while locked; footer shows "Locked, N pending"; press **j** | "The export stays locked until every lead is decided. The server enforces it with a 422, not just this button." |
| 1:55 | Decide the rest; dock turns green; show recap + calibration lines; **Download** | "Every lead decided. The recap line is copyable, and the calibration line shows how often my blind call agreed with the evidence." |
| 2:10 | Open the **Results** tab | "On 20 labelled companies the tool matched my label on 13, was never confidently wrong, and left 7 unclear for me. 49 quotes verified, 1 struck, 36,621 tokens, zero euros." |
| 2:25 | Scroll the crossover and ablation rows (README) | "Against a raw model prompt, verdicts matched on easy companies, but 4 of its 18 quotes were not on the page. Small sample, one labeller, and we say so." |
| 2:35 | README flowchart; end card with the link | "Free models, code-checked quotes, a human decision on every lead. LeadCheck." |

## Do not claim
- No speed-up figure unless the outsider study is finished. If it is, say the median and range, and that testers are few.
- "20 of 20 after my decisions" is not independent accuracy; if mentioned, add "same person labelled and decided".
- Do not say the hard set beat anything until `blind-test/hard/results.csv` exists and `node scripts/order-proof.mjs` prints PROOF.

## Recording checklist
- [ ] Sample run works in a private window with no key.
- [ ] Zoom to the quote and the STRUCK badge long enough to read (3 seconds).
- [ ] Show the locked export dock before unlocking.
- [ ] Captions on; no music louder than the voice.
- [ ] Upload as public or unlisted, paste the link into the submission form.
