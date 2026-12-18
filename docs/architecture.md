# Architecture

LeadCheck is a small Node 22 app with no framework and no build step: static files in `public/`, three routes in `api/`, shared logic in `lib/`. The server keeps no database. It signs what it produced (HMAC-SHA256) and refuses anything unsigned.

## Pipeline

```mermaid
flowchart TD
    A["1 · Profile and company list<br/>public/app.js"] --> B["2 · Blind call<br/>founder guesses before any evidence"]
    B --> C["POST /api/start<br/>signs the run: profile + guesses (HMAC-SHA256)"]
    C --> D{"For each company"}
    D --> E["Fetch public pages<br/>home · pricing · careers · docs · about<br/>private-address block, size and time limits"]
    E --> F{"Excluded phrase on the site?"}
    F -- yes --> G["Not fit by rule<br/>0 tokens, quote shown"]
    F -- no --> H["Chunk and select passages<br/>fixed text budget per page"]
    H --> I["Free model on Groq<br/>gpt-oss-120b, then gpt-oss-20b<br/>answer + quote + chunk per criterion"]
    I -->|quota or error| O["Offline fallback<br/>0-token local hints, verdict unclear"]
    I --> J["Code checks every quote<br/>exact words must sit in the chunk the model was shown"]
    J -->|not found / wrong chunk / too short| K["Quote struck out"]
    J -->|found| L["Verified quote"]
    K --> M["Verdict by code<br/>any verified no = not fit · all verified yes = fit · else unclear"]
    L --> M
    G --> N["Signed result"]
    O --> N
    M --> N
    N --> P["3 · Evidence board<br/>riskiest first, filters, blind-call clash"]
    P --> Q["Founder decides every lead<br/>approve · edit · reject, 10+ character reason to override, unclear cannot be approved"]
    Q --> R["POST /api/export<br/>server re-checks signatures and every decision"]
    R -->|anything missing| S["HTTP 422 with the list of blockers"]
    R -->|all clear| T["4 · CSV + audit trail<br/>telemetry, quotes, decisions, recap line"]
```

## Who decides what

| Step | Decided by | Why it can be trusted |
|---|---|---|
| Which companies, what a good customer is | Founder | Signed into the run before any analysis |
| Guess before the evidence | Founder | Stored in the signed run, so it cannot be edited after seeing results |
| Excluded phrases | Plain code | 0 tokens, quote shown |
| What the page says | Model proposes | Every quote is checked by code against the passage the model saw |
| Verdict | Code | Computed from verified answers only |
| Final call | Founder | Server refuses export until each lead is decided; unclear is never approvable |

## Trust boundaries

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server (stateless)
    participant W as Company website
    participant G as Groq (free tier)
    B->>S: start(profile, guesses)
    S-->>B: run + signature
    loop each company
        B->>S: analyze(run, signature, domain)
        S->>W: fetch public pages
        S->>G: passages + criteria
        G-->>S: answers + quotes
        S->>S: verify quotes, decide verdict, sign result
        S-->>B: result + signature
    end
    B->>S: export(run, results, decisions)
    S->>S: check signatures, review gate, reasons
    S-->>B: 200 CSV, or 422 with blockers
```

## Files

| Path | Role |
|---|---|
| `lib/fetch.js` | Page fetching, private-address block, link discovery, short error messages |
| `lib/analyze.js` | Prompt, quote verification, rules, verdict, offline hints |
| `lib/llm.js` | Groq calls with the second model as fallback |
| `lib/export.js` | Signing, export gate (`blockers`), CSV with formula escaping |
| `lib/api.js` | Route logic shared by Vercel and the local server |
| `public/` | The whole UI: plain HTML, CSS and ES modules |
| `scripts/score.mjs` | Scores any export against hand labels |
| `scripts/ablation.mjs` | Raw-model arm of the ablation |
| `scripts/study.mjs`, `scripts/kappa.mjs`, `scripts/hard.mjs`, `scripts/order-proof.mjs`, `scripts/run-profile.mjs` | Timed-study summary, labeller agreement, hard-set arms, git label-order proof, run any profile |
| `test/` | 45 tests with Node's built-in runner |
