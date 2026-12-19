import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOWERS, SHOWER_BY_ID } from '../src/games/meteor/meteorData.js';
import { LEVELS } from '../src/games/constellation/constellationData.js';
import { STAR_INFO, MYTH_INFO, DEEP_SKY } from '../src/games/constellation/constellationInfo.js';
import { BODIES } from '../src/games/solar/solarData.js';
import { BATTLE_PLANETS } from '../src/games/aliens/aliensData.js';
import { CRATERS, IRANIAN_CRATERS, ROVER_MISSIONS, TOTAL_CRATERS, CRATER_BY_ID } from '../src/games/rover/roverData.js';
import { MOON_EFFECTS, PHASES } from '../src/games/moon/moonData.js';
import { gregorianToJalali, JALALI_MONTHS } from '../src/utils/jalali.js';

test('all meteor showers carry a Jalali peak matching their Gregorian dates for 2026', () => {
  const expected = {
    per: [2026, 8, 12], gem: [2026, 12, 13], qua: [2026, 1, 3], ori: [2026, 10, 21], lyr: [2026, 4, 22],
    eta: [2026, 5, 5], dra: [2026, 10, 8], leo: [2026, 11, 17], urs: [2026, 12, 21], aur: [2026, 9, 1],
    peg: [2026, 4, 20], cyg: [2026, 8, 20],
  };
  for (const s of SHOWERS) {
    assert.ok(s.peakJalali && s.info && s.parent && s.zhr, s.id);
    assert.ok(JALALI_MONTHS.some((m) => s.peakJalali.includes(m)), s.id);
    const [gy, gm, gd] = expected[s.id];
    const j = gregorianToJalali(gy, gm, gd);
    assert.ok(s.peakJalali.includes(JALALI_MONTHS[j.jm - 1]), `${s.id} month ${s.peakJalali} vs ${JALALI_MONTHS[j.jm - 1]}`);
    assert.ok(s.peakJalali.includes(String(j.jd).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])), `${s.id} day ${s.peakJalali} vs ${j.jd}`);
  }
  assert.equal(Object.keys(SHOWER_BY_ID).length, SHOWERS.length);
});

test('every constellation level has named stars, info, myth and deep-sky objects', () => {
  assert.equal(LEVELS.length, 13);
  for (const l of LEVELS) {
    assert.ok(l.starList.length >= 2, `${l.id} named stars`);
    assert.ok(Object.keys(l.starNames).length === l.starList.length);
    assert.ok(l.myth && l.myth.title && l.myth.desc.length > 20, `${l.id} myth`);
    assert.ok(l.deepSky.length >= 1, `${l.id} deepSky`);
    for (const st of l.starList) {
      assert.ok(st.fa && st.mag && st.dist && st.info.length > 15, `${l.id}/${st.key}`);
    }
    for (const d of l.deepSky) assert.ok(d.name && d.type && d.desc.length > 15, `${l.id} dso`);
    assert.ok(l.starByKey && l.edges.length > 0);
  }
  assert.ok(Object.keys(MYTH_INFO).length === 13);
  assert.ok(Object.keys(DEEP_SKY).length === 13);
  assert.ok(Object.keys(STAR_INFO).length >= 50);
});

test('solar system bodies include weather/atmosphere/survival facts', () => {
  assert.equal(BODIES.length, 19);
  const asteroids = BODIES.filter((b) => b.shape === 'asteroid').map((b) => b.id);
  assert.deepEqual(asteroids, ['ceres', 'vesta', 'pallas', 'hygiea']);
  const kuiper = BODIES.filter((b) => b.shape === 'kuiper').map((b) => b.id);
  assert.deepEqual(kuiper, ['pluto', 'eris', 'haumea', 'makemake', 'quaoar', 'arrokoth']);
  for (const b of BODIES) {
    const keys = b.facts.map(([k]) => k);
    assert.ok(keys.includes('بارش و هوا'), `${b.id} weather`);
    assert.ok(keys.includes('زنده ماندن انسان'), `${b.id} survival`);
    assert.ok(keys.some((k) => k.includes('جو') || k.includes('دما') || k.includes('سطح')), `${b.id} atmosphere`);
    assert.equal(new Set(keys).size, keys.length, `${b.id} duplicate fact labels`);
    assert.ok(b.clue && b.hint && b.fact, b.id);
  }
});

