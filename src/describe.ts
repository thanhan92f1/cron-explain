/** Plain-English descriptions of cron expressions. */

import { parseCron, type CronExpression, type Field, type Item } from './cron.js';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function joinList(items: string[], word = 'and'): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

function valueName(field: Field, v: number): string {
  if (field.name === 'month') return MONTHS[v - 1] ?? String(v);
  if (field.name === 'dayOfWeek') return DAYS[v % 7] ?? String(v);
  return String(v);
}

const UNIT: Record<Field['name'], string> = {
  second: 'second',
  minute: 'minute',
  hour: 'hour',
  dayOfMonth: 'day-of-month',
  month: 'month',
  dayOfWeek: 'day-of-week',
};

function isAll(field: Field): boolean {
  return field.items.length === 1 && field.items[0]?.kind === 'all' && field.items[0].step === 1;
}

function singleValue(field: Field): number | undefined {
  const [item] = field.items;
  return field.items.length === 1 && item?.kind === 'value' ? item.value : undefined;
}

function plainValues(field: Field): number[] | undefined {
  if (!field.items.every((i) => i.kind === 'value')) return undefined;
  return field.items.map((i) => (i as { value: number }).value);
}

function itemText(field: Field, item: Item): string {
  const unit = UNIT[field.name];
  switch (item.kind) {
    case 'all':
      return item.step === 1 ? `every ${unit}` : `every ${ordinal(item.step)} ${unit}`;
    case 'value':
      return valueName(field, item.value);
    case 'range': {
      const span = `${valueName(field, item.from)} through ${valueName(field, item.to)}`;
      if (field.name === 'month' || field.name === 'dayOfWeek') {
        return item.step === 1 ? span : `every ${ordinal(item.step)} ${unit} from ${span}`;
      }
      return item.step === 1
        ? `every ${unit} from ${span}`
        : `every ${ordinal(item.step)} ${unit} from ${span}`;
    }
  }
}

/** "at minute 5", "every 15th minute", "at minute 0 and 30", ... */
function describeField(field: Field, prefix: string): string {
  const values = plainValues(field);
  if (values) return `${prefix} ${UNIT[field.name]} ${joinList(values.map(String))}`;
  const texts = field.items.map((i) =>
    i.kind === 'value'
      ? `${prefix} ${UNIT[field.name]} ${valueName(field, i.value)}`
      : itemText(field, i),
  );
  return joinList(texts);
}

function withPast(text: string, needed: boolean): string {
  return needed && !text.startsWith('past ') ? `past ${text}` : text;
}

function describeTime(expr: CronExpression): string {
  const sec = expr.second;
  const secValue = singleValue(sec);
  const minutes = plainValues(expr.minute);
  const hours = plainValues(expr.hour);
  if (secValue !== undefined && minutes && hours && minutes.length * hours.length <= 6) {
    const times: string[] = [];
    for (const h of hours) {
      for (const m of minutes) {
        times.push(`${pad(h)}:${pad(m)}${secValue === 0 ? '' : `:${pad(secValue)}`}`);
      }
    }
    return `At ${joinList(times)}`;
  }
  const parts: string[] = [];
  if (expr.hasSeconds && !(secValue === 0)) {
    parts.push(isAll(sec) ? 'every second' : describeField(sec, 'at'));
  }
  if (isAll(expr.minute)) {
    if (parts.length === 0) parts.push('every minute');
  } else {
    parts.push(
      withPast(describeField(expr.minute, parts.length ? 'past' : 'at'), parts.length > 0),
    );
  }
  if (!isAll(expr.hour)) {
    parts.push(withPast(describeField(expr.hour, 'past'), true));
  }
  const text = parts.join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function describeDays(expr: CronExpression): string {
  const dom = expr.dayOfMonth;
  const dow = expr.dayOfWeek;
  const domText = isAll(dom) ? '' : `on ${describeField(dom, '').trim()}`;
  const dowText = isAll(dow)
    ? ''
    : `on ${joinList(
        dow.items.map((i) => itemText(dow, i)),
        'and',
      )}`;
  if (domText && dowText) {
    // Vixie rule: restricted on both sides means either one matches.
    return expr.dayOfMonth.star || expr.dayOfWeek.star
      ? `${domText} if it is ${dowText.slice(3)}`
      : `${domText} or ${dowText}`;
  }
  return domText || dowText;
}

function describeMonths(expr: CronExpression): string {
  const m = expr.month;
  if (isAll(m)) return '';
  return `in ${joinList(m.items.map((i) => itemText(m, i)))}`;
}

/** Describe a cron expression in English, e.g. "At 04:05 on Monday through Friday." */
export function describe(expression: string | CronExpression): string {
  const expr = typeof expression === 'string' ? parseCron(expression) : expression;
  if (expr.reboot) return 'At system startup (@reboot).';
  const text = [describeTime(expr), describeDays(expr), describeMonths(expr)]
    .filter((s) => s !== '')
    .join(' ');
  return `${text.replace(/\s+/g, ' ')}.`;
}
