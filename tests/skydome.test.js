import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKY_BODIES,
  SKY_PRESETS,
  SKY_QUIZ,
  SKY_LAT,
  bodyHorizon,
  bodyRaDec,
  sunRiseSet,
  eclipticToEquatorial,
  riseSetForDec,
  altAzToVec,
  azName,
} from '../src/games/skydome/skyDomeData.js';

test('diurnal motion: at equinox the Sun rises due east and sets due west in Tehran', () => {
  const rise = bodyHorizon('sun', 'spring', 6);
  assert.ok(Math.abs(rise.altDeg) < 0.01);
  assert.ok(Math.abs(rise.azDeg - 90) < 0.01, 'east');
  const noon = bodyHorizon('sun', 'spring', 12);
  assert.ok(Math.abs(noon.altDeg - (90 - SKY_LAT)) < 0.01);
  assert.ok(Math.abs(noon.azDeg - 180) < 0.01, 'south');
  const set = bodyHorizon('sun', 'spring', 18);
  assert.ok(Math.abs(set.altDeg) < 0.01);
  assert.ok(Math.abs(set.azDeg - 270) < 0.01, 'west');
  const rs = sunRiseSet('spring');
  assert.ok(Math.abs(rs.riseH - 6) < 0.01 && Math.abs(rs.setH - 18) < 0.01 && Math.abs(rs.dayLength - 12) < 0.01);
});

test('summer days are longer than winter days and the sun peaks higher', () => {
  const s = sunRiseSet('summer');
  const w = sunRiseSet('winter');
  assert.ok(s.dayLength > 13.5 && w.dayLength < 10.5);
  assert.ok(bodyHorizon('sun', 'summer', 12).altDeg > bodyHorizon('sun', 'winter', 12).altDeg);
  assert.equal(bodyHorizon('sun', 'summer', 12).azDeg.toFixed(0), '180');
});

test('every body rises in the east and sets in the west for an observer in Tehran', () => {
  const sun = bodyRaDec('sun', 'spring');
  for (const body of SKY_BODIES) {
    const rd = bodyRaDec(body.id, 'spring');
    const rs = riseSetForDec(rd.decDeg);
    assert.ok(rs.dayLength > 8 && rs.dayLength < 16, `${body.id} rises and sets`);
    const h0 = rs.dayLength / 2;
    const tRise = 12 + (rd.raH - sun.raH) - h0;
    const tSet = 12 + (rd.raH - sun.raH) + h0;
    const rise = bodyHorizon(body.id, 'spring', tRise);
    const set = bodyHorizon(body.id, 'spring', tSet);
    assert.ok(Math.abs(rise.altDeg) < 0.05, `${body.id} rises at horizon (${rise.altDeg})`);
    assert.ok(rise.azDeg > 55 && rise.azDeg < 125, `${body.id} rises in the east (az ${rise.azDeg})`);
    assert.ok(Math.abs(set.altDeg) < 0.05, `${body.id} sets at horizon (${set.altDeg})`);
    assert.ok(set.azDeg > 235 && set.azDeg < 305, `${body.id} sets in the west (az ${set.azDeg})`);
    if (body.id === 'moon') {
      // full moon is opposite the Sun: rises around sunset and sets around sunrise
      assert.ok(Math.abs(rise.azDeg - 90) < 0.1);
      assert.ok(Math.abs(set.azDeg - 270) < 0.1);
    }
  }
});

test('full moon is opposite the Sun and data banks are well-formed', () => {
  const sun = bodyRaDec('sun', 'spring');
  const moon = bodyRaDec('moon', 'spring');
  assert.ok(Math.abs(Math.sin((moon.decDeg - -sun.decDeg) * Math.PI / 180)) < 1e-9);
  assert.equal(SKY_PRESETS.length, 4);
  assert.ok(SKY_QUIZ.length >= 8);
  for (const q of SKY_QUIZ) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 20, q.id);
  }
  for (const b of SKY_BODIES) {
    assert.ok(b.facts.length >= 4 && b.fact.length > 40, b.id);
  }
  // helpers
  const eq = eclipticToEquatorial(0, 0);
  assert.ok(Math.abs(eq.raH) < 1e-9 && Math.abs(eq.decDeg) < 1e-9);
  assert.equal(riseSetForDec(0).dayLength.toFixed(2), '12.00');
  const v = altAzToVec(0, 90, 1);
  assert.ok(Math.abs(v[0] - 1) < 1e-9 && Math.abs(v[1]) < 1e-9 && Math.abs(v[2]) < 1e-9);
  assert.equal(azName(90), 'شرق');
  assert.equal(azName(180), 'جنوب');
});
