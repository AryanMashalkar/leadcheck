// Shared by the study page and the app. The labels are not here, so testers cannot see them.
export const SETS = {
  A: ['gong.io', 'mux.com', 'postmarkapp.com', 'resend.com', 'vanta.com'],
  B: ['celonis.com', 'deepgram.com', 'palantir.com', 'patagonia.com', 'workos.com'],
};
// Same order as blind-test/study/assignments.csv.
export const ORDER = {
  O1: [['manual', 'A'], ['tool', 'B']], O2: [['manual', 'B'], ['tool', 'A']], O3: [['tool', 'B'], ['manual', 'A']],
  O4: [['tool', 'A'], ['manual', 'B']], O5: [['manual', 'A'], ['tool', 'B']], O6: [['tool', 'A'], ['manual', 'B']],
};
export const PROFILE = {
  product: 'An API uptime and incident alert tool sold to small software teams',
  criteria: [
    'Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)',
    'Offers a public developer API or webhooks with public documentation',
    'Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)',
    'Offers self-serve signup or a free trial/free tier without requiring a sales demo first',
  ],
  excluded: ['uptime monitoring', 'status page monitoring'],
};
export const storeKey = (tester, arm) => `leadcheck-study-${tester}-${arm}`;
// One line per session; scripts/study-add.mjs reads it back.
export const resultLine = ({ tester, set, arm, seconds, verdicts, offline = 0 }) =>
  ['LCSTUDY', tester, set, arm, seconds, SETS[set].map((d) => `${d}=${verdicts[d]}`).join(';'), `offline=${offline}`].join(',');
