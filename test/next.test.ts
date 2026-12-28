import { describe as group, expect, it } from 'vitest';
import { matches, nextRuns } from '../src/next.js';
import { formatInZone } from '../src/tz.js';

const iso = (ds: Date[]) => ds.map((d) => d.toISOString());

group('nextRuns', () => {
  it('lists runs strictly after the start time', () => {
    const runs = nextRuns('*/15 * * * *', { from: new Date('2026-01-01T10:15:00Z'), count: 3 });
    expect(iso(runs)).toEqual([
      '2026-01-01T10:30:00.000Z',
      '2026-01-01T10:45:00.000Z',
      '2026-01-01T11:00:00.000Z',
    ]);
  });

  it('handles month and year boundaries', () => {
    const runs = nextRuns('0 0 31 * *', { from: new Date('2026-01-31T12:00:00Z'), count: 3 });
    expect(iso(runs)).toEqual([
      '2026-03-31T00:00:00.000Z',
      '2026-05-31T00:00:00.000Z',
      '2026-07-31T00:00:00.000Z',
    ]);
    expect(iso(nextRuns('@yearly', { from: new Date('2026-06-01T00:00:00Z'), count: 1 }))).toEqual([
      '2027-01-01T00:00:00.000Z',
    ]);
  });

  it('applies the Vixie day-of-month OR day-of-week rule', () => {
    // 13th of the month OR any Friday.
    const runs = nextRuns('0 0 13 * 5', { from: new Date('2026-02-01T00:00:00Z'), count: 4 });
    expect(iso(runs)).toEqual([
      '2026-02-06T00:00:00.000Z',
      '2026-02-13T00:00:00.000Z',
      '2026-02-20T00:00:00.000Z',
      '2026-02-27T00:00:00.000Z',
    ]);
    // A star in one day field means AND: every other day, but only on Fridays.
    const and = nextRuns('0 0 */2 * 5', { from: new Date('2026-02-01T00:00:00Z'), count: 2 });
    expect(iso(and)).toEqual(['2026-02-13T00:00:00.000Z', '2026-02-27T00:00:00.000Z']);
  });

  it('supports seconds', () => {
    const runs = nextRuns('*/20 * * * * *', { from: new Date('2026-01-01T00:00:05Z'), count: 3 });
    expect(iso(runs)).toEqual([
      '2026-01-01T00:00:20.000Z',
      '2026-01-01T00:00:40.000Z',
      '2026-01-01T00:01:00.000Z',
    ]);
  });

  it('interprets the schedule in the given time zone', () => {
    const runs = nextRuns('0 9 * * *', {
      from: new Date('2026-07-01T00:00:00Z'),
      timeZone: 'Asia/Tokyo',
      count: 1,
    });
    // 09:00 in Tokyo is 00:00 UTC; the start instant itself is excluded.
    expect(iso(runs)).toEqual(['2026-07-02T00:00:00.000Z']);
    const ny = nextRuns('0 9 * * *', {
      from: new Date('2026-07-01T00:00:00Z'),
      timeZone: 'America/New_York',
      count: 1,
    });
    expect(iso(ny)).toEqual(['2026-07-01T13:00:00.000Z']);
  });

  it('skips wall-clock times inside a DST gap', () => {
    // 2026-03-08: New York clocks jump from 02:00 to 03:00.
    const runs = nextRuns('30 2 * * *', {
      from: new Date('2026-03-07T12:00:00Z'),
      timeZone: 'America/New_York',
      count: 2,
    });
    expect(runs.map((d) => formatInZone(d.getTime(), 'America/New_York'))).toEqual([
      '2026-03-09 02:30:00 -04:00',
      '2026-03-10 02:30:00 -04:00',
    ]);
  });

  it('runs a repeated wall-clock time once when DST ends', () => {
    // 2026-11-01: New York clocks go back from 02:00 EDT to 01:00 EST.
    const runs = nextRuns('30 1 * * *', {
      from: new Date('2026-11-01T00:00:00Z'),
      timeZone: 'America/New_York',
      count: 2,
    });
    expect(runs.map((d) => formatInZone(d.getTime(), 'America/New_York'))).toEqual([
      '2026-11-01 01:30:00 -04:00',
      '2026-11-02 01:30:00 -05:00',
    ]);
    const hourly = nextRuns('0 * * * *', {
      from: new Date('2026-11-01T04:30:00Z'),
      timeZone: 'America/New_York',
      count: 3,
    });
    // 01:00 EDT, then 01:00 EST is the repeated wall time and is skipped.
    expect(iso(hourly)).toEqual([
      '2026-11-01T05:00:00.000Z',
      '2026-11-01T07:00:00.000Z',
      '2026-11-01T08:00:00.000Z',
    ]);
  });

  it('gives up on impossible dates and @reboot', () => {
    expect(nextRuns('0 0 30 2 *', { from: new Date('2026-01-01T00:00:00Z') })).toEqual([]);
    expect(nextRuns('@reboot')).toEqual([]);
    expect(nextRuns('* * * * *', { count: 0 })).toEqual([]);
  });

  it('finds leap days', () => {
    const runs = nextRuns('0 0 29 2 *', { from: new Date('2026-01-01T00:00:00Z'), count: 2 });
    expect(iso(runs)).toEqual(['2028-02-29T00:00:00.000Z', '2032-02-29T00:00:00.000Z']);
  });
});

group('matches', () => {
  it('checks a single instant', () => {
    expect(matches('0 12 * * MON', new Date('2026-01-05T12:00:00Z'))).toBe(true);
    expect(matches('0 12 * * MON', new Date('2026-01-06T12:00:00Z'))).toBe(false);
    expect(matches('0 12 * * MON', new Date('2026-01-05T12:00:30Z'))).toBe(false);
  });
});
