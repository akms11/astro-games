// شبیه‌سازی خالص و قطعی بازی «سپر زمین» — بدون DOM و بدون Three.js.
// گام ثابت ۱/۶۰ ثانیه؛ همهٔ رویدادها در صف state.events برای صحنه، صدا و رابط قرار می‌گیرند.

import {
  BODY_TYPES,
  IMPACTORS,
  TRACTOR,
  POINT_DEFENSE,
  UPGRADES,
  UPGRADE_ORDER,
  FRACTURE,
  SCORING,
  LEVER_FACTOR,
  EARTH_MAX_HP,
  BURNUP_DIAMETER,
  PD_MAX_DIAMETER,
  MIN_IMPACT_MARGIN,
  MAX_UPGRADE_TIER,
  SIM_STEP,
} from './defenseConfig.js';
import {
  bodyMass,
  dangerRadius,
  impactorDeltaV,
  impactorDeflectionAt,
  tractorRate,
  sigmaAt,
  nominalFor,
  impactProbability,
  impactDamage,
  threatDisplayName,
  upgradeValue,
  pdStats,
  levelThreatCount,
} from './defenseData.js';

function round2(v) {
  return Math.round(v * 100) / 100;
}
function round3(v) {
  return Math.round(v * 1000) / 1000;
}

function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}

/** رویدادهای انباشته‌شده را برمی‌گرداند و صف را خالی می‌کند */
export function drainEvents(state) {
  const events = state.events;
  state.events = [];
  return events;
}

export function createSim(levelDef) {
  const upgrades = {};
  for (const id of UPGRADE_ORDER) upgrades[id] = 1;
  return {
    level: levelDef,
    waves: levelDef.waves,
    waveIndex: -1,
    phase: 'briefing',
    time: 0,
    budget: levelDef.budget,
    health: EARTH_MAX_HP,
    upgrades,
    availableTools: levelDef.tools.filter((t) => !(levelDef.lockedTools || []).includes(t)),
    cooldowns: { light: 0, heavy: 0 },
    bodies: [],
    projectiles: [],
    pd: { enabled: false, charges: 0, maxCharges: 0, recharge: 0, timer: 0, shots: [] },
    wave: null,
    nextId: 1,
    events: [],
    log: [],
    stats: {
      safePrimaries: 0,
      fractures: 0,
      impacts: 0,
      spent: 0,
      pdShots: 0,
      pdIntercepts: 0,
      launched: 0,
      upgradesBought: 0,
    },
    lastWaveSummary: null,
    result: null,
  };
}

export function findPrimary(state, ti) {
  return state.bodies.find((b) => b.kind === 'primary' && b.ti === ti) || null;
}

export function findBody(state, id) {
  return state.bodies.find((b) => b.id === id) || null;
}

/* ------------------------------------------------------------------ */
/* اقدام‌های بازیکن                                                     */
/* ------------------------------------------------------------------ */

