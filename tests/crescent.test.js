import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITIES,
  CITY_BY_ID,
  CRESCENT_FACTS,
  DEFAULT_LUNAR_YEAR,
  LUNAR_MONTHS,
  LUNAR_YEARS,
  VISIBILITY_BY_ID,
  VISIBILITY_LEVELS,
  buildCrescentQuiz,
  classifyCrescent,
  computeCrescentEvening,
  crescentForMonth,
  currentHijri,
  formatLocalTime,
  gregorianToHijri,
  gregorianToJD,
  hijriToJD,
  jdToGregorian,
  jdToHijri,
  jdToLocalParts,
  lunarMonthInfo,
  moonPosition,
  newMoonJD,
  sunPosition,
} from '../src/games/crescent/crescentData.js';

test('calendar conversions: today (29 Dec 2026) is 19 Rajab 1448 AH and round-trips hold', () => {
  const jd = gregorianToJD(2026, 12, 29);
  assert.ok(Math.abs(jd - 2461403.5) < 1e-9);
  assert.deepEqual(jdToGregorian(jd), { gy: 2026, gm: 12, gd: 29 });
  assert.deepEqual(gregorianToHijri(2026, 12, 29), { hy: 1448, hm: 7, hd: 19 });
  assert.deepEqual(jdToHijri(hijriToJD(1448, 7, 19)), { hy: 1448, hm: 7, hd: 19 });
  // سال پیش‌فرض ۱۴۴۸ و ۱۲ ماه قمری
  assert.equal(DEFAULT_LUNAR_YEAR, 1448);
  assert.ok(LUNAR_YEARS.includes(1448));
  assert.equal(LUNAR_MONTHS.length, 12);
  assert.equal(LUNAR_MONTHS[6], 'رجب');
  // ۱ محرم ۱۴۴۸ حدود ۱۶ ژوئن ۲۰۲۶ است
  const start1448 = jdToGregorian(hijriToJD(1448, 1, 1));
  assert.equal(start1448.gy, 2026);
  assert.equal(start1448.gm, 6);
  assert.ok(start1448.gd >= 15 && start1448.gd <= 18);
  // امروز در ایران (با تاریخ ثابت) در سال ۱۴۴۸ است
  const h = currentHijri(new Date('2026-12-29T12:00:00Z'));
  assert.equal(h.hy, 1448);
  assert.equal(h.hm, 7);
});

test('new moon times match known astronomical conjunctions (Meeus phase formula)', () => {
  // مقارنهٔ دسامبر ۲۰۲۶: ۹ دسامبر ۲۰۲۶ حدود ۰۰:۵۲ به وقت گرینویچ
  const k = Math.floor((gregorianToJD(2026, 12, 15) - 2451550.09766) / 29.530588861);
  const nm = newMoonJD(k);
  const g = jdToLocalParts(nm);
  assert.equal(g.gy, 2026);
  assert.equal(g.gm, 12);
  assert.equal(g.gd, 9);
  assert.ok(Math.abs(g.hours - 4.35) < 0.4, `conjunction local hour ${g.hours}`);
  // میانگین فاصلهٔ ۱۲ مقارنهٔ پیاپی ≈ ۲۹٫۵۳ روز (فاصلهٔ هر دو مقارنه به دلیل بیضوی‌بودن مدار ماه ۲۹٫۲۷ تا ۲۹٫۸۳ روز است)
  const avg = (newMoonJD(k + 12) - nm) / 12;
  assert.ok(Math.abs(avg - 29.530588861) < 0.03, `synodic month avg ${avg}`);
  const step = newMoonJD(k + 1) - nm;
  assert.ok(step > 29.2 && step < 29.9, `successive new moons ${step}`);
});

test('Sun and Moon positions are physically plausible (distances, parallax, ecliptic)', () => {
  const jd = gregorianToJD(2026, 12, 10) + 0.5;
  const sun = sunPosition(jd);
  const moon = moonPosition(jd);
  assert.ok(sun.distAu > 0.98 && sun.distAu < 1.02);
  assert.ok(moon.distER > 54 && moon.distER < 64, `moon distance ${moon.distER}`);
  assert.ok(moon.parallaxDeg > 0.85 && moon.parallaxDeg < 1.05);
  assert.ok(sun.lonDeg >= 0 && sun.lonDeg < 360);
  assert.ok(moon.lonDeg >= 0 && moon.lonDeg < 360);
  assert.ok(moon.latDeg > -5.2 && moon.latDeg < 5.2);
});

