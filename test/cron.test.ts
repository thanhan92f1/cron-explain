import { describe as group, expect, it } from 'vitest';
import { CronSyntaxError, parseCron, validateCron } from '../src/cron.js';

group('parseCron', () => {
  it('parses lists, ranges, steps and names', () => {
    const e = parseCron('0,30 9-17/2 1-7 JAN,jul mon-FRI');
    expect(e.minute.values).toEqual([0, 30]);
    expect(e.hour.values).toEqual([9, 11, 13, 15, 17]);
    expect(e.dayOfMonth.values).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(e.month.values).toEqual([1, 7]);
    expect(e.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
    expect(e.second.values).toEqual([0]);
    expect(e.hasSeconds).toBe(false);
  });

  it('treats 7 as Sunday and a/n as a-max/n', () => {
    expect(parseCron('* * * * 7').dayOfWeek.values).toEqual([0]);
    expect(parseCron('5/20 * * * *').minute.values).toEqual([5, 25, 45]);
    expect(parseCron('* * * * */2').dayOfWeek.values).toEqual([0, 2, 4, 6]);
    expect(parseCron('* * * * 5-7').dayOfWeek.values).toEqual([0, 5, 6]);
  });

  it('supports six fields with seconds first', () => {
    const e = parseCron('*/20 0 12 * * *');
    expect(e.hasSeconds).toBe(true);
    expect(e.second.values).toEqual([0, 20, 40]);
    expect(e.hour.values).toEqual([12]);
  });

  it('expands macros', () => {
    expect(parseCron('@daily').minute.values).toEqual([0]);
    expect(parseCron('@WEEKLY').dayOfWeek.values).toEqual([0]);
    expect(parseCron('@hourly').hour.values).toHaveLength(24);
    expect(parseCron('@reboot').reboot).toBe(true);
  });

  it('records whether day fields start with a star', () => {
    expect(parseCron('0 0 */2 * 1').dayOfMonth.star).toBe(true);
    expect(parseCron('0 0 1 * 1').dayOfMonth.star).toBe(false);
    expect(parseCron('0 0 ? * 1').dayOfMonth.star).toBe(true);
  });

  it.each([
    ['* * * *', /expected 5 fields/],
    ['60 * * * *', /minute: 60 is out of range/],
    ['* 24 * * *', /hour/],
    ['* * 0 * *', /day-of-month/],
    ['* * * 13 *', /month/],
    ['* * * * 8', /day-of-week/],
    ['5-1 * * * *', /goes backwards/],
    ['*/0 * * * *', /invalid step/],
    ['1/2/3 * * * *', /invalid item/],
    ['1-2-3 * * * *', /invalid range/],
    ['a * * * *', /invalid value/],
    ['1,,2 * * * *', /empty list item/],
    ['? * * * *', /only allowed for day fields/],
    ['@fortnightly', /unknown macro/],
  ])('rejects %s', (expr, message) => {
    expect(() => parseCron(expr)).toThrow(CronSyntaxError);
    expect(() => parseCron(expr)).toThrow(message);
  });

  it('validateCron does not throw', () => {
    expect(validateCron('0 0 * * *')).toEqual({ valid: true });
    expect(validateCron('nope')).toMatchObject({ valid: false });
  });
});
