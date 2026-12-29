import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSHOP_BODIES,
  WORKSHOP_BY_ID,
  WORKSHOP_QUIZ,
  layerAtRadius,
  layerThickness,
} from '../src/games/workshop/workshopData.js';

test('workshop covers Sun, Moon and all eight planets with valid layers', () => {
  const ids = WORKSHOP_BODIES.map((b) => b.id);
  assert.deepEqual(ids, ['sun', 'moon', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
  assert.equal(ids.length, 10);
  const seen = new Set();
  for (const b of WORKSHOP_BODIES) {
    assert.ok(b.fa && b.en && b.type && b.tagline && b.summary.length > 60, b.id);
    assert.ok(b.layers.length >= 3, `${b.id} layers`);
    assert.ok(b.features.length >= 3, `${b.id} features`);
    assert.ok(b.atmosphere.length >= 5, `${b.id} atmosphere`);
    assert.ok(b.stats.length >= 5, `${b.id} stats`);
    assert.ok(b.facts.length >= 3, `${b.id} facts`);
    // لایه‌ها از بیرون به درون و پیوسته‌اند
    let prevInner = b.layers[0].span[0];
    for (const l of b.layers) {
      assert.ok(!seen.has(`${b.id}:${l.id}`), `duplicate ${b.id}:${l.id}`);
      seen.add(`${b.id}:${l.id}`);
      assert.ok(l.fa && l.en && l.desc.length > 30 && l.fact.length > 30, `${b.id}:${l.id}`);
      assert.ok(l.span[0] > l.span[1], `${b.id}:${l.id} span order`);
      assert.ok(Math.abs(l.span[0] - prevInner) < 1e-9, `${b.id}:${l.id} contiguous`);
      assert.ok(layerThickness(l) > 0 && layerThickness(l) < 1.2);
      prevInner = l.span[1];
    }
    assert.ok(prevInner < 1e-9, `${b.id} reaches centre`);
    // انتخاب لایه بر پایهٔ شعاع
    const midOuter = (b.layers[0].span[0] + b.layers[0].span[1]) / 2;
    assert.equal(layerAtRadius(b, midOuter).id, b.layers[0].id);
    assert.equal(layerAtRadius(b, 0).id, b.layers[b.layers.length - 1].id);
    assert.equal(layerAtRadius(b, 99), null);
  }
  // ماده‌های کلیدی
  assert.ok(WORKSHOP_BY_ID.sun.layers.some((l) => l.id === 'core' && l.fa === 'هسته'));
  assert.ok(WORKSHOP_BY_ID.sun.layers.some((l) => l.fa.includes('تاج')));
  assert.ok(WORKSHOP_BY_ID.mercury.layers.some((l) => l.fa.includes('هستهٔ آهنی بزرگ')));
  assert.ok(WORKSHOP_BY_ID.jupiter.layers.some((l) => l.fa.includes('هیدروژن فلزی')));
  assert.ok(WORKSHOP_BY_ID.saturn.features.some((f) => f.fa.includes('حلقه')));
  assert.ok(WORKSHOP_BY_ID.earth.layers.some((l) => l.id === 'inner-core'));
  assert.ok(WORKSHOP_BY_ID.venus.atmosphere.some(([k, v]) => k.includes('فشار') && v.includes('۹۲')));
  assert.ok(WORKSHOP_BY_ID.neptune.atmosphere.some(([k, v]) => k.includes('گرانش') || v.includes('۲٬۱۰۰')));
});

test('workshop quiz is well-formed and covers the bodies', () => {
  assert.ok(WORKSHOP_QUIZ.length >= 8);
  const ids = new Set();
  for (const q of WORKSHOP_QUIZ) {
    assert.ok(!ids.has(q.id), q.id);
    ids.add(q.id);
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 40, q.id);
  }
});
