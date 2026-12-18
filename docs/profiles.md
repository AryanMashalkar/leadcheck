# Reusable profiles

LeadCheck is not tied to one seller. A **profile** is three things: what you sell, what a good customer must have, and phrases that rule a company out. Swap them and the same pipeline (page fetch, model proposal, code-checked quotes, human decision, signed export) judges a different kind of customer.

## In the app
Type the profile into the three boxes on step 1: *What you sell*, *A good customer must* (one per line, up to 6), *Reject if their site says* (one phrase per line, up to 10, costs 0 tokens).

## From the command line
```bash
node scripts/run-profile.mjs profiles/dtc-back-in-stock.json allbirds.com patagonia.com stripe.com
```
Needs `GROQ_API_KEY`. A profile file has `product`, `criteria[]`, `excludedPhrases[]`, `excludedDomains[]`.

## Presets in this repo
| File | Seller | Used for |
|---|---|---|
| [`profiles/uptime-tool.json`](../profiles/uptime-tool.json) | API uptime and incident alert tool for small software teams | The 20-company blind test, the crossover, the hard set |
| [`profiles/dtc-back-in-stock.json`](../profiles/dtc-back-in-stock.json) | Back-in-stock alert app for small online stores | A second end-to-end run, below |

## Observed run of the second preset
Live, free models, one pass, no ground-truth labels, so this shows that the pipeline carries over, not that it is accurate. Full output: [`docs/profile-run-dtc.txt`](profile-run-dtc.txt).

| Company | Verdict | Verified / struck quotes |
|---|---|---|
| allbirds.com | fit | 4 / 0 |
| kingarthurbaking.com | fit | 4 / 0 |
| patagonia.com | unclear (prices not shown on the pages read) | 3 / 0 |
| bluebottlecoffee.com | unclear (no shipping or returns policy on the pages read) | 3 / 0 |
| notion.so | unclear (no store or shipping content on the pages read) | 1 / 0 |
| stripe.com | not fit | 3 / 1 |

What stands out: when a page does not show an answer the tool says "unclear" rather than guessing, and the one bad quote (stripe.com) was struck. The "unclear" leads would go to the founder, as designed. On the first try the preset had a criterion (stock availability) that a homepage never shows, so every real store came back "unclear". Criteria should be things a public page can show.

## Writing a good profile
- Each criterion is something a public page can show or contradict.
- Prefer facts (has a free plan, lists prices) over judgments (is innovative).
- Put hard disqualifiers in `excludedPhrases`: they cost nothing and are shown with their quote.
