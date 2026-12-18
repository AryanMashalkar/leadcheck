# LeadCheck audit trail: 20-company blind test

Rebuilt from `leadcheck.csv` (the app's own export of the run) so it can be checked line by line. Nothing here was edited by hand.
Labels (`labels.csv`) were written before the tool was run. Reproduce the totals: `node scripts/score.mjs`.

Profile judged: a B2B / developer-infrastructure company (see the criteria in the "criterion" column below).
One labeller, 20 companies: a small sample.

| Company | Blind label | Tool verdict | Final verdict | Action | Reason given | Model | Pages |
|---|---|---|---|---|---|---|---|
| postmarkapp.com | fit | fit | fit | approve | - | openai/gpt-oss-120b | partial |
| gong.io | not fit | not fit | not fit | approve | - | openai/gpt-oss-120b | partial |
| patagonia.com | not fit | not fit | not fit | approve | - | openai/gpt-oss-120b | partial |
| resend.com | fit | unclear | fit | edit | B2B email API with public docs, transparent pricing, and free tier | openai/gpt-oss-120b | ok |
| vanta.com | not fit | unclear | not fit | reject | B2B SaaS with quote-only pricing and no self-serve checkout | openai/gpt-oss-20b | ok |
| mux.com | fit | fit | fit | approve | - | openai/gpt-oss-20b | ok |
| mckinsey.com | not fit | unclear | not fit | reject | Management consulting firm, not B2B software or developer APII | openai/gpt-oss-120b | partial |
| deepgram.com | fit | fit | fit | approve | - | openai/gpt-oss-120b | ok |
| 6sense.com | not fit | unclear | not fit | reject | Enterprise sales only, no transparent self-serve pricing or free tier | rule/none | failed |
| upstash.com | fit | fit | fit | approve | - | openai/gpt-oss-20b | ok |
| bluebottlecoffee.com | not fit | not fit | not fit | approve | - | openai/gpt-oss-20b | partial |
| posthog.com | fit | fit | fit | approve | - | openai/gpt-oss-20b | ok |
| palantir.com | not fit | unclear | not fit | reject | Enterprise contracts only, no transparent self-serve pricing | openai/gpt-oss-120b | partial |
| supabase.com | fit | fit | fit | approve | - | openai/gpt-oss-20b | ok |
| bonappetit.com | not fit | unclear | not fit | reject | Consumer food magazine, not B2B software or developer API | rule/none | failed |
| workos.com | fit | fit | fit | approve | - | openai/gpt-oss-120b | partial |
| celonis.com | not fit | unclear | not fit | reject | Enterprise sales only, no public pricing or self-serve signup | openai/gpt-oss-20b | partial |
| algolia.com | fit | fit | fit | approve | - | openai/gpt-oss-120b | ok |
| warbyparker.com | not fit | not fit | not fit | approve | - | openai/gpt-oss-120b | partial |
| sentry.io | fit | fit | fit | approve | - | openai/gpt-oss-20b | ok |

## Evidence per company

### postmarkapp.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Postmark is a fast and reliable email delivery service for developers." (https://postmarkapp.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Developer-friendly email API documentation" (https://postmarkapp.com/email-api)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Free $0.00 /mo Test your integration with 100 emails/month" (https://postmarkapp.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Start Free Trial No Credit Card Required" (https://postmarkapp.com/pricing)

### gong.io: tool not fit, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Revenue AI helps your entire GTM organization win" (https://www.gong.io/)
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → no; quote checked in page: yes
  - "Licenses are priced per user" (https://www.gong.io/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### patagonia.com: tool not fit, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → no; quote checked in page: yes
  - "designer of outdoor clothing and gear" (https://www.patagonia.com/home/)
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### resend.com: tool unclear, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → unknown; quote checked in page: no
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### vanta.com: tool unclear, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Platform Products Get compliant quickly and painlessly with automation." (https://www.vanta.com/)
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### mux.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Video API for developers" (https://www.mux.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Webhook reference" (https://www.mux.com/)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Free Kick off your video project. No credit card required to get started." (https://www.mux.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Start for free" (https://www.mux.com/pricing)

### mckinsey.com: tool unclear, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → unknown; quote checked in page: no
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### deepgram.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Power enterprise voice solutions with Deepgram's Speech-to-Text, Text-to-Speech, and Voice Agent APIs." (https://deepgram.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Deepgram developer documentation - APIs, SDKs, and tools for speech-to-text, text-to-speech, voice agents, and audio intelligence." (https://developers.deepgram.com/home)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Free $200 credit then pay as you go" (https://deepgram.com/)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Sign up" (https://deepgram.com/)

### 6sense.com: tool unclear, final not fit
- **(none)** → page could not be read; quote checked in page: 

### upstash.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Serverless Redis, Vector and Search databases with low latency and pay-as-you-go pricing." (https://upstash.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "HTTP/REST API" (https://upstash.com/)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Free tier for prototypes, Pay as You Go at $0.20 per 100K commands" (https://upstash.com/pricing/redis)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Start free, then pay only for what you use with per-request pricing." (https://upstash.com/)

### bluebottlecoffee.com: tool not fit, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → no; quote checked in page: yes
  - "Blue Bottle Coffee is a specialty coffee roaster with cafes in LA, SF, NYC, & Japan. Shop our specialty coffee online & in-store." (https://bluebottlecoffee.com/us/eng)
- **Offers a public developer API or webhooks with public documentation** → no; quote checked in page: yes
  - "Blue Bottle Coffee is a specialty coffee roaster with cafes in LA, SF, NYC, & Japan. Shop our specialty coffee online & in-store." (https://bluebottlecoffee.com/us/eng)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → no; quote checked in page: yes
  - "Blue Bottle Coffee is a specialty coffee roaster with cafes in LA, SF, NYC, & Japan. Shop our specialty coffee online & in-store." (https://bluebottlecoffee.com/us/eng)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → no; quote checked in page: yes
  - "Blue Bottle Coffee is a specialty coffee roaster with cafes in LA, SF, NYC, & Japan. Shop our specialty coffee online & in-store." (https://bluebottlecoffee.com/us/eng)

### posthog.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "PostHog automatically diagnoses problems, fixes bugs, and generates pull requests - all without you having to prompt it." (https://posthog.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "PostHog automatically diagnoses problems, fixes bugs, and generates pull requests - all without you having to prompt it." (https://posthog.com/)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "97% of companies use PostHog for free. Generous monthly free tiers on every product, usage-based pricing after that, and no surprise bills." (https://posthog.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Get started - free" (https://posthog.com/)

### palantir.com: tool unclear, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Foundry can help you leverage your data" (https://www.palantir.com/docs)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "API Reference" (https://www.palantir.com/docs)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### supabase.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Build production-grade applications with a Postgres database, Authentication, instant APIs, Realtime, Functions, Storage and Vector embeddings." (https://supabase.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Learn how to get up and running with Supabase through tutorials, APIs and platform resources." (https://supabase.com/docs)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Explore Supabase fees and pricing information. Find our competitive pricing Plans, with no hidden pricing." (https://supabase.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Start for free." (https://supabase.com/)

### bonappetit.com: tool unclear, final not fit
- **(none)** → page could not be read; quote checked in page: 

### workos.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Developer APIs/SDKs for Enterprise Ready features" (https://workos.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Read the docs Get your API key RESTful APIs" (https://workos.com/)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "0 $0 / month Free" (https://workos.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Get started for free" (https://workos.com/)

### celonis.com: tool unclear, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "The Celonis Platform gives Enterprise AI the operational context it needs to succeed" (https://www.celonis.com/)
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → unknown; quote checked in page: no
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### algolia.com: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "unified AI search & retrieval platform" (https://www.algolia.com/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "Open Source API" (https://www.algolia.com/use-cases/documentation-search)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Start for free 10K search requests /month included then $1.75 per additional 1K search requests" (https://www.algolia.com/pricing)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "No credit card required" (https://www.algolia.com/pricing)

### warbyparker.com: tool not fit, final not fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → no; quote checked in page: yes
  - "Shop Warby Parker glasses, sunglasses, and contacts-frames" (https://www.warbyparker.com/)
- **Offers a public developer API or webhooks with public documentation** → unknown; quote checked in page: no
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "$95" (https://www.warbyparker.com/)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → unknown; quote checked in page: no

### sentry.io: tool fit, final fit
- **Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)** → yes; quote checked in page: yes
  - "Sentry is application monitoring for developers" (https://sentry.io/welcome/)
- **Offers a public developer API or webhooks with public documentation** → yes; quote checked in page: yes
  - "import * as Sentry from "@sentry/vue";" (https://sentry.io/welcome/)
- **Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)** → yes; quote checked in page: yes
  - "Developer Free For solo devs working on small projects One user" (https://sentry.io/pricing/)
- **Offers self-serve signup or a free trial/free tier without requiring a sales demo first** → yes; quote checked in page: yes
  - "Try Sentry for Free" (https://sentry.io/welcome/)
