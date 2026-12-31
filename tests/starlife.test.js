import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MASS_PRESETS,
  STAR_QUIZ,
  STAR_TRACKS,
  SUN_INFO,
  SUN_STAGE_ID,
  trackForMass,
} from '../src/games/starlife/starLifeData.js';

test('star mass selects the right evolutionary track', () => {
  assert.equal(trackForMass(0.02), 'planetary');
  assert.equal(trackForMass(0.2), 'low');
  assert.equal(trackForMass(0.49), 'low');
  assert.equal(trackForMass(0.5), 'solar');
  assert.equal(trackForMass(1), 'solar');
  assert.equal(trackForMass(8), 'solar');
  assert.equal(trackForMass(15), 'high');
  assert.equal(trackForMass(40), 'high');
  assert.ok(MASS_PRESETS.some((p) => p.mass === 1));
});

test('three tracks have complete stages ending in the right remnants', () => {
  assert.deepEqual(Object.keys(STAR_TRACKS), ['low', 'solar', 'high']);
  for (const track of Object.values(STAR_TRACKS)) {
    assert.ok(track.stages.length >= 5, `${track.id} stages`);
    const ids = new Set();
    for (const s of track.stages) {
      assert.ok(!ids.has(s.id), `${track.id}:${s.id}`);
      ids.add(s.id);
      assert.ok(s.fa && s.en && s.visual && s.duration && s.temp && s.size, `${track.id}:${s.id}`);
      assert.ok(s.desc.length > 40 && s.fact.length > 30, `${track.id}:${s.id}`);
    }
  }
  const solarIds = STAR_TRACKS.solar.stages.map((s) => s.id);
  assert.deepEqual(solarIds, ['nebula', 'protostar', 'main', 'red-giant', 'planetary-nebula', 'white-dwarf', 'black-dwarf']);
  const highIds = STAR_TRACKS.high.stages.map((s) => s.id);
  assert.ok(highIds.includes('supernova') && highIds.includes('neutron-star') && highIds.includes('black-hole'));
  assert.ok(highIds.indexOf('supernova') < highIds.indexOf('neutron-star'));
  assert.ok(!STAR_TRACKS.low.stages.some((s) => s.visual === 'supernova'));
});

test('the Sun is on the solar track main sequence stage with a consistent timer', () => {
  const solarMain = STAR_TRACKS.solar.stages.find((s) => s.id === SUN_STAGE_ID);
  assert.ok(solarMain && solarMain.sunHere === true);
  assert.ok(solarMain.fa.includes('رشتهٔ اصلی'));
  assert.ok(solarMain.fact.includes('خورشید'));
  assert.equal(SUN_INFO.mass, 1);
  assert.ok(SUN_INFO.ageGa > 4.5 && SUN_INFO.ageGa < 4.7);
  assert.ok(Math.abs(SUN_INFO.mainLifeGa - SUN_INFO.ageGa - SUN_INFO.remainingGa) < 0.01);
  assert.ok(SUN_INFO.summary.includes('رشتهٔ اصلی') && SUN_INFO.summary.includes('غول سرخ'));
  assert.equal(SUN_INFO.timeline.length, 4);
});

test('star quiz questions are well-formed', () => {
  assert.ok(STAR_QUIZ.length >= 8);
  for (const q of STAR_QUIZ) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 40, q.id);
  }
});

test('star life stages morph smoothly into each other instead of swapping instantly', () => {
  const scene = readFileSync(new URL('../src/games/starlife/starLifeScene.js', import.meta.url), 'utf8');
  for (const token of [
    'function buildStageGroup(stage, mass, trackId)',
    'function transitionSpec(fromKind, toKind)',
    'function startTransition(prev, next)',
    'function collectFade(group)',
    'function applyFade(list, k)',
    'function restoreFade(list)',
    'function disposeStageGroup(group)',
    'if (activeStage && activeStage.update) activeStage.update(tAcc, dt);',
    'if (outgoing && outgoing.update) outgoing.update(tAcc, dt);',
    'if (trans) {',
    'transFx.scale.set',
    'startTransition(prev, next);',
    "if (fromKind === 'nebula' && toKind === 'protostar')",
    "if (fromKind === 'protostar' && toKind === 'main')",
    "if (fromKind === 'main' && (toKind === 'giant' || toKind === 'supergiant'))",
    "if ((fromKind === 'giant' || fromKind === 'supergiant') && toKind === 'planetary')",
    "if (fromKind === 'supernova' && (toKind === 'neutron' || toKind === 'blackhole'))",
  ]) assert.ok(scene.includes(token), `starlife transition: ${token}`);
  assert.ok(!scene.includes('function buildStage(stage, mass, trackId) {'), 'old instant stage build removed');
});
