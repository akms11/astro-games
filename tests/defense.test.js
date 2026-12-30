import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ALL_LEVELS,
  LEVELS,
  CHALLENGE_LEVEL,
  REFERENCE_SOLUTIONS,
  BODY_TYPES,
  IMPACTORS,
  TRACTOR,
  POINT_DEFENSE,
  UPGRADES,
  UPGRADE_ORDER,
  FRACTURE,
  SCORING,
  EARTH_MAX_HP,
  LEVER_FACTOR,
  DAYS_PER_SEC,
  R_EARTH_M,
  PD_MAX_DIAMETER,
  BURNUP_DIAMETER,
  SIGMA_MIN,
  SIGMA_EXP,
  SIM_STEP,
  MIN_IMPACT_MARGIN,
  getLevel,
} from '../src/games/defense/defenseConfig.js';
import {
  bodyMass,
  dangerRadius,
  impactorDeltaV,
  impactorDeflectionAt,
  tractorRate,
  tractorDeflectionAt,
  upgradeValue,
  pdStats,
  sigmaAt,
  errorAt,
  nominalFor,
  circleOverlapArea,
  impactProbability,
  impactDamage,
  impactEnergyMt,
  monthsText,
  threatDisplayName,
  rText,
  pctText,
  dvText,
  formatEnergy,
  getToolsPreview,
  buildSnapshot,
  failureSummary,
  logText,
  DEFENSE_FACTS,
  DEFENSE_QUIZ,
  lineupOf,
  REASON_FA,
  wavePreview,
} from '../src/games/defense/defenseData.js';
import {
  createSim,
  startWave,
  launchImpactor,
  launchTractor,
  buyUpgrade,
  stepSim,
  drainEvents,
  findPrimary,
} from '../src/games/defense/defenseSim.js';
import {
  getDefenseProgress,
  isDefenseLevelUnlocked,
  saveDefenseResult,
  getBest,
  getAllBest,
} from '../src/utils/storage.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/* ------------------------------------------------------------------ */
/* ابزارهای آزمون                                                      */
/* ------------------------------------------------------------------ */

function runWave(state, waveActions = [], { maxSeconds = 140 } = {}) {
  const errors = [];
  for (const a of waveActions) {
    if (a.tool === 'buy') {
      const r = buyUpgrade(state, a.id);
      if (!r.ok) errors.push(`buy ${a.id}: ${r.reason}`);
    }
  }
  const r = startWave(state);
  if (!r.ok) {
    errors.push(`startWave: ${r.reason}`);
    return { errors, waveTime: 0 };
  }
  const list = waveActions.filter((a) => a.tool !== 'buy').sort((a, b) => a.at - b.at);
  let idx = 0;
  let waveTime = 0;
  let steps = 0;
  const maxSteps = Math.ceil(maxSeconds / SIM_STEP);
  while (state.phase === 'active' && steps < maxSteps) {
    while (idx < list.length && waveTime + 1e-9 >= list[idx].at) {
      const a = list[idx++];
      const res = a.tool === 'tractor' ? launchTractor(state, a.ti) : launchImpactor(state, a.tool, a.ti);
      if (!res.ok) errors.push(`w${state.waveIndex} ${a.tool} ti${a.ti} at ${a.at}: ${res.reason}`);
    }
    stepSim(state, SIM_STEP);
    waveTime += SIM_STEP;
    steps += 1;
  }
  if (state.phase === 'active') errors.push('wave timeout');
  drainEvents(state);
  return { errors, waveTime };
}

function runLevel(levelDef, actions = []) {
  const state = createSim(levelDef);
  const errors = [];
  const waves = levelDef.waves.length;
  for (let w = 0; w < waves; w += 1) {
    const acts = actions.filter((a) => a.wave === w);
    const res = runWave(state, acts);
    errors.push(...res.errors);
    if (state.phase === 'won' || state.phase === 'lost') break;
    if (state.phase !== 'briefing') {
      errors.push(`unexpected phase ${state.phase} after wave ${w}`);
      break;
    }
  }
  return { state, errors };
}

