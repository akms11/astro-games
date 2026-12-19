import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ECLIPSE_FACTS,
  ECLIPSE_PRESETS,
  ECLIPSE_QUIZ,
  ECLIPSE_TYPES,
  MOON_APOGEE_KM,
  MOON_INCLINATION_DEG,
  MOON_MEAN_KM,
  MOON_PERIGEE_KM,
  MOON_RADIUS_KM,
  SAROS_DAYS,
  SUN_RADIUS_KM,
  angularDiameterDeg,
  eclipseGeometry,
  eclipseSeasonPhaseDeg,
  eclipseTypeInfo,
  lunarGeometry,
  moonDistanceKm,
  moonEclipticLatitudeDeg,
  nextEclipseSeasonDays,
  orbitDirection,
  solarGeometry,
  sunAngularDeg,
} from '../src/games/eclipse/eclipseData.js';

test('physical constants and apparent sizes match known values', () => {
  assert.equal(SUN_RADIUS_KM, 696340);
  assert.equal(MOON_RADIUS_KM, 1737.4);
  assert.equal(MOON_INCLINATION_DEG, 5.145);
  const sun = sunAngularDeg();
  assert.ok(sun > 0.53 && sun < 0.535, `sun diameter ${sun}`);
  const perigeeMoon = angularDiameterDeg(MOON_RADIUS_KM, MOON_PERIGEE_KM);
  const apogeeMoon = angularDiameterDeg(MOON_RADIUS_KM, MOON_APOGEE_KM);
  const meanMoon = angularDiameterDeg(MOON_RADIUS_KM, MOON_MEAN_KM);
  assert.ok(perigeeMoon > sun, 'perigee Moon appears larger than the Sun');
  assert.ok(apogeeMoon < sun, 'apogee Moon appears smaller than the Sun');
  assert.ok(perigeeMoon > 0.545 && apogeeMoon < 0.5 && meanMoon > 0.51 && meanMoon < 0.53);
  assert.equal(moonDistanceKm(0), MOON_PERIGEE_KM);
  assert.equal(moonDistanceKm(1), MOON_APOGEE_KM);
  assert.equal(moonDistanceKm(-3), MOON_PERIGEE_KM);
  assert.equal(moonDistanceKm(9), MOON_APOGEE_KM);
});

test('orbit geometry: nodes on the Sun line allow eclipses, perpendicular nodes do not', () => {
  assert.ok(Math.abs(moonEclipticLatitudeDeg(0, 0)) < 1e-9);
  const maxLat = moonEclipticLatitudeDeg(0, 90);
  assert.ok(Math.abs(Math.abs(maxLat) - MOON_INCLINATION_DEG) < 0.6, `lat ${maxLat}`);
  const central = solarGeometry({ nodeDeg: 0, distanceU: 0 });
  const miss = solarGeometry({ nodeDeg: 60, distanceU: 0.5 });
  assert.equal(central.type, 'total');
  assert.equal(miss.type, 'none');
  assert.ok(central.bKm < 1, 'central alignment has no lateral offset');
  // at 39.5° node angle the Moon clears the Earth–Sun axis by tens of thousands of km
  const far = orbitDirection(0, 39.5);
  assert.ok(Math.abs(far[1]) > 0.05);
});

test('every preset yields the advertised eclipse type (physics classification)', () => {
  for (const p of ECLIPSE_PRESETS) {
    const g = eclipseGeometry({ mode: p.mode, nodeDeg: p.nodeDeg, distanceU: p.distanceU });
    assert.equal(g.type, p.expect, `${p.id} -> ${g.type}`);
  }
  const types = new Set(ECLIPSE_PRESETS.map((p) => p.expect));
  for (const t of ['total', 'annular', 'hybrid', 'partial', 'penumbral', 'none']) {
    assert.ok(types.has(t), `preset coverage ${t}`);
  }
});

