// منطق خالص و ریاضی بازی «سپر زمین» (بدون DOM و بدون Three.js) — قابل آزمون در Node.
// همهٔ اعداد تعادل از defenseConfig.js می‌آیند.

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
  R_EARTH_M,
  R_EARTH_KM,
  ATM_MARGIN,
  BURNUP_DIAMETER,
  PD_MAX_DIAMETER,
  MAIN_DAMAGE_DIAMETER,
  SIGMA_MIN,
  SIGMA_EXP,
  MIN_IMPACT_MARGIN,
  IMPACT_SPEED_KMS,
  MT_TNT_J,
  getLevel,
  LEVELS,
  CHALLENGE_LEVEL,
  ALL_LEVELS,
} from './defenseConfig.js';
import { toFa } from '../../utils/format.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/* ------------------------------------------------------------------ */
/* فیزیک پایه                                                          */
/* ------------------------------------------------------------------ */

/** جرم جسم کروی بر پایهٔ قطر (متر) و چگالی نوع (kg/m³) */
export function bodyMass(typeId, diameter) {
  const t = BODY_TYPES[typeId];
  if (!t) return 0;
  return (t.density * Math.PI * diameter ** 3) / 6;
}

/** فاصلهٔ امن عبور از مرکز زمین (شعاع زمین): ۱ + شعاع سیارک + حاشیهٔ جو */
export function dangerRadius(diameter) {
  return 1 + diameter / 2 / R_EARTH_M + ATM_MARGIN;
}

/** سانتی‌متر بر ثانیه تغییر سرعت از برخورد یک کاوشگر کوبشی */
export function impactorDeltaV(typeId, massKg, kindId, pMult = 1) {
  const t = BODY_TYPES[typeId];
  const imp = IMPACTORS[kindId];
  if (!t || !imp || !(massKg > 0)) return 0;
  return (t.beta * imp.mass * imp.speed * 100 * pMult) / massKg;
}

/** انحراف حاصل از Δv (cm/s) در T ثانیه باقی‌مانده (R⊕) */
export function impactorDeflectionAt(dvCmps, T) {
  return Math.max(0, LEVER_FACTOR * dvCmps * Math.max(0, T));
}

/** نرخ کشش تراکتور (cm/s در هر ثانیه) برای سطح ارتقا */
export function tractorRate(tier = 1) {
  return TRACTOR.rate * upgradeTier('tractor', tier).mult;
}

/** انحراف کل تراکتور اگر D ثانیه کشش کند (R⊕) */
export function tractorDeflectionAt(D, rate) {
  const d = Math.max(0, D);
  return 0.5 * LEVER_FACTOR * rate * d * d;
}

/** مقدار یک ویژگی از سطح ارتقا */
export function upgradeTier(id, tier = 1) {
  const u = UPGRADES[id];
  if (!u) return {};
  const lv = clamp(Math.round(tier || 1), 1, u.tiers.length);
  return u.tiers[lv - 1];
}

export function upgradeValue(id, tier, key) {
  return upgradeTier(id, tier)[key];
}

export function pdStats(tier = 1) {
  const t = upgradeTier('pd', tier);
  return { charges: t.charges, recharge: t.recharge };
}

/** کوچک‌شدن دایرهٔ خطا با گذر زمان */
export function sigmaAt(sigma0, T0, T) {
  const ratio = T0 > 0 ? clamp(T / T0, 0, 1) : 0;
  return SIGMA_MIN + Math.max(0, sigma0 - SIGMA_MIN) * ratio ** SIGMA_EXP;
}

/** خطای نشانگر اسمی (R⊕) با گذر زمان؛ e0 در T0 و صفر در لحظهٔ عبور */
export function errorAt(e0, T0, T) {
  const ratio = T0 > 0 ? clamp(T / T0, 0, 1) : 0;
  return e0 * ratio ** SIGMA_EXP;
}

/** فاصلهٔ نشانگر اسمی از مرکز زمین (R⊕) */
export function nominalFor(trueB, e0, T0, T) {
  return Math.max(0.02, trueB + errorAt(e0, T0, T));
}

