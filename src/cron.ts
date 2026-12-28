/** Parsing of Vixie/cronie style cron expressions. */

export type FieldName = 'second' | 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek';

/** One comma-separated item of a field, kept for the description. */
export type Item =
  | { kind: 'all'; step: number }
  | { kind: 'value'; value: number }
  | { kind: 'range'; from: number; to: number; step: number };

export interface Field {
  name: FieldName;
  /** Source text of the field. */
  source: string;
  items: Item[];
  /** Sorted allowed values. */
  values: number[];
  /** True when the field starts with `*` (relevant for the day-of-month/day-of-week rule). */
  star: boolean;
}

export interface CronExpression {
  source: string;
  /** Set when the expression was a macro such as `@daily`. */
  macro?: string;
  /** `@reboot` has no schedule. */
  reboot: boolean;
  hasSeconds: boolean;
  second: Field;
  minute: Field;
  hour: Field;
  dayOfMonth: Field;
  month: Field;
  dayOfWeek: Field;
}

export class CronSyntaxError extends Error {
  override name = 'CronSyntaxError';
}

const BOUNDS: Record<FieldName, [number, number]> = {
  second: [0, 59],
  minute: [0, 59],
  hour: [0, 23],
  dayOfMonth: [1, 31],
  month: [1, 12],
  dayOfWeek: [0, 7],
};

export const MONTH_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;
export const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const LABEL: Record<FieldName, string> = {
  second: 'second',
  minute: 'minute',
  hour: 'hour',
  dayOfMonth: 'day-of-month',
  month: 'month',
  dayOfWeek: 'day-of-week',
};

function parseNumber(token: string, name: FieldName): number {
  const upper = token.toUpperCase();
  if (name === 'month') {
    const i = MONTH_NAMES.indexOf(upper as (typeof MONTH_NAMES)[number]);
    if (i >= 0) return i + 1;
  }
  if (name === 'dayOfWeek') {
    const i = DAY_NAMES.indexOf(upper as (typeof DAY_NAMES)[number]);
    if (i >= 0) return i;
  }
  if (!/^\d+$/.test(token)) {
    throw new CronSyntaxError(`${LABEL[name]}: invalid value "${token}"`);
  }
  const n = Number(token);
  const [lo, hi] = BOUNDS[name];
  if (n < lo || n > hi) {
    throw new CronSyntaxError(`${LABEL[name]}: ${n} is out of range ${lo}-${hi}`);
  }
  return n;
}

function parseStep(token: string | undefined, name: FieldName): number {
  if (token === undefined) return 1;
  if (!/^\d+$/.test(token) || Number(token) < 1) {
    throw new CronSyntaxError(`${LABEL[name]}: invalid step "/${token}"`);
  }
  return Number(token);
}

function parseField(source: string, name: FieldName): Field {
  if (source === '') throw new CronSyntaxError(`${LABEL[name]}: empty field`);
  const [lo, hi] = BOUNDS[name];
  const items: Item[] = [];
  const values = new Set<number>();
  for (const part of source.split(',')) {
    if (part === '') throw new CronSyntaxError(`${LABEL[name]}: empty list item in "${source}"`);
    const [base, stepText, extra] = part.split('/');
    if (extra !== undefined || base === undefined) {
      throw new CronSyntaxError(`${LABEL[name]}: invalid item "${part}"`);
    }
    const step = parseStep(stepText, name);
    let from: number;
    let to: number;
    if (base === '*' || base === '?') {
      if (base === '?' && name !== 'dayOfMonth' && name !== 'dayOfWeek') {
        throw new CronSyntaxError(`${LABEL[name]}: "?" is only allowed for day fields`);
      }
      from = lo;
      to = name === 'dayOfWeek' ? 6 : hi;
      items.push({ kind: 'all', step });
    } else if (base.includes('-')) {
      const [a, b, more] = base.split('-');
      if (a === undefined || b === undefined || more !== undefined) {
        throw new CronSyntaxError(`${LABEL[name]}: invalid range "${base}"`);
      }
      from = parseNumber(a, name);
      to = parseNumber(b, name);
      if (from > to) {
        throw new CronSyntaxError(`${LABEL[name]}: range "${base}" goes backwards`);
      }
      items.push({ kind: 'range', from, to, step });
    } else {
      from = parseNumber(base, name);
      if (stepText !== undefined) {
        // "5/15" means "5-max/15" in Vixie cron.
        to = name === 'dayOfWeek' ? 6 : hi;
        items.push({ kind: 'range', from, to, step });
      } else {
        to = from;
        items.push({ kind: 'value', value: from });
      }
    }
    for (let v = from; v <= to; v += step) values.add(name === 'dayOfWeek' && v === 7 ? 0 : v);
  }
  return {
    name,
    source,
    items,
    values: [...values].sort((a, b) => a - b),
    star: source.startsWith('*') || source.startsWith('?'),
  };
}

/**
 * Parse a cron expression: 5 fields (minute hour day-of-month month
 * day-of-week), 6 fields (with seconds first), or a macro like `@daily`.
 */
export function parseCron(expression: string): CronExpression {
  const source = expression.trim();
  let text = source;
  let macro: string | undefined;
  if (text.startsWith('@')) {
    macro = text.toLowerCase();
    if (macro === '@reboot') {
      const any = parseCron('* * * * *');
      return { ...any, source, macro, reboot: true };
    }
    const expanded = MACROS[macro];
    if (expanded === undefined) throw new CronSyntaxError(`unknown macro "${text}"`);
    text = expanded;
  }
  const parts = text.split(/\s+/);
  if (parts.length !== 5 && parts.length !== 6) {
    throw new CronSyntaxError(
      `expected 5 fields (or 6 with seconds), got ${parts.length}: "${source}"`,
    );
  }
  const hasSeconds = parts.length === 6;
  const f = hasSeconds ? parts : ['0', ...parts];
  const [s, mi, h, dom, mon, dow] = f as [string, string, string, string, string, string];
  return {
    source,
    macro,
    reboot: false,
    hasSeconds,
    second: parseField(s, 'second'),
    minute: parseField(mi, 'minute'),
    hour: parseField(h, 'hour'),
    dayOfMonth: parseField(dom, 'dayOfMonth'),
    month: parseField(mon, 'month'),
    dayOfWeek: parseField(dow, 'dayOfWeek'),
  };
}

/** Check an expression without throwing. */
export function validateCron(
  expression: string,
): { valid: true } | { valid: false; error: string } {
  try {
    parseCron(expression);
    return { valid: true };
  } catch (e) {
    if (e instanceof CronSyntaxError) return { valid: false, error: e.message };
    throw e;
  }
}