export function startWave(state) {
  if (state.phase !== 'briefing') return { ok: false, reason: 'phase' };
  const nextIndex = state.waveIndex + 1;
  if (nextIndex >= state.waves.length) return { ok: false, reason: 'done' };
  const wDef = state.waves[nextIndex];
  state.waveIndex = nextIndex;
  state.wave = { id: nextIndex + 1, index: nextIndex, startedAt: state.time };
  for (const t of wDef.unlockTools || []) {
    if (!state.availableTools.includes(t)) state.availableTools.push(t);
  }
  state.phase = 'active';
  state.cooldowns.light = 0;
  state.cooldowns.heavy = 0;
  if (state.level.pd) {
    const ps = pdStats(state.upgrades.pd);
    state.pd = { enabled: true, charges: ps.charges, maxCharges: ps.charges, recharge: ps.recharge, timer: 0, shots: [] };
  } else {
    state.pd = { enabled: false, charges: 0, maxCharges: 0, recharge: 0, timer: 0, shots: [] };
  }
  state.bodies = [];
  state.projectiles = [];
  const trackingMult = upgradeValue('tracking', state.upgrades.tracking, 'mult');
  wDef.threats.forEach((td, ti) => {
    const typeDef = BODY_TYPES[td.type];
    const sigma0 = td.sigma * trackingMult;
    const e0 = (td.err || 0) * sigma0;
    state.bodies.push({
      id: state.nextId++,
      kind: 'primary',
      ti,
      waveId: state.wave.id,
      fragmentIndex: 0,
      type: td.type,
      diameter: td.diameter,
      originalDiameter: td.diameter,
      mass: bodyMass(td.type, td.diameter),
      massFactor: 1,
      beta: typeDef.beta,
      fractureThreshold: typeDef.fracture,
      b0: td.b,
      trueB: td.b,
      T: td.lead,
      T0: td.lead,
      sigma0,
      e0,
      err: td.err || 0,
      fractured: false,
      debrisPending: 0,
      resolved: null,
      outcome: null,
      pdTargeted: false,
      tractor: null,
      hitBy: [],
      actions: 0,
      actionSum: 0,
      lastActionT: 0,
      safeAnnounced: false,
    });
  });
  emit(state, 'waveStart', {
    index: nextIndex,
    threats: wDef.threats.map((td, ti) => ({
      ti,
      name: threatDisplayName({ type: td.type, diameter: td.diameter }),
      type: td.type,
      diameter: td.diameter,
      lead: td.lead,
      unlockTools: wDef.unlockTools || [],
    })),
  });
  return { ok: true, waveIndex: nextIndex };
}

export function launchImpactor(state, kind, ti) {
  const imp = IMPACTORS[kind];
  if (!imp || !state.level.tools.includes(kind)) return { ok: false, reason: 'unavailable' };
  if (state.phase !== 'active') return { ok: false, reason: 'inactive' };
  if (!state.availableTools.includes(kind)) return { ok: false, reason: 'locked' };
  const body = findPrimary(state, ti);
  if (!body || body.resolved) return { ok: false, reason: 'no_target' };
  if (body.T - imp.travel <= MIN_IMPACT_MARGIN) return { ok: false, reason: 'late' };
  if (state.cooldowns[kind] > 1e-6) return { ok: false, reason: 'cooldown' };
  if (state.budget < imp.cost) return { ok: false, reason: 'budget' };
  state.budget -= imp.cost;
  state.stats.spent += imp.cost;
  state.stats.launched += 1;
  state.cooldowns[kind] = imp.cooldown;
  const proj = { id: state.nextId++, kind, ti, targetId: body.id, eta: imp.travel, total: imp.travel };
  state.projectiles.push(proj);
  emit(state, 'launch', {
    tool: kind,
    kind,
    ti,
    targetId: body.id,
    cost: imp.cost,
    eta: imp.travel,
    targetName: threatDisplayName(body),
  });
  return { ok: true, eta: imp.travel, cost: imp.cost, targetId: body.id };
}

export function launchTractor(state, ti) {
  if (!state.level.tools.includes('tractor')) return { ok: false, reason: 'unavailable' };
  if (state.phase !== 'active') return { ok: false, reason: 'inactive' };
  if (!state.availableTools.includes('tractor')) return { ok: false, reason: 'locked' };
  const body = findPrimary(state, ti);
  if (!body || body.resolved) return { ok: false, reason: 'no_target' };
  if (body.tractor) return { ok: false, reason: 'active' };
  if (body.T - TRACTOR.travel <= MIN_IMPACT_MARGIN) return { ok: false, reason: 'late' };
  if (state.budget < TRACTOR.cost) return { ok: false, reason: 'budget' };
  state.budget -= TRACTOR.cost;
  state.stats.spent += TRACTOR.cost;
  state.stats.launched += 1;
  body.tractor = {
    tier: state.upgrades.tractor,
    rate: tractorRate(state.upgrades.tractor),
    inbound: TRACTOR.travel,
    total: TRACTOR.travel,
    towing: false,
    dv: 0,
    db: 0,
  };
  emit(state, 'launch', {
    tool: 'tractor',
    kind: 'tractor',
    ti,
    targetId: body.id,
    cost: TRACTOR.cost,
    eta: TRACTOR.travel,
    targetName: threatDisplayName(body),
  });
  return { ok: true, eta: TRACTOR.travel, cost: TRACTOR.cost, targetId: body.id };
}

