// Runs the built CLI (dist/bin.js and, if present, out/cron-explain.mjs) and
// checks exit codes and output.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const entries = ['dist/bin.js', 'out/cron-explain.mjs'].filter((f) => existsSync(f));
if (!entries.includes('dist/bin.js')) {
  console.error('dist/bin.js is missing; run npm run build first');
  process.exit(1);
}

let failures = 0;
function check(entry, args, expectCode, test) {
  const r = spawnSync(process.execPath, [entry, ...args], { encoding: 'utf8' });
  const ok = r.status === expectCode && (!test || test(r.stdout));
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${entry} ${args.join(' ')} -> ${r.status}`);
  if (!ok) {
    failures++;
    console.log(r.stdout, r.stderr);
  }
}

for (const entry of entries) {
  check(entry, ['--version'], 0, (out) => out.trim() === pkg.version);
  check(
    entry,
    ['30 2 * * 1-5', '--tz', 'UTC', '--from', '2026-01-01T00:00:00Z', '-n', '2'],
    0,
    (out) =>
      out.includes('At 02:30 on Monday through Friday.') &&
      out.includes('2026-01-01 02:30:00 +00:00') &&
      out.includes('2026-01-02 02:30:00 +00:00'),
  );
  check(entry, ['--json', '@daily', '--tz', 'UTC'], 0, (out) => JSON.parse(out).valid === true);
  check(entry, ['61 * * * *'], 1);
  check(entry, ['--check', '0 0 * * *'], 0, (out) => out === '');
  check(entry, ['--tz', 'Mars/Olympus', '* * * * *'], 2);
}
process.exit(failures ? 1 : 0);
