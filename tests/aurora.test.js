import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITY_BY_ID,
  ACTIVITY_LEVELS,
  AURORA_COLORS,
  AURORA_FACTS,
  AURORA_INFO,
  AURORA_QUIZ,
  JOURNEY_STEPS,
  STEP_BY_ID,
} from '../src/games/aurora/auroraData.js';

test('journey steps cover sunspots to aurora with complete scientific content', () => {
  assert.deepEqual(JOURNEY_STEPS.map((s) => s.id), ['sunspots', 'flare', 'solarwind', 'magnetosphere', 'vanallen', 'aurora']);
  for (const s of JOURNEY_STEPS) {
    assert.ok(STEP_BY_ID[s.id] === s);
    assert.ok(s.fa && s.en && s.short && s.desc.length > 80, s.id);
    assert.ok(s.facts.length >= 2, s.id);
    assert.ok(s.facts.every((f) => f.length > 30), s.id);
  }
  assert.ok(STEP_BY_ID.vanallen.desc.includes('وان‌آلن'));
  assert.ok(STEP_BY_ID.vanallen.desc.includes('۱۹۵۸') === false || STEP_BY_ID.vanallen.facts.join(' ').includes('۱۹۵۸'));
  assert.ok(STEP_BY_ID.aurora.desc.includes('۵۵۷٫۷') && STEP_BY_ID.aurora.desc.includes('۶۳۰'));
  assert.ok(STEP_BY_ID.magnetosphere.desc.includes('مگنتوسفر'));
  assert.ok(STEP_BY_ID.solarwind.desc.includes('باد خورشیدی'));
});

test('activity levels, aurora colors and info tables are valid', () => {
  assert.deepEqual(ACTIVITY_LEVELS.map((a) => a.id), ['calm', 'active', 'storm']);
  for (const a of ACTIVITY_LEVELS) {
    assert.ok(ACTIVITY_BY_ID[a.id] === a);
    assert.ok(a.windKmS >= 300 && a.windKmS <= 900, a.id);
    assert.ok(a.auroraStrength > 0 && a.auroraStrength <= 1, a.id);
    assert.ok(a.desc.length > 30);
  }
  assert.ok(ACTIVITY_BY_ID.calm.windKmS < ACTIVITY_BY_ID.active.windKmS);
  assert.ok(ACTIVITY_BY_ID.active.windKmS < ACTIVITY_BY_ID.storm.windKmS);
  assert.ok(ACTIVITY_BY_ID.storm.cme === true && ACTIVITY_BY_ID.storm.auroraStrength === 1);
  assert.ok(AURORA_COLORS.length >= 3);
  assert.ok(AURORA_COLORS.some((c) => c.fa === 'سبز' && c.cause.includes('اکسیژن')));
  assert.ok(AURORA_COLORS.some((c) => c.fa === 'سرخ' && c.cause.includes('۲۰۰')));
  assert.ok(AURORA_INFO.length >= 10);
  assert.ok(AURORA_INFO.some(([k, v]) => k.includes('وان‌آلن') && v.includes('کیلومتر')));
  assert.ok(AURORA_INFO.some(([k, v]) => k.includes('ژئومغناطیسی') && v.includes('Kp') && v.includes('۵')));
  assert.ok(AURORA_FACTS.length >= 4);
});

test('aurora quiz questions are well-formed', () => {
  assert.ok(AURORA_QUIZ.length >= 8);
  for (const q of AURORA_QUIZ) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 40, q.id);
  }
});
