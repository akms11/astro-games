import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEO_PLANETS,
  GEO_SCIENTISTS,
  STANCE_STYLES,
  epicyclePosition,
  epicycleState,
  tracePoints,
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
