#!/usr/bin/env node
import { runCli } from './cli.js';

try {
  process.exitCode = runCli(process.argv.slice(2), {
    stdout: (t) => process.stdout.write(t),
    stderr: (t) => process.stderr.write(t),
    now: () => new Date(),
  });
} catch (err) {
  process.stderr.write(`cron-explain: internal error: ${String(err)}\n`);
  process.exitCode = 70;
}