/** مساحت هم‌پوشانی دو دایره با شعاع‌های r1 و r2 و فاصلهٔ مرکزها d */
export function circleOverlapArea(r1, r2, d) {
  if (!(r1 > 0) || !(r2 > 0)) return 0;
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r2 - r1)) {
    const r = Math.min(r1, r2);
    return Math.PI * r * r;
  }
  const a1 = Math.acos(clamp((d * d + r1 * r1 - r2 * r2) / (2 * d * r1), -1, 1));
  const a2 = Math.acos(clamp((d * d + r2 * r2 - r1 * r1) / (2 * d * r2), -1, 1));
  const term = Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return r1 * r1 * a1 + r2 * r2 * a2 - 0.5 * Math.sqrt(term);
}

/** احتمال برخورد: نسبت هم‌پوشانی دایرهٔ خطا با حلقهٔ خطر به مساحت دایرهٔ خطا */
export function impactProbability(nominal, sigma, danger) {
  if (!(sigma > 0)) return nominal < danger ? 1 : 0;
  const area = Math.PI * sigma * sigma;
  const overlap = circleOverlapArea(sigma, danger, Math.max(0, nominal));
  return clamp(overlap / area, 0, 1);
}

/** خسارت زمین از برخورد جسمی با قطر داده‌شده */
export function impactDamage(diameter) {
  if (diameter >= MAIN_DAMAGE_DIAMETER) return 100;
  return clamp(Math.round(diameter * 0.6), 10, 30);
}

/** انرژی تقریبی برخورد با زمین (مگاتن TNT) */
export function impactEnergyMt(typeId, diameter, speedKms = IMPACT_SPEED_KMS) {
  const m = bodyMass(typeId, diameter);
  const v = speedKms * 1000;
  return (0.5 * m * v * v) / MT_TNT_J;
}

export function formatEnergy(mt) {
  if (!Number.isFinite(mt)) return '—';
  if (mt >= 1000) return `${toFa(Math.round(mt / 100) / 10)} هزار مگاتن`;
  if (mt >= 10) return `${toFa(Math.round(mt))} مگاتن`;
  if (mt >= 1) return `${toFa(Math.round(mt * 10) / 10)} مگاتن`;
  return `${toFa(Math.round(mt * 100) / 100)} مگاتن`;
}

/* ------------------------------------------------------------------ */
/* نمایش و متن                                                         */
/* ------------------------------------------------------------------ */

export function threatDisplayName({ type, diameter, kind = 'primary' }) {
  const d = Math.max(1, Math.round(diameter));
  if (kind === 'fragment') return `پاره‌سنگ ${toFa(d)} متری`;
  const t = BODY_TYPES[type];
  return `${t ? t.noun : 'جسم'} ${toFa(d)} متری`;
}

export function bodyShortName({ type, diameter, kind = 'primary' }) {
  const d = Math.max(1, Math.round(diameter));
  if (kind === 'fragment') return `پاره‌سنگ ${toFa(d)} متری`;
  const t = BODY_TYPES[type];
  return `${t ? t.noun : 'جسم'} ${toFa(d)} متری`;
}

export function monthsText(T) {
  if (T <= 0.05) return 'لحظهٔ عبور';
  if (T < 1.5) return 'کمتر از یک ماه';
  return `${toFa(Math.round(T))} ماه`;
}

export function pctText(p) {
  const pct = Math.round(p * 100);
  return `${toFa(pct)}٪`;
}

export function rText(v, digits = 2) {
  if (!Number.isFinite(v)) return '—';
  const f = 10 ** digits;
  return toFa(Math.round(v * f) / f);
}

export function dvText(dvCmps) {
  if (!Number.isFinite(dvCmps)) return '—';
  if (Math.abs(dvCmps) >= 100) return `${toFa(Math.round(dvCmps))} cm/s`;
  if (Math.abs(dvCmps) >= 10) return `${toFa(Math.round(dvCmps * 10) / 10)} cm/s`;
  return `${toFa(Math.round(dvCmps * 100) / 100)} cm/s`;
}

export const REASON_FA = {
  inactive: 'در انتظار شروع ردیابی',
  unavailable: 'در این مرحله در دسترس نیست',
  locked: 'در تهدیدهای بعدی باز می‌شود',
  no_target: 'تهدیدی در کار نیست',
  cooldown: 'در حال آماده‌سازی',
  budget: 'بودجه کافی نیست',
  late: 'دیر شده',
  active: 'تراکتور فعال است',
  max: 'در بالاترین سطح است',
  phase: 'فقط بین تهدیدها',
  not_found: 'ارتقا پیدا نشد',
};