export function buyUpgrade(state, id) {
  const u = UPGRADES[id];
  if (!u) return { ok: false, reason: 'not_found' };
  if (!state.level.upgrades || !state.level.upgrades.includes(id)) return { ok: false, reason: 'unavailable' };
  if (state.phase !== 'briefing') return { ok: false, reason: 'phase' };
  const cur = state.upgrades[id] || 1;
  if (cur >= MAX_UPGRADE_TIER) return { ok: false, reason: 'max' };
  const next = u.tiers[cur];
  if (state.budget < next.cost) return { ok: false, reason: 'budget' };
  state.budget -= next.cost;
  state.stats.spent += next.cost;
  state.stats.upgradesBought += 1;
  state.upgrades[id] = cur + 1;
  emit(state, 'upgrade', { id, tier: cur + 1, cost: next.cost, name: u.fa });
  return { ok: true, tier: cur + 1, cost: next.cost };
}

/* ------------------------------------------------------------------ */
/* گام شبیه‌سازی                                                       */
/* ------------------------------------------------------------------ */

export function stepSim(state, dt = SIM_STEP) {
  if (state.phase !== 'active') return;
  const step = Math.min(Math.max(dt, 0), 0.05);
  if (step <= 0) return;
  state.time += step;
  state.cooldowns.light = Math.max(0, state.cooldowns.light - step);
  state.cooldowns.heavy = Math.max(0, state.cooldowns.heavy - step);

  // ۱) شمارش معکوس
  for (const b of state.bodies) {
    if (!b.resolved) b.T = Math.max(0, b.T - step);
  }

  // ۲) برخورد کاوشگرهای کوبشی
  for (const p of state.projectiles) {
    if (p.done) continue;
    p.eta -= step;
    if (p.eta <= 0) {
      p.done = true;
      const body = findBody(state, p.targetId);
      if (body && !body.resolved) applyImpactorImpact(state, body, p);
    }
  }
  state.projectiles = state.projectiles.filter((p) => !p.done);

  // ۳) تراکتور گرانشی
  for (const b of state.bodies) {
    if (!b.tractor || b.resolved) continue;
    const tr = b.tractor;
    if (tr.inbound > 0) {
      tr.inbound -= step;
      if (tr.inbound <= 0) {
        tr.inbound = 0;
        tr.towing = true;
        b.actions += 1;
        b.lastActionT = Math.max(b.lastActionT || 0, b.T);
        emit(state, 'tractorArrive', { targetId: b.id, ti: b.ti, name: threatDisplayName(b) });
      } else {
        continue;
      }
    }
    if (tr.towing && b.T > 0) {
      const dv = tr.rate * step;
      const db = LEVER_FACTOR * dv * b.T;
      b.trueB += db;
      b.actionSum += db;
      tr.dv += dv;
      tr.db += db;
    }
  }

  // ۴) دفاع نقطه‌ای
  updatePointDefense(state, step);

  // ۵) اعلام «قفل امن» وقتی کل دایرهٔ خطا بیرون حلقهٔ خطر رفت
  for (const b of state.bodies) {
    if (b.kind !== 'primary' || b.resolved || b.safeAnnounced) continue;
    const nom = nominalFor(b.trueB, b.e0, b.T0, b.T);
    const sig = sigmaAt(b.sigma0, b.T0, b.T);
    const p = impactProbability(nom, sig, dangerRadius(b.diameter));
    if (p <= 1e-6) {
      b.safeAnnounced = true;
      emit(state, 'safeLock', { targetId: b.id, ti: b.ti });
    }
  }

  // ۶) لحظهٔ عبور
  const crossing = state.bodies.filter((b) => !b.resolved && b.T <= 0);
  if (crossing.length) {
    for (const b of state.bodies) {
      if (b.kind === 'primary' && b.debrisPending > 0 && b.T <= 0) {
        emit(state, 'debrisBurn', { ti: b.ti, count: b.debrisPending });
        b.debrisPending = 0;
      }
    }
    for (const b of crossing) resolveEncounter(state, b);
  }

  // ۷) پایان موج
  if (state.bodies.length && state.bodies.every((b) => b.resolved)) finishWave(state);
}

