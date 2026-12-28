/** Computing upcoming run times of a cron expression in an IANA time zone. */

import { parseCron, type CronExpression } from './cron.js';
import { instantsFor, toWallClock, wallToPseudo } from './tz.js';

export interface NextOptions {
  /** Start strictly after this instant. Default: now. */
  from?: Date;
  /** IANA time zone the schedule is interpreted in. Default: UTC. */
  timeZone?: string;
  /** Number of run times. Default 5. */
  count?: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Give up when nothing matches within this many years (e.g. "0 0 30 2 *"). */
const HORIZON_YEARS = 30;

function dayMatches(expr: CronExpression, pseudo: number): boolean {
  const d = new Date(pseudo);
  const dom = expr.dayOfMonth.values.includes(d.getUTCDate());
  const dow = expr.dayOfWeek.values.includes(d.getUTCDay());
  // Vixie cron: when both day fields are restricted (do not start with "*"),
  // a day matches if EITHER field matches.
  if (expr.dayOfMonth.star || expr.dayOfWeek.star) return dom && dow;
  return dom || dow;
}

function startOfNextMonth(pseudo: number): number {
  const d = new Date(pseudo);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/**
 * Upcoming run times. Times that fall into a DST gap are skipped; a wall-clock
 * time that occurs twice (DST ends) runs once, at its first occurrence.
 */
export function nextRuns(expression: string | CronExpression, options: NextOptions = {}): Date[] {
  const expr = typeof expression === 'string' ? parseCron(expression) : expression;
  const timeZone = options.timeZone ?? 'UTC';
  const count = options.count ?? 5;
  const after = (options.from ?? new Date()).getTime();
  if (expr.reboot || count <= 0) return [];

  const out: Date[] = [];
  let last = after;
  let pseudo = wallToPseudo(toWallClock(after, timeZone));
  pseudo = Math.floor(pseudo / SECOND) * SECOND;
  const horizon = pseudo + HORIZON_YEARS * 366 * DAY;
  const months = expr.month.values;
  const hours = expr.hour.values;
  const minutes = expr.minute.values;
  const seconds = expr.second.values;

  while (out.length < count && pseudo <= horizon) {
    const d = new Date(pseudo);
    if (!months.includes(d.getUTCMonth() + 1)) {
      pseudo = startOfNextMonth(pseudo);
      continue;
    }
    if (!dayMatches(expr, pseudo)) {
      pseudo = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      continue;
    }
    if (!hours.includes(d.getUTCHours())) {
      pseudo = Math.floor(pseudo / HOUR) * HOUR + HOUR;
      continue;
    }
    if (!minutes.includes(d.getUTCMinutes())) {
      pseudo = Math.floor(pseudo / MINUTE) * MINUTE + MINUTE;
      continue;
    }
    const sec = d.getUTCSeconds();
    const nextSec = seconds.find((s) => s >= sec);
    if (nextSec === undefined) {
      pseudo = Math.floor(pseudo / MINUTE) * MINUTE + MINUTE;
      continue;
    }
    if (nextSec !== sec) {
      pseudo += (nextSec - sec) * SECOND;
      continue;
    }
    const instants = instantsFor(pseudo, timeZone);
    // Only the first occurrence of a repeated wall-clock time counts.
    const first = instants[0];
    if (first !== undefined && first > last) {
      out.push(new Date(first));
      last = first;
    }
    pseudo += SECOND;
  }
  return out;
}

/** Whether the schedule fires at the given instant (second precision). */
export function matches(expression: string | CronExpression, at: Date, timeZone = 'UTC'): boolean {
  const ms = Math.floor(at.getTime() / SECOND) * SECOND;
  const [run] = nextRuns(expression, { from: new Date(ms - 1), timeZone, count: 1 });
  return run !== undefined && run.getTime() === ms;
}