function stepUntil(state, predicate, maxSteps = 60 * 140) {
  let n = 0;
  while (state.phase === 'active' && !predicate(state) && n < maxSteps) {
    stepSim(state, SIM_STEP);
    n += 1;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/* فیزیک و عدم قطعیت                                                   */
/* ------------------------------------------------------------------ */

test('physics: lever factor, body mass, danger radius and impactor delta-v follow the documented formulas', () => {
  // Δb (R⊕) = Δv (cm/s) × LEVER_FACTOR × T ; 1 cm/s over 30 s ≈ 0.122 R⊕
  const expectedLever = (0.01 * DAYS_PER_SEC * 86400) / R_EARTH_M;
  assert.ok(Math.abs(LEVER_FACTOR - expectedLever) < 1e-12);
  assert.ok(Math.abs(impactorDeflectionAt(1, 30) - 0.122) < 0.001);
  assert.ok(impactorDeflectionAt(10, 30) > impactorDeflectionAt(10, 10) * 2.9, 'earlier gives proportionally more deflection');
  assert.equal(impactorDeflectionAt(10, 0), 0);
  assert.equal(impactorDeflectionAt(10, -5), 0);

  const m40 = bodyMass('stony', 40);
  assert.ok(Math.abs(m40 - 8.71e7) / 8.71e7 < 0.01, '40 m stony mass ≈ 8.7e7 kg');
  assert.ok(bodyMass('metal', 80) > bodyMass('stony', 80) * 1.8);
  assert.ok(bodyMass('icy', 80) < bodyMass('stony', 80) * 0.4);

  const danger = dangerRadius(40);
  assert.ok(danger > 1.05 && danger < 1.06, '40 m danger radius ~1.05 R⊕');
  assert.ok(dangerRadius(140) > dangerRadius(40));

  const dLight = impactorDeltaV('stony', m40, 'light');
  const dHeavy = impactorDeltaV('stony', m40, 'heavy');
  assert.ok(Math.abs(dLight - 11.018) < 0.05, `light Δv on 40 m stony ≈ 11 cm/s (got ${dLight})`);
  assert.ok(Math.abs(dHeavy / dLight - 5) < 1e-9, 'heavy carries 5× light momentum');
  assert.ok(impactorDeltaV('stony', m40, 'light', 1.35) > dLight, 'payload upgrade scales Δv');
  assert.ok(impactorDeltaV('rubble', m40, 'light') > impactorDeltaV('stony', m40, 'light') * 2, 'rubble β=3.6 boosts Δv');
  assert.ok(impactorDeltaV('metal', m40, 'heavy') < dHeavy, 'metal needs more momentum');

  // tractor: half × lever × rate × D², independent of the asteroid type/mass
  const rate = tractorRate(1);
  assert.ok(Math.abs(rate - TRACTOR.rate) < 1e-12);
  assert.ok(tractorRate(3) > tractorRate(2) && tractorRate(2) > tractorRate(1));
  const dd = tractorDeflectionAt(36, rate);
  assert.ok(Math.abs(dd - 0.5 * LEVER_FACTOR * rate * 36 * 36) < 1e-12);
  assert.ok(dd > 1.5 && dd < 1.65, `36 s of towing gives ~1.58 R⊕ (got ${dd})`);
  assert.equal(tractorDeflectionAt(-3, rate), 0);
});

test('uncertainty: sigma and nominal error shrink over time; corridor overlap computes impact probability', () => {
  const s0 = 0.4;
  assert.ok(Math.abs(sigmaAt(s0, 40, 40) - s0) < 1e-9);
  assert.ok(Math.abs(sigmaAt(s0, 40, 20) - (SIGMA_MIN + (s0 - SIGMA_MIN) * 0.5 ** SIGMA_EXP)) < 1e-9);
  assert.ok(Math.abs(sigmaAt(s0, 40, 0) - SIGMA_MIN) < 1e-9);
  assert.ok(sigmaAt(s0, 40, 20) > sigmaAt(s0, 40, 10), 'corridor keeps narrowing');

  assert.ok(Math.abs(errorAt(0.2, 40, 40) - 0.2) < 1e-9);
  assert.ok(Math.abs(errorAt(0.2, 40, 0)) < 1e-9);
  assert.ok(nominalFor(0.5, -0.2, 40, 40) < 0.5, 'negative error shows nominal closer to Earth than truth');
  assert.ok(nominalFor(0.5, 0.2, 40, 40) > 0.5);

  // circle overlap: disjoint, contained, and the symmetric lens case
  assert.equal(circleOverlapArea(1, 1, 3), 0);
  assert.ok(Math.abs(circleOverlapArea(0.5, 2, 0.2) - Math.PI * 0.25) < 1e-9, 'small circle inside big one');
  const lens = circleOverlapArea(1, 1, 1);
  assert.ok(Math.abs(lens - (2 * Math.PI / 3 - Math.sqrt(3) / 2)) < 1e-6, 'symmetric lens area');

  const danger = 1.056;
  assert.equal(impactProbability(2, 0.3, danger), 0, 'whole corridor outside danger = 0%');
  assert.ok(impactProbability(danger - 0.01, 0.3, danger) > 0.49, 'marker inside danger with corridor mostly inside');
  assert.ok(Math.abs(impactProbability(0, 0.3, danger) - 1) < 1e-9, 'central impact = 100%');
  assert.ok(impactProbability(1.0, 0.4, danger) > impactProbability(1.3, 0.4, danger), 'farther nominal = lower probability');
  assert.equal(impactProbability(0.5, 0, danger), 1);
  assert.equal(impactProbability(1.5, 0, danger), 0);

  // damage & energy
  assert.equal(impactDamage(40), 24);
  assert.equal(impactDamage(50), 100);
  assert.equal(impactDamage(140), 100);
  assert.equal(impactDamage(20), 12);
  assert.ok(impactEnergyMt('stony', 40) > 1.5 && impactEnergyMt('stony', 40) < 3.5, '40 m stony ≈ 2.3 Mt');
  assert.ok(impactEnergyMt('metal', 140) > impactEnergyMt('stony', 120));
});

test('formatting helpers produce Persian scientific text', () => {
  assert.equal(threatDisplayName({ type: 'stony', diameter: 40 }), 'سیارک سنگی ۴۰ متری');
  assert.equal(threatDisplayName({ type: 'rubble', diameter: 80 }), 'تودهٔ سنگی سست ۸۰ متری');
  assert.equal(threatDisplayName({ type: 'icy', diameter: 90, kind: 'fragment' }), 'پاره‌سنگ ۹۰ متری');
  assert.equal(monthsText(40), '۴۰ ماه');
  assert.equal(monthsText(0), 'لحظهٔ عبور');
  assert.equal(pctText(0.684), '۶۸٪');
  assert.ok(rText(1.234, 2).includes('۱٫۲۳'));
  assert.ok(dvText(11.018).includes('cm/s'));
  assert.ok(formatEnergy(2.34).includes('مگاتن'));
  assert.ok(REASON_FA.never_acted === undefined);
  assert.ok(REASON_FA.late && REASON_FA.cooldown && REASON_FA.budget && REASON_FA.locked);
});

/* ------------------------------------------------------------------ */
/* پیکربندی و محتوا                                                    */
/* ------------------------------------------------------------------ */

test('config: five levels plus a challenge, valid waves/threats/tools/upgrades and reference solutions', () => {
  assert.equal(LEVELS.length, 5);
  assert.equal(CHALLENGE_LEVEL.id, 'challenge');
  assert.equal(ALL_LEVELS.length, 6);
  assert.deepEqual(LEVELS.map((l) => l.id), ['L1', 'L2', 'L3', 'L4', 'L5']);
  assert.equal(new Set(ALL_LEVELS.map((l) => l.id)).size, 6);

  for (const lv of ALL_LEVELS) {
    assert.ok(lv.name && lv.idea && lv.intro && lv.en, `${lv.id} copy`);
    assert.ok(Number.isFinite(lv.budget) && lv.budget >= 500, `${lv.id} budget`);
    assert.ok(lv.waves.length >= 3 && lv.waves.length <= 4, `${lv.id} wave count`);
    assert.ok(lv.tools.includes('light'), `${lv.id} has light impactor`);
    assert.ok(REFERENCE_SOLUTIONS[lv.id]?.length, `${lv.id} has a reference solution`);
    let waveThreats = 0;
    for (const w of lv.waves) {
      assert.ok(w.threats.length >= 1 && w.threats.length <= 2, `${lv.id} wave size`);
      for (const t of w.threats) {
        waveThreats += 1;
        assert.ok(BODY_TYPES[t.type], `${lv.id} type ${t.type}`);
        assert.ok(t.diameter >= 35 && t.diameter <= 200, `${lv.id} diameter ${t.diameter}`);
        assert.ok(t.lead >= 26 && t.lead <= 60, `${lv.id} lead ${t.lead}`);
        assert.ok(t.sigma >= 0.2 && t.sigma <= 0.6, `${lv.id} sigma ${t.sigma}`);
        assert.ok(t.b >= 0.15 && t.b <= 0.7, `${lv.id} b ${t.b}`);
        assert.ok(Math.abs(t.err) <= 0.6, `${lv.id} err ${t.err}`);
        // با خطای اولیه، نشانگر اسمی هرگز منفی نشود
        const sigmaEff = t.sigma;
        assert.ok(t.b + t.err * sigmaEff > 0, `${lv.id} nominal stays positive`);
        // پیش از رسیدن، حداقل یک ابزار در دسترس یا قابل باز شدن باشد
        assert.ok(t.lead > Math.min(IMPACTORS.light.travel, TRACTOR.travel) + MIN_IMPACT_MARGIN + 5, `${lv.id} lead leaves room to act`);
      }
      for (const tool of w.unlockTools || []) {
        assert.ok(lv.tools.includes(tool), `${lv.id} unlocks a tool it owns (${tool})`);
      }
    }
    assert.ok(waveThreats <= 5, `${lv.id} not overloaded`);
    for (const u of lv.upgrades || []) assert.ok(UPGRADES[u], `${lv.id} upgrade ${u}`);
  }

  // L1 unlocks the heavy impactor at wave 3 and has no shop
  const l1 = getLevel('L1');
  assert.deepEqual(l1.upgrades, []);
  assert.equal(l1.waves[2].unlockTools[0], 'heavy');
  assert.ok(l1.lockedTools.includes('heavy'));
  assert.equal(l1.pd, false);
  assert.ok(LEVELS[1].upgrades.includes('payload') && LEVELS[1].upgrades.includes('pd'));
  assert.ok(!LEVELS[1].tools.includes('tractor'));
  assert.ok(LEVELS[2].tools.includes('tractor') && LEVELS[2].upgrades.includes('tractor'));
  assert.ok(LEVELS[3].upgrades.includes('tracking'));
  assert.ok(LEVELS[4].upgrades.length === 4);

  for (const id of UPGRADE_ORDER) {
    const u = UPGRADES[id];
    assert.equal(u.tiers.length, 3);
    assert.equal(u.tiers[0].cost, 0);
    assert.ok(u.tiers[1].cost > 0 && u.tiers[2].cost > u.tiers[1].cost, `${id} costs grow`);
  }
  assert.ok(pdStats(3).charges > pdStats(2).charges && pdStats(2).charges > pdStats(1).charges);
  assert.ok(pdStats(3).recharge < pdStats(2).recharge);
  assert.ok(upgradeValue('payload', 3, 'mult') > upgradeValue('payload', 2, 'mult'));
  assert.ok(upgradeValue('tracking', 3, 'mult') < upgradeValue('tracking', 2, 'mult'));
  assert.equal((FRACTURE.shapes.n3.mainMass + FRACTURE.shapes.n3.fragMass.reduce((a, b) => a + b, 0)).toFixed(2), '1.00');
  assert.equal((FRACTURE.shapes.n4.mainMass + FRACTURE.shapes.n4.fragMass.reduce((a, b) => a + b, 0)).toFixed(2), '1.00');
  assert.equal(FRACTURE.fragDeflectShares.length, 4);
  assert.equal(FRACTURE.fragScatter.length, 4);
  assert.ok(SCORING.safePrimary > 0 && SCORING.fracturePenalty > 0);
  assert.ok(POINT_DEFENSE.flightTime < POINT_DEFENSE.terminalT);
  assert.ok(PD_MAX_DIAMETER > BURNUP_DIAMETER);

  // science content and quiz
  assert.ok(DEFENSE_FACTS.length >= 7);
  const factsText = DEFENSE_FACTS.map((f) => `${f.title} ${f.text}`).join(' ');
  for (const kw of ['DART', 'دیمورفوس', 'تراکتور گرانشی', 'دفاع نقطه‌ای', 'Δb']) assert.ok(factsText.includes(kw), `facts mention ${kw}`);
  assert.ok(DEFENSE_QUIZ.length >= 3);
  for (const q of DEFENSE_QUIZ) {
    assert.ok(q.q && q.explain && Array.isArray(q.options) && q.options.length >= 2);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
  }
  const line = lineupOf(getLevel('L4'));
  assert.equal(line.length, 3);
  assert.equal(line[1].threats.length, 2);
  assert.ok(wavePreview(getLevel('L4').waves[2], { tracking: 2 })[0].sigma < getLevel('L4').waves[2].threats[0].sigma);
});

/* ------------------------------------------------------------------ */
/* شبیه‌سازی: راه‌حل مرجع و شکست‌ها                                     */
/* ------------------------------------------------------------------ */

test('reference solutions clear all six levels with 3 stars, no impacts/fractures and within budget', () => {
  for (const lv of ALL_LEVELS) {
    const { state, errors } = runLevel(lv, REFERENCE_SOLUTIONS[lv.id]);
    assert.deepEqual(errors, [], `${lv.id} action errors`);
    assert.equal(state.phase, 'won', `${lv.id} won`);
    const r = state.result;
    assert.ok(r, `${lv.id} result`);
    assert.equal(r.stars, 3, `${lv.id} 3 stars`);
    assert.equal(r.health, EARTH_MAX_HP, `${lv.id} health intact`);
    assert.equal(r.fractures, 0, `${lv.id} no fractures`);
    assert.equal(r.impacts, 0, `${lv.id} no impacts`);
    assert.equal(r.safePrimaries, lv.waves.reduce((n, w) => n + w.threats.length, 0), `${lv.id} all primaries safe`);
    assert.ok(state.budget >= 0, `${lv.id} budget never negative`);
    assert.ok(r.score >= 3000, `${lv.id} score`);
    assert.ok(r.log.some((e) => e.kind === 'miss'), `${lv.id} has a flyby in the log`);
  }
});

test('doing nothing loses every level with a reason-specific failure report', () => {
  for (const lv of ALL_LEVELS) {
    const { state } = runLevel(lv, []);
    assert.equal(state.phase, 'lost', `${lv.id} lost without action`);
    assert.equal(state.health, 0, `${lv.id} health zero`);
    assert.equal(state.result.stars, 0);
    const impacts = state.result.log.filter((e) => e.kind === 'impact');
    assert.ok(impacts.length >= 1, `${lv.id} records impacts`);
    assert.ok(impacts.some((e) => e.reason === 'never_acted'), `${lv.id} reason never_acted`);
    const rep = failureSummary(state.result);
    assert.ok(rep.reasons.length >= 1 && rep.tips.length >= 1);
  }
  // L1: two 40 m impacts cost 24 each and the 70 m costs 100 → lost at wave 3
  const l1 = runLevel(getLevel('L1'), []);
  assert.equal(l1.state.waveIndex, 2);
  assert.deepEqual(l1.state.log.filter((e) => e.kind === 'impact').map((e) => e.damage), [24, 24, 100]);
});

test('late launches fail: hitting near the encounter gives too little deflection (reason too_late)', () => {
  // L1 wave 1 (40 m stony): light impactor 29 s late still impacts with 24 damage
  const state = createSim(getLevel('L1'));
  startWave(state);
  stepUntil(state, (s) => s.bodies[0].T <= 11 + SIM_STEP, 60 * 60);
  const res = launchImpactor(state, 'light', 0);
  assert.equal(res.ok, true);
  stepUntil(state, (s) => s.phase !== 'active');
  drainEvents(state);
  assert.equal(state.health, 76);
  const impact = state.log.find((e) => e.kind === 'impact');
  assert.ok(impact, 'impact recorded');
  assert.equal(impact.reason, 'too_late');
  assert.equal(impact.primary, true);
  const rep = failureSummary({ log: state.log });
  assert.ok(rep.tips.some((t) => t.includes('زودهنگام')));
  assert.ok(logText(impact).includes('خسارت'));

  // L3 wave 2 (metal 120 m): tractor launched 17 s after detection lacks towing time → impact
  const st3 = createSim(getLevel('L3'));
  const w0 = runWave(st3, REFERENCE_SOLUTIONS.L3.filter((a) => a.wave === 0));
  assert.deepEqual(w0.errors, []);
  assert.equal(st3.phase, 'briefing');
  assert.equal(startWave(st3).ok, true);
  stepUntil(st3, (s) => s.bodies[0].T <= 25 + SIM_STEP, 60 * 60);
  const tr = launchTractor(st3, 0);
  assert.equal(tr.ok, true);
  stepUntil(st3, (s) => s.phase !== 'active');
  assert.equal(st3.health, 0, '120 m metal impact is catastrophic');
  const log3 = st3.log.find((e) => e.kind === 'impact');
  assert.equal(log3.reason, 'too_late');
});

test('launch timing, cooldowns, budget and one-tractor-per-threat are enforced by the sim and previews', () => {
  const state = createSim(getLevel('L1'));
  // briefing phase: everything inactive
  let pv = getToolsPreview(state, null);
  assert.equal(pv.find((p) => p.tool === 'light').reason, 'inactive');
  assert.equal(launchImpactor(state, 'light', 0).ok, false);
  drawUpgradePhaseCheck(state);

  startWave(state);
  const body = findPrimary(state, 0);
  pv = getToolsPreview(state, body);
  const light = pv.find((p) => p.tool === 'light');
  const heavy = pv.find((p) => p.tool === 'heavy');
  const tractor = pv.find((p) => p.tool === 'tractor');
  assert.equal(light.ok, true);
  assert.ok(light.db > 1.4 && light.db < 1.9, `light preview ≈ 1.6 R⊕ (got ${light.db})`);
  assert.equal(light.fractureRisk, false, '40 m stony does not fracture from a light hit');
  assert.equal(light.clears, true);
  assert.equal(heavy.reason, 'locked', 'heavy unlocks at wave 3 in L1');
  assert.equal(tractor.reason, 'unavailable');
  assert.equal(heavy.inLevel, true);

  // launch light: budget drops, cooldown starts, preview switches to cooldown
  const r = launchImpactor(state, 'light', 0);
  assert.equal(r.ok, true);
  assert.equal(state.budget, 560 - IMPACTORS.light.cost);
  pv = getToolsPreview(state, findPrimary(state, 0));
  assert.equal(pv.find((p) => p.tool === 'light').reason, 'cooldown');
  assert.equal(launchImpactor(state, 'light', 0).reason, 'cooldown');
  // step until impact: +1.6 R⊕ deflection and corridor clears
  stepUntil(state, (s) => s.stats.launched > 0 && s.log.some((e) => e.kind === 'impactor'));
  const hit = state.log.find((e) => e.kind === 'impactor');
  assert.equal(hit.tool, 'light');
  assert.ok(Math.abs(hit.dv - 11.018) < 0.05);
  assert.ok(hit.db > 1.5 && hit.db < 1.75, `db (got ${hit.db})`);
  assert.ok(findPrimary(state, 0).trueB > 1.8, 'true miss distance moved out');
  const snap = buildSnapshot(state, 0);
  assert.equal(snap.threats[0].pHit, 0);
  assert.equal(snap.threats[0].status, 'safe');
  assert.equal(snap.tools.find((t) => t.tool === 'light').clears, true);
  // launch while paused-like (no stepping) is allowed at wave 3 etc. — budget guard:
  const poor = createSim({ ...getLevel('L1'), budget: 50 });
  startWave(poor);
  assert.equal(launchImpactor(poor, 'light', 0).reason, 'budget');
  assert.equal(getToolsPreview(poor, poor.bodies[0]).find((t) => t.tool === 'light').reason, 'budget');

  // tractor guard: one tractor per threat
  const st3 = createSim(getLevel('L3'));
  startWave(st3);
  assert.equal(launchTractor(st3, 0).ok, true);
  assert.equal(launchTractor(st3, 0).reason, 'active');
  stepUntil(st3, (s) => s.bodies[0].tractor && s.bodies[0].tractor.towing, 600);
  drainEvents(st3);
  const before = st3.bodies[0].trueB;
  stepSim(st3, SIM_STEP);
  stepSim(st3, SIM_STEP);
  assert.ok(st3.bodies[0].trueB > before, 'tractor deflects continuously while towing');
  assert.ok(st3.bodies[0].tractor.dv > 0 && st3.bodies[0].tractor.db > 0);

  // too late to launch
  const late = createSim(getLevel('L1'));
  startWave(late);
  stepUntil(late, (s) => s.bodies[0].T <= 3.55, 60 * 60);
  assert.equal(launchImpactor(late, 'light', 0).reason, 'late');
  assert.equal(getToolsPreview(late, late.bodies[0]).find((t) => t.tool === 'light').reason, 'late');
});

function drawUpgradePhaseCheck(state) {
  // در فاز آماده‌سازی ارتقا ممکن است، اما در فاز فعال نه
  const l2 = createSim(getLevel('L2'));
  assert.equal(buyUpgrade(l2, 'payload').ok, true);
  assert.equal(l2.upgrades.payload, 2);
  assert.equal(l2.budget, 1000 - UPGRADES.payload.tiers[1].cost);
  startWave(l2);
  assert.equal(buyUpgrade(l2, 'pd').reason, 'phase');
  assert.equal(buyUpgrade(l2, 'tractor').reason, 'unavailable');
}

test('impactor physics in the sim: heavy vs light, mass factor after fracture, fracture thresholds per type', () => {
  // 80 m rubble: heavy hit fractures into 3 fragments (n3), main keeps 45% of the deflection
  const st = createSim(getLevel('L2'));
  startWave(st);
  const body = findPrimary(st, 0);
  const pv = getToolsPreview(st, body);
  assert.equal(pv.find((t) => t.tool === 'light').fractureRisk, false, 'light on 80 m rubble is safe');
  assert.equal(pv.find((t) => t.tool === 'heavy').fractureRisk, true, 'heavy on 80 m rubble fractures');
  const res = launchImpactor(st, 'heavy', 0);
  assert.equal(res.ok, true);
  stepUntil(st, (s) => s.bodies.some((b) => b.kind === 'fragment'), 60 * 10);
  const frags = st.bodies.filter((b) => b.kind === 'fragment');
  assert.equal(frags.length, 3, '80 m < 90 m → three fragments');
  assert.equal(body.fractured, true);
  assert.equal(st.stats.fractures, 1);
  assert.ok(Math.abs(body.massFactor - FRACTURE.shapes.n3.mainMass) < 1e-9);
  assert.ok(body.diameter < 80 && body.diameter > 55, 'main remnant shrinks');
  const parentHitDb = body.hitBy[0].db;
  assert.ok(Math.abs(body.actionSum - parentHitDb * FRACTURE.mainDeflectShare) < 0.02, 'main gets only 45% of the hit');
  assert.ok(frags.every((f) => f.diameter > BURNUP_DIAMETER && f.diameter <= PD_MAX_DIAMETER), '80 m fragments are interceptable size');
  // PD automatically intercepts the dangerous fragment; no Earth damage; wave ends with a fracture flag
  stepUntil(st, (s) => s.phase !== 'active');
  drainEvents(st);
  assert.equal(st.health, 100, 'PD handled the only dangerous fragment');
  assert.ok(st.stats.pdShots >= 1 && st.stats.pdIntercepts >= 1);
  assert.equal(st.phase, 'briefing');
  assert.ok(body.outcome === 'miss');
  assert.ok(frags.some((f) => f.outcome === 'intercepted'));
  assert.equal(st.stats.impacts, 0);

  // full L2 with the heavy hit on wave 1 + reference lights on waves 2,3 → win with 2 stars (fracture on record)
  const ref = REFERENCE_SOLUTIONS.L2.filter((a) => a.wave > 0);
  const { state, errors } = runLevel(getLevel('L2'), [{ wave: 0, at: 0.5, tool: 'heavy', ti: 0 }, ...ref]);
  assert.deepEqual(errors, []);
  assert.equal(state.phase, 'won');
  assert.equal(state.result.stars, 2, 'one fracture caps stars at 2 even with full health');
  assert.equal(state.result.fractures, 1);
  assert.equal(state.result.health, 100);

});

test('large fracture: 100 m rubble makes 4 fragments; big 120 m icy fragments above PD limit still impact', () => {
  // run L2 wave 1 (100 m rubble) with a single heavy impactor at detection
  const st = createSim(getLevel('L2'));
  // wave 0: use reference lights
  let r = runWave(st, REFERENCE_SOLUTIONS.L2.filter((a) => a.wave === 0));
  assert.deepEqual(r.errors, []);
  assert.equal(st.phase, 'briefing');
  r = runWave(st, [{ at: 0.5, tool: 'heavy', ti: 0 }]);
  assert.deepEqual(r.errors, []);
  const frags = st.bodies.filter((b) => b.kind === 'fragment');
  assert.equal(frags.length, 4, '100 m ≥ 90 m → four fragments');
  const primary = findPrimary(st, 0);
  assert.equal(primary.fractured, true);
  assert.equal(primary.outcome, 'miss');
  assert.ok(st.health >= 75, 'main stays safe; at most one small fragment slips');
  assert.ok(st.stats.fractures === 1);
  drainEvents(st);

  // L4 wave 2 (icy 120 m + stony 40 m): heavy on the icy comet fractures it; fragments > 50 m are not interceptable
  const st4 = createSim(getLevel('L4'));
  runWave(st4, REFERENCE_SOLUTIONS.L4.filter((a) => a.wave === 0));
  r = runWave(st4, [{ at: 0.5, tool: 'heavy', ti: 0 }]);
  assert.deepEqual(r.errors, []);
  assert.equal(st4.phase, 'lost', 'fractured 120 m icy + ignored 40 m stony destroys Earth');
  const logs = st4.log.filter((e) => e.kind === 'impact');
  assert.ok(logs.some((e) => e.reason === 'fractured' && e.primary), 'primary hit recorded as fractured');
  assert.ok(logs.some((e) => e.reason === 'fragment' && e.diameter > PD_MAX_DIAMETER), 'un-interceptable fragment hit');
  const alerted = st4.bodies.filter((b) => b.kind === 'fragment');
  assert.ok(alerted.some((f) => f.diameter > PD_MAX_DIAMETER && !f.pdTargeted), 'fragments > 50 m are not targeted by PD');
  const rep = failureSummary(st4.result);
  assert.ok(rep.reasons.some((t) => t.includes('پاره‌سنگ')));
  assert.ok(rep.tips.some((t) => t.includes('ارتقای «شبکهٔ دفاع نقطه‌ای»')));
});

test('tractor physics: independent of asteroid mass, weak when late, preview matches sim integration', () => {
  const st = createSim(getLevel('L3'));
  startWave(st); // wave 0: metal 45 m
  const body = findPrimary(st, 0);
  stepUntil(st, (s) => s.bodies[0].T <= 31.5, 60 * 60); // T≈31.5 at launch → 25.5 s of towing
  const pv = getToolsPreview(st, body);
  const tr = pv.find((t) => t.tool === 'tractor');
  assert.equal(tr.ok, true);
  const launchRes = launchTractor(st, 0);
  assert.equal(launchRes.ok, true);
  const previewDb = tr.db;
  stepUntil(st, (s) => s.phase !== 'active');
  const deflected = body.trueB - 0.3;
  assert.ok(Math.abs(deflected - previewDb) < 0.02, `sim tractor deflection ${deflected.toFixed(3)} matches closed form ${previewDb.toFixed(3)}`);
  assert.equal(body.outcome, 'miss');

  // preview for tractor does not depend on the body type: use metal 120 vs stony 120 at the same T
  const a = createSim(getLevel('L3'));
  startWave(a);
  const tractorFor = (type, diameter, lead) => {
    const fakeBody = { kind: 'primary', resolved: null, type, diameter, mass: bodyMass(type, diameter), massFactor: 1, T: lead, T0: lead, sigma0: 0.3, e0: 0, trueB: 0.3, fractured: false, tractor: null };
    const fakeState = { phase: 'active', level: { tools: ['light', 'heavy', 'tractor'] }, availableTools: ['light', 'heavy', 'tractor'], budget: 1000, cooldowns: { light: 0, heavy: 0 }, upgrades: { payload: 1, pd: 1, tractor: 1, tracking: 1 } };
    return getToolsPreview(fakeState, fakeBody).find((t) => t.tool === 'tractor').db;
  };
  assert.ok(Math.abs(tractorFor('metal', 120, 42) - tractorFor('stony', 42, 42)) < 1e-9, 'tractor deflection ignores mass/type');
  // impactors strongly depend on mass/type
  const impLight = (type, d) => {
    const fakeBody = { kind: 'primary', resolved: null, type, diameter: d, mass: bodyMass(type, d), massFactor: 1, T: 30, T0: 40, sigma0: 0.3, e0: 0, trueB: 0.3, fractured: false, tractor: null };
    const fakeState = { phase: 'active', level: { tools: ['light'] }, availableTools: ['light'], budget: 1000, cooldowns: { light: 0, heavy: 0 }, upgrades: { payload: 1, pd: 1, tractor: 1, tracking: 1 } };
    return getToolsPreview(fakeState, fakeBody).find((t) => t.tool === 'light').db;
  };
  assert.ok(impLight('metal', 120) < impLight('stony', 40) * 0.02, 'light impactor is almost useless on a big metal body');
});

test('upgrades: payload raises impactor Δv and fracture risk; PD expansion; tracking shrinks the corridor; max tier and budget guards', () => {
  // L2: payload tier 2 makes a light hit on 80 m rubble stronger (still below fracture 8? check) and costs budget
  const st = createSim(getLevel('L2'));
  assert.equal(buyUpgrade(st, 'maxed').reason, 'not_found');
  assert.equal(buyUpgrade(st, 'payload').ok, true);
  assert.equal(buyUpgrade(st, 'payload').ok, true);
  assert.equal(buyUpgrade(st, 'payload').reason, 'max', 'cannot exceed tier 3');
  assert.equal(st.upgrades.payload, 3);
  assert.equal(st.budget, 1000 - 200 - 300);
  startWave(st);
  const body = findPrimary(st, 0);
  const pv = getToolsPreview(st, body);
  const light = pv.find((t) => t.tool === 'light');
  // 80 m rubble light base dv 5.37 cm/s × 1.8 = 9.67 > fracture 8 → warning
  assert.equal(light.fractureRisk, true, 'maxed payload dangerously fractures 80 m rubble with a light hit');
  assert.ok(Math.abs(light.dv - impactorDeltaV('rubble', body.mass, 'light', 1.8)) < 1e-6);

  // PD upgrade: +1 charge, faster recharge at next wave start
  const stPd = createSim(getLevel('L2'));
  assert.equal(buyUpgrade(stPd, 'pd').ok, true);
  startWave(stPd);
  assert.equal(stPd.pd.maxCharges, pdStats(2).charges);
  assert.equal(stPd.pd.recharge, pdStats(2).recharge);
  stepUntil(stPd, (s) => s.phase !== 'active');
  // tracking: sigma of new wave shrinks by multiplier
  const stTrack = createSim(getLevel('L4'));
  assert.equal(buyUpgrade(stTrack, 'tracking').ok, true);
  startWave(stTrack);
  const snap = buildSnapshot(stTrack, 0);
  const baseSigma = getLevel('L4').waves[0].threats[0].sigma;
  assert.ok(Math.abs(snap.threats[0].sigma - baseSigma * 0.8) < 1e-9, 'tracking tier 2 scales sigma by 0.8');
  assert.ok(Math.abs(snap.threats[0].safeEdge - snap.threats[0].danger - snap.threats[0].sigma) < 1e-9);

  // budget guard for upgrades
  const poor = createSim({ ...getLevel('L2'), budget: 100 });
  assert.equal(buyUpgrade(poor, 'payload').reason, 'budget');
  // L1 has no shop
  const l1 = createSim(getLevel('L1'));
  assert.equal(buyUpgrade(l1, 'payload').reason, 'unavailable');
});

test('hesitation is punished: delaying a light impactor on L1 wave 2 turns a 3★ plan into an impact', () => {
  // Reference launch at 0.5 s clears; launching at 21.5 s (T≈18.5 at impact) is not enough after correction?
  // Use wave 2 (lead 32) and launch at 20 s → T_impact = 8.5 s → Δb ≈ 0.38 R⊕ < needed → impact
  const st = createSim(getLevel('L1'));
  assert.equal(runWave(st, REFERENCE_SOLUTIONS.L1.filter((a) => a.wave === 0)).errors.length, 0);
  assert.equal(st.phase, 'briefing');
  const res = runWave(st, [{ at: 20, tool: 'light', ti: 0 }]);
  assert.deepEqual(res.errors, []);
  assert.equal(st.health, 76, 'impactor arrived too late; 40 m stony caused 24 damage');
  assert.equal(st.log.filter((e) => e.kind === 'impact')[0].reason, 'too_late');
  assert.equal(st.phase, 'briefing', 'small impact is survivable, level continues');
});

test('safeLock, snapshots, selection and wave timelines behave as the UI expects', () => {
  const st = createSim(getLevel('L4'));
  let snap = buildSnapshot(st, 0);
  assert.equal(snap.phase, 'briefing');
  assert.equal(snap.briefing.nextWaveIndex, 0);
  assert.equal(snap.briefing.isFirst, true);
  assert.equal(snap.briefing.threats.length, 1);
  assert.equal(snap.wave, null);
  startWave(st);
  snap = buildSnapshot(st, 0);
  assert.equal(snap.phase, 'active');
  assert.equal(snap.threats.length, 1);
  assert.ok(snap.threats[0].pHit > 0.3, 'initial impact probability visible');
  assert.equal(snap.tools.find((t) => t.tool === 'tractor').ok, true);
  assert.equal(snap.pd.enabled, true);
  assert.equal(snap.pd.charges, 2);
  assert.ok(snap.waves === undefined);
  // wave 2 has two simultaneous threats; check the two-threat snapshot right after start
  const st2 = createSim(getLevel('L4'));
  const first = runWave(st2, REFERENCE_SOLUTIONS.L4.filter((a) => a.wave === 0));
  assert.deepEqual(first.errors, []);
  drainEvents(st2);
  assert.equal(st2.phase, 'briefing');
  assert.equal(st2.result, null);
  assert.equal(startWave(st2).ok, true);
  const two = buildSnapshot(st2, 1);
  assert.equal(two.threats.length, 2);
  assert.equal(two.selectedTi, 1);
  assert.equal(two.threats.find((t) => t.ti === 1).selected, true);
  assert.equal(two.threats.filter((t) => t.selected).length, 1);
  assert.equal(two.tools.find((t) => t.tool === 'tractor').reason, null);
  // safeLock event after deflecting wave 1
  const st3 = createSim(getLevel('L1'));
  startWave(st3);
  drainEvents(st3);
  launchImpactor(st3, 'light', 0);
  const events = [];
  let n = 0;
  while (!events.some((e) => e.type === 'safeLock') && n < 600) {
    stepSim(st3, SIM_STEP);
    events.push(...drainEvents(st3));
    n += 1;
  }
  assert.ok(events.some((e) => e.type === 'safeLock'), 'safeLock fired after the impactor cleared the corridor');
  const hitEv = events.find((e) => e.type === 'impactorHit');
  assert.ok(hitEv && hitEv.dv > 10 && hitEv.db > 1.5 && hitEv.fracture === false);
  // deterministic replay
  const runA = runLevel(getLevel('L5'), REFERENCE_SOLUTIONS.L5).state;
  const runB = runLevel(getLevel('L5'), REFERENCE_SOLUTIONS.L5).state;
  assert.equal(JSON.stringify(runA.result), JSON.stringify(runB.result), 'simulation is deterministic');
});

test('fractional damage and health thresholds: stars drop with health and are lost at zero', () => {
  // 40 m stony impact costs 24 (not 100): L1 survives two such hits but loses on the 70 m wave
  const st = createSim(getLevel('L1'));
  startWave(st); // wave 0 40 m
  stepUntil(st, (s) => s.phase !== 'active');
  assert.equal(st.health, 76);
  assert.equal(st.phase, 'briefing');
  startWave(st); // wave 1 40 m
  stepUntil(st, (s) => s.phase !== 'active');
  assert.equal(st.health, 52);
  assert.equal(st.phase, 'briefing');
  startWave(st); // wave 2 70 m: heavy available but not used
  stepUntil(st, (s) => s.phase !== 'active');
  assert.equal(st.health, 0);
  assert.equal(st.phase, 'lost');
  assert.equal(st.result.stars, 0);
});

/* ------------------------------------------------------------------ */
/* ذخیره‌سازی و اتصال                                                   */
/* ------------------------------------------------------------------ */

test('storage: defense progress unlocks levels sequentially, challenge after all five, keeps best stars/score', () => {
  let prog = getDefenseProgress();
  assert.deepEqual(prog.stars, {});
  assert.equal(isDefenseLevelUnlocked(prog, 'L1'), true);
  assert.equal(isDefenseLevelUnlocked(prog, 'L2'), false);
  assert.equal(isDefenseLevelUnlocked(prog, 'challenge'), false);

  const res1 = saveDefenseResult('L1', { won: true, stars: 3, score: 4040 });
  assert.equal(res1.progress.stars.L1, 3);
  assert.equal(res1.isRecord, true);
  assert.equal(res1.best, 4040);
  assert.equal(res1.overall.isRecord, true);
  prog = getDefenseProgress();
  assert.equal(isDefenseLevelUnlocked(prog, 'L2'), true);
  assert.equal(isDefenseLevelUnlocked(prog, 'L3'), false);
  assert.equal(isDefenseLevelUnlocked(prog, 'challenge'), false);

  // a worse replay never lowers stars or best score; a lost run changes nothing
  const worse = saveDefenseResult('L1', { won: true, stars: 1, score: 2000 });
  assert.equal(worse.progress.stars.L1, 3);
  assert.equal(worse.isRecord, false);
  assert.equal(worse.best, 4040);
  const lost = saveDefenseResult('L2', { won: false, stars: 0, score: 100 });
  assert.equal(lost.progress.stars.L2 || 0, 0);
  assert.equal(isDefenseLevelUnlocked(lost.progress, 'L3'), false);

  for (const id of ['L2', 'L3', 'L4', 'L5']) saveDefenseResult(id, { won: true, stars: 2, score: 3500 });
  prog = getDefenseProgress();
  assert.equal(isDefenseLevelUnlocked(prog, 'challenge'), true);
  const ch = saveDefenseResult('challenge', { won: true, stars: 3, score: 6130 });
  assert.equal(ch.progress.stars.challenge, 3);
  assert.equal(getBest('defense', 'L1'), 4040);
  assert.equal(getBest('defense', 'challenge'), 6130);
  assert.ok(getAllBest().defense >= 4040, 'landing stats read the overall defense best');
});

test('wiring: defense route, config-driven modules, CSS order, no tower-defense leftovers, no external URLs', () => {
  const app = read('src/App.jsx');
  const main = read('src/main.jsx');
  const storage = read('src/utils/storage.js');
  const game = read('src/games/defense/DefenseGame.jsx');
  const scene = read('src/games/defense/defenseScene.js');
  const data = read('src/games/defense/defenseData.js');
  const config = read('src/games/defense/defenseConfig.js');
  const sim = read('src/games/defense/defenseSim.js');
  const css = read('src/styles/defense.css');

  assert.ok(app.includes("import('./games/defense/DefenseGame.jsx')"));
  assert.ok(app.includes("title: 'سپر زمین'"));
  assert.ok(main.includes("styles/defense.css"));
  assert.ok(main.indexOf("styles/lab.css") > main.indexOf("styles/defense.css"), 'lab.css must stay after defense.css');
  assert.ok(storage.includes("getBest('defense'"));
  assert.ok(storage.includes('defense:progress'));

  // all balance lives in defenseConfig.js; data/sim do not hardcode tool costs
  assert.ok(config.includes('export const LEVELS'));
  assert.ok(config.includes('export const REFERENCE_SOLUTIONS'));
  assert.ok(config.includes('export const LEVER_FACTOR'));
  assert.ok(data.includes("from './defenseConfig.js'"));
  assert.ok(sim.includes("from './defenseConfig.js'"));
  assert.ok(data.includes('export function buildSnapshot'));
  assert.ok(sim.includes('export function stepSim'));
  assert.ok(sim.includes('SIM_STEP'));

  // old tower-defense exports are gone
  for (const legacy of ['export const SLOTS', 'export const TOWER_TYPES', 'export function towerStats', 'export const WAVE_GROUPS', 'buildTowerMesh']) {
    assert.ok(!data.includes(legacy), `legacy removed: ${legacy}`);
  }
  assert.ok(!game.includes('TowerDetails') && !game.includes('BuildOption'));

  // UI uses the new sim + scene APIs and preserves ambience
  assert.ok(game.includes('createDefenseScene'));
  assert.ok(game.includes('buildSnapshot'));
  assert.ok(game.includes('startWave'));
  assert.ok(game.includes('launchImpactor'));
  assert.ok(game.includes('launchTractor'));
  assert.ok(game.includes('buyUpgrade'));
  assert.ok(game.includes("sounds.startAmbience('defense')"));
  assert.ok(game.includes('sounds.stopAmbience()'));
  assert.ok(game.includes('MiniQuiz'));
  assert.ok(game.includes('failureSummary'));
  assert.ok(game.includes('defense-modal'));

  // scene keeps engine conventions and cleans up
  for (const token of ['createRenderer', 'createComposer', 'GLTFLoader', 'createSpaceEnvironment', 'createLensFlare', 'env.dispose()', 'disposeScene(scene)', 'disposeRenderer(renderer)', 'ResizeObserver', 'visibilitychange', 'prefers-reduced-motion']) {
    assert.ok(scene.includes(token), `scene uses ${token}`);
  }
  assert.ok(config.includes('IMPACTORS') && IMPACTORS.light.mass === 600 && IMPACTORS.heavy.mass === 3000);

  // no runtime external URLs anywhere in defense modules
  for (const src of [game, scene, data, config, sim]) {
    assert.ok(!/https?:\/\//.test(src), 'no external URL in defense modules');
  }
  const html = read('index.html');
  const landing = read('src/landing/Landing.jsx');
  assert.ok(landing.includes('پدافند سیاره‌ای'), 'landing describes the new planetary-defense concept');
  assert.ok(!landing.includes('برج‌های لیزری'), 'old tower-defense copy removed from landing');
  assert.ok(!html.includes('نبرد دفاعی مداری'), 'metadata no longer calls defense an orbital tower battle');
  // CSS covers desktop, mobile, landscape phone and reduced motion
  assert.ok(css.includes('@media (max-width: 820px)'));
  assert.ok(css.includes('(orientation: landscape) and (max-height: 560px)'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(css.includes('.modal-card.defense-modal'));
  assert.ok(css.includes('.defense-dock') && css.includes('.defense-side'));
});

test('art pass: NASA GLB assets, real Earth textures, credits, quality switch and layered FX are wired', () => {
  // دارایی‌های NASA 3D Resources همراه مخزن و بدون دانلود زمان اجرا
  for (const [f, min] of [
    ['impactor.glb', 1_000_000],
    ['tractor.glb', 800_000],
    ['asteroid_rubble.glb', 300_000],
  ]) {
    const buf = readFileSync(new URL(`../public/assets/defense/${f}`, import.meta.url));
    assert.ok(buf.length >= min, `${f} size (${buf.length})`);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', `${f} is a GLB`);
  }
  const credits = read('public/assets/defense/CREDITS.md');
  for (const kw of ['NASA 3D Resources', 'Deep Impact', 'Deep Space 1', 'RQ36', 'Solar System Scope', 'free and without copyright']) {
    assert.ok(credits.includes(kw), `credits mention ${kw}`);
  }
  const script = read('scripts/build-defense-assets.mjs');
  assert.ok(script.includes('raw.githubusercontent.com/nasa/NASA-3D-Resources'));
  assert.ok(script.includes('sha256') && script.includes('asteroid_rubble.glb') && script.includes('impactor.glb') && script.includes('tractor.glb'));
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['assets:defense'], 'node scripts/build-defense-assets.mjs');

  const scene = read('src/games/defense/defenseScene.js');
  for (const token of [
    'GLTFLoader',
    'assets/defense/',
    'impactor.glb',
    'tractor.glb',
    'asteroid_rubble.glb',
    'earth_day_1k.webp',
    'earth_night_1k.webp',
    'earth_clouds_1k.webp',
    'earth_spec_1k.webp',
    'earth_normal_1k.webp',
    'earth_day_2k.webp',
    'resolveQuality',
    'quality=(low|mid|high)',
    'makeDashedRingGeometry',
    'makeSigmaMaterial',
    'makeReticleTexture',
    'makeTailTexture',
    'PointLight',
  ]) {
    assert.ok(scene.includes(token), `scene has ${token}`);
  }
  // آسمان تمیز: اسکای‌باکس/سحابی لکه‌ای حذف شد اما محیط بازتابی PBR و لنزفلر ملایم می‌مانند
  assert.ok(!scene.includes('createSkybox') && !scene.includes('makeSkyboxTexture'), 'clean starfield without skybox');
  assert.ok(!/https?:\/\//.test(scene), 'no external URL at runtime');
  const config = read('src/games/defense/defenseConfig.js');
  assert.ok(config.includes('NASA 3D Resources') && config.includes('Solar System Scope'), 'in-game credit updated');
  const css = read('src/styles/defense.css');
  assert.ok(css.includes('.defense-hitflash') && css.includes('defenseClears'), 'art-pass feedback styles');
  const game = read('src/games/defense/DefenseGame.jsx');
  assert.ok(game.includes('hitFlash') && game.includes('defense-hitflash'), 'screen impact flash wired');
});

test('balance robustness: every reference plan still earns 3 stars when all launches are 1.2 s late', () => {
  for (const lv of ALL_LEVELS) {
    const shifted = REFERENCE_SOLUTIONS[lv.id].map((a) => ({ ...a, at: a.at + 1.2 }));
    const { state, errors } = runLevel(lv, shifted);
    assert.deepEqual(errors, [], `${lv.id} delayed actions ok`);
    assert.equal(state.phase, 'won', `${lv.id} delayed still wins`);
    assert.equal(state.result.stars, 3, `${lv.id} delayed still 3★`);
    assert.equal(state.health, EARTH_MAX_HP, `${lv.id} no damage with 1.2 s delay`);
  }
});

test('balance teaching: level 1 cannot be cleared with light impactors alone — the unlocked heavy is required', () => {
  const lightOnly = [
    { wave: 0, at: 0.5, tool: 'light', ti: 0 },
    { wave: 1, at: 0.5, tool: 'light', ti: 0 },
    { wave: 2, at: 0.5, tool: 'light', ti: 0 },
    { wave: 2, at: 2.5, tool: 'light', ti: 0 },
  ];
  const { state } = runLevel(getLevel('L1'), lightOnly);
  assert.equal(state.phase, 'lost', 'four light hits are not enough for the 70 m stony asteroid within budget');
  assert.equal(state.health, 0);
  const impact = state.log.filter((e) => e.kind === 'impact' && e.primary).pop();
  assert.ok(impact && impact.diameter === 70, 'the 70 m stony body is the one that gets through');
  assert.equal(impact.reason, 'insufficient');
});

test('balance: L2 payload tier 2 unlocks a cheaper six-light 3★ plan, while maxing payload over-fractures rubble', () => {
  const sixLights = [0, 1, 2].flatMap((w) => [
    { wave: w, at: 0.5, tool: 'light', ti: 0 },
    { wave: w, at: 2.5, tool: 'light', ti: 0 },
  ]);
  const plan = [{ wave: 0, tool: 'buy', id: 'payload' }, ...sixLights];
  const { state, errors } = runLevel(getLevel('L2'), plan);
  assert.deepEqual(errors, [], 'payload plan actions are accepted');
  assert.equal(state.phase, 'won');
  assert.equal(state.result.stars, 3);
  assert.ok(state.budget >= 80, 'payload upgrade saves lights and leaves more budget than the no-upgrade plan (40)');

  // tier 3 payload lifts a light hit on 80 m rubble above the 8 cm/s fracture threshold → fracture on wave 1
  const preview = createSim(getLevel('L2'));
  assert.equal(buyUpgrade(preview, 'payload').ok, true);
  assert.equal(buyUpgrade(preview, 'payload').ok, true);
  startWave(preview);
  const pv = getToolsPreview(preview, findPrimary(preview, 0));
  assert.equal(pv.find((t) => t.tool === 'light').fractureRisk, true, 'payload tier 3 makes light hits fracture rubble');
  const trap = createSim(getLevel('L2'));
  assert.equal(buyUpgrade(trap, 'payload').ok, true);
  assert.equal(buyUpgrade(trap, 'payload').ok, true);
  const r = runWave(trap, [{ at: 0.5, tool: 'light', ti: 0 }]);
  assert.deepEqual(r.errors, []);
  assert.ok(trap.stats.fractures >= 1, 'the hit actually fractures the 80 m rubble pile');
});

test('audio wiring: every new defense sound and enriched ambience exists in the engine', () => {
  const audio = read('src/engine/audio.js');
  for (const name of [
    'defenseLaunch',
    'defenseKinetic',
    'defenseFracture',
    'defenseTractorArrive',
    'defensePdShot',
    'defensePdPop',
    'defenseMeteor',
    'defenseEarthHit',
    'defenseLock',
    'defenseDetect',
    'defenseTick',
    'defenseFail',
    'defenseTractorOn',
    'defenseTractorOff',
    'shimmerEvery: 4800',
  ]) {
    assert.ok(audio.includes(name), `audio engine has ${name}`);
  }
  const game = read('src/games/defense/DefenseGame.jsx');
  for (const call of ['sounds.defenseLaunch', 'sounds.defenseKinetic', 'sounds.defenseFracture', 'sounds.defenseEarthHit', 'sounds.defenseTractorOn', 'sounds.defenseTractorOff', 'sounds.defenseLock', 'sounds.defensePdShot', 'sounds.defensePdPop', 'sounds.defenseMeteor', 'sounds.defenseVictory', 'sounds.defenseDefeat', 'sounds.defenseFail']) {
    assert.ok(game.includes(call), `game calls ${call}`);
  }
});
