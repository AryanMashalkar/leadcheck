# Outsider timed study: protocol

**Purpose:** measure, with people who did not build LeadCheck, how long the same kind of work takes by hand and with the tool, and how often each arm is right. This replaces the self-reported times in the 2-person crossover.

**Who:** 4 to 6 outside testers (not the builders), one at a time. Nobody may have seen the companies or the labels. The testers must not use an AI tool in the by-hand arm.

**Sets:** Set A is `gong.io, mux.com, postmarkapp.com, resend.com, vanta.com`. Set B is `celonis.com, deepgram.com, palantir.com, patagonia.com, workos.com`. Their labels are in `blind-test/labels.csv`. Each tester does one set by hand and the other with the tool. `assignments.csv` alternates the order and the set per tester, so order and set effects cancel across testers.

## Briefing (read aloud, about 1 minute)
"Imagine you sell an API uptime and incident alert tool to small software teams. A good customer sells B2B software or developer infrastructure, has a public API with documentation, publishes self-serve pricing, and lets you sign up or start free without a sales call. Anything that already sells uptime or status-page monitoring is not a fit. For each of 5 companies, decide fit or not fit. Work at your normal pace."

## By-hand arm
1. Start a stopwatch when the tester opens the first company's site.
2. They write `fit` or `not fit` for each company in a copy of `manual-sheet-template.csv` (columns `company,label`).
3. Stop the stopwatch when the fifth verdict is written. Record the seconds.

## Tool arm
1. Open the live link, choose **Load sample**, then replace the boxes with the profile below (or open `profiles/uptime-tool.json`): seller, the 4 criteria, and the 2 exclusion phrases. Put the 5 domains in the list.
2. Start the stopwatch when the tester presses the button to begin the blind call. Stop it when the dock turns green (every lead decided). This wall-clock time includes the 2 blind guesses and is deliberately conservative against the tool.
3. Save the CSV the app exports and the recap line (for example "5 leads decided in 0:38 ..."). Put the recap line in `notes`.

## Recording
Add one row per session to `sessions.csv`: `tester,set,arm,companies,correct,seconds,source`. `correct` is the number of verdicts equal to the label: for a by-hand sheet run `node scripts/kappa.mjs blind-test/labels.csv <their-sheet.csv>` and read `n` and the disagreements; for the tool arm score the exported CSV with `node scripts/score.mjs blind-test/labels.csv <export.csv>` and use the final-verdict line. Use a source such as `stopwatch, observed`. Leave `seconds` blank if a time was not taken. Do not estimate.

## Report
`node scripts/study.mjs` prints per-arm accuracy and median seconds per lead, and a paired line (each tester against themselves). Publish every tester's row, not only the median.

## Limits we state up front
5 companies per arm is small; set A and set B are not equally hard, which is why the assignment alternates; testers are friends of the builders unless recruited otherwise; the by-hand arm was timed by an observer with a stopwatch.

## Profile to type into the tool
- **What you sell:** An API uptime and incident alert tool sold to small software teams
- **A good customer must:**
  - Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)
  - Offers a public developer API or webhooks with public documentation
  - Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)
  - Offers self-serve signup or a free trial/free tier without requiring a sales demo first
- **Reject if their site says:** uptime monitoring / status page monitoring