/* ------------------------------------------------------------------ */
/* ترتیب موج‌ها و مراحل                                                */
/* ------------------------------------------------------------------ */

export function levelThreatCount(level) {
  return level.waves.reduce((n, w) => n + w.threats.length, 0);
}

export function lineupOf(level) {
  return level.waves.map((w, wi) => ({
    wave: wi,
    unlockTools: w.unlockTools || [],
    threats: w.threats.map((t) => ({
      type: t.type,
      typeFa: BODY_TYPES[t.type].fa,
      noun: BODY_TYPES[t.type].noun,
      name: threatDisplayName({ type: t.type, diameter: t.diameter }),
      diameter: t.diameter,
      lead: t.lead,
      sigma: t.sigma,
      energyMt: impactEnergyMt(t.type, t.diameter),
    })),
  }));
}

export function wavePreview(wave, upgrades = { tracking: 1 }) {
  const mult = upgradeValue('tracking', upgrades.tracking || 1, 'mult');
  return wave.threats.map((t) => ({
    type: t.type,
    typeFa: BODY_TYPES[t.type].fa,
    noun: BODY_TYPES[t.type].noun,
    name: threatDisplayName({ type: t.type, diameter: t.diameter }),
    diameter: t.diameter,
    lead: t.lead,
    sigma: Math.round(t.sigma * mult * 100) / 100,
    energyMt: impactEnergyMt(t.type, t.diameter),
  }));
}

/* ------------------------------------------------------------------ */
/* پیش‌نمایش زندهٔ ابزارها و تهدیدها                                   */
/* ------------------------------------------------------------------ */

/** پیش‌نمایش هر ابزار برای تهدید انتخاب‌شده (برای دکمه‌های داک و آزمون‌ها) */
export function getToolsPreview(state, body) {
  const upgrades = state.upgrades || {};
  const targetOk = !!(body && body.kind === 'primary' && !body.resolved);
  const nominal = targetOk ? nominalFor(body.trueB, body.e0, body.T0, body.T) : 0;
  const sigma = targetOk ? sigmaAt(body.sigma0, body.T0, body.T) : 0;
  const danger = targetOk ? dangerRadius(body.diameter) : 0;
  const safeEdge = danger + sigma;
  const active = state.phase === 'active';

  const list = [];
  for (const toolId of ['light', 'heavy', 'tractor']) {
    const isTractor = toolId === 'tractor';
    const def = isTractor ? TRACTOR : IMPACTORS[toolId];
    const inLevel = !!state.level && state.level.tools.includes(toolId);
    const unlocked = inLevel && Array.isArray(state.availableTools) && state.availableTools.includes(toolId);
    const cost = def.cost;
    const item = {
      tool: toolId,
      kind: isTractor ? 'tractor' : 'impactor',
      fa: def.fa,
      short: def.short,
      color: def.color,
      desc: def.desc,
      cost,
      inLevel,
      unlocked,
      reason: null,
      readyIn: 0,
      dv: 0,
      db: 0,
      Timpact: 0,
      D: 0,
      fractureRisk: false,
      newNominal: nominal,
      clears: false,
      clearsDanger: false,
    };

    if (targetOk) {
      if (isTractor) {
        const rate = tractorRate(upgrades.tractor || 1);
        const D = Math.max(0, body.T - TRACTOR.travel);
        item.D = D;
        item.Dmax = D;
        item.db = tractorDeflectionAt(D, rate);
        item.rate = rate;
      } else {
        const pMult = upgradeValue('payload', upgrades.payload || 1, 'mult');
        const Timp = body.T - def.travel;
        item.Timpact = Timp;
        item.dv = impactorDeltaV(body.type, body.mass * (body.massFactor || 1), toolId, pMult);
        item.db = impactorDeflectionAt(item.dv, Timp);
        item.fractureRisk = !body.fractured && item.dv > BODY_TYPES[body.type].fracture;
      }
      item.newNominal = nominal + item.db;
      item.clears = item.newNominal + 1e-9 >= safeEdge;
      item.clearsDanger = item.newNominal >= danger;
    }

    if (!inLevel) item.reason = 'unavailable';
    else if (!unlocked) item.reason = 'locked';
    else if (!active) item.reason = 'inactive';
    else if (!targetOk) item.reason = 'no_target';
    else if (isTractor && body.tractor) item.reason = 'active';
    else if (body.T - def.travel <= MIN_IMPACT_MARGIN) item.reason = 'late';
    else if (!isTractor && state.cooldowns && state.cooldowns[toolId] > 1e-6) {
      item.reason = 'cooldown';
      item.readyIn = state.cooldowns[toolId];
    } else if (state.budget < cost) item.reason = 'budget';
    item.ok = item.reason === null;
    list.push(item);
  }
  return list;
}

