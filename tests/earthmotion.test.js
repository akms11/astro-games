import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AXIAL_TILT_DEG,
  EARTH_QUIZ,
  OBSERVATION_NIGHT,
  SEASONS,
  SEASON_BY_ID,
  SIDEREAL_DAY,
  SIDEREAL_DAY_DIFFERENCE_SECONDS,
  SIDEREAL_DAY_TEXT,
  SIDEREAL_EARLY_MINUTES,
  SOLAR_DAY_SECONDS,
  TROPICAL_YEAR_DAYS,
  TROPICAL_YEAR_TEXT,
  formatClockMinutes,
  isJalaliLeapYear,
  isStarOverChimney,
  nextNightTransitMinutes,
  rotationDuringSolarDayDeg,
  starHourAngleDeg,
} from '../src/games/earthmotion/earthMotionData.js';

test('sidereal day is 23h 56m 4.1s and about four minutes shorter than the solar day', () => {
  assert.ok(Math.abs(SIDEREAL_DAY.totalSeconds - 86164.09) < 0.01);
  assert.ok(SIDEREAL_DAY_TEXT.includes('۲۳ ساعت') && SIDEREAL_DAY_TEXT.includes('۵۶ دقیقه') && SIDEREAL_DAY_TEXT.includes('۴٫۱'));
  assert.ok(Math.abs(SIDEREAL_DAY_DIFFERENCE_SECONDS - 235.91) < 0.01);
  assert.ok(Math.abs(SIDEREAL_EARLY_MINUTES - 3.9318) < 0.01);
  assert.ok(Math.abs(rotationDuringSolarDayDeg() - 360.9856) < 0.001);
  assert.equal(SOLAR_DAY_SECONDS, 86400);
});

test('chimney example: a star over the chimney at 22:08 is there at 22:04 the next night', () => {
  assert.equal(OBSERVATION_NIGHT.first.minutes, 22 * 60 + 8);
  assert.equal(OBSERVATION_NIGHT.second.minutes, 22 * 60 + 4);
  const next = nextNightTransitMinutes(OBSERVATION_NIGHT.first.minutes);
  assert.ok(Math.abs(next - (22 * 60 + 4.068)) < 0.01);
  assert.equal(formatClockMinutes(Math.round(next)), '۲۲:۰۴');
  assert.equal(isStarOverChimney('first', OBSERVATION_NIGHT.first.minutes), true);
  assert.equal(isStarOverChimney('second', OBSERVATION_NIGHT.second.minutes), true);
  // در شب اول ساعت ۲۲:۰۴ ستاره هنوز به دودکش نرسیده و در شب دوم ساعت ۲۲:۰۸ از آن گذشته است
  assert.equal(isStarOverChimney('first', OBSERVATION_NIGHT.second.minutes), false);
  assert.equal(isStarOverChimney('second', OBSERVATION_NIGHT.first.minutes), false);
  assert.ok(starHourAngleDeg('first', 22 * 60 + 4) < 0);
  assert.ok(starHourAngleDeg('second', 22 * 60 + 8) > 0);
  assert.equal(starHourAngleDeg('first', 22 * 60 + 8), 0);
});

test('tropical year is 365d 5h 48m 46s and Solar Hijri leap years follow the 33-year cycle', () => {
  assert.ok(Math.abs(TROPICAL_YEAR_DAYS - 365.24219) < 1e-4);
  assert.ok(TROPICAL_YEAR_TEXT.includes('۳۶۵ روز') && TROPICAL_YEAR_TEXT.includes('۵ ساعت') && TROPICAL_YEAR_TEXT.includes('۴۸ دقیقه') && TROPICAL_YEAR_TEXT.includes('۴۶ ثانیه'));
  for (const y of [1399, 1403, 1408, 1412]) assert.equal(isJalaliLeapYear(y), true, `${y} leap`);
  for (const y of [1400, 1401, 1402, 1404, 1405, 1406, 1407, 1409]) assert.equal(isJalaliLeapYear(y), false, `${y} not leap`);
});

test('four seasons explain where the Sun shines vertically and northern-hemisphere seasons', () => {
  assert.equal(SEASONS.length, 4);
  assert.equal(SEASON_BY_ID.summer.sunLat, AXIAL_TILT_DEG);
  assert.equal(SEASON_BY_ID.winter.sunLat, -AXIAL_TILT_DEG);
  assert.equal(SEASON_BY_ID.spring.sunLat, 0);
  assert.equal(SEASON_BY_ID.autumn.sunLat, 0);
  assert.ok(SEASON_BY_ID.summer.sunLatFa.includes('رأس‌السرطان'));
  assert.ok(SEASON_BY_ID.winter.sunLatFa.includes('رأس‌الجدی'));
  assert.ok(SEASON_BY_ID.spring.desc.includes('استوا'));
  assert.ok(SEASON_BY_ID.summer.desc.includes('تابستان'));
  assert.ok(SEASON_BY_ID.winter.desc.includes('زمستان'));
  assert.equal(new Set(SEASONS.map((s) => s.orbitDeg)).size, 4);
});

test('earth quiz questions are well-formed', () => {
  assert.ok(EARTH_QUIZ.length >= 6);
  const ids = new Set();
  for (const q of EARTH_QUIZ) {
    assert.ok(!ids.has(q.id), q.id);
    ids.add(q.id);
    assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length, q.id);
    assert.ok(q.explain.length > 20, q.id);
  }
});
