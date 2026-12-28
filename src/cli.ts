import { parseArgs } from 'node:util';
import { CronSyntaxError, parseCron } from './cron.js';
import { describe } from './describe.js';
import { nextRuns } from './next.js';
import { assertTimeZone, formatInZone, localTimeZone } from './tz.js';
import { VERSION } from './version.js';

export const EXIT_OK = 0;
export const EXIT_INVALID = 1;
export const EXIT_USAGE = 2;

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
  /** Current time; injectable for tests. */
  now(): Date;
}

const HELP = `Usage: cron-explain [options] <expression>

Explain a cron expression in English and list its next run times.
Quote the expression: cron-explain "*/15 9-17 * * MON-FRI"

Supports 5 fields (minute hour day-of-month month day-of-week), 6 fields
with seconds first, names (JAN-DEC, SUN-SAT), ranges, steps, lists and the
macros @yearly @annually @monthly @weekly @daily @midnight @hourly @reboot.

Options:
  -n, --count <n>      number of upcoming runs to list (default 5, max 1000)
  -z, --tz <zone>      IANA time zone, e.g. Europe/Berlin (default: system zone)
  -f, --from <time>    list runs after this ISO 8601 time (default: now)
      --json           machine-readable output
      --check          only validate; print nothing on success
  -v, --version        print the version and exit
  -h, --help           print this help and exit

Exit status: 0 valid, 1 invalid expression, 2 usage error.
`;

export function runCli(argv: string[], io: CliIo): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        count: { type: 'string', short: 'n' },
        tz: { type: 'string', short: 'z' },
        from: { type: 'string', short: 'f' },
        json: { type: 'boolean' },
        check: { type: 'boolean' },
        version: { type: 'boolean', short: 'v' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (e) {
    io.stderr(`cron-explain: ${(e as Error).message}\n`);
    return EXIT_USAGE;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    io.stdout(HELP);
    return EXIT_OK;
  }
  if (values.version) {
    io.stdout(`${VERSION}\n`);
    return EXIT_OK;
  }
  if (positionals.length === 0) {
    io.stderr(`cron-explain: missing expression\n\n${HELP}`);
    return EXIT_USAGE;
  }
  // Allow unquoted fields: cron-explain 0 9 * * 1
  const source = positionals.join(' ');

  const count = values.count === undefined ? 5 : Number(values.count);
  if (!Number.isInteger(count) || count < 0 || count > 1000) {
    io.stderr('cron-explain: --count must be an integer from 0 to 1000\n');
    return EXIT_USAGE;
  }
  const timeZone = values.tz ?? localTimeZone();
  try {
    assertTimeZone(timeZone);
  } catch {
    io.stderr(`cron-explain: unknown time zone "${timeZone}"\n`);
    return EXIT_USAGE;
  }
  let from = io.now();
  if (values.from !== undefined) {
    from = new Date(values.from);
    if (Number.isNaN(from.getTime())) {
      io.stderr(`cron-explain: invalid --from time "${values.from}"\n`);
      return EXIT_USAGE;
    }
  }

  let expr;
  try {
    expr = parseCron(source);
  } catch (e) {
    if (!(e instanceof CronSyntaxError)) throw e;
    if (values.json) {
      io.stdout(
        `${JSON.stringify({ expression: source, valid: false, error: e.message }, null, 2)}\n`,
      );
    } else {
      io.stderr(`cron-explain: invalid expression: ${e.message}\n`);
    }
    return EXIT_INVALID;
  }
  if (values.check) return EXIT_OK;

  const description = describe(expr);
  const runs = nextRuns(expr, { from, timeZone, count });
  if (values.json) {
    const out = {
      expression: source,
      valid: true,
      description,
      timeZone,
      fields: {
        second: expr.second.values,
        minute: expr.minute.values,
        hour: expr.hour.values,
        dayOfMonth: expr.dayOfMonth.values,
        month: expr.month.values,
        dayOfWeek: expr.dayOfWeek.values,
      },
      next: runs.map((d) => ({ utc: d.toISOString(), local: formatInZone(d.getTime(), timeZone) })),
    };
    io.stdout(`${JSON.stringify(out, null, 2)}\n`);
    return EXIT_OK;
  }
  io.stdout(`${description}\n`);
  if (count > 0 && !expr.reboot) {
    io.stdout(`\nNext ${runs.length} run(s) in ${timeZone}:\n`);
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' });
    for (const d of runs) {
      io.stdout(`  ${formatInZone(d.getTime(), timeZone)}  ${weekday.format(d)}\n`);
    }
    if (runs.length < count) io.stdout('  (no further runs within 30 years)\n');
  }
  return EXIT_OK;
}