/** نمای یک تهدید اصلی برای کارت رابط و صحنه */
export function getThreatView(state, body, selectedTi = null) {
  const T = Math.max(0, body.T);
  const nominal = nominalFor(body.trueB, body.e0, body.T0, T);
  const sigma = sigmaAt(body.sigma0, body.T0, T);
  const danger = dangerRadius(body.diameter);
  const pHit = body.resolved ? (body.outcome === 'impact' ? 1 : 0) : impactProbability(nominal, sigma, danger);
  const safeEdge = danger + sigma;
  const needed = Math.max(0, safeEdge - nominal);
  const typeDef = BODY_TYPES[body.type];
  const status = body.resolved
    ? body.outcome === 'impact'
      ? 'hit'
      : 'resolved'
    : pHit >= 0.35
      ? 'danger'
      : pHit > 0.0005
        ? 'warn'
        : 'safe';
  const children = state.bodies
    .filter((b) => b.kind === 'fragment' && b.ti === body.ti && b.waveId === body.waveId)
    .sort((a, b) => (a.fragmentIndex || 0) - (b.fragmentIndex || 0))
    .map((f) => ({
      id: f.id,
      name: threatDisplayName({ type: f.type, diameter: f.diameter, kind: 'fragment' }),
      diameter: f.diameter,
      trueB: f.trueB,
      danger: dangerRadius(f.diameter),
      dangerous: f.trueB < dangerRadius(f.diameter) && f.diameter >= BURNUP_DIAMETER,
      interceptable: f.diameter >= BURNUP_DIAMETER && f.diameter <= PD_MAX_DIAMETER,
      burnup: f.diameter < BURNUP_DIAMETER,
      resolved: f.resolved,
      outcome: f.outcome,
      pdTargeted: !!f.pdTargeted,
    }));
  return {
    id: body.id,
    ti: body.ti,
    name: threatDisplayName({ type: body.type, diameter: body.diameter }),
    type: body.type,
    typeFa: typeDef.fa,
    noun: typeDef.noun,
    color: typeDef.color,
    diameter: body.diameter,
    massTons: Math.round((body.mass * (body.massFactor || 1)) / 1000),
    energyMt: impactEnergyMt(body.type, body.diameter),
    T,
    lead: body.T0,
    nominal,
    sigma,
    danger,
    safeEdge,
    needed,
    pHit,
    status,
    fractured: !!body.fractured,
    selected: selectedTi === body.ti,
    resolved: body.resolved,
    outcome: body.outcome,
    trueB: body.trueB, // فقط برای صحنهٔ سه‌بعدی؛ رابط کاربری آن را نمایش نمی‌دهد
    tractor: body.tractor
      ? {
          inbound: body.tractor.inbound,
          towing: !!body.tractor.towing,
          dv: body.tractor.dv,
          db: body.tractor.db,
          rate: body.tractor.rate,
        }
      : null,
    hitBy: (body.hitBy || []).map((h) => ({ ...h })),
    children,
  };
}

