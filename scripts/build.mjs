// No bundler: the "build" only proves that every file the deploy serves or runs parses.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const files = ['api', 'lib', 'public'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
for (const f of files) execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' });
console.log(`build ok: ${files.length} files`);
