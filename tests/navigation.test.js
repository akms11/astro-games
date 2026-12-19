import test from 'node:test';
import assert from 'node:assert/strict';
import { NAV_QUESTIONS, NAV_CATEGORIES } from '../src/games/navigation/navigationData.js';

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