/** ساخت عکس‌فوری (snapshot) از وضعیت شبیه‌سازی برای رابط و صحنه */
export function buildSnapshot(state, selectedTi = 0) {
  const primaries = state.bodies.filter((b) => b.kind === 'primary' && (state.wave ? b.waveId === state.wave.id : false));
  let sel = primaries.find((b) => b.ti === selectedTi) ? selectedTi : null;
  if (sel === null && primaries.length) sel = primaries[0].ti;
  const threats = primaries
    .sort((a, b) => a.ti - b.ti)
    .map((b) => getThreatView(state, b, sel));
  const selectedBody = sel !== null ? primaries.find((b) => b.ti === sel) : null;
  const tools = getToolsPreview(state, selectedBody || null);
  const waveDef = state.level && state.waveIndex >= 0 ? state.level.waves[state.waveIndex] : null;
  const nextWaveDef = state.level && state.phase === 'briefing' ? state.level.waves[state.waveIndex + 1] : null;
  const pd = state.pd
    ? {
        enabled: !!state.pd.enabled,
        charges: state.pd.charges,
        maxCharges: state.pd.maxCharges,
        recharge: state.pd.recharge,
        timer: state.pd.timer,
        timerPct: state.pd.recharge > 0 ? 1 - clamp(state.pd.timer / state.pd.recharge, 0, 1) : 0,
      }
    : { enabled: false, charges: 0, maxCharges: 0, recharge: 0, timer: 0, timerPct: 0 };

  return {
    phase: state.phase,
    level: {
      id: state.level.id,
      index: state.level.index,
      challenge: !!state.level.challenge,
      name: state.level.name,
      en: state.level.en,
      idea: state.level.idea,
      intro: state.level.intro,
      budget: state.level.budget,
      pd: !!state.level.pd,
      upgrades: state.level.upgrades || [],
      tools: state.level.tools || [],
    },
    waveIndex: state.waveIndex,
    waveCount: state.waves.length,
    time: state.time,
    budget: state.budget,
    health: state.health,
    upgrades: { ...state.upgrades },
    cooldowns: { ...state.cooldowns },
    availableTools: [...state.availableTools],
    selectedTi: sel,
    threats,
    tools,
    pd,
    wave: state.wave
      ? {
          index: state.wave.index,
          unlockTools: waveDef.unlockTools || [],
          startedAt: state.wave.startedAt,
        }
      : null,
    bodies: state.bodies.map((b) => {
      const T = Math.max(0, b.T);
      const isPrimary = b.kind === 'primary';
      return {
        id: b.id,
        kind: b.kind,
        ti: b.ti,
        waveId: b.waveId,
        fragmentIndex: b.fragmentIndex || 0,
        type: b.type,
        diameter: b.diameter,
        T,
        T0: b.T0,
        trueB: b.trueB,
        nominal: isPrimary ? nominalFor(b.trueB, b.e0, b.T0, T) : b.trueB,
        sigma: isPrimary ? sigmaAt(b.sigma0, b.T0, T) : 0,
        danger: dangerRadius(b.diameter),
        selected: isPrimary && b.ti === sel,
        resolved: b.resolved,
        outcome: b.outcome,
        fractured: !!b.fractured,
        tractor: b.tractor
          ? { inbound: b.tractor.inbound, towing: !!b.tractor.towing, db: b.tractor.db, dv: b.tractor.dv }
          : null,
        pdTargeted: !!b.pdTargeted,
      };
    }),
    projectiles: state.projectiles.map((p) => ({
      id: p.id,
      kind: p.kind,
      ti: p.ti,
      targetId: p.targetId,
      eta: p.eta,
      travel: p.travel,
    })),
    pdShots: state.pd && state.pd.shots ? state.pd.shots.map((s) => ({ targetId: s.targetId, eta: s.eta, ti: s.ti })) : [],
    briefing:
      state.phase === 'briefing' && nextWaveDef
        ? {
            nextWaveIndex: state.waveIndex + 1,
            isFirst: state.waveIndex < 0,
            isLast: state.waveIndex + 1 >= state.waves.length,
            unlockTools: nextWaveDef.unlockTools || [],
            threats: wavePreview(nextWaveDef, state.upgrades),
            lineup: lineupOf(state.level),
            threatCount: levelThreatCount(state.level),
          }
        : null,
    stats: { ...state.stats },
    result: state.result ? { ...state.result, log: state.result.log.map((e) => ({ ...e })) } : null,
    log: state.log.map((e) => ({ ...e })),
  };
}

/* ------------------------------------------------------------------ */
/* گزارش شکست و متن رویدادها                                           */
/* ------------------------------------------------------------------ */

