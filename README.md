# LeadCheck

Checks a lead list against each company's own website. A free model proposes fit or not fit with a quote per reason. Code strikes out any quote not found on the page. You decide every lead; the CSV stays locked until you do (the server enforces it and answers HTTP 422 otherwise).

**Live:** https://leadcheck-iota.vercel.app (click "Load sample": 0 API calls)
**Data:** public company websites only. No personal profiles (LinkedIn, X and similar are refused), no names, no emails. Cost to run: free models only.

## Run it
```
node --test              # 37 tests
node server.js           # http://localhost:3000, set GROQ_API_KEY in .env.local for live checks
```

## Verify the blind test yourself (2 seconds)
```
node scripts/score.mjs
```
Files: `blind-test/labels.csv` (hand labels, written before the run), `blind-test/leadcheck.csv` (the app's export), `blind-test/leadcheck-audit-trail.md` (every verdict and quote).
Result on 20 companies: tool matched the label on 13, said the opposite on 0, said "unclear" on 7 and left those to the human. Blind guesses: postmarkapp.com matched the label, gong.io clashed (guess fit, label not fit). Tokens: 36,621, cost €0.00. One labeller, small sample.
