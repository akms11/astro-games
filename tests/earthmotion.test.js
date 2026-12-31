import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AXIAL_TILT_DEG,
  EARTH_QUIZ,
  MOTIONS,
  MOTION_IDS,
  MOTION_BY_ID,
  SEASONS,
  SEASON_BY_ID,
  SIDEREAL_DAY,
  SIDEREAL_DAY_DIFFERENCE_SECONDS,
  SIDEREAL_DAY_TEXT,
  SIDEREAL_EARLY_MINUTES,
  SOLAR_DAY_SECONDS,
  TROPICAL_YEAR_DAYS,
  TROPICAL_YEAR_TEXT,
  isJalaliLeapYear,
  rotationDuringSolarDayDeg,
  seasonForOrbitDeg,
} from '../src/games/earthmotion/earthMotionData.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('sidereal day is 23h 56m 4.1s and about four minutes shorter than the solar day', () => {
  assert.ok(Math.abs(SIDEREAL_DAY.totalSeconds - 86164.09) < 0.01);
  assert.ok(SIDEREAL_DAY_TEXT.includes('۲۳ ساعت') && SIDEREAL_DAY_TEXT.includes('۵۶ دقیقه') && SIDEREAL_DAY_TEXT.includes('۴٫۱'));
  assert.ok(Math.abs(SIDEREAL_DAY_DIFFERENCE_SECONDS - 235.91) < 0.01);
  assert.ok(Math.abs(SIDEREAL_EARLY_MINUTES - 3.9318) < 0.01);
  assert.ok(Math.abs(rotationDuringSolarDayDeg() - 360.9856) < 0.001);
  assert.equal(SOLAR_DAY_SECONDS, 86400);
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
  // نگاشت زاویهٔ مداری به فصل
  assert.equal(seasonForOrbitDeg(SEASON_BY_ID.spring.orbitDeg).id, 'spring');
  assert.equal(seasonForOrbitDeg(SEASON_BY_ID.summer.orbitDeg).id, 'summer');
  assert.equal(seasonForOrbitDeg(SEASON_BY_ID.autumn.orbitDeg).id, 'autumn');
  assert.equal(seasonForOrbitDeg(SEASON_BY_ID.winter.orbitDeg).id, 'winter');
  assert.equal(seasonForOrbitDeg(SEASON_BY_ID.summer.orbitDeg + 360).id, 'summer');
});

test('six 3D motions cover rotation, revolution, precession, nutation, galaxy and cluster', () => {
  assert.deepEqual(MOTION_IDS, ['rotation', 'revolution', 'precession', 'nutation', 'galaxy', 'cluster']);
  assert.equal(MOTIONS.length, 6);
  for (const m of MOTIONS) {
    assert.ok(m.fa && m.en && m.tagline, m.id);
    assert.ok(m.desc.length > 120, `${m.id} description`);
    assert.ok(m.stats.length >= 5, `${m.id} stats`);
    assert.ok(m.facts.length >= 3, `${m.id} facts`);
  }
  assert.ok(MOTION_BY_ID.precession.fa.includes('تقدیمی'));
  assert.ok(MOTION_BY_ID.nutation.fa.includes('رقص محوری'));
  assert.ok(MOTION_BY_ID.galaxy.fa.includes('کهکشان'));
  assert.ok(MOTION_BY_ID.cluster.fa.includes('خوشه'));
  assert.ok(MOTION_BY_ID.precession.stats.some(([, v]) => v.includes('۲۵٬۷۷۲')));
  assert.ok(MOTION_BY_ID.nutation.stats.some(([, v]) => v.includes('۱۸٫۶')));
  assert.ok(MOTION_BY_ID.galaxy.stats.some(([, v]) => v.includes('۲۳۰ میلیون')));
  assert.ok(MOTION_BY_ID.cluster.stats.some(([k]) => k.includes('آندرومدا')));
});

test('the old house and chimney star-observation example is completely removed', () => {
  const data = read('src/games/earthmotion/earthMotionData.js');
  const game = read('src/games/earthmotion/EarthMotionGame.jsx');
  const scene = read('src/games/earthmotion/earthMotionScene.js');
  for (const src of [data, game, scene]) {
    assert.ok(!src.includes('دودکش'), 'no chimney');
    assert.ok(!src.includes('Chimney'), 'no chimney identifier');
    assert.ok(!src.includes('isStarOverChimney'), 'no chimney helper');
    assert.ok(!src.includes('OBSERVATION_NIGHT'), 'no observation-night constants');
  }
});

test('earth-motion game and scene are fully 3D with all six mode groups', () => {
  const game = read('src/games/earthmotion/EarthMotionGame.jsx');
  const scene = read('src/games/earthmotion/earthMotionScene.js');
  assert.ok(game.includes("from './earthMotionScene.js'"));
  assert.ok(game.includes('createEarthMotionScene'));
  assert.ok(game.includes('scene-container'), '3D host container');
  assert.ok(!game.includes('<canvas'), 'no raw 2D canvas element left in JSX');
  assert.ok(scene.includes('createEarthMaterial'), 'realistic Earth');
  for (const id of ['rotation', 'revolution', 'precession', 'nutation', 'galaxy', 'cluster']) {
    assert.ok(scene.includes(`'${id}'`), `scene group ${id}`);
  }
  assert.ok(scene.includes('makeSpiralGalaxy'), 'galaxy mode');
  assert.ok(scene.includes('precession') && scene.includes('nutation'));
});

test('earth quiz questions are well-formed and cover all six motions', () => {
  assert.ok(EARTH_QUIZ.length >= 12);
  const ids = new Set();
  for (const q of EARTH_QUIZ) {
    assert.ok(!ids.has(q.id), q.id);
    ids.add(q.id);
    assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length, q.id);
    assert.ok(q.explain.length > 20, q.id);
  }
  const joined = EARTH_QUIZ.map((q) => `${q.q} ${q.explain}`).join(' ');
  assert.ok(joined.includes('تقدیم'));
  assert.ok(joined.includes('رقص محوری'));
  assert.ok(joined.includes('کهکشان'));
  assert.ok(joined.includes('خوشه'));
});

test('earth-motion viewport is enlarged on desktop and mobile with opt-in info panel and wide-view toggle', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const game = read('src/games/earthmotion/EarthMotionGame.jsx');
  const css = read('src/styles/earthmotion.css');
  assert.ok(game.includes('earth-widebtn') && game.includes('wideView'));
  assert.ok(game.includes('earth-info-toggle') && game.includes('earth-side__body'));
  assert.ok(css.includes('grid-template-columns: minmax(0, 2.35fr) minmax(260px, 0.62fr)'));
  assert.ok(css.includes('height: min(50vh, 470px)'));
  assert.ok(css.includes('height: min(47vh, 420px)'));
  assert.ok(css.includes('.earth-root .earth-side__body') && css.includes('display: none'));
});
