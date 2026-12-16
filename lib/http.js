// Turns a route function into a Node request handler, with a size limit and a per-address rate limit.
const MAX_BODY = 2_000_000;
const hits = new Map();

// shortcut: in-memory and per instance; use a shared store if real traffic ever matters.
function limited(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 60;
}

async function readJson(req) {
  // Vercel parses the body before the handler runs; reading it again would hang.
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Request too large'), { status: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export const route = (fn) => async (req, res) => {
  const send = (status, json) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(json));
  };
  if (req.method !== 'POST') return send(405, { error: 'Use POST' });
  if (!/^application\/json/i.test(req.headers['content-type'] ?? '')) return send(415, { error: 'Send JSON' });
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0];
  if (limited(ip)) return send(429, { error: 'Too many requests. Wait a minute.' });
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return send(e.status ?? 400, { error: e.status ? e.message : 'Invalid JSON' });
  }
  try {
    const out = await fn(body);
    send(out.status, out.json);
  } catch (e) {
    console.error(e);
    send(500, { error: 'Something went wrong on the server' });
  }
};
