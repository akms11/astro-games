// تبدیل تاریخ میلادی و هجری شمسی (جلالی) — الگوریتم استاندارد جلالی؛ خروجی نمایشی با ارقام فارسی

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const JALALI_SEASONS = ['بهار', 'تابستان', 'پاییز', 'زمستان'];

const div = (a, b) => Math.trunc(a / b);
const mod = (a, b) => a - Math.trunc(a / b) * b;
const G_DAYS_MONTH = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/** میلادی → جلالی: { jy, jm, jd } با ماه ۱ تا ۱۲ */
export function gregorianToJalali(gy, gm, gd) {
  let jy = gy <= 1600 ? 0 : 979;
  let y = gy <= 1600 ? gy - 621 : gy - 1600;
  const gy2 = gm > 2 ? y + 1 : y;
  let days =
    365 * y +
    div(gy2 + 3, 4) -
    div(gy2 + 99, 100) +
    div(gy2 + 399, 400) -
    80 +
    gd +
    G_DAYS_MONTH[gm - 1];
  jy += 33 * div(days, 12053);
  days = mod(days, 12053);
  jy += 4 * div(days, 1461);
  days = mod(days, 1461);
  if (days > 365) {
    jy += div(days - 1, 365);
    days = mod(days - 1, 365);
  }
  const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
  const jd = 1 + (days < 186 ? mod(days, 31) : mod(days - 186, 30));
  return { jy, jm, jd };
}

/** جلالی → میلادی: { gy, gm, gd } */
export function jalaliToGregorian(jy, jm, jd) {
  let gy = jy <= 979 ? 621 : 1600;
  let y = jy <= 979 ? jy : jy - 979;
  const days =
    365 * y +
    div(y, 33) * 8 +
    div(mod(y, 33) + 3, 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * div(days, 146097);
  let d = mod(days, 146097);
  if (d > 36524) {
    gy += 100 * div(--d, 36524);
    d = mod(d, 36524);
    if (d >= 365) d++;
  }
  gy += 4 * div(d, 1461);
  d = mod(d, 1461);
  if (d > 365) {
    gy += div(d - 1, 365);
    d = mod(d - 1, 365);
  }
  let gm = 1;
  let gd = 1 + d;
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const monthLens = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (let i = 0; i < 12; i++) {
    if (gd <= monthLens[i]) {
      gm = i + 1;
      break;
    }
    gd -= monthLens[i];
  }
  return { gy, gm, gd };
}

/** روز سال میلادی (۱ تا ۳۶۶) */
export function gregorianDayOfYear(gy, gm, gd) {
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const lens = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let d = gd;
  for (let i = 0; i < gm - 1; i++) d += lens[i];
  return d;
}

/** فاصلهٔ روزهای میلادی از مبدأ (برای محاسبهٔ روز سال در سال leap) */
export function daysIntoYearFrom(gy, gm, gd, baseGy, baseGm, baseGd) {
  const toDays = (y, m, d) => {
    // شمار روزها از مبدأ ۱۹۷۰ با فرمول تقویم میلادی
    const a = Math.floor((14 - m) / 12);
    const yy = y + 4800 - a;
    const mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  };
  return toDays(gy, gm, gd) - toDays(baseGy, baseGm, baseGd);
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const faNum = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);

/** نمایش تاریخ جلالی مثل «۲۸ آذر ۱۴۰۵» */
export function formatJalali(jy, jm, jd) {
  return `${faNum(jd)} ${JALALI_MONTHS[jm - 1]} ${faNum(jy)}`;
}

/** میلادی → رشتهٔ جلالی فارسی */
export function formatGregorianAsJalali(gy, gm, gd) {
  const j = gregorianToJalali(gy, gm, gd);
  return formatJalali(j.jy, j.jm, j.jd);
}

/** میلادی → «۲۸ آذر» (بدون سال) */
export function jalaliDayMonth(gy, gm, gd) {
  const j = gregorianToJalali(gy, gm, gd);
  return `${faNum(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

export { faNum as toFaDigits };
