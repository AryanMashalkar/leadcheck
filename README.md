# LeadCheck

Checks a lead list against each company's own website. A free model proposes fit or not fit with a quote per reason. Code strikes out any quote not found on the page. You decide every lead; the CSV stays locked until you do (the server enforces it and answers HTTP 422 otherwise).

**Live:** https://leadcheck-iota.vercel.app (click "Load sample": 0 API calls)
**Data:** public company websites only. No personal profiles (LinkedIn, X and similar are refused), no names, no emails. Cost to run: free models only.

## Configuration
| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Free Groq key for live checks. Without it the app still runs: see "Offline fallback" below. |
| `EXPORT_SECRET` | Signs runs and results (HMAC-SHA256). Required on Vercel; any 32-byte hex string. |

Local: put both in `.env.local` (gitignored, never committed; `.env.example` lists the names only). Vercel: Project Settings → Environment Variables → Production. A visitor can also paste their own free Groq key in the page header; it is sent with each check and not stored.

## Run it
```
npm test && npm run build
node server.js           # http://localhost:3000
```

## Verify the numbers yourself (2 seconds)
```
node scripts/score.mjs blind-test/labels.csv blind-test/leadcheck.csv
node scripts/score.mjs blind-test/labels.csv blind-test/leadcheck.csv blind-test/crossover-t1-set-b.csv blind-test/crossover-t2-set-a.csv
```
Files in `blind-test/`: `labels.csv` (hand labels, written before any run), `leadcheck.csv` (20-company export), `leadcheck-audit-trail.md`, `crossover-t1-set-b.csv`, `crossover-t2-set-a.csv`, `offline-fallback-set-a.csv`.

## Results
### 20-company blind test
Tool matched the label on 13/20, said the opposite on 0/20, said "unclear" on 7/20 (left to the human). 49 quotes verified, 1 struck (`gong.io`). 36,621 tokens, 18 model calls, 8 automatic fallbacks to the 20b model, €0.00. Blind guesses: `postmarkapp.com` matched the label, `gong.io` clashed (guess fit, label not fit). One labeller, who also made the final decisions, so the 20/20 final line is not an independent accuracy.

### 2-person crossover A/B (10 companies: Set A and Set B, 5 each)
Each tester did one set by hand and the other with LeadCheck. Labels are the same pre-written hand labels.

| Arm | Accuracy | Time |
|---|---|---|
| By hand (Tester 1 on Set A: 2/5, 5:50; Tester 2 on Set B: 3/5, 2:00) | 5/10 (50%) | 7:50 total, 47.0 s per lead |
| LeadCheck, final after human step (Tester 1 on Set B: 5/5; Tester 2 on Set A: 4/5) | 9/10 (90%), +40 points | Tester 1: 0:38 app / 1:20 wall. Tester 2: not logged (0:32 for the automated checks only) |

LeadCheck's own verdicts on the 10: 8/10 matched the label, 0/10 opposite, 2/10 "unclear" (`palantir.com`, `postmarkapp.com`). 20,648 tokens (€0.00), 29 quotes verified, 3 struck, 2 automatic 20b fallbacks.

- The one final miss is `postmarkapp.com`: the tool said "unclear" (2 quotes struck), Tester 2 rejected it ("too many struck"), and the label is "fit".
- On `gong.io` Tester 2's blind guess was "fit"; the verified pricing evidence said "not fit", and the final verdict was "not fit" (label: not fit).
- Timing caveat: the manual times and manual accuracy come from the testers' own stopwatch and sheets, not from a CSV. Tester 1's two runs used different sets (A by hand, B in the tool), so 5:50 against 1:20 is indicative, not a controlled speedup. Tester 2's LeadCheck review time was not logged, so no combined LeadCheck time is claimed.

### 30 evaluations pooled (20 blind + 10 crossover)
Tool matched 21/30, opposite 0/30, "unclear" 9/30. 78 quotes verified, 4 struck. 57,269 tokens, 10 automatic 20b fallbacks, €0.00. The same company can appear in both runs, so this is 30 evaluations, not 30 companies. Small samples, three people, one labeller.

### Offline fallback (no Groq key)
`blind-test/offline-fallback-set-a.csv` is a real run on Set A with no key: all 5 leads "unclear", 0 tokens, 0 quotes verified, only local hints shown. The tester decided each lead by hand and got 3/5 right, which is why "unclear" can never be approved without a written reason.

## Responsible AI
- **Company data only.** Public company websites are fetched; LinkedIn, X and other social profiles are refused before any fetch. No person names or emails are collected.
- **Verification before trust.** A quote counts only if the exact words are found in the page passage the model was shown; otherwise it is struck.
- **Human decides.** "Unclear" cannot be approved, overrides need a written reason of 10+ characters, and the server refuses (HTTP 422) any export that is unsigned or not fully reviewed.
- **Graceful failure.** With no Groq key, or when the quota is exhausted, LeadCheck degrades to 0-token local hints and marks every lead "unclear" instead of guessing.
- **Typography.** Google Fonts loads typefaces from Google when the page opens, which exposes the visitor's IP address and browser details to Google. No lead URLs, page text or API keys are sent to Google.
- **Model provider.** Page text from the companies you list is sent to Groq (free models only).
