import { describe as group, expect, it } from 'vitest';
import { describe, joinList, ordinal } from '../src/describe.js';

group('describe', () => {
  it.each([
    ['* * * * *', 'Every minute.'],
    ['*/15 * * * *', 'Every 15th minute.'],
    ['5 * * * *', 'At minute 5.'],
    ['0,30 * * * *', 'At minute 0 and 30.'],
    ['0 9 * * *', 'At 09:00.'],
    ['30 2 * * 1-5', 'At 02:30 on Monday through Friday.'],
    ['0 9,13,17 * * *', 'At 09:00, 13:00 and 17:00.'],
    ['*/10 9-17 * * *', 'Every 10th minute past every hour from 9 through 17.'],
    ['0 0 1 * *', 'At 00:00 on day-of-month 1.'],
    ['0 0 1,15 * *', 'At 00:00 on day-of-month 1 and 15.'],
    ['0 0 13 * 5', 'At 00:00 on day-of-month 13 or on Friday.'],
    ['0 0 */2 * 5', 'At 00:00 on every 2nd day-of-month if it is Friday.'],
    ['0 4 * JAN-MAR *', 'At 04:00 in January through March.'],
    ['0 4 1 */3 *', 'At 04:00 on day-of-month 1 in every 3rd month.'],
    ['@weekly', 'At 00:00 on Sunday.'],
    ['@reboot', 'At system startup (@reboot).'],
    ['*/20 * * * * *', 'Every 20th second.'],
    ['15 30 12 * * *', 'At 12:30:15.'],
    ['0 */5 * * * *', 'Every 5th minute.'],
    ['0 0 */6 * * *', 'At minute 0 past every 6th hour.'],
    ['0-30/10 * * * *', 'Every 10th minute from 0 through 30.'],
    ['0 0 * * 1,3,5', 'At 00:00 on Monday, Wednesday and Friday.'],
  ])('%s', (expr, text) => {
    expect(describe(expr)).toBe(text);
  });
});

group('helpers', () => {
  it('ordinal', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '103rd',
    ]);
  });
  it('joinList', () => {
    expect(joinList([])).toBe('');
    expect(joinList(['a'])).toBe('a');
    expect(joinList(['a', 'b', 'c'], 'or')).toBe('a, b or c');
  });
});
