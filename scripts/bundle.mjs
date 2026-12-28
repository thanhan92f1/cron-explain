// Builds out/cron-explain.mjs: the CLI in one file that runs on Node.js 20+
// without npm install (the package has no runtime dependencies).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const result = await build({
  entryPoints: ['src/bin.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  write: false,
  legalComments: 'none',
  outfile: 'out/cron-explain.mjs',
});
const code =
  `#!/usr/bin/env node\n// ${pkg.name} ${pkg.version} - ${pkg.homepage}\n// MIT License.\n` +
  result.outputFiles[0].text.replace(/^#!.*\n/, '');
mkdirSync('out', { recursive: true });
writeFileSync('out/cron-explain.mjs', code, { mode: 0o755 });
console.log(`wrote out/cron-explain.mjs (${(code.length / 1024).toFixed(1)} KiB)`);
