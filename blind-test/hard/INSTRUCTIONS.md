# Hard set: labelling protocol

Goal: a harder test than the 20-company set. These 30 companies are borderline on purpose. A raw model prompt may get them wrong, and so may the tool. Two people label them independently **before anything is run**, so the labels cannot be steered by the tool's answers.

## Who
Two labellers, A and B. They must not talk about the answers until both files are committed. Neither may use an AI tool or look at LeadCheck's output for these companies.

## What each labeller does (about 2 hours)
Imagine you sell an API uptime and incident alert tool to small software teams. For each company in `companies.txt`, visit only its public website and answer:

1. Does it sell B2B software or developer infrastructure (not consumer retail, media or pure consulting)?
2. Does it offer a public developer API or webhooks with public documentation?
3. Does it publish transparent self-serve pricing (not only "Contact sales")?
4. Can you sign up or start a free trial or free tier without a sales demo?
5. Does it already sell uptime or status-page monitoring?

Use `yes`, `no` or `cannot tell` for each. Then set `label`:
- `not fit`: any of questions 1 to 4 is `no`, or question 5 is `yes`.
- `fit`: questions 1 to 4 are all `yes` and question 5 is `no`.
- `unclear`: anything else (for example a `cannot tell`).

Copy `labels-template.csv` to `labels-a.csv` (or `labels-b.csv`), fill every row, write the date you finished, and commit it with `git add` and `git commit`.

## After both files are committed
```bash
node scripts/kappa.mjs blind-test/hard/labels-a.csv blind-test/hard/labels-b.csv   # agreement and the disagreements
```
Discuss each disagreement together and write the agreed verdicts to `blind-test/hard/labels.csv` with two columns, `company,label`. Commit it. Report the kappa as measured **before** adjudication.

## Then run the arms
```bash
node scripts/hard.mjs                                              # needs GROQ_API_KEY; writes blind-test/hard/results.csv
git add blind-test/hard/results.csv && git commit -m "Hard set results"
node scripts/order-proof.mjs blind-test/hard/labels-a.csv blind-test/hard/results.csv   # PROOF only if labels came first
```

## What we report, whatever the result
Both arms' match rate against the adjudicated labels, confident errors, "unclear" counts, quotes not on the page for the raw arm, and the kappa. If the raw model does as well as the tool on this set, we say so.

## Why these 30
Selected by us before any run, to be borderline: sales-led enterprise SaaS that still has public APIs (4), consulting firms (3), prosumer and SMB software with mixed pricing (10), developer infrastructure with mixed pricing (8), direct competitors that trigger the exclusion rule (2), and consumer brands with large engineering teams (3). Two entries (`pagerduty.com`, `betterstack.com`) are there to test the rule.

## What was actually done (recorded 18 Dec 2026, before any run)
- Labeller A filled the template. Labeller B filled the same columns but wrote a category description in the `label` column and used "Uncertain" where this protocol says "cannot tell". Their unedited files are in `raw/`.
- `labels-a.csv` and `labels-b.csv` are the same answers, lower-cased, with "Uncertain" read as "cannot tell", and `label` **derived by the rule above** from each labeller's five answers. No answer was changed.
- **Adjudication rule, fixed before any run:** `labels.csv` holds the verdict where the two derived labels agree and `disputed` where they do not. Disputed companies are excluded from the headline scores and reported separately. They are not re-labelled after the tool's results are seen.
