import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BODIES,
  BODY_BY_ID,
  COMETS,
  COMET_BY_ID,
  INFO_BY_ID,
  KUIPER_BELT,
  KUIPER_OBJECTS,
  OORT_CLOUD,
  PLANETS,
  cometEarthDistanceAu,
  cometHeliocentricAu,
  cometScenePosition,
  displayRadiusForAu,
  jalaliToJulianDay,
  julianDayFromGregorian,
  solveKepler,
} from '../src/games/solar/solarData.js';
import { jalaliToGregorian } from '../src/utils/jalali.js';

test('Kuiper belt objects and regions carry complete scientific data', () => {
  assert.equal(BODIES.length, 19);
  assert.equal(KUIPER_OBJECTS.length, 6);
  assert.deepEqual(KUIPER_OBJECTS.map((b) => b.id), ['pluto', 'eris', 'haumea', 'makemake', 'quaoar', 'arrokoth']);
  assert.equal(PLANETS.length, 8);
  assert.ok(BODY_BY_ID.pluto && BODY_BY_ID.eris);
  for (const b of KUIPER_OBJECTS) {
    assert.equal(b.shape, 'kuiper');
    assert.ok(b.radius > 0 && b.orbit > 19.4, b.id);
    assert.ok(b.clue && b.hint && b.fact.length > 40, b.id);
    assert.ok(b.facts.length >= 12, `${b.id} facts`);
    assert.ok(b.orbitTilt > 0, `${b.id} inclined orbit`);
  }
  assert.ok(KUIPER_BELT.stats.length >= 8 && KUIPER_BELT.facts.length >= 4 && KUIPER_BELT.origin.length > 80);
  assert.ok(KUIPER_BELT.rangeFa.includes('۳۰') && KUIPER_BELT.rangeFa.includes('۵۰'));
  assert.ok(OORT_CLOUD.stats.length >= 8 && OORT_CLOUD.facts.length >= 4 && OORT_CLOUD.origin.length > 80);
  assert.ok(OORT_CLOUD.rangeFa.includes('۲٬۰۰۰') && OORT_CLOUD.rangeFa.includes('۱۰۰٬۰۰۰'));
  assert.ok(OORT_CLOUD.intro.includes('کروی'));
});

test('comets: orbital elements are self-consistent and Kepler solver is accurate', () => {
  assert.equal(COMETS.length, 6);
  assert.deepEqual(COMETS.map((c) => c.id), ['halley', 'encke', 'hale-bopp', 'hyakutake', '67p', '21p']);
  for (const c of COMETS) {
    assert.ok(c.fa && c.en && c.fact.length > 40 && c.facts.length >= 10, c.id);
    assert.ok(c.e > 0 && c.e < 1, `${c.id} bound ellipse`);
    const q = c.aAu * (1 - c.e);
    assert.ok(Math.abs(q - c.qAu) < 0.02 * c.qAu + 0.002, `${c.id} q ${q} vs ${c.qAu}`);
    const periodFromA = Math.pow(c.aAu, 1.5);
    assert.ok(Math.abs(periodFromA - c.periodYears) / c.periodYears < 0.02, `${c.id} period ${periodFromA} vs ${c.periodYears}`);
    assert.ok(c.iDeg >= 0 && c.iDeg <= 180 && c.tpJd > 2400000);
    assert.ok(INFO_BY_ID[c.id] && COMET_BY_ID[c.id]);
  }
  assert.ok(COMET_BY_ID.halley.iDeg > 90, 'Halley is retrograde');
  assert.ok(COMET_BY_ID.encke.periodYears < 4, 'Encke is the shortest-period comet');
  assert.ok(COMET_BY_ID['hale-bopp'].iDeg > 85 && COMET_BY_ID['hale-bopp'].iDeg < 95);

  // Kepler equation residual
  for (const [M, e] of [[0.2, 0.5], [1.7, 0.97], [3.0, 0.999], [-2.2, 0.3], [6.1, 0.8]]) {
    const E = solveKepler(M, e);
    const m = Math.atan2(Math.sin(M), Math.cos(M));
    assert.ok(Math.abs(E - e * Math.sin(E) - m) < 1e-8, `kepler ${M},${e}`);
  }
});

test('comet propagation: perihelion distance, periodicity and retrograde geometry', () => {
  for (const c of COMETS) {
    const atPeri = cometHeliocentricAu(c, c.tpJd);
    assert.ok(Math.abs(atPeri.rAu - c.qAu) < 1e-3, `${c.id} perihelion distance ${atPeri.rAu}`);
    const nextPeri = cometHeliocentricAu(c, c.tpJd + c.periodYears * 365.25);
    assert.ok(Math.abs(nextPeri.rAu - c.qAu) < 1e-3, `${c.id} next perihelion`);
    const aphelion = c.aAu * (1 + c.e);
    const atApo = cometHeliocentricAu(c, c.tpJd + (c.periodYears * 365.25) / 2);
    assert.ok(Math.abs(atApo.rAu - aphelion) / aphelion < 1e-3, `${c.id} aphelion`);
  }
  // Halley's next perihelion: 28 July 2061 (JD ~ 2473662.5)
  const jd2061 = julianDayFromGregorian(2061, 7, 28);
  const r = cometHeliocentricAu(COMET_BY_ID.halley, jd2061).rAu;
  assert.ok(r < 0.7, `Halley near perihelion in July 2061 (r=${r})`);
  // Halley at 2026 is far out near aphelion, beyond Neptune's orbit
  const jd2026 = julianDayFromGregorian(2026, 12, 19);
  const rNow = cometHeliocentricAu(COMET_BY_ID.halley, jd2026).rAu;
  assert.ok(rNow > 30 && rNow < 36, `Halley 2026 r=${rNow}`);
});

test('scene radial mapping is monotonic and compresses the outer solar system', () => {
  assert.equal(displayRadiusForAu(0), 0);
  assert.ok(Math.abs(displayRadiusForAu(1) - 6.3) < 1e-6);
  assert.ok(Math.abs(displayRadiusForAu(30.1) - 19.4) < 1e-6);
  let prev = -1;
  for (const r of [0, 0.5, 1, 5, 10, 20, 30, 40, 50, 100, 1000, 10000, 100000]) {
    const d = displayRadiusForAu(r);
    assert.ok(d > prev, `monotonic at ${r}`);
    prev = d;
  }
  assert.ok(displayRadiusForAu(50) - displayRadiusForAu(30.1) < 6, 'Kuiper compressed');
  assert.ok(displayRadiusForAu(100000) < 90, 'Oort fits in the scene');
  for (const c of COMETS) {
    const p = cometScenePosition(c, julianDayFromGregorian(2026, 12, 19));
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && p.rAu > 0);
    assert.ok(Math.hypot(p.x, p.y, p.z) < 90);
  }
});

test('Jalali date to Julian Day conversion and Earth distance estimate', () => {
  assert.equal(jalaliToJulianDay(1405, 9, 28), julianDayFromGregorian(2026, 12, 19));
  const g = jalaliToGregorian(1405, 9, 28);
  assert.deepEqual(g, { gy: 2026, gm: 12, gd: 19 });
  const jd = julianDayFromGregorian(2026, 12, 19);
  const d = cometEarthDistanceAu(COMET_BY_ID['67p'], jd);
  assert.ok(d > 1 && d < 10, `67P Earth distance ${d}`);
  const r = cometScenePosition(COMET_BY_ID['67p'], jd);
  assert.ok(r.rAu > 1 && r.rAu < 10);
  assert.ok(r.y !== 0, 'inclined orbit leaves the ecliptic plane');
});
