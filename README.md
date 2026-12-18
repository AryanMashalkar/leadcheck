<p align="center">
  <img src="docs/img/banner.svg" alt="LeadCheck: qualify every lead against their own live site" width="100%">
</p>

<p align="center">
  <a href="https://leadcheck-iota.vercel.app"><img alt="Live demo" src="https://img.shields.io/badge/live%20demo-open-10b981?style=for-the-badge&labelColor=0e1116"></a>
  <a href="https://github.com/AryanMashalkar/leadcheck/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/AryanMashalkar/leadcheck/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="tests" src="https://img.shields.io/badge/tests-52%20passing-047857">
  <img alt="runtime cost" src="https://img.shields.io/badge/runtime%20cost-%E2%82%AC0.00-047857">
  <img alt="dependencies" src="https://img.shields.io/badge/npm%20dependencies-0-0e1116">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-0e1116">
</p>

**LeadCheck checks a founder's lead list against each company's own website.** A free model proposes *fit / not fit* with a quote for every reason. **Code then checks every quote** against the page, and strikes out any it cannot find. **You decide every lead** before anything can be exported, and the server enforces it.

Built for the *AI Agents for Founders Challenge, HETIC 2026*. No framework, no build step, no npm dependencies, free models only.

> **Try it in 30 seconds, no key needed:** open the [live demo](https://leadcheck-iota.vercel.app) → **Load sample (0 API calls)** → *Continue* → guess two companies → *Reveal evidence board* → decide each lead → *Download*.

## The headline, measured

On the 27 scored borderline companies, both arms reading the same pages:

| | Raw model prompt | LeadCheck |
|---|---|---|
| **Confidently wrong** (said the opposite of the label) | **5 of 27** | **2 of 27** (and 0 of 20 on the easy set: **2 of 47** overall) |
| **Quotes shown that are not on the page** | 5 of 27 | **0**: every quote shown is code-verified (2 of 75 struck) |
| Right, or handed to a human as "unclear" | 22 of 27 | **25 of 27** |
| Plain match rate | **22 of 27** (raw wins) | 17 of 27 |

The tool does not win on plain match rate and we say so. It wins where a wrong answer costs a founder money: it is wrong with confidence less often, never shows a quote the page does not contain, and hands the doubtful leads to a person. Small samples and one adjudication rule fixed before any run: see Results and Honest limits below.

## The flow, with real screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/img/01-landing.jpg" alt="Landing page with the live quote verifier and headline numbers"><br><sub><b>Landing.</b> The headline numbers are the measured ones: 2 of 47 confidently wrong, 122 of 125 quotes verified, €0.00.</sub></td>
    <td width="50%"><img src="docs/img/02-profile-trap.jpg" alt="Profile step with sample loaded, rules at 0 tokens and the Trap mode option"><br><sub><b>1 · Profile and list.</b> Say who a good customer is; paste up to 20 company sites, or paste emails and a CSV and keep only the companies. Optional Trap mode.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/03-blind-call.jpg" alt="Blind call screen"><br><sub><b>2 · Blind call.</b> Guess before you see any evidence. The guess is signed into the run.</sub></td>
    <td><img src="docs/img/04-evidence-board.jpg" alt="Evidence board with a struck quote, an unclear verdict and the planted-quote button"><br><sub><b>3 · Evidence board.</b> Riskiest first. A struck quote, an unclear verdict that cannot be approved, a devil's-advocate note, and the planted-quote catch in Trap mode.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/06-unlocked-export.jpg" alt="Unlocked export dock with recap line"><br><sub><b>4 · Signed export.</b> The dock turns green only when every lead is decided. Recap line and calibration line are copyable.</sub></td>
    <td><img src="docs/img/05-results.jpg" alt="Results tab with the 20-company blind test"><br><sub><b>Results tab.</b> Blind test, hard test, crossover and pooled totals, each with its limits stated.</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    A["Profile + list"] --> B["Blind call<br/>(signed)"]
    B --> C["Fetch public pages"]
    C --> D{"Excluded<br/>phrase?"}
    D -- yes --> R["Not fit by rule<br/>0 tokens"]
    D -- no --> E["Free model proposes<br/>answer + quote"]
    E -->|no key / quota| O["Offline hints<br/>all unclear"]
    E --> F["Code verifies<br/>every quote"]
    F -->|not found| X["Struck out"]
    F -->|found| V["Verified"]
    X --> G["Verdict by code"]
    V --> G
    R --> H["Evidence board"]
    O --> H
    G --> H
    H --> I["You decide every lead"]
    I --> J{"Server gate"}
    J -->|anything missing| K["HTTP 422"]
    J -->|all clear| L["CSV + audit trail"]
```

More detail (trust boundaries, sequence diagram, file map): [docs/architecture.md](docs/architecture.md).

## Built to keep the founder checking

- **Paste anything.** Paste emails, a signup list or a CSV, and the browser keeps only the company websites. Names and email addresses are never sent or saved.
- **Trap mode (optional).** One verified quote on the board is swapped, on screen only, for an invented one. The export button stays locked until the founder catches it or reveals it. The signed result is never changed, so the invented quote cannot be exported. This lock is in the browser; the server still enforces the decisions.
- **One-click proof.** Each verified quote links to the live page, scrolled to the quote where the browser supports it.

## Why you can trust the output

| Control | What it does |
|---|---|
| **Quote check** | A quote counts only if the exact words sit in the passage the model was shown. Otherwise it is struck, with the reason (not found, wrong chunk, too short). |
| **Code decides the verdict** | Any verified "no" is *not fit*; all verified "yes" is *fit*; everything else is *unclear*. The model never sets the verdict. |
| **Blind call first** | You guess before seeing evidence; the board flags where evidence clashes with your guess. |
| **Unclear cannot be approved** | You must edit or reject it, with a written reason of 10+ characters. |
| **Server-side export gate** | Export returns HTTP **422** if a run is unsigned, a result was altered, or a lead is undecided. The disabled button is not the only lock. |
| **Rules at 0 tokens** | Phrases you exclude are matched by code before any model call. |
| **Graceful failure** | No key or quota: 0-token local hints and every lead "unclear", never a guess. |
| **GDPR by design** | Public company websites only. LinkedIn, X and other social hosts are refused. No names, no emails. |

## Results

Everything below is reproducible from files in this repo: `npm run eval`.

### 20-company blind test
The hand labels are the labeller's own, written without the tool and, per the labeller, before the run. That order is self-reported: `labels.csv` and `leadcheck.csv` were added to git in the same commit, so git cannot show it (the hard set below is set up so that it can). Tool matched the label on **13/20**, said the opposite on **0/20**, said "unclear" on **7/20** (left to the human). **49** quotes verified, **1** struck (`gong.io`). 36,621 tokens, 18 model calls, 8 automatic fallbacks to the 20b model, **€0.00**. Blind guesses: `postmarkapp.com` matched the label, `gong.io` clashed (guess *fit*, label *not fit*).

### Ablation: what does the verification step add? (same 20 companies)
| Arm | Verdicts | Evidence |
|---|---|---|
| A · raw model prompt, no checks, no "unclear" option | 18/18 right on the pages it could read (2 pages unreadable, so no answer) | **4 of its 18 quotes (22%) are not on the page** (`patagonia.com`, `mux.com`, `upstash.com`, `supabase.com`) |
| B · LeadCheck tool alone | 13/20 right, **0 confidently wrong**, 7 left "unclear" | Every quote shown is code-verified; 1 of 50 struck |
| C · LeadCheck + human decision | 20/20 right (same labeller, see limits) | Verified quotes plus a written reason on every override |

What this does and does not show: these 20 companies are easy (obvious B2B software versus consumer brands), so a raw model matches on verdicts and **accuracy alone does not separate the arms**. The difference is evidence: right answers backed by quotes the page does not contain cannot be audited, and a verdict a founder cannot check is not worth acting on. LeadCheck never shows an unchecked quote as proof, and says "unclear" when it cannot verify. The arms are not perfectly like for like: pages were re-fetched later than the original run, and the quote-not-found rate is measured against different prompts. The harder, borderline set below is that test. Files: [`blind-test/ablation.csv`](blind-test/ablation.csv), `scripts/ablation.mjs`.

### 2-person crossover A/B (10 companies: Set A and Set B)
Each tester did one set by hand and the other with LeadCheck, against the same pre-written labels.

| Arm | Accuracy | Time |
|---|---|---|
| By hand (T1 Set A 2/5 in 5:50; T2 Set B 3/5 in 2:00) | 5/10 (50%) | 7:50 total, 47.0 s per lead |
| LeadCheck + human decision (T1 Set B 5/5; T2 Set A 4/5) | **9/10 (90%)** | T1: 1:20 for 5 leads (app recap 0:38). T2: not logged (0:32 for the automated checks) |

LeadCheck alone: 8/10 matched the label, 0/10 opposite, 2/10 "unclear". 20,648 tokens (€0.00), 29 quotes verified, 3 struck, 2 fallbacks. The one final miss is `postmarkapp.com`: the tool said "unclear" (2 quotes struck), the tester rejected it, the label is *fit*.

### 30 evaluations pooled (20 blind + 10 crossover)
Tool matched **21/30**, opposite **0/30**, unclear **9/30**. 78 quotes verified, 4 struck. 57,269 tokens, 10 fallbacks, €0.00. The same company can appear in both runs, so this is 30 evaluations, not 30 companies.

### Offline fallback (no Groq key)
[`offline-fallback-set-a.csv`](blind-test/offline-fallback-set-a.csv) is a real run with no key: all 5 leads "unclear", 0 tokens, 0 verified quotes. The tester decided by hand and got 3/5 right, which is why unclear can never be approved without a written reason.

### Hard set: 30 borderline companies
The 20 companies above are easy, so we built a harder test: 30 deliberately borderline ones (sales-led enterprise SaaS with public APIs, consulting firms, prosumer software with mixed pricing, direct competitors, consumer brands). Two people labelled them **independently, by hand** (the labellers' own statement; it cannot be verified) (agreement 27 of 30, Cohen's kappa 0.81). Each person's five answers were turned into a verdict by the written rule, and the 3 companies where they disagreed (`salesforce.com`, `pagerduty.com`, `spotify.com`) are **not scored**, under a rule we fixed before any run. `node scripts/order-proof.mjs` confirms from git history that both label files were committed **before** the results. Both arms read the same pages. Files: [`blind-test/hard/`](blind-test/hard/), unedited originals in `raw/`.

| Arm (27 scored companies) | Matches the label | Confidently opposite | Left "unclear" | Quotes |
|---|---|---|---|---|
| A · raw model prompt, no checks, no "unclear" option | **22/27 (81%)** | **5** | n/a | 5 quotes **not on the page** |
| B · LeadCheck tool alone | 17/27 (63%) | **2** | 8 | 73 verified, 2 struck |

What this shows, and what it does not:
- **On plain match rate the raw model beat the tool here** (22 against 17). We are publishing that as measured.
- **The tool is wrong less confidently.** It said the opposite of the label twice (`squarespace.com`, `datadoghq.com`); the raw model did so five times, including `wix.com`, `shopify.com` and `betterstack.com`. The tool put the other 8 in front of a human as "unclear" instead of guessing. "Matches or flagged" is 25/27 for the tool against 22/27 for the raw model, but that counts the 8 as work handed to the founder, not as correct answers.
- **The raw model's quotes cannot all be trusted:** 5 of its 27 quotes are not on the page (`thoughtworks.com`, `figma.com`, `airtable.com`, `retool.com`, `linear.app`), and nothing warns the reader. The tool never shows an unchecked quote as proof.
- Both arms missed `squarespace.com` and `datadoghq.com`. The tool's exclusion rule caught `betterstack.com` but cannot catch a competitor whose page never uses the exact phrase (`datadoghq.com`).
- Not like for like: the raw arm was not allowed to say "unclear", and the labels are derived from two people's answers. 27 companies is small.
- Tokens: about 50,200 for the tool and 64,400 for the raw arm, both on the free tier (€0.00).

### Outsider timed study (protocol ready, no data yet)
[`blind-test/study/PROTOCOL.md`](blind-test/study/PROTOCOL.md): 4 to 6 outside testers, each doing 5 companies by hand and 5 with the tool, order and set alternated. `node scripts/study.mjs` reports medians, ranges and a paired per-tester line. Until it is run, the only timings are the 2-person crossover above.

### Evidence still to collect (protocols ready, no data yet)
- **Held-out set:** 25 new borderline companies in `blind-test/heldout/`, none used before, labelled by two people before any run, with git history as the proof of order. The tool may not be changed between labels and results.
- **Second labeller for the 20-company blind test:** `blind-test/second-labeller/`, so the 20/20 stops resting on one person.
- **Outsider timed study:** `blind-test/study/PROTOCOL.md`, 4 to 6 testers.

Until these are committed with real results, none of the numbers above include them.

## Honest limits
One labeller who also made the final decisions on the 20 companies, so the "20/20 after the human step" figure is **not** an independent accuracy. The crossover is 10 companies and 2 testers; manual times and manual accuracy are self-reported; Tester 2's tool time was not logged and Tester 1's two runs used different sets. Full report: [docs/time-saved-report.md](docs/time-saved-report.md).

<details>
<summary><b>Reproduce every number (click to expand)</b></summary>

```bash
npm test                                   # 52 tests, Node's built-in runner
npm run build                              # parses every file the deploy serves
npm run eval                               # blind test, crossover, pooled totals, by-hand vs tool summary

node scripts/score.mjs blind-test/labels.csv blind-test/leadcheck.csv
node scripts/study.mjs                     # timed-study summary from blind-test/study/sessions.csv
node scripts/kappa.mjs blind-test/hard/labels-a.csv blind-test/hard/labels-b.csv   # labeller agreement + disagreements
node scripts/hard.mjs                      # hard set, both arms; needs GROQ_API_KEY and committed labels
node scripts/order-proof.mjs <labels> <results>   # PROOF only if labels were committed first
node scripts/run-profile.mjs profiles/dtc-back-in-stock.json allbirds.com stripe.com   # any profile, live
node scripts/ablation.mjs                  # raw-model arm; needs GROQ_API_KEY
```

Files in `blind-test/`: `labels.csv` (hand labels), `leadcheck.csv` (20-company export), `leadcheck-audit-trail.md`, `crossover-t1-set-b.csv`, `crossover-t2-set-a.csv`, `offline-fallback-set-a.csv`, `ablation.csv`, `study/` (protocol, assignments, sessions), `hard/` (30-company protocol and labels).
</details>

## Run it

```bash
node server.js            # http://localhost:3000  (Node 22+, nothing to install)
```

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Free Groq key for live checks. Without it the app still runs (offline hints, all unclear). |
| `EXPORT_SECRET` | Signs runs and results (HMAC-SHA256). Required on Vercel; any 32-byte hex string. |

Put both in `.env.local` (gitignored, never committed; `.env.example` lists names only). On Vercel: Project Settings → Environment Variables → Production. A visitor can also paste their own free Groq key in the page header; it is sent with each check and not stored.

## Use it for a different customer
The pipeline takes a *profile*: what you sell, what a good customer must have, and phrases that rule a company out. Swap it and the same checks apply. Two presets ship in [`profiles/`](profiles/), with an observed run of the second one (a back-in-stock app for online stores) in [docs/profiles.md](docs/profiles.md).

## Responsible AI

- **Company data only.** Public company websites are fetched; social-profile hosts are refused before any fetch. No person names or emails are collected.
- **Verification before trust.** A quote counts only if the exact words are found in the passage the model was shown; otherwise it is struck.
- **Human decides.** Unclear cannot be approved, overrides need a written reason, and the server refuses any export that is unsigned or not fully reviewed.
- **Graceful failure.** With no Groq key or an exhausted quota, LeadCheck degrades to 0-token local hints and marks every lead unclear instead of guessing.
- **Typography.** Google Fonts loads typefaces from Google when the page opens, which exposes the visitor's IP address and browser details to Google. No lead URLs, page text or API keys are sent to Google.
- **Model provider.** Page text from the companies you list is sent to Groq (free models only).

AI-assisted development: built with Claude Code, then reviewed, run and tested by the team. Paste-ready Devpost text: [docs/submission/devpost.md](docs/submission/devpost.md).

## Project layout

```text
api/        three routes (start, analyze, export), thin wrappers
lib/        fetch · analyze (prompt, quote check, verdict) · llm (Groq, fallback) · export (signing, gate, CSV)
public/     index.html · style.css · app.js  (plain HTML, CSS, ES modules)
scripts/    score · study · kappa · ablation · hard · order-proof · run-profile · build
profiles/   reusable customer profiles (JSON)
blind-test/ labels, exports, crossover and offline runs, study sessions
docs/       architecture · time-saved report · submission text · images
test/       52 tests
```

## License

[MIT](LICENSE)
