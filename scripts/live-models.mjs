// Live check of the model chain: forces the first model to fail, then forces every model to fail.
import assert from 'node:assert/strict';
import { callModel, MODELS } from '../lib/llm.js';
import { analyzeCompany, cleanProfile, cache } from '../lib/analyze.js';

process.loadEnvFile(new URL('../.env.local', import.meta.url));
const pages = [{ name: 'home', url: '', text: 'Acme sells billing software to small businesses.\nRead our REST API documentation.\nStart free, no card needed.\nWe are hiring: 3 open roles.' }];
const profile = cleanProfile({ criteria: ['Sells software to businesses', 'Has a public API', 'Has a free plan', 'Is hiring'] });
const run = (opts) => analyzeCompany({ domain: 'acme.test', pages, profile }, (a) => callModel({ ...a, ...opts }));

const backup = await run({ models: ['not-a-real-model', MODELS[1]] });
console.log('primary forced to fail ->', backup.status, backup.verdict, backup.telemetry);
assert.equal(backup.status, 'assessed');
assert.equal(backup.telemetry.model_used, MODELS[1]);
assert.equal(backup.telemetry.fallback_triggered, true);

cache.clear();
const none = await run({ models: ['not-a-real-model', 'also-not-real'] });
console.log('all models forced to fail ->', none.status, none.verdict, none.notice);
assert.equal(none.status, 'offline');
assert.equal(none.verdict, 'unclear');
console.log('PASS');