export function failureSummary(result) {
  const impacts = (result && result.log ? result.log : []).filter((e) => e.kind === 'impact');
  const reasons = [];
  const tips = new Set();
  for (const e of impacts) {
    if (e.primary) {
      if (e.reason === 'never_acted') {
        reasons.push(`${e.name} بدون هیچ اقدامی به زمین رسید؛ مسیرش از ابتدا به سمت زمین بود.`);
        tips.add('پیش از رسیدن به ثانیه‌های آخر، ابزار مناسب را پرتاب کن.');
      } else if (e.reason === 'too_late') {
        reasons.push(`${e.name} با ${toFa(e.damage)} خسارت برخورد کرد؛ اقدام‌هایت خیلی دیرهنگام بودند و اثرشان به انحراف کافی نرسید.`);
        tips.add('زودهنگام پرتاب کن؛ همان ضربه در ۳۰ ثانیهٔ اول چند برابر اثر دارد.');
      } else if (e.reason === 'fractured') {
        reasons.push(`${e.name} بر اثر ضربهٔ سنگین شکست و بدنهٔ اصلی همچنان به زمین رسید.`);
        tips.add('روی جسم سست به‌جای یک ضربهٔ سنگین، چند ضربهٔ سبک بزن یا تراکتور گرانشی بفرست.');
      } else {
        reasons.push(`${e.name} با ${toFa(e.damage)} خسارت برخورد کرد؛ انحراف ایجادشده کمتر از حد امن بود.`);
        tips.add('اثر زندهٔ هر ابزار را روی دکمه‌اش ببین و تا بیرون رفتن کل دایرهٔ خطا ادامه بده.');
      }
    } else {
      reasons.push(`${e.name} (پاره‌سنگ) به زمین رسید؛ دفاع نقطه‌ای فقط پاره‌سنگ‌های تا ۵۰ متر را می‌زند و باید قبضهٔ آزاد داشته باشد.`);
      tips.add('با ارتقای «شبکهٔ دفاع نقطه‌ای» قبضه‌های بیشتری داشته باش یا جلوی شکستن جرم اصلی را بگیر.');
    }
  }
  if (!reasons.length) reasons.push('سلامت زمین به پایان رسید.');
  return { reasons, tips: [...tips], impacts };
}

export function logText(entry) {
  switch (entry.kind) {
    case 'impactor':
      return `برخورد ${entry.tool === 'heavy' ? 'کوبشی سنگین' : 'کوبشی سبک'} به ${entry.name}: +${rText(entry.db, 2)} R⊕`;
    case 'fracture':
      return `شکستن ${entry.name} به ${toFa(entry.fragments)} پاره‌سنگ`;
    case 'pdIntercept':
      return `دفاع نقطه‌ای ${entry.name} را مهار کرد`;
    case 'miss':
      return `عبور امن ${entry.name} (حاشیهٔ ${rText(Math.max(0, entry.margin), 2)} R⊕)`;
    case 'burn':
      return `${entry.name} در جو سوخت`;
    case 'impact':
      return `برخورد ${entry.name} به زمین: ${toFa(entry.damage)} خسارت`;
    default:
      return '';
  }
}

/* ------------------------------------------------------------------ */
/* محتوای علمی و آزمونک                                                */
/* ------------------------------------------------------------------ */