test('alien battlefields define complete, distinct environments for four worlds', () => {
  assert.equal(BATTLE_PLANETS.length, 4);
  assert.deepEqual(BATTLE_PLANETS.map((p) => p.id), ['mars', 'venus', 'mercury', 'titan']);
  for (const p of BATTLE_PLANETS) {
    assert.ok(p.fa && p.en && p.tagline && p.desc.length > 30, p.id);
    assert.ok(p.stats.length >= 4, p.id);
    assert.ok(p.stats.some(([k]) => k === 'گرانش') && p.stats.some(([k]) => k === 'بارش و هوا'), p.id);
    assert.ok(p.facts.length >= 2, p.id);
    const e = p.env;
    for (const key of ['skyDayZ', 'skyDayH', 'skyNightZ', 'skyNightH', 'fogDay', 'fogNight', 'sunColor', 'hemiSkyDay', 'hemiGndDay']) {
      assert.ok(e[key], `${p.id}.${key}`);
    }
    assert.ok(e.fogDensity > 0 && e.fov >= 40 && e.fov <= 60, p.id);
    assert.equal(e.terrainBase.length, 3);
    assert.ok(e.ground && e.ground.base && e.ground.veinA, p.id);
    assert.ok(['night', 'always', 'never'].includes(e.starMode), p.id);
  }
  const titan = BATTLE_PLANETS.find((p) => p.id === 'titan');
  assert.equal(titan.env.showRingedPlanet, true);
  assert.ok(titan.env.fogDensity > BATTLE_PLANETS[0].env.fogDensity);
});

test('alien planets expose full environmental details and environment-specific creature designs', () => {
  const envKeys = ['atmosphere', 'temperature', 'pressure', 'composition', 'surface', 'radiation', 'gravity'];
  const kinds = new Set();
  for (const p of BATTLE_PLANETS) {
    assert.ok(p.envInfo, `${p.id} envInfo`);
    for (const k of envKeys) {
      assert.ok(typeof p.envInfo[k] === 'string' && p.envInfo[k].length > 4, `${p.id}.${k}`);
    }
    assert.ok(p.envInfo.source, `${p.id} source`);
    const c = p.creature;
    assert.ok(c && c.fa && c.en && c.desc.length > 40, `${p.id} creature`);
    assert.match(c.desc, /داستانی|خیالی/, `${p.id} fictional disclaimer`);
    assert.ok(c.traits.length >= 3, `${p.id} traits`);
    assert.ok(c.palette.body && c.palette.glow && c.palette.eye, `${p.id} palette`);
    assert.ok(c.ambient && c.ambient.color && c.ambient.rate > 0, `${p.id} ambient`);
    kinds.add(c.ambient.kind);
  }
  assert.ok(kinds.has('plasma') && kinds.has('ember') && kinds.has('spark') && kinds.has('cryo'));
  const venus = BATTLE_PLANETS.find((p) => p.id === 'venus');
  assert.ok(venus.creature.palette.emissive > 1, 'Venus plasma beings are strongly emissive');
  assert.ok(venus.envInfo.temperature.includes('۴۶۵'));
  const mars = BATTLE_PLANETS.find((p) => p.id === 'mars');
  assert.ok(mars.envInfo.pressure.includes('۰٫۶'));
  const titan = BATTLE_PLANETS.find((p) => p.id === 'titan');
  assert.ok(titan.envInfo.temperature.includes('۱۷۹'));
});

test('rover has 41 named craters (9 Iranian) with extended facts and 12 valid missions', () => {
  assert.equal(CRATERS.length, 41);
  assert.equal(TOTAL_CRATERS, 41);
  assert.equal(IRANIAN_CRATERS.length, 9);
  assert.ok(CRATER_BY_ID.azophi && CRATER_BY_ID.azophi.iranian && CRATER_BY_ID.azophi.fa.includes('آزوفی') && CRATER_BY_ID.azophi.en === 'Azophi');
  for (const c of CRATERS) {
    assert.ok(Array.isArray(c.extra) && c.extra.length >= 2, `${c.id} extra facts`);
    assert.ok(c.fact && c.who, c.id);
  }
  assert.equal(ROVER_MISSIONS.length, 12);
  for (const m of ROVER_MISSIONS) {
    assert.ok(m.targets.every((t) => CRATER_BY_ID[t]), `${m.id} targets`);
    assert.ok(m.time > 0 && m.crystals > 0, m.id);
  }
  assert.ok(ROVER_MISSIONS.find((m) => m.id === 'm11').targets.includes('azophi'));
});

test('moon effects bank and phases are complete', () => {
  assert.equal(PHASES.length, 8);
  assert.ok(MOON_EFFECTS.length >= 6);
  const ids = new Set(MOON_EFFECTS.map((e) => e.id));
  assert.equal(ids.size, MOON_EFFECTS.length);
  for (const fx of MOON_EFFECTS) {
    assert.ok(fx.title && fx.icon && fx.desc.length > 40, fx.id);
  }
  const all = MOON_EFFECTS.map((e) => e.title + e.desc).join(' ');
  for (const word of ['جزر و مد', 'محور', 'خواب', 'مرجان', 'گرفتگی']) assert.ok(all.includes(word), word);
});
