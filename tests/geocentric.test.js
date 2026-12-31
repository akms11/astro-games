import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEO_PLANETS,
  GEO_SCIENTISTS,
  STANCE_STYLES,
  epicyclePosition,
  epicycleState,
  tracePoints,
  orbitVisible,
  GEO_SUN,
  GEO_BODIES,
  GEO_BODY_BY_ID,
} from '../src/games/geocentric/geocentricData.js';

test('five classical planets have closed full-cycle loops and retrograde phases', () => {
  assert.deepEqual(GEO_PLANETS.map((p) => p.id), ['mercury', 'venus', 'mars', 'jupiter', 'saturn']);
  for (const p of GEO_PLANETS) {
    const a = epicyclePosition(p, 0);
    const b = epicyclePosition(p, Math.PI * 2);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9, `${p.id} closed curve`);
    assert.ok(p.k * p.epicycleR > p.deferentR, `${p.id} loops condition`);
    let retro = 0;
    for (let i = 0; i < 360; i++) {
      if (epicycleState(p, (i / 360) * Math.PI * 2).retrograde) retro++;
    }
    assert.ok(retro > 0 && retro < 360, `${p.id} retrograde fraction ${retro}`);
    assert.equal(tracePoints(p, 120).length, 121);
    assert.ok(p.facts.length >= 3 && p.summary.length > 20);
    assert.ok(p.realPeriod && p.synodic && p.periodFa);
  }
});

test('scientists cover geocentric, heliocentric and mixed stances', () => {
  assert.ok(GEO_SCIENTISTS.length >= 10);
  const keys = new Set(GEO_SCIENTISTS.map((s) => s.stanceKey));
  assert.ok(keys.has('geo') && keys.has('helio') && keys.has('mixed'));
  for (const k of keys) assert.ok(STANCE_STYLES[k]);
  const names = GEO_SCIENTISTS.map((s) => s.fa).join(' | ');
  for (const must of ['بطلمیوس', 'ارسطو', 'آریستارخوس', 'طوسی', 'ابن شاطر', 'کوپرنیک', 'کپلر', 'گالیله', 'نیوتن']) {
    assert.ok(names.includes(must), must);
  }
  const ids = new Set(GEO_SCIENTISTS.map((s) => s.id));
  assert.equal(ids.size, GEO_SCIENTISTS.length);
});

test('axial rotations cover all eight planets with real periods and directions', async () => {
  const m = await import('../src/games/geocentric/geocentricData.js');
  const { AXIAL_ROTATIONS, ROTATION_BY_ID, relativeRotationSpeed, rotationDirection, rotationDirectionFa, rotationRateDegPerHour, rotationDisplayRadius } = m;
  assert.equal(AXIAL_ROTATIONS.length, 8);
  assert.deepEqual(AXIAL_ROTATIONS.map((p) => p.id), ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
  const earth = ROTATION_BY_ID.earth;
  assert.ok(Math.abs(earth.rotationHours - 23.9345) < 0.01);
  assert.ok(Math.abs(relativeRotationSpeed(earth) - 1) < 1e-9);
  assert.ok(Math.abs(ROTATION_BY_ID.venus.rotationHours + 5832.5) < 0.1);
  assert.ok(Math.abs(ROTATION_BY_ID.uranus.rotationHours + 17.24) < 0.05);
  assert.equal(rotationDirection(ROTATION_BY_ID.venus), 'retrograde');
  assert.equal(rotationDirection(ROTATION_BY_ID.uranus), 'retrograde');
  assert.equal(rotationDirection(ROTATION_BY_ID.jupiter), 'prograde');
  assert.ok(rotationDirectionFa(ROTATION_BY_ID.venus).includes('رجعی'));
  assert.ok(relativeRotationSpeed(ROTATION_BY_ID.jupiter) > 2.3, 'Jupiter spins fastest');
  assert.ok(relativeRotationSpeed(ROTATION_BY_ID.mercury) < 0.02, 'Mercury spins slowest');
  assert.ok(Math.abs(rotationRateDegPerHour(earth) - 15.041) < 0.02);
  for (const p of AXIAL_ROTATIONS) {
    assert.ok(p.periodFa && p.fact.length > 60 && p.tiltDeg >= 0 && p.tiltDeg <= 180, p.id);
    assert.ok(rotationDisplayRadius(p) > 0.2, p.id);
  }
  assert.ok(ROTATION_BY_ID.venus.tiltDeg > 170, 'Venus flipped');
  assert.ok(ROTATION_BY_ID.uranus.tiltDeg > 90, 'Uranus sideways');
});

test('orbit visibility supports all orbits together and a single planet orbit', () => {
  const ids = GEO_PLANETS.map((p) => p.id);
  for (const id of ids) assert.equal(orbitVisible('all', id), true);
  assert.equal(orbitVisible('mars', 'mars'), true);
  for (const id of ids) if (id !== 'mars') assert.equal(orbitVisible('mars', id), false);
});


test('Sun has a simple orbit around Earth in data, no epicycle, and its orbit line is never shown', () => {
  assert.equal(GEO_SUN.id, 'sun');
  assert.equal(GEO_SUN.isSun, true);
  assert.equal(GEO_SUN.epicycleR, 0);
  assert.equal(GEO_SUN.k, 0);
  assert.equal(GEO_SUN.loops, 0);
  assert.ok(GEO_SUN.deferentR > 1.55 && GEO_SUN.deferentR < 1.9, 'between Venus and Mars');
  assert.ok(GEO_SUN.facts.length >= 3 && GEO_SUN.summary.length > 30);
  // مدار خورشید یک دایرهٔ بستهٔ ساده است و هیچ رجعتی ندارد
  const a = epicyclePosition(GEO_SUN, 0);
  const b = epicyclePosition(GEO_SUN, Math.PI * 2);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9);
  for (let i = 0; i < 72; i++) {
    assert.equal(epicycleState(GEO_SUN, (i / 72) * Math.PI * 2).retrograde, false);
  }
  // شش جسم در نمای زمین‌مرکزی: پنج سیاره + خورشید
  assert.deepEqual(GEO_BODIES.map((p) => p.id), ['mercury', 'venus', 'sun', 'mars', 'jupiter', 'saturn']);
  assert.equal(GEO_BODY_BY_ID.sun, GEO_SUN);
  // مدار خورشید در هیچ حالتی رسم نمی‌شود (خورشید فقط به‌عنوان جسم مرکزی دیده می‌شود)
  assert.equal(orbitVisible('all', 'sun'), false);
  assert.equal(orbitVisible('sun', 'sun'), false);
  assert.equal(orbitVisible('sun', 'mars'), false);
  assert.equal(orbitVisible('mars', 'sun'), false);
  assert.equal(orbitVisible('all', 'mercury'), true);
});