test('crescent data for Iranian cities: sunset, moonset, lag, altitude, separation and visibility', () => {
  assert.ok(CITIES.length >= 25);
  for (const id of ['tehran', 'mashhad', 'ahvaz', 'tabriz', 'zahedan', 'chabahar']) {
    assert.ok(CITY_BY_ID[id], id);
  }
  // رجب ۱۴۴۸، شامگاه یک روز بعد از مقارنه (۱۹ آذر ۱۴۰۵): هلال در تهران واضح است
  const res = crescentForMonth(1448, 7, 'tehran', 2);
  const d = res.data;
  assert.equal(res.fa, 'رجب');
  assert.ok(d.sunsetHours > 16.5 && d.sunsetHours < 17.5, `Tehran winter sunset ${d.sunsetHours}`);
  assert.ok(d.moonsetHours > d.sunsetHours, 'moon sets after the sun');
  assert.ok(d.lagMin > 40 && d.lagMin < 90, `lag ${d.lagMin}`);
  assert.ok(d.moonAltDeg > 3 && d.moonAltDeg < 20);
  assert.ok(d.arclDeg > 10 && d.arclDeg < 30, `separation ${d.arclDeg}`);
  assert.ok(d.arcvDeg > 3, 'arc of vision positive');
  assert.ok(d.ageHours > 20 && d.ageHours < 48);
  assert.ok(d.illuminatedFraction > 0.02 && d.illuminatedFraction < 0.2);
  assert.equal(d.level, 'naked');
  assert.ok(VISIBILITY_BY_ID[d.level].fa.includes('چشم'));
  // شهرهای غربی‌تر دیرتر غروب می‌کنند
  const ahvaz = crescentForMonth(1448, 7, 'ahvaz', 2).data;
  assert.ok(ahvaz.sunsetHours > d.sunsetHours, 'Ahvaz is west of Tehran');
  // شامگاه روز مقارنه (سن کم) ناممکن است
  const e1 = crescentForMonth(1448, 7, 'tehran', 1).data;
  assert.equal(e1.level, 'impossible');
  assert.ok(e1.ageHours < 16);
  // هر ۱۲ ماه سال دادهٔ معتبر می‌دهند
  for (let hm = 1; hm <= 12; hm++) {
    const r = crescentForMonth(1448, hm, 'isfahan', 2);
    assert.ok(r.data.lagMin != null && Number.isFinite(r.data.lagMin), `month ${hm}`);
    assert.ok(VISIBILITY_LEVELS.some((v) => v.id === r.data.level), `level ${r.data.level}`);
    assert.ok(r.evenings.length === 2);
  }
});

test('visibility classification thresholds are monotonic and respect Danjon limit', () => {
  assert.equal(classifyCrescent({ lagMin: -5, ageHours: 20, arcvDeg: 8, arclDeg: 15 }), 'impossible');
  assert.equal(classifyCrescent({ lagMin: 40, ageHours: 2, arcvDeg: 8, arclDeg: 15 }), 'impossible');
  assert.equal(classifyCrescent({ lagMin: 40, ageHours: 20, arcvDeg: 8, arclDeg: 6 }), 'impossible');
  assert.equal(classifyCrescent({ lagMin: 12, ageHours: 20, arcvDeg: 3, arclDeg: 11 }), 'telescope');
  assert.equal(classifyCrescent({ lagMin: 30, ageHours: 24, arcvDeg: 5, arclDeg: 10.5 }), 'binocular');
  assert.equal(classifyCrescent({ lagMin: 55, ageHours: 30, arcvDeg: 9, arclDeg: 16 }), 'naked');
});

test('lunar month info reports conjunction and two candidate evenings; local time formatting works', () => {
  const info = lunarMonthInfo(1448, 9); // رمضان
  assert.equal(info.fa, 'رمضان');
  assert.equal(info.evenings.length, 2);
  assert.ok(info.startGreg.gy === 2027);
  assert.ok(info.conjunctionJD < info.startJD + 1.5);
  assert.equal(formatLocalTime(17.5), '17:30');
  assert.equal(formatLocalTime(4.37).slice(0, 2), '04');
  const c = computeCrescentEvening(CITY_BY_ID.tehran, 2026, 12, 10, info.conjunctionJD);
  assert.ok(c && Number.isFinite(c.arclDeg));
});

test('crescent quiz has valid questions, explanations and levels; facts are present', () => {
  const quiz = buildCrescentQuiz();
  assert.ok(quiz.length >= 5);
  for (const q of quiz) {
    assert.equal(q.options.length, 4);
    assert.ok(q.answer >= 0 && q.answer < 4);
    assert.ok(q.explain.length > 40);
    assert.ok(q.q.includes('هلال'));
  }
  assert.ok(CRESCENT_FACTS.length >= 5);
});
