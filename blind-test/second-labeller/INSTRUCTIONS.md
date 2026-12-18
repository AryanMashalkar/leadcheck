# Second labeller for the 20-company blind test

Today `blind-test/labels.csv` has one labeller, who also made the final decisions, so the "20/20 after the human step" figure is not independent. A second person fixes that for the labels.

**Who:** someone who did not build LeadCheck and has not seen `blind-test/leadcheck.csv` or the tool's verdicts.
**Rules:** no AI tool, no looking at the tool's output, no talking to the first labeller about answers until the file is committed.

1. Imagine you sell an API uptime and incident alert tool to small software teams.
2. For each company in `companies.txt`, visit only its public website and answer the five questions in `blind-test/hard/INSTRUCTIONS.md` (`yes` / `no` / `cannot tell`), then derive `label` with the rule there.
3. Copy `labels-template.csv` to `labels-second.csv`, fill every row, add the date, commit it.
4. `node scripts/kappa.mjs blind-test/labels.csv blind-test/second-labeller/labels-second.csv` and put the kappa in the README **before** any adjudication. Disagreements are listed, never silently resolved.

Caveat to state: the first labeller's labels were not derived with this exact rubric, so some disagreement may be rubric, not judgement.
