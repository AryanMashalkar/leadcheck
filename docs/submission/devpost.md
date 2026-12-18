# Devpost text (paste-ready)

## One line
LeadCheck checks a founder's lead list against each company's own website: a free model proposes, code verifies every quote, and the founder decides every lead before anything exports.

## AI Disclosure
| Item | Disclosure |
|---|---|
| Models at runtime | Groq free tier: `openai/gpt-oss-120b`, automatic fallback `openai/gpt-oss-20b` |
| Cost per run | €0.00 (free tier). Rule-skipped leads use 0 tokens |
| Calls per run | One model call per company that is not skipped by a rule or unreadable (the blind test made 18 calls for 20 companies) |
| Where AI is used | Reading passages and proposing an answer plus a quote per criterion |
| Where AI is not used | Fetching pages, exclusion rules, quote verification, the verdict, signing, the export gate, the CSV |
| Without a key or quota | Falls back to 0-token local hints and marks every lead "unclear" |
| AI-assisted development | Built with Claude Code (Anthropic); reviewed, run and tested by the team |
| Data | Public company websites only. No person names, emails or social profiles; LinkedIn, X and similar hosts are refused |

## Human Judgment
- The founder guesses fit or not fit **before** seeing any evidence; the guess is signed into the run and the board shows where evidence agrees or clashes.
- "Unclear" can never be approved. Overriding the tool, or rejecting, needs a written reason of at least 10 characters.
- The server returns HTTP 422 for any export that is unsigned, altered, or has an undecided lead, so the browser button is not the only lock.
- **Trap mode** (optional) swaps one real quote on screen for an invented one. The export stays locked until the founder catches or reveals it, and any decision on that lead is cleared. The signed result is never changed.
- Each verified quote links to the live page at that quote.
- A rejection can become a 0-token rule and re-run the list.

## Responsible AI
- Paste import finds company websites in emails or lists inside the browser. Names and addresses are not sent or saved.
- Company data only; social-profile hosts blocked on the client and the server.
- Verification before trust: a quote counts only if the exact words are in the passage the model was shown.
- Graceful failure: quota or key problems degrade to labelled local hints, never to a guess.
- Google Fonts loads typefaces from Google when the page opens (visitor IP and browser details are visible to Google). No lead URLs, page text or API keys are sent to Google.
- Page text is sent to Groq (free tier) for the companies the founder lists.

## Time-Saved Report
See [docs/time-saved-report.md](../time-saved-report.md). Short version: 2 testers, 10 companies, by hand 5/10 correct in 7:50; with LeadCheck plus human 9/10 correct. Tester 1: 1:20 for 5 leads against 5:50 by hand on the other set. Tester 2's tool time was not logged. Small sample, stated as such.

## Limits
One labeller on the 20-company test; 10-company crossover with 2 testers; live checks on the public link use a shared free Groq quota, so they can run out (a visitor can paste their own free key, and the sample replays recorded answers with 0 calls). On 27 borderline companies the tool alone matched 17 labels, left 8 unclear and was confidently wrong on 2; a raw model matched 22 and was confidently wrong on 5.
