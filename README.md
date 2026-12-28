# cron-explain

[![CI](https://github.com/thanhan92f1/cron-explain/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhan92f1/cron-explain/actions/workflows/ci.yml)

Explain a cron expression in plain English and list its next run times in any
IANA time zone — with the real Vixie cron rules, including the surprising
day-of-month **OR** day-of-week behaviour and daylight saving time. Library and
CLI, zero runtime dependencies.

```console
$ cron-explain "0 0 13 * 5" --tz Europe/Berlin -n 4
At 00:00 on day-of-month 13 or on Friday.

Next 4 run(s) in Europe/Berlin:
  2027-01-01 00:00:00 +01:00  Fri
  2027-01-08 00:00:00 +01:00  Fri
  2027-01-13 00:00:00 +01:00  Wed
  2027-01-15 00:00:00 +01:00  Fri
```

(If you expected "Friday the 13th", that is the point: when both day fields are
restricted, cron runs when **either** matches.)

## Install

```sh
npm install -g github:thanhan92f1/cron-explain#v0.1.0   # CLI
```

Or download `cron-explain.mjs` from the
[releases page](https://github.com/thanhan92f1/cron-explain/releases): a
single file that runs with Node.js 20+ (`node cron-explain.mjs "@daily"`).

## CLI

```sh
cron-explain "*/15 9-17 * * MON-FRI"          # system time zone, next 5 runs
cron-explain 30 2 \* \* 1-5 --tz UTC -n 10     # fields may be unquoted
cron-explain "@weekly" --from 2027-01-01T00:00:00Z
cron-explain --json "0 */6 * * *" --tz Asia/Tokyo
cron-explain --check "$SCHEDULE"               # validation only, for CI
```

Exit status: `0` valid, `1` invalid expression, `2` usage error.

## Syntax

| Field | Values | Notes |
| --- | --- | --- |
| second (optional) | 0-59 | only in 6-field expressions, first position |
| minute | 0-59 | |
| hour | 0-23 | |
| day of month | 1-31 | `?` is accepted as `*` |
| month | 1-12 or `JAN`-`DEC` | |
| day of week | 0-7 or `SUN`-`SAT` | 0 and 7 are Sunday |

Lists (`1,15`), ranges (`9-17`), steps (`*/10`, `0-30/5`, `5/20` = `5-59/20`)
and the macros `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`,
`@midnight`, `@hourly` and `@reboot` are supported. Quartz extensions (`L`,
`W`, `#`) are rejected rather than guessed.

### Semantics

* **Day-of-month vs day-of-week**: if either field starts with `*`, both must
  match; otherwise a day matches when either does (Vixie cron, cronie, BSD).
  `*/2` counts as starting with `*`.
* **Time zones**: the schedule is evaluated on the wall clock of `--tz`.
* **DST gap** (clocks jump forward): wall-clock times that do not exist are
  skipped.
* **DST overlap** (clocks go back): a wall-clock time that occurs twice runs
  once, at its first occurrence.

The DST rules are documented because cron implementations differ here; check
your scheduler (systemd timers, Kubernetes CronJob `timeZone`, cloud
schedulers) if a job near 01:00-03:00 matters.

## Library

```ts
import { describe, nextRuns, parseCron, validateCron } from 'cron-explain';

describe('30 2 * * 1-5'); // "At 02:30 on Monday through Friday."
nextRuns('0 9 * * *', { timeZone: 'America/New_York', count: 3 }); // Date[]
validateCron('61 * * * *'); // { valid: false, error: 'minute: 61 is out of range 0-59' }
parseCron('*/20 * * * *').minute.values; // [0, 20, 40]
```

## License

[MIT](LICENSE)
