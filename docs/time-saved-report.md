# Time-saved report

Honest status: **small, partly self-reported, one labeller.** Numbers below are reproducible from the files named; where a number is not in a file, it says so.

## What was measured

| Study | Companies | People | Arms | Files |
|---|---|---|---|---|
| Blind test | 20 | 1 labeller (also the reviewer) | LeadCheck tool vs hand labels written first | `blind-test/labels.csv`, `blind-test/leadcheck.csv` |
| Crossover A/B | 10 (Set A, Set B, 5 each) | 2 testers | Each tester did one set by hand and the other with LeadCheck | `blind-test/crossover-t1-set-b.csv`, `blind-test/crossover-t2-set-a.csv`, `blind-test/study/sessions.csv` |

## Results

| Arm | Accuracy | Time |
|---|---|---|
| By hand (T1 on Set A, T2 on Set B) | 5/10 (50%) | 7:50 for 10 leads, 47.0 s per lead |
| LeadCheck tool plus human decision (T1 on Set B, T2 on Set A) | 9/10 (90%) | T1: 1:20 wall clock for 5 leads (app recap 0:38). T2: **not logged** (automated checks took 0:32) |

Run `npm run eval` to reproduce every count and the by-hand summary.

## Caveats, stated plainly

- Manual times and manual accuracy come from the testers' own stopwatch and sheets, not from an app export.
- Tester 1's two runs used different sets, so 5:50 by hand against 1:20 in the tool is indicative, not a controlled speedup.
- Tester 2's tool review time was not recorded, so no combined LeadCheck time is claimed.
- The 20-company labels came from the same person who made the final decisions. The "20 of 20 after the human step" line is therefore not an independent accuracy.
- From now on the export carries a `decided_at_s` column (seconds into the run when each lead was last decided). It is reported by the browser, not signed.

## Planned next (protocol)

1. Four or more outside testers, each doing 5 companies by hand and 5 with the tool, order alternated.
2. Log by-hand times on a stopwatch; take tool times from the export's `decided_at_s`.
3. Add rows to `blind-test/study/sessions.csv`; run `node scripts/study.mjs` for medians and ranges.
4. A second labeller labels the 20 companies independently; run `node scripts/kappa.mjs blind-test/labels.csv <second-labels.csv>`.
