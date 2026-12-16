// Groq free tier: each model has its own quota, and the second takes over when the first fails.
export const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

export class ModelError extends Error {
  constructor(message, attempts) {
    super(message);
    this.attempts = attempts;
  }
}
export class QuotaError extends ModelError {
  constructor(retryAfter, attempts = []) {
    super('The free model quota is used up for the moment', attempts);
    this.retryAfter = retryAfter;
  }
}

// Accepts the shapes a model actually produces: fenced or padded JSON, or the list under another key.
export function parseReply(content) {
  const s = String(content ?? '');
  let data;
  try {
    data = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
  const criteria = Array.isArray(data.criteria) ? data.criteria : Object.values(data).find((v) => Array.isArray(v) && v.length && 'met' in Object(v[0]));
  return criteria ? { ...data, criteria } : null;
}

const SHORT_WAIT = 5;
const DEADLINE = 35_000;

export async function callModel({ system, user, schema, apiKey = process.env.GROQ_API_KEY, models = MODELS, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  if (!apiKey) throw new ModelError('No model key is configured', []);
  const started = Date.now();
  const attempts = [];
  const waits = [];
  let repairs = 1;
  for (const [n, model] of models.entries()) {
    let backoffs = 1;
    let note = '';
    while (Date.now() - started < DEADLINE) {
      let res, body;
      try {
        res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            model,
            temperature: 0,
            reasoning_effort: 'low',
            max_completion_tokens: 1500,
            messages: [{ role: 'system', content: system }, { role: 'user', content: user + note }],
            response_format: { type: 'json_schema', json_schema: { name: 'criteria_report', strict: true, schema } },
          }),
        });
        body = await res.json().catch(() => ({}));
      } catch (e) {
        attempts.push({ model, status: 0, error: e.message });
        break;
      }
      if (res.status === 429) {
        const wait = Math.ceil(Number(res.headers.get('retry-after')) || 60);
        attempts.push({ model, status: 429, error: `rate limited, retry after ${wait} s` });
        if (wait <= SHORT_WAIT && backoffs-- > 0) {
          await sleep(wait * 1000);
          continue;
        }
        waits.push(wait);
        break;
      }
      // Groq returns the rejected output with the error, so it can often be used without a second call.
      const badJson = body.error?.code === 'json_validate_failed';
      if (res.ok || badJson) {
        const data = parseReply(badJson ? body.error.failed_generation : body.choices?.[0]?.message?.content);
        if (data) {
          return { model, data, repaired: badJson, fallback: n > 0, attempts, tokensIn: body.usage?.prompt_tokens ?? 0, tokensOut: body.usage?.completion_tokens ?? 0 };
        }
      }
      attempts.push({ model, status: res.status, error: String(body.error?.message ?? 'unusable output').slice(0, 300) });
      if ((res.ok || badJson) && repairs-- > 0) {
        note = '\n\nReturn one JSON object with the keys "criteria" and "doubt" and nothing else.';
        continue;
      }
      break;
    }
  }
  if (waits.length === models.length) throw new QuotaError(Math.min(...waits), attempts);
  throw new ModelError(`All models failed: ${attempts.map((a) => `${a.model} (${a.status || 'network'}: ${a.error})`).join('; ')}`.slice(0, 500), attempts);
}