function applyImpactorImpact(state, body, proj) {
  const pMult = upgradeValue('payload', state.upgrades.payload, 'mult');
  const dv = impactorDeltaV(body.type, body.mass * (body.massFactor || 1), proj.kind, pMult);
  const T = body.T;
  const dbParent = impactorDeflectionAt(dv, T);
  const name = threatDisplayName(body);
  const willFracture = !body.fractured && dv > body.fractureThreshold;
  body.lastActionT = Math.max(body.lastActionT || 0, T);
  body.hitBy.push({ tool: proj.kind, dv: round3(dv), db: round3(dbParent), T: round2(T), fracture: willFracture });

  if (willFracture) {
    const bBefore = body.trueB;
    const useN4 = body.originalDiameter >= FRACTURE.smallMaxDiameter;
    const shape = useN4 ? FRACTURE.shapes.n4 : FRACTURE.shapes.n3;
    const mainDb = FRACTURE.mainDeflectShare * dbParent;
    body.trueB = bBefore + mainDb;
    body.fractured = true;
    body.debrisPending = FRACTURE.debrisBurnCount;
    body.massFactor = shape.mainMass;
    body.diameter = body.originalDiameter * Math.cbrt(shape.mainMass);
    body.actionSum += mainDb;
    body.actions += 1;
    state.stats.fractures += 1;
    const fragments = [];
    for (let i = 0; i < shape.count; i++) {
      const share = FRACTURE.fragDeflectShares[i];
      const scatter = FRACTURE.fragScatter[i];
      const fd = body.originalDiameter * Math.cbrt(shape.fragMass[i]);
      const fb = Math.max(0.02, bBefore + share * dbParent + scatter);
      const frag = {
        id: state.nextId++,
        kind: 'fragment',
        ti: body.ti,
        waveId: body.waveId,
        fragmentIndex: i + 1,
        parentId: body.id,
        type: body.type,
        diameter: fd,
        originalDiameter: fd,
        mass: bodyMass(body.type, fd),
        massFactor: 1,
        beta: body.beta,
        fractureThreshold: Infinity,
        b0: fb,
        trueB: fb,
        T: body.T,
        T0: body.T0,
        sigma0: 0,
        e0: 0,
        err: 0,
        fractured: false,
        debrisPending: 0,
        resolved: null,
        outcome: null,
        pdTargeted: false,
        tractor: null,
        hitBy: [],
        actions: 0,
        actionSum: 0,
        lastActionT: 0,
        safeAnnounced: true,
      };
      state.bodies.push(frag);
      fragments.push({ id: frag.id, index: i + 1, diameter: round2(fd), share, scatter, trueB: round3(fb) });
    }
    emit(state, 'impactorHit', {
      kind: proj.kind,
      targetId: body.id,
      ti: body.ti,
      dv,
      db: dbParent,
      T,
      fracture: true,
      name,
    });
    emit(state, 'fracture', {
      targetId: body.id,
      ti: body.ti,
      dv,
      T,
      dbParent,
      mainDb,
      fragments,
      debrisCount: FRACTURE.debrisBurnCount,
      name,
      remainingDiameter: body.diameter,
    });
    state.log.push({ t: state.time, wave: state.waveIndex, kind: 'fracture', ti: body.ti, name, dv: round3(dv), T: round2(T), fragments: fragments.length });
  } else {
    body.trueB += dbParent;
    body.actionSum += dbParent;
    body.actions += 1;
    emit(state, 'impactorHit', {
      kind: proj.kind,
      targetId: body.id,
      ti: body.ti,
      dv,
      db: dbParent,
      T,
      fracture: false,
      name,
    });
    state.log.push({ t: state.time, wave: state.waveIndex, kind: 'impactor', ti: body.ti, tool: proj.kind, name, dv: round3(dv), db: round3(dbParent), T: round2(T) });
  }
}