test('solar eclipse: total near perigee, annular near apogee, hybrid at the tip boundary', () => {
  const total = solarGeometry({ nodeDeg: 0, distanceU: 0.05 });
  assert.equal(total.type, 'total');
  assert.ok(total.sizeRatio > 1);
  assert.ok(total.rUmbraKm > 20, 'umbra reaches Earth beyond its center plane');
  assert.ok(total.umbraLengthKm > 360000 && total.umbraLengthKm < 385000);
  assert.ok(total.central && total.separationDeg === 0);

  const annular = solarGeometry({ nodeDeg: 0, distanceU: 0.9 });
  assert.equal(annular.type, 'annular');
  assert.ok(annular.sizeRatio < 1);
  assert.ok(annular.rUmbraKm < -60, 'antumbra reaches Earth');
  assert.ok(annular.central);

  const hybrid = solarGeometry({ nodeDeg: 0, distanceU: 0.31 });
  assert.equal(hybrid.type, 'hybrid');
  assert.ok(hybrid.rUmbraKm < 0 && hybrid.rUmbraSurfaceKm > 0);
  assert.ok(hybrid.sizeRatio < 1 && hybrid.sizeRatio > 0.98);

  const grazing = solarGeometry({ nodeDeg: 14.5, distanceU: 0.5 });
  assert.equal(grazing.type, 'partial');
  assert.ok(!grazing.central);
  assert.ok(grazing.separationDeg > 0.2 && grazing.separationDeg < 0.6);

  const backToTotal = solarGeometry({ nodeDeg: 0, distanceU: 0 });
  assert.equal(backToTotal.type, 'total');
});

test('lunar eclipse: umbra and penumbra radii and three eclipse classes', () => {
  const g = lunarGeometry({ nodeDeg: 0, distanceU: 0.5 });
  assert.equal(g.type, 'total');
  assert.ok(g.rUmbraKm > 4300 && g.rUmbraKm < 4900, `umbra ${g.rUmbraKm}`);
  assert.ok(g.rPenumbraKm > 7800 && g.rPenumbraKm < 8500, `penumbra ${g.rPenumbraKm}`);
  assert.ok(g.rPenumbraKm > g.rUmbraKm);
  assert.equal(g.type, eclipseGeometry({ mode: 'lunar', nodeDeg: 0, distanceU: 0.5 }).type);

  const partial = lunarGeometry({ nodeDeg: 8, distanceU: 0.5 });
  assert.equal(partial.type, 'partial');
  assert.ok(partial.bKm > g.rUmbraKm - MOON_RADIUS_KM && partial.bKm < g.rUmbraKm + MOON_RADIUS_KM);

  const penumbral = lunarGeometry({ nodeDeg: 14.5, distanceU: 0.5 });
  assert.equal(penumbral.type, 'penumbral');
  assert.ok(penumbral.bKm > g.rUmbraKm + MOON_RADIUS_KM && penumbral.bKm < g.rPenumbraKm + MOON_RADIUS_KM);

  const none = lunarGeometry({ nodeDeg: 30, distanceU: 0.5 });
  assert.equal(none.type, 'none');
});

test('eclipse season helpers and educational content are complete', () => {
  assert.ok(Math.abs(nextEclipseSeasonDays(0) - 173.31) < 1e-6);
  assert.ok(Math.abs(nextEclipseSeasonDays(173.31 * 1.25) - 173.31 * 0.75) < 1e-6);
  assert.ok(eclipseSeasonPhaseDeg(173.31 / 2) === 180);

  for (const mode of ['solar', 'lunar']) {
    for (const t of Object.keys(ECLIPSE_TYPES[mode])) {
      const info = eclipseTypeInfo(mode, t);
      assert.ok(info.fa && info.en && info.short.length > 20 && info.desc.length > 40, `${mode}.${t}`);
    }
  }
  assert.ok(ECLIPSE_FACTS.length >= 10);
  for (const f of ECLIPSE_FACTS) assert.ok(f.title && f.text.length > 80, f.id);
  assert.ok(ECLIPSE_FACTS.some((f) => f.text.includes('۵٫۱۴')));
  assert.ok(ECLIPSE_FACTS.some((f) => f.text.includes('۱۹۱۹')));
  assert.ok(ECLIPSE_FACTS.some((f) => f.text.includes('ساروس')));
  assert.equal(ECLIPSE_QUIZ.length, 7);
  for (const q of ECLIPSE_QUIZ) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4);
    assert.ok(q.explain.length > 30);
  }
  assert.ok(Math.abs(SAROS_DAYS - 6585.32) < 0.05);
});