export const DEFENSE_FACTS = [
  {
    title: 'چرا زودتر بهتر است؟',
    text: 'یک تغییر سرعت کوچک (چند سانتی‌متر بر ثانیه) اگر سال‌ها پیش از برخورد اعمال شود، در طول زمان به هزاران کیلومتر انحراف تبدیل می‌شود؛ همان ضربه در هفته‌های آخر تقریباً بی‌اثر است. در بازی: Δb ≈ Δv × T.',
  },
  {
    title: 'مأموریت DART',
    text: 'در ۲۶ سپتامبر ۲۰۲۲ کاوشگر ۵۷۰ کیلوگرمی DART ناسا با سرعت حدود ۶٫۶ کیلومتر بر ثانیه به قمر کوچک دیمورفوس (۱۶۰ متر) کوبید. دورهٔ مداری‌اش ۳۲ دقیقه کوتاه شد و تغییر سرعت حدود ۲٫۷ میلی‌متر بر ثانیه بود. عامل تقویت تکانه (β) حدود ۳٫۶ اندازه‌گیری شد.',
  },
  {
    title: 'چرا کوبش می‌تواند بشکند؟',
    text: 'توده‌های سنگی سست از قطعات و خلل ساخته شده‌اند و در برابر ضربهٔ قوی می‌شکنند. پاره‌سنگ‌ها می‌توانند همچنان به زمین برسند؛ برای همین گاهی چند ضربهٔ کوچک بهتر از یک ضربهٔ بزرگ است.',
  },
  {
    title: 'تراکتور گرانشی',
    text: 'فضاپیما بدون برخورد، با کشش گرانشی متقابل سیارک را آرام می‌کشد. شتابی که به سیارک می‌دهد به جرم خود سیارک بستگی ندارد (a = G·M_فضاپیما / d²) اما بسیار کوچک است و به سال‌ها زمان نیاز دارد.',
  },
  {
    title: 'دفاع نقطه‌ای',
    text: 'رهگیرهای مداری آخرین خط پدافندند: پاره‌سنگ‌های کوچک را در واپسین ثانیه‌ها می‌زنند، اما برای جرم اصلی بزرگ بی‌اثرند. در بازی فقط پاره‌سنگ‌های کمتر از ۵۰ متر را می‌توانند مهار کنند.',
  },
  {
    title: 'سنگ‌های کوچک و جو زمین',
    text: 'اجسام کوچک‌تر از حدود ۲۰ متر معمولاً در جو می‌سوزند یا منفجر می‌شوند؛ چلیابینسک (۲۰۱۳) حدود ۲۰ متر و تونگوسکا (۱۹۰۸) حدود ۵۰ متر بود. در بازی آستانهٔ سوختن در جو ۱۶ متر در نظر گرفته شده است.',
  },
  {
    title: 'دایرهٔ خطا و احتمال برخورد',
    text: 'تلسکوپ‌ها با رصدهای بیشتر مدار را دقیق‌تر می‌کنند. در بازی دایرهٔ خطا با گذر زمان باریک می‌شود و «احتمال برخورد» از نسبت هم‌پوشانی آن با حلقهٔ خطر به دست می‌آید. احتمال صفر یعنی کل دایره بیرون حلقهٔ خطر است.',
  },
  {
    title: 'سادگی‌های بازی',
    text: 'زمان فشرده شده (هر ثانیه در سرعت ۱× ≈ ۳۰ روز)، اندازه‌ها برای خوانایی بزرگ‌نمایی شده‌اند، اثر ضربه‌ها خطی حساب می‌شود (Δb = Δv × T) و راستای بهینهٔ هل دادن ثابت است. اعداد برای بازی تنظیم شده‌اند، نه پیش‌بینی یک مأموریت واقعی.',
  },
];

export const DEFENSE_QUIZ = [
  {
    id: 'q1',
    q: 'کدام ضربه بیشترین انحراف را در لحظهٔ عبور ایجاد می‌کند؟',
    options: ['زودهنگام، حتی با کاوشگر سبک', 'دیرهنگام با کاوشگر سنگین', 'هر دو یکسان', 'فقط تراکتور گرانشی'],
    answer: 0,
    explain: 'انحراف با Δv ضربدر زمان باقی‌مانده زیاد می‌شود؛ پس زودتر یعنی اهرم بیشتر.',
  },
  {
    id: 'q2',
    q: 'چرا کاوشگر سنگین روی تودهٔ سنگی سست خطرناک است؟',
    options: ['چون به زمین نزدیک‌تر می‌شود', 'چون می‌تواند آن را بشکند و پاره‌سنگ بسازد', 'چون تراکتور را غیرفعال می‌کند', 'چون جرم سیارک را زیاد می‌کند'],
    answer: 1,
    explain: 'بدنهٔ سست در برابر ضربهٔ قوی می‌شکند و پاره‌سنگ‌ها می‌توانند همچنان به زمین برسند.',
  },
  {
    id: 'q3',
    q: 'کشش تراکتور گرانشی به کدام ویژگی سیارک بستگی ندارد؟',
    options: ['جرم سیارک', 'فاصلهٔ فضاپیما', 'جرم فضاپیما', 'هیچ‌کدام'],
    answer: 0,
    explain: 'شتاب کشش گرانشی برابر G·M_فضاپیما/d² است و جرم سیارک در آن ظاهر نمی‌شود.',
  },
  {
    id: 'q4',
    q: 'دفاع نقطه‌ای برای چه چیزی ساخته شده است؟',
    options: ['منحرف کردن جرم اصلی بزرگ', 'مهار پاره‌سنگ‌های کوچک در واپسین ثانیه‌ها', 'کشف سیارک‌ها', 'کشیدن آرام سیارک'],
    answer: 1,
    explain: 'رهگیرهای مداری فقط برای پاره‌سنگ‌های کوچک (≤ ۵۰ متر) کارسازند و آخرین خط‌اند.',
  },
];

export { getLevel, LEVELS, CHALLENGE_LEVEL, ALL_LEVELS, UPGRADE_ORDER, UPGRADES, BODY_TYPES, R_EARTH_KM, R_EARTH_M };