function updatePointDefense(state, step) {
  const pd = state.pd;
  if (!pd || !pd.enabled) return;

  if (pd.timer > 0) {
    pd.timer -= step;
    if (pd.timer <= 0) {
      if (pd.charges < pd.maxCharges) pd.charges += 1;
      pd.timer = pd.charges < pd.maxCharges ? pd.recharge : 0;
    }
  }

  // شلیک خودکار به پاره‌سنگ‌های خطرناک در ثانیه‌های آخر
  for (const b of state.bodies) {
    if (pd.charges <= 0) break;
    if (b.resolved || b.kind !== 'fragment' || b.pdTargeted) continue;
    if (b.diameter < BURNUP_DIAMETER || b.diameter > PD_MAX_DIAMETER) continue;
    if (b.T <= 0 || b.T > POINT_DEFENSE.terminalT) continue;
    if (!(b.trueB < dangerRadius(b.diameter))) continue;
    pd.charges -= 1;
    b.pdTargeted = true;
    pd.shots.push({ targetId: b.id, ti: b.ti, eta: POINT_DEFENSE.flightTime });
    state.stats.pdShots += 1;
    if (pd.timer <= 0 && pd.charges < pd.maxCharges) pd.timer = pd.recharge;
    emit(state, 'pdLaunch', { targetId: b.id, ti: b.ti, charges: pd.charges, name: threatDisplayName({ ...b, kind: 'fragment' }) });
  }

  for (const s of pd.shots) {
    s.eta -= step;
    if (s.eta <= 0) {
      const target = findBody(state, s.targetId);
      s.done = true;
      if (target && !target.resolved) {
        target.resolved = 'intercepted';
        target.outcome = 'intercepted';
        target.resolvedAt = state.time;
        state.stats.pdIntercepts += 1;
        if (target.kind === 'primary') state.stats.safePrimaries += 1;
        const name = threatDisplayName({ ...target, kind: target.kind === 'fragment' ? 'fragment' : 'primary' });
        emit(state, 'pdIntercept', { targetId: target.id, ti: target.ti, primary: target.kind === 'primary', diameter: target.diameter, name });
        state.log.push({ t: state.time, wave: state.waveIndex, kind: 'pdIntercept', name, diameter: target.diameter, ti: target.ti, primary: target.kind === 'primary' });
      }
    }
  }
  pd.shots = pd.shots.filter((s) => !s.done);
}

function classifyPrimaryFailure(b) {
  if (b.actions === 0) return 'never_acted';
  if (b.fractured) return 'fractured';
  if (b.actionSum <= 0.05) return 'never_acted';
  if (b.lastActionT < 20) return 'too_late';
  return 'insufficient';
}

