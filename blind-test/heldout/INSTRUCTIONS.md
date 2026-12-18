# Held-out set: labelling protocol

Purpose: a fresh test the tool has never been tuned on. **None of these 25 companies appear in the 20-company blind test, the 30-company hard set, the crossover sets or the sample.** Nothing in the tool (prompt, rules, criteria wording, quote check) may be changed between the labels being committed and the results being committed. If something is changed anyway, the run is reported as tuned, not held-out.

## Order of events (each step is its own git commit)
1. `companies.txt` committed (done with this file).
2. Two labellers, A and B, label independently, with no AI tool and without looking at LeadCheck output. Same rubric and the same five questions as `blind-test/hard/INSTRUCTIONS.md`: copy `labels-template.csv` to `labels-a.csv` / `labels-b.csv`, answer `yes`, `no` or `cannot tell`, then derive `label` by the written rule (not fit: any of Q1 to Q4 is no, or Q5 is yes; fit: Q1 to Q4 all yes and Q5 no; otherwise unclear). Do not change an answer after seeing the other file.
3. `node scripts/kappa.mjs blind-test/heldout/labels-a.csv blind-test/heldout/labels-b.csv`, record kappa before any adjudication.
4. `labels.csv` (columns `company,label`): the verdict where both derived labels agree, `disputed` where they do not. Disputed rows are excluded from the headline and reported separately.
5. Only now run the arms: `node scripts/hard.mjs blind-test/heldout/labels.csv blind-test/heldout/results.csv` (needs GROQ_API_KEY).
6. `node scripts/order-proof.mjs blind-test/heldout/labels-a.csv blind-test/heldout/results.csv` must print PROOF.

## What is reported whatever the result
Both arms' match rate, confident errors, unclear count, quotes not on the page for the raw arm, kappa. If the tool does worse than on the hard set, that number goes in the README.

## Why these 25
Chosen by the builder before any run to be borderline for the uptime-tool profile: sales-led enterprise software with public APIs (okta, snowflake, splunk, newrelic), prosumer and SMB software with mixed pricing (asana, monday, clickup, typeform, canva, webflow, grammarly, loom), developer infrastructure with mixed pricing (cloudflare, digitalocean, netlify, render, neon, sendgrid, auth0), two direct competitors that should trigger the exclusion rule (uptimerobot, pingdom), two consumer brands with big engineering teams (netflix, uber) and two consulting firms (capgemini, bcg). Expected labels are NOT written down here and the builder must not label.
