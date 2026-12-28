/** Minimal IANA time zone arithmetic on top of Intl (no dependencies). */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Throws RangeError for unknown zones. */
export function assertTimeZone(timeZone: string): void {
  formatter(timeZone);
}

export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export interface WallClock {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Wall-clock fields of an instant in a zone. */
export function toWallClock(ms: number, timeZone: string): WallClock {
  const parts: Record<string, number> = {};
  for (const p of formatter(timeZone).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: (parts.hour ?? 0) % 24,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/** Wall clock encoded as if it were UTC, handy for calendar arithmetic. */
export function wallToPseudo(w: WallClock): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
}

/** UTC offset of the zone at an instant, in milliseconds. */
export function offsetAt(ms: number, timeZone: string): number {
  const t = Math.floor(ms / 1000) * 1000;
  return wallToPseudo(toWallClock(t, timeZone)) - t;
}

/**
 * Instants whose wall clock in `timeZone` equals `pseudo` (a wall clock encoded
 * as UTC). Empty inside a DST gap, two entries inside a repeated hour.
 */
export function instantsFor(pseudo: number, timeZone: string): number[] {
  const day = 86_400_000;
  const candidates = new Set<number>();
  for (const probe of [pseudo - day, pseudo, pseudo + day]) {
    const o = offsetAt(probe, timeZone);
    const t = pseudo - o;
    if (offsetAt(t, timeZone) === o) candidates.add(t);
  }
  return [...candidates].sort((a, b) => a - b);
}

/** Format an instant as `YYYY-MM-DD HH:MM:SS +HH:MM` in the zone. */
export function formatInZone(ms: number, timeZone: string): string {
  const w = toWallClock(ms, timeZone);
  const off = Math.round(offsetAt(ms, timeZone) / 60_000);
  const sign = off < 0 ? '-' : '+';
  const abs = Math.abs(off);
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return (
    `${p(w.year, 4)}-${p(w.month)}-${p(w.day)} ${p(w.hour)}:${p(w.minute)}:${p(w.second)} ` +
    `${sign}${p(Math.floor(abs / 60))}:${p(abs % 60)}`
  );
}