function resolveEncounter(state, b) {
  const danger = dangerRadius(b.diameter);
  const name = threatDisplayName({ ...b, kind: b.kind === 'fragment' ? 'fragment' : 'primary' });
  b.resolvedAt = state.time;
  if (b.trueB >= danger) {
    b.resolved = 'miss';
    b.outcome = 'miss';
    if (b.kind === 'primary') state.stats.safePrimaries += 1;
    emit(state, 'miss', {
      targetId: b.id,
      ti: b.ti,
      primary: b.kind === 'primary',
      diameter: b.diameter,
      name,
      trueB: b.trueB,
      danger,
    });
    state.log.push({ t: state.time, wave: state.waveIndex, kind: 'miss', name, diameter: b.diameter, ti: b.ti, primary: b.kind === 'primary', margin: round3(b.trueB - danger) });
    return;
  }
  if (b.diameter < BURNUP_DIAMETER) {
    b.resolved = 'burn';
    b.outcome = 'burn';
    if (b.kind === 'primary') state.stats.safePrimaries += 1;
    emit(state, 'burn', { targetId: b.id, ti: b.ti, primary: b.kind === 'primary', diameter: b.diameter, name });
    state.log.push({ t: state.time, wave: state.waveIndex, kind: 'burn', name, diameter: b.diameter, ti: b.ti, primary: b.kind === 'primary' });
    return;
  }
  const damage = impactDamage(b.diameter);
  state.health = Math.max(0, state.health - damage);
  state.stats.impacts += 1;
  b.resolved = 'impact';
  b.outcome = 'impact';
  const reason = b.kind === 'primary' ? classifyPrimaryFailure(b) : 'fragment';
  emit(state, 'impactEarth', {
    targetId: b.id,
    ti: b.ti,
    primary: b.kind === 'primary',
    diameter: b.diameter,
    bodyType: b.type,
    damage,
    health: state.health,
    name,
    reason,
  });
  state.log.push({
    t: state.time,
    wave: state.waveIndex,
    kind: 'impact',
    name,
    diameter: b.diameter,
    bodyType: b.type,
    ti: b.ti,
    primary: b.kind === 'primary',
    damage,
    health: state.health,
    reason,
    trueB: round3(b.trueB),
    actions: b.actions,
    lastT: round2(b.lastActionT || 0),
    actionSum: round3(b.actionSum || 0),
  });
}

function finishWave(state) {
  state.projectiles = [];
  const summary = {
    wave: state.waveIndex,
    safePrimaries: state.stats.safePrimaries,
    fractures: state.stats.fractures,
    impacts: state.stats.impacts,
    health: state.health,
  };
  state.lastWaveSummary = summary;
  emit(state, 'waveClear', { index: state.waveIndex, summary: { ...summary } });

  if (state.health <= 0) {
    state.phase = 'lost';
    state.result = computeResult(state, true);
    emit(state, 'levelLost', { result: state.result });
    return;
  }
  if (state.waveIndex + 1 >= state.waves.length) {
    state.phase = 'won';
    state.result = computeResult(state, false);
    emit(state, 'levelWon', { result: state.result });
    return;
  }
  state.phase = 'briefing';
  emit(state, 'briefing', { nextWaveIndex: state.waveIndex + 1 });
}

export function computeResult(state, lost) {
  const stars = lost
    ? 0
    : state.health >= EARTH_MAX_HP && state.stats.fractures === 0
      ? 3
      : state.health >= SCORING.twoStarHealth
        ? 2
        : 1;
  const score = Math.max(
    SCORING.min,
    Math.round(
      SCORING.safePrimary * state.stats.safePrimaries +
        SCORING.health * state.health +
        state.budget -
        SCORING.fracturePenalty * state.stats.fractures
    )
  );
  return {
    levelId: state.level.id,
    won: !lost,
    stars,
    score,
    health: state.health,
    budget: state.budget,
    safePrimaries: state.stats.safePrimaries,
    threatCount: levelThreatCount(state.level),
    fractures: state.stats.fractures,
    impacts: state.stats.impacts,
    spent: state.stats.spent,
    pdShots: state.stats.pdShots,
    pdIntercepts: state.stats.pdIntercepts,
    log: state.log.map((e) => ({ ...e })),
  };
}

/** اجرای یک گام با گام ثابت — برای تست‌ها و رابط */
export function advanceSim(state, seconds, dt = SIM_STEP) {
  let left = seconds;
  while (left > 1e-9) {
    const step = Math.min(dt, left);
    stepSim(state, step);
    left -= step;
    if (state.phase !== 'active') break;
  }
}
