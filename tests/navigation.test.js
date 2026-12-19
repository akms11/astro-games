import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAV_QUESTIONS,
  NAV_CATEGORIES,
  NAV_SCENES,
  NAV_GUIDES,
  getNavScene,
} from '../src/games/navigation/navigationData.js';
import { SKY_CONSTELLATIONS } from '../src/games/skydome/skyDomeData.js';

const KNOWN_DIAGRAMS = new Set([
  'moon-right', 'moon-left', 'full-moon-rise', 'dipper-pointer', 'dipper-shape', 'star-trails',
  'little-dipper', 'cassiopeia', 'pleiades', 'orion', 'crux', 'venus-morning', 'triangle',
]);

test('navigation bank has at least 12 unique, well-formed questions', () => {
  assert.ok(NAV_QUESTIONS.length >= 12);
  const ids = new Set();
  for (const q of NAV_QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate ${q.id}`);
    ids.add(q.id);
    assert.ok(NAV_CATEGORIES[q.cat], `category ${q.cat}`);
    assert.ok(q.q.length > 10);
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options).size, 4, `${q.id} duplicate options`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(KNOWN_DIAGRAMS.has(q.diagram), `diagram ${q.diagram}`);
    assert.ok(q.explain.length > 30, `${q.id} explain`);
    assert.ok(q.hint.length > 10, `${q.id} hint`);
  }
});

test('direction facts follow the requested crescent rule and key pointers', () => {
  const byId = Object.fromEntries(NAV_QUESTIONS.map((q) => [q.id, q]));
  assert.equal(byId['moon-right'].options[byId['moon-right'].answer], 'مغرب');
  assert.equal(byId['moon-left'].options[byId['moon-left'].answer], 'مشرق');
  assert.equal(byId['dipper-pointer'].options[byId['dipper-pointer'].answer], '۵ برابر');
  assert.equal(byId['polaris-dir'].options[byId['polaris-dir'].answer], 'شمال');
  assert.equal(byId['cassiopeia-opposite'].answer, 0);
  assert.match(byId['cassiopeia-opposite'].options[0], /مقابل دب اکبر/);
  assert.equal(byId['pleiades-const'].options[byId['pleiades-const'].answer], 'ثور (گاو)');
  assert.equal(byId['orion-sirius'].options[byId['orion-sirius'].answer], 'شباهنگ (شعری یمانی)');
  assert.equal(byId['crux-south'].options[byId['crux-south'].answer], 'صلیب جنوبی');
  assert.equal(byId['venus-morning'].options[byId['venus-morning'].answer], 'شرق');
});

test('every question has a valid 3D sky scene and every label has an educational guide', () => {
  const constIds = new Set(SKY_CONSTELLATIONS.map((c) => c.id));
  for (const q of NAV_QUESTIONS) {
    assert.ok(NAV_SCENES[q.id], `scene for ${q.id}`);
    const sc = getNavScene(q.id);
    assert.ok(sc.time >= 0 && sc.time <= 24, `${q.id} time`);
    assert.ok(sc.fov >= 35 && sc.fov <= 100, `${q.id} fov`);
    for (const c of sc.constellations) assert.ok(constIds.has(c), `${q.id} constellation ${c}`);
    assert.ok(sc.labels.length > 0, `${q.id} labels`);
    for (const l of sc.labels) {
      assert.ok(NAV_GUIDES[l], `guide for ${q.id}/${l}`);
      assert.ok(NAV_GUIDES[l].fa && NAV_GUIDES[l].text.length > 30, `guide text ${l}`);
    }
  }
  assert.equal(NAV_SCENES['moon-right'].moonOffsetLon, 50);
  assert.equal(NAV_SCENES['moon-left'].moonOffsetLon, -50);
  assert.equal(NAV_SCENES['full-moon-rise'].moonOffsetLon, 180);
  assert.equal(NAV_SCENES['moon-first-quarter'].moonOffsetLon, 90);
  assert.equal(NAV_SCENES['crux-south'].lat, -25);
  assert.equal(NAV_SCENES['dipper-pointer'].pointer, 'dipper');
  assert.equal(NAV_SCENES['polaris-dir'].trails, true);
  assert.equal(NAV_SCENES['pleiades-const'].pleiades, true);
  assert.equal(NAV_SCENES['summer-triangle'].triangle, true);
  assert.equal(NAV_SCENES['cassiopeia-opposite'].pointer, 'opposite');
});
