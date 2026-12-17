// تبدیل اعداد و قالب‌بندی فارسی

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** تبدیل ارقام لاتین به فارسی (و نقطه اعشار به ممیز فارسی) */
export function toFa(value) {
  return String(value)
    .replace(/[0-9]/g, (d) => FA_DIGITS[+d])
    .replace(/\./g, '٫');
}

/** عدد صحیح با جداکننده هزارگان فارسی */
export function toFaInt(value) {
  const n = Math.round(Number(value) || 0);
  return toFa(n.toLocaleString('en-US')).replace(/,/g, '٬');
}

/** ثانیه → «د:ثث» با ارقام فارسی */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${toFa(m)}:${toFa(String(sec).padStart(2, '0'))}`;
}

/** درصد ساده */
export function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** ساعت اعشاری → «ساعت:دقیقه» */
export function formatHours(h) {
  const hours = ((h % 24) + 24) % 24;
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  return `${toFa(String(hh).padStart(2, '0'))}:${toFa(String(mm).padStart(2, '0'))}`;
}

export const faList = (items) => items.join('، ');
