# Outsider timed study: protocol

**Purpose:** measure, with people who did not build LeadCheck, how long the same kind of work takes by hand and with the tool, and how often each arm is right. This replaces the self-reported times in the 2-person crossover.

**Who:** 4 to 6 outside testers (not the builders), one at a time. Nobody may have seen the companies or the labels. The testers must not use an AI tool in the by-hand arm.

**Sets:** Set A is `gong.io, mux.com, postmarkapp.com, resend.com, vanta.com`. Set B is `celonis.com, deepgram.com, palantir.com, patagonia.com, workos.com`. Their labels are in `blind-test/labels.csv`. Each tester does one set by hand and the other with the tool. `assignments.csv` alternates the order and the set per tester, so order and set effects cancel across testers.

## Briefing (read aloud, about 1 minute)
"Imagine you sell an API uptime and incident alert tool to small software teams. A good customer sells B2B software or developer infrastructure, has a public API with documentation, publishes self-serve pricing, and lets you sign up or start free without a sales call. Anything that already sells uptime or status-page monitoring is not a fit. For each of 5 companies, decide fit or not fit. Work at your normal pace."

## Running a session
**Changed on 18 December 2026, before any outsider session:** a page now times both arms instead of a person with a stopwatch, and tester O6 was switched so that 4 or 6 testers give each set to each arm equally often.

1. Open `/study.html` on the live site, on a laptop, in a normal browser window. Keep the same browser for both parts.
2. The tester picks the code they were given (O1 to O6). The page shows both parts in the assigned order.
3. **By hand:** the clock starts on "Start the clock", when the company list appears, and stops on "All 5 decided".
4. **With the tool:** LeadCheck opens with the profile and set filled in, sample mode hidden and Trap mode off. The clock starts on "Continue to blind call" and stops when the fifth company is decided. It includes the two blind guesses and all waiting for the model.
5. The tester copies the two result lines and sends them. The lines hold the tester code, the set, the time and the verdicts, and no personal data.

## Recording
Paste every tester's lines into one text file and run `node scripts/study-add.mjs results.txt`. It scores the verdicts against `blind-test/labels.csv` and adds rows to `sessions.csv`. Never edit a time or drop a slow session. If the model was unavailable for some companies, the row says so and stays in.

## Report
`node scripts/study.mjs` prints per-arm accuracy and median seconds per lead, and a paired line (each tester against themselves). Publish every tester's row, not only the median.

## Limits we state up front
5 companies per arm is small; set A and set B are not equally hard, which is why the assignment alternates; testers are friends of the builders unless recruited otherwise; times come from the tester's own browser and could be edited by them.

## Profile to type into the tool
- **What you sell:** An API uptime and incident alert tool sold to small software teams
- **A good customer must:**
  - Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)
  - Offers a public developer API or webhooks with public documentation
  - Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)
  - Offers self-serve signup or a free trial/free tier without requiring a sales demo first
- **Reject if their site says:** uptime monitoring / status page monitoring
