import { readFileSync } from 'node:fs';
import { describe as group, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { VERSION } from '../src/version.js';

function run(...args: string[]) {
  let out = '';
  let err = '';
  const code = runCli(args, {
    stdout: (t) => (out += t),
    stderr: (t) => (err += t),
    now: () => new Date('2026-01-01T00:00:00Z'),
  });
  return { code, out, err };
}

group('cli', () => {
  it('describes and lists runs', () => {
    const r = run('0 9 * * MON-FRI', '--tz', 'Europe/Berlin', '-n', '2');
    expect(r.code).toBe(0);
    expect(r.out).toContain('At 09:00 on Monday through Friday.');
    expect(r.out).toContain('Next 2 run(s) in Europe/Berlin:');
    expect(r.out).toContain('2026-01-01 09:00:00 +01:00  Thu');
    expect(r.out).toContain('2026-01-02 09:00:00 +01:00  Fri');
  });

  it('accepts unquoted fields', () => {
    expect(run('0', '9', '*', '*', '1', '--tz', 'UTC', '-n', '0').out).toBe(
      'At 09:00 on Monday.\n',
    );
  });

  it('prints JSON', () => {
    const r = run(
      '--json',
      '*/30 * * * *',
      '--tz',
      'UTC',
      '--from',
      '2026-05-01T00:10:00Z',
      '-n',
      '1',
    );
    const j = JSON.parse(r.out);
    expect(j.valid).toBe(true);
    expect(j.fields.minute).toEqual([0, 30]);
    expect(j.next).toEqual([
      { utc: '2026-05-01T00:30:00.000Z', local: '2026-05-01 00:30:00 +00:00' },
    ]);
  });

  it('reports invalid expressions', () => {
    expect(run('* * *').code).toBe(1);
    const j = run('--json', '99 * * * *');
    expect(j.code).toBe(1);
    expect(JSON.parse(j.out).valid).toBe(false);
  });

  it('notes when the schedule never fires', () => {
    expect(run('0 0 30 2 *', '--tz', 'UTC').out).toContain('no further runs');
  });

  it('check mode is silent', () => {
    expect(run('--check', '@hourly')).toEqual({ code: 0, out: '', err: '' });
  });

  it.each([
    [[]],
    [['--count', 'x', '* * * * *']],
    [['--tz', 'Nowhere/City', '* * * * *']],
    [['--from', 'yesterday', '* * * * *']],
    [['--unknown']],
  ])('usage error %j', (args) => {
    expect(run(...args).code).toBe(2);
  });

  it('help and version', () => {
    expect(run('--help').out).toContain('Usage: cron-explain');
    expect(run('-v').out).toBe(`${VERSION}\n`);
  });

  it('version matches package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(pkg.version).toBe(VERSION);
  });
});
