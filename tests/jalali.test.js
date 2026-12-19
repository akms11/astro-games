import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JALALI_MONTHS,
  gregorianToJalali,
  jalaliToGregorian,
  formatJalali,
  formatGregorianAsJalali,
  jalaliDayMonth,
} from '../src/utils/jalali.js';

test('Gregorian to Jalali known dates', () => {
  const cases = [
    [2026, 3, 21, 1405, 1, 1],
    [2026, 12, 19, 1405, 9, 28],
    [2026, 8, 12, 1405, 5, 21],
    [2026, 12, 14, 1405, 9, 23],
    [2026, 1, 3, 1404, 10, 13],
    [2026, 4, 23, 1405, 2, 3],
    [2026, 10, 9, 1405, 7, 17],
    [2026, 11, 18, 1405, 8, 27],
    [2026, 12, 22, 1405, 10, 1],
    [2024, 3, 20, 1403, 1, 1],
  ];
  for (const [gy, gm, gd, jy, jm, jd] of cases) {
    assert.deepEqual(gregorianToJalali(gy, gm, gd), { jy, jm, jd }, `${gy}-${gm}-${gd}`);
  }
});

test('Jalali round trips including leap Esfand', () => {
  for (const [jy, jm, jd] of [[1405, 1, 1], [1405, 9, 28], [1405, 12, 29], [1403, 12, 30]]) {
    const g = jalaliToGregorian(jy, jm, jd);
    assert.deepEqual(gregorianToJalali(g.gy, g.gm, g.gd), { jy, jm, jd });
  }
});

test('Persian formatting uses Persian digits and month names', () => {
  assert.equal(JALALI_MONTHS.length, 12);
  assert.equal(formatJalali(1405, 9, 28), '۲۸ آذر ۱۴۰۵');
  assert.equal(formatGregorianAsJalali(2026, 8, 12), '۲۱ مرداد ۱۴۰۵');
  assert.equal(jalaliDayMonth(2026, 12, 14), '۲۳ آذر');
});
