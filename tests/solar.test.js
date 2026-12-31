import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BODIES,
  BODY_BY_ID,
  COMETS,
  COMET_BY_ID,
  INFO_BY_ID,
  KUIPER_BELT,
  KUIPER_OBJECTS,
  OORT_CLOUD,
  PLANETS,
  SOLAR_MODES,
  REAL_MODEL,
  REAL_PLANETS,
  REAL_PLANET_BY_ID,
  PLANET_MOONS,
  realMotionVec,
  realPlanetDisplayRadius,
  realPlanetDisplayOrbit,
  realOrbitPeriodSeconds,
  realAngularSpeed,
  realSpinSpeed,
  realOrbitPosition,
  realOrbitPath,
  realHelixPoint,
  cometEarthDistanceAu,
  cometHeliocentricAu,
  cometScenePosition,
  displayRadiusForAu,
  jalaliToJulianDay,
  julianDayFromGregorian,
  solveKepler,
} from '../src/games/solar/solarData.js';
import { jalaliToGregorian } from '../src/utils/jalali.js';

test('Kuiper belt objects and regions carry complete scientific data', () => {
  assert.equal(BODIES.length, 19);
  assert.equal(KUIPER_OBJECTS.length, 6);
  assert.deepEqual(KUIPER_OBJECTS.map((b) => b.id), ['pluto', 'eris', 'haumea', 'makemake', 'quaoar', 'arrokoth']);
  assert.equal(PLANETS.length, 8);
  assert.ok(BODY_BY_ID.pluto && BODY_BY_ID.eris);
  for (const b of KUIPER_OBJECTS) {
    assert.equal(b.shape, 'kuiper');
    assert.ok(b.radius > 0 && b.orbit > 19.4, b.id);
    assert.ok(b.clue && b.hint && b.fact.length > 40, b.id);
    assert.ok(b.facts.length >= 12, `${b.id} facts`);
    assert.ok(b.orbitTilt > 0, `${b.id} inclined orbit`);
  }
  assert.ok(KUIPER_BELT.stats.length >= 8 && KUIPER_BELT.facts.length >= 4 && KUIPER_BELT.origin.length > 80);
  assert.ok(KUIPER_BELT.rangeFa.includes('۳۰') && KUIPER_BELT.rangeFa.includes('۵۰'));
  assert.ok(OORT_CLOUD.stats.length >= 8 && OORT_CLOUD.facts.length >= 4 && OORT_CLOUD.origin.length > 80);
  assert.ok(OORT_CLOUD.rangeFa.includes('۲٬۰۰۰') && OORT_CLOUD.rangeFa.includes('۱۰۰٬۰۰۰'));
  assert.ok(OORT_CLOUD.intro.includes('کروی'));
});

test('comets: orbital elements are self-consistent and Kepler solver is accurate', () => {
  assert.equal(COMETS.length, 6);
  assert.deepEqual(COMETS.map((c) => c.id), ['halley', 'encke', 'hale-bopp', 'hyakutake', '67p', '21p']);
  for (const c of COMETS) {
    assert.ok(c.fa && c.en && c.fact.length > 40 && c.facts.length >= 10, c.id);
    assert.ok(c.e > 0 && c.e < 1, `${c.id} bound ellipse`);
    const q = c.aAu * (1 - c.e);
    assert.ok(Math.abs(q - c.qAu) < 0.02 * c.qAu + 0.002, `${c.id} q ${q} vs ${c.qAu}`);
    const periodFromA = Math.pow(c.aAu, 1.5);
    assert.ok(Math.abs(periodFromA - c.periodYears) / c.periodYears < 0.02, `${c.id} period ${periodFromA} vs ${c.periodYears}`);
    assert.ok(c.iDeg >= 0 && c.iDeg <= 180 && c.tpJd > 2400000);
    assert.ok(INFO_BY_ID[c.id] && COMET_BY_ID[c.id]);
  }
  assert.ok(COMET_BY_ID.halley.iDeg > 90, 'Halley is retrograde');
  assert.ok(COMET_BY_ID.encke.periodYears < 4, 'Encke is the shortest-period comet');
  assert.ok(COMET_BY_ID['hale-bopp'].iDeg > 85 && COMET_BY_ID['hale-bopp'].iDeg < 95);

  // Kepler equation residual
  for (const [M, e] of [[0.2, 0.5], [1.7, 0.97], [3.0, 0.999], [-2.2, 0.3], [6.1, 0.8]]) {
    const E = solveKepler(M, e);
    const m = Math.atan2(Math.sin(M), Math.cos(M));
    assert.ok(Math.abs(E - e * Math.sin(E) - m) < 1e-8, `kepler ${M},${e}`);
  }
});

test('comet propagation: perihelion distance, periodicity and retrograde geometry', () => {
  for (const c of COMETS) {
    const atPeri = cometHeliocentricAu(c, c.tpJd);
    assert.ok(Math.abs(atPeri.rAu - c.qAu) < 1e-3, `${c.id} perihelion distance ${atPeri.rAu}`);
    const nextPeri = cometHeliocentricAu(c, c.tpJd + c.periodYears * 365.25);
    assert.ok(Math.abs(nextPeri.rAu - c.qAu) < 1e-3, `${c.id} next perihelion`);
    const aphelion = c.aAu * (1 + c.e);
    const atApo = cometHeliocentricAu(c, c.tpJd + (c.periodYears * 365.25) / 2);
    assert.ok(Math.abs(atApo.rAu - aphelion) / aphelion < 1e-3, `${c.id} aphelion`);
  }
  // Halley's next perihelion: 28 July 2061 (JD ~ 2473662.5)
  const jd2061 = julianDayFromGregorian(2061, 7, 28);
  const r = cometHeliocentricAu(COMET_BY_ID.halley, jd2061).rAu;
  assert.ok(r < 0.7, `Halley near perihelion in July 2061 (r=${r})`);
  // Halley at 2026 is far out near aphelion, beyond Neptune's orbit
  const jd2026 = julianDayFromGregorian(2026, 12, 19);
  const rNow = cometHeliocentricAu(COMET_BY_ID.halley, jd2026).rAu;
  assert.ok(rNow > 30 && rNow < 36, `Halley 2026 r=${rNow}`);
});

test('scene radial mapping is monotonic and compresses the outer solar system', () => {
  assert.equal(displayRadiusForAu(0), 0);
  assert.ok(Math.abs(displayRadiusForAu(1) - 6.3) < 1e-6);
  assert.ok(Math.abs(displayRadiusForAu(30.1) - 19.4) < 1e-6);
  let prev = -1;
  for (const r of [0, 0.5, 1, 5, 10, 20, 30, 40, 50, 100, 1000, 10000, 100000]) {
    const d = displayRadiusForAu(r);
    assert.ok(d > prev, `monotonic at ${r}`);
    prev = d;
  }
  assert.ok(displayRadiusForAu(50) - displayRadiusForAu(30.1) < 6, 'Kuiper compressed');
  assert.ok(displayRadiusForAu(100000) < 90, 'Oort fits in the scene');
  for (const c of COMETS) {
    const p = cometScenePosition(c, julianDayFromGregorian(2026, 12, 19));
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && p.rAu > 0);
    assert.ok(Math.hypot(p.x, p.y, p.z) < 90);
  }
});

test('Jalali date to Julian Day conversion and Earth distance estimate', () => {
  assert.equal(jalaliToJulianDay(1405, 9, 28), julianDayFromGregorian(2026, 12, 19));
  const g = jalaliToGregorian(1405, 9, 28);
  assert.deepEqual(g, { gy: 2026, gm: 12, gd: 19 });
  const jd = julianDayFromGregorian(2026, 12, 19);
  const d = cometEarthDistanceAu(COMET_BY_ID['67p'], jd);
  assert.ok(d > 1 && d < 10, `67P Earth distance ${d}`);
  const r = cometScenePosition(COMET_BY_ID['67p'], jd);
  assert.ok(r.rAu > 1 && r.rAu < 10);
  assert.ok(r.y !== 0, 'inclined orbit leaves the ecliptic plane');
});

test('real solar system model: section name, real planet data and compressed display orbits', () => {
  assert.equal(SOLAR_MODES.real.name, 'مدل واقعی منظومه شمسی');
  assert.equal(SOLAR_MODES.explore.id, 'explore');
  assert.equal(SOLAR_MODES.quiz.id, 'quiz');
  assert.ok(SOLAR_MODES.real.desc.includes('خورشید'));

  assert.equal(REAL_PLANETS.length, 8);
  assert.deepEqual(REAL_PLANETS.map((p) => p.id), ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
  for (const rp of REAL_PLANETS) {
    const b = BODY_BY_ID[rp.id];
    assert.ok(b && b.fa, rp.id);
    assert.ok(rp.periodDays > 0 && rp.orbitalSpeedKms > 4 && rp.orbitalSpeedKms < 50, `${rp.id} speed`);
    assert.ok(rp.rotationHours > 0 && rp.tiltDeg >= 0 && rp.tiltDeg <= 180, `${rp.id} rotation/tilt`);
    assert.ok(realPlanetDisplayOrbit(rp.id) > b.orbit * 0.5, `${rp.id} display orbit exists`);
    assert.ok(REAL_PLANET_BY_ID[rp.id] === rp);
  }
  assert.equal(REAL_PLANET_BY_ID.earth.periodDays, 365.25);
  assert.equal(REAL_PLANET_BY_ID.earth.orbitalSpeedKms, 29.8);
  assert.ok(REAL_PLANET_BY_ID.venus.retrograde && REAL_PLANET_BY_ID.uranus.retrograde);
  assert.ok(!REAL_PLANET_BY_ID.earth.retrograde);

  // ترتیب دوره‌های نمایشی مثل واقعیت است (عطارد تندترین، نپتون کندترین) و فشرده‌سازی نسبت‌ها را ملایم می‌کند
  const periods = REAL_PLANETS.map((p) => realOrbitPeriodSeconds(p.id));
  for (let i = 1; i < periods.length; i++) assert.ok(periods[i] > periods[i - 1], `period order at ${REAL_PLANETS[i].id}`);
  assert.ok(periods[7] / periods[0] < 60182 / 87.97, 'display periods are compressed');
  assert.ok(Math.abs(periods[2] - REAL_MODEL.earthOrbitSeconds) < 1e-9, 'Earth defines the display clock');

  // سرعت‌های واقعی و نمایشی
  assert.ok(REAL_MODEL.sunGalacticSpeedKms === 230 && REAL_MODEL.sunLocalSpeedKms === 20);
  assert.ok(REAL_MODEL.galacticYearMyr === 230);
  assert.ok(REAL_MODEL.motionSpeed > 0 && REAL_MODEL.wakeLength > 0);
  const v = realMotionVec();
  assert.ok(Math.abs(Math.hypot(v[0], v[1], v[2]) - 1) < 1e-6, 'motion direction is a unit vector');
  assert.ok(REAL_MODEL.facts.length >= 4);
  assert.ok(REAL_MODEL.facts.some((f) => f.text.includes('۲۳۰')));
  assert.ok(REAL_MODEL.facts.some((f) => f.text.includes('مارپیچ')));
});

test('real solar system model: orbits, spin direction and helical trails are mathematically consistent', () => {
  for (const rp of REAL_PLANETS) {
    const a = realPlanetDisplayOrbit(rp.id);
    const e = rp.eccentricity;
    assert.ok(e >= 0 && e < 0.25, `${rp.id} eccentricity`);
    const T = realOrbitPeriodSeconds(rp.id);
    assert.ok(Math.abs(realAngularSpeed(rp.id) * T - Math.PI * 2) < 1e-9, `${rp.id} angular speed`);
    // مدار بیضوی است: در حضیض (M=0) و اوج (M=π) فاصله دقیقاً a(1−e) و a(1+e) است (خورشید در کانون)
    const n = realAngularSpeed(rp.id);
    const m0 = (rp.meanAnomalyDeg * Math.PI) / 180;
    const pPeri = realOrbitPosition(rp.id, -m0 / n);
    const pApo = realOrbitPosition(rp.id, (Math.PI - m0) / n);
    const rPeri = Math.hypot(pPeri.x, pPeri.y, pPeri.z);
    const rApo = Math.hypot(pApo.x, pApo.y, pApo.z);
    assert.ok(Math.abs(rPeri - a * (1 - e)) < 1e-6, `${rp.id} perihelion ${rPeri} vs ${a * (1 - e)}`);
    assert.ok(Math.abs(rApo - a * (1 + e)) < 1e-6, `${rp.id} aphelion ${rApo} vs ${a * (1 + e)}`);
    const p0 = realOrbitPosition(rp.id, 0);
    const pT = realOrbitPosition(rp.id, T);
    assert.ok(Math.hypot(pT.x - p0.x, pT.y - p0.y, pT.z - p0.z) < 1e-6, `${rp.id} closes after one period`);
  }
  // قانون دوم کپلر: جابه‌جایی نزدیک حضیض (M≈0) از اوج (M≈π) در همان بازهٔ زمانی بیشتر است
  const mn = realAngularSpeed('mercury');
  const mm0 = (REAL_PLANET_BY_ID.mercury.meanAnomalyDeg * Math.PI) / 180;
  const tPeri = -mm0 / mn;
  const span = 0.04 / mn;
  const pA = realOrbitPosition('mercury', tPeri);
  const pB = realOrbitPosition('mercury', tPeri + span);
  const periMove = Math.hypot(pB.x - pA.x, pB.y - pA.y, pB.z - pA.z);
  const aA = realOrbitPosition('mercury', tPeri + (Math.PI - 0.04) / mn);
  const aB = realOrbitPosition('mercury', tPeri + Math.PI / mn);
  const apoMove = Math.hypot(aB.x - aA.x, aB.y - aA.y, aB.z - aA.z);
  assert.ok(periMove > apoMove * 1.5, `Mercury moves faster near perihelion (${periMove} vs ${apoMove})`);
  // مسیر کامل بیضی هم بسته است
  const path = realOrbitPath('mars');
  assert.ok(path.length >= 100);
  assert.ok(Math.hypot(path[0].x - path[path.length - 1].x, path[0].y - path[path.length - 1].y, path[0].z - path[path.length - 1].z) < 1e-6);
  // چرخش محوری: ناهید و اورانوس برعکس، مشتری از زمین سریع‌تر
  assert.ok(realSpinSpeed('earth') > 0 && realSpinSpeed('venus') < 0 && realSpinSpeed('uranus') < 0);
  assert.ok(Math.abs(realSpinSpeed('jupiter')) > Math.abs(realSpinSpeed('earth')));
  assert.ok(Math.abs(realSpinSpeed('venus')) < Math.abs(realSpinSpeed('earth')));

  // ردّ مارپیچ: نقطهٔ tau=۰ همان موقعیت کنونی است و نقاط گذشته به اندازهٔ V×tau عقب افتاده‌اند
  const t = 7.3;
  const tau = 2.5;
  const v = realMotionVec();
  for (const id of ['mercury', 'earth', 'jupiter']) {
    const now = realOrbitPosition(id, t);
    const helix0 = realHelixPoint(id, t, 0);
    assert.ok(Math.hypot(helix0.x - now.x, helix0.y - now.y, helix0.z - now.z) < 1e-9, `${id} helix head`);
    const past = realOrbitPosition(id, t - tau);
    const h = realHelixPoint(id, t, tau);
    const k = REAL_MODEL.motionSpeed * tau;
    assert.ok(Math.abs(h.x - (past.x - v[0] * k)) < 1e-9, `${id} helix x`);
    assert.ok(Math.abs(h.y - (past.y - v[1] * k)) < 1e-9, `${id} helix y`);
    assert.ok(Math.abs(h.z - (past.z - v[2] * k)) < 1e-9, `${id} helix z`);
    // ردّ مارپیچ دقیقاً به اندازهٔ V×tau در خلاف جهت حرکت خورشید جابه‌جا شده است
    const shift = (h.x - past.x) * v[0] + (h.y - past.y) * v[1] + (h.z - past.z) * v[2];
    assert.ok(Math.abs(shift + k) < 1e-9, `${id} trail shifts backward along the motion vector`);
  }
});

test('real solar system scene and UI: moving Sun 3D model wired as a third section without touching explore/quiz', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const scene = read('src/games/solar/realSolarSystemScene.js');
  const model = read('src/games/solar/RealSolarModel.jsx');
  const game = read('src/games/solar/SolarGame.jsx');
  const baseScene = read('src/games/solar/SolarScene.js');
  const css = read('src/styles/solar.css');

  for (const token of [
    'export function createRealSolarSystemScene',
    "assets/solar/",
    'createEarthMaterial',
    'createSunMaterial',
    'createStarfield',
    'createMilkyWay',
    'createSunGlow',
    'createSpaceEnvironment',
    'createLensFlare',
    'env.dispose()',
    'disposeScene(scene)',
    'disposeRenderer(renderer)',
    'readQualityParam',
    'realOrbitPosition',
    'realHelixPoint',
    'realSpinSpeed',
    'flowSpeed',
    'fieldSpeed',
    'setPaused(v)',
    'setSpeed(v)',
    'setShowOrbits(v)',
    'setShowTrails(v)',
    'setFocus(',
    'resetView()',
    'getBodyScreen(',
    "document.addEventListener('visibilitychange', onVisibility)",
    'prefers-reduced-motion: reduce',
  ]) {
    assert.ok(scene.includes(token), `realSolarSystemScene uses ${token}`);
  }
  assert.ok(scene.includes('samples: highQ ? 4'), 'MSAA quality tiers in the real model');
  assert.ok(!scene.includes('createSkybox'), 'clean starfield without skybox');

  for (const token of [
    'createRealSolarSystemScene',
    'مدل واقعی منظومه شمسی',
    'REAL_MODEL.facts',
    'realOrbitPeriodSeconds',
    'setPaused',
    'setShowTrails',
    'applyFocus',
    'real-chips',
    'real-controls',
    'setFocus(next)',
  ]) {
    assert.ok(model.includes(token), `RealSolarModel uses ${token}`);
  }
  // بخش تازه در بازی و نوار حالت اضافه شده و مدل آموزشی قبلی دست‌نخورده مانده است
  assert.ok(game.includes("import RealSolarModel from './RealSolarModel.jsx'"));
  assert.ok(game.includes('const enterReal'));
  assert.ok(game.includes("api.setSuspended(mode === 'real')"));
  assert.ok(game.includes("{phase === 'playing' && mode === 'real' && <RealSolarModel />}"));
  assert.ok(game.includes("mode === 'explore' ? 'کاوش آزاد' : mode === 'real' ? 'مدل واقعی منظومه شمسی' : 'چالش کارآگاه'"));
  assert.ok(game.includes('Object.values(SOLAR_MODES).map'));
  assert.ok(game.includes("if (chosen === 'quiz') startQuiz()"));
  assert.ok(game.includes('enterExplore();'));
  assert.ok(baseScene.includes('setSuspended(v)'));
  assert.ok(baseScene.includes('state.suspended'));
  assert.ok(css.includes('.real-model') && css.includes('.real-controls') && css.includes('.real-chips') && css.includes('.real-card'));
  assert.ok(css.includes('@media (max-width: 860px)') && css.includes('@media (orientation: landscape) and (max-height: 560px)'));
});

test('explore scene hides asteroid/Kuiper/Oort/comet layers and moons by default; toggles reveal them', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const game = read('src/games/solar/SolarGame.jsx');
  const scene = read('src/games/solar/SolarScene.js');
  // پیش‌فرض کاوش: همهٔ لایه‌های کمکی خاموش
  assert.ok(game.includes('const DEFAULT_LAYERS = { asteroids: false, kuiper: false, oort: false, comets: false, moons: false };'));
  assert.ok(game.includes('const QUIZ_LAYERS = { asteroids: true, kuiper: true, oort: false, comets: false, moons: false };'));
  for (const token of [
    "{ id: 'asteroids', fa: 'سیارک‌ها', region: 'asteroids' }",
    "{ id: 'kuiper', fa: 'کمربند کویپر', region: 'kuiper' }",
    "{ id: 'oort', fa: 'ابر اورت', region: 'oort' }",
    "{ id: 'comets', fa: 'دنباله‌دارها', region: 'comets' }",
    "{ id: 'moons', fa: 'قمرها', region: 'moons' }",
  ]) assert.ok(game.includes(token), `layer def ${token}`);
  assert.ok(game.includes("if (b.shape === 'asteroid') return !!layers.asteroids;"));
  assert.ok(game.includes("if (b.shape === 'kuiper') return !!layers.kuiper;"));
  assert.ok(game.includes("if (selectedBody && layerOfBody(selectedBody) === id)"));
  // صحنه: گروه‌ها و خطوط مداری با خاموش‌بودن لایه کاملاً پنهان می‌مانند
  assert.ok(scene.includes("layers: { kuiper: false, oort: false, comets: false, asteroids: false, moons: false }"));
  for (const token of [
    'beltGroup.visible = !!L.asteroids;',
    'kuiperGroup.visible = !!L.kuiper;',
    'oortGroup.visible = !!L.oort;',
    'cometLayerGroup.visible = !!L.comets;',
    'moonGroup.visible = !!L.moons;',
    'bd.orbitLine.visible = !!L.asteroids;',
    'bd.hit.visible = !!L.asteroids;',
    "const hidden = (b.shape === 'kuiper' && !L.kuiper) || (b.shape === 'asteroid' && !L.asteroids);",
    'const moonAnchors = {};',
    'if (state.layers.moons) {',
  ]) assert.ok(scene.includes(token), `scene layer token ${token}`);
  // قمرهای اصلی همهٔ سیارات دارای قمر
  assert.deepEqual(Object.keys(PLANET_MOONS), ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
  const total = Object.values(PLANET_MOONS).reduce((n, list) => n + list.length, 0);
  assert.ok(total >= 18, `at least 18 moons, got ${total}`);
  for (const [pid, list] of Object.entries(PLANET_MOONS)) {
    assert.ok(list.length >= 1, pid);
    for (const m of list) {
      assert.ok(m.id && m.fa && m.radius > 0 && m.orbit > 0 && m.period > 0, `${pid}/${m.id}`);
    }
  }
  assert.equal(PLANET_MOONS.earth[0].fa, 'ماه');
  assert.ok(PLANET_MOONS.neptune.some((m) => m.id === 'triton' && m.retrograde));
});

test('real model realism: varied real sizes, eccentric orbits and steeper real-like period ratios', () => {
  const radii = REAL_PLANETS.map((p) => realPlanetDisplayRadius(p.id));
  assert.ok(radii[4] > radii[2] * 2.5, 'Jupiter much larger than Earth');
  assert.ok(radii[2] > radii[0], 'Earth larger than Mercury');
  assert.ok(REAL_MODEL.periodExponent >= 0.5, 'less aggressive period compression than before');
  assert.ok(REAL_MODEL.displayOrbits.neptune / REAL_MODEL.displayOrbits.mercury >= 6, 'outer orbits spread more realistically');
  const eccs = REAL_PLANETS.map((p) => p.eccentricity);
  assert.ok(eccs.every((e) => e > 0 && e < 0.25));
  assert.ok(REAL_PLANET_BY_ID.mercury.eccentricity > 0.2 && REAL_PLANET_BY_ID.venus.eccentricity < 0.01);
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const scene = read('src/games/solar/realSolarSystemScene.js');
  assert.ok(scene.includes('realOrbitPath(rp.id, 200)'));
  assert.ok(scene.includes('realPlanetDisplayRadius(rp.id)'));
  assert.ok(!scene.includes('Math.cos(a) * r, Math.sin(a) * r * Math.sin(incl)'), 'old circular orbit line removed');
  const model = read('src/games/solar/RealSolarModel.jsx');
  assert.ok(model.includes('خروج از مرکز مدار (بیضی)'));
});

test('real model: every planet orbit lies in its own tilted plane (no single flat disc)', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const normals = {};
  const incls = [];
  for (const rp of REAL_PLANETS) {
    const incl = REAL_MODEL.displayInclDeg?.[rp.id];
    const node = REAL_MODEL.displayNodeDeg?.[rp.id];
    assert.ok(incl > 3 && incl < 30, `${rp.id} display inclination ${incl}`);
    assert.ok(node >= 0 && node < 360, `${rp.id} ascending node ${node}`);
    incls.push(incl);
    const path = realOrbitPath(rp.id, 360);
    assert.ok(path.length > 100);
    const a = path[0];
    const b = path[Math.floor(path.length / 3)];
    const c = path[Math.floor((path.length * 2) / 3)];
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const nx = ab.y * ac.z - ab.z * ac.y;
    const ny = ab.z * ac.x - ab.x * ac.z;
    const nz = ab.x * ac.y - ab.y * ac.x;
    const len = Math.hypot(nx, ny, nz);
    const n = { x: nx / len, y: ny / len, z: nz / len };
    normals[rp.id] = n;
    // همهٔ نقاط مسیر در همان صفحهٔ کج‌شده‌اند (فاصله از صفحه تقریباً صفر)
    for (const p of path) {
      assert.ok(Math.abs(p.x * n.x + p.y * n.y + p.z * n.z) < 1e-9, `${rp.id} path point off its plane`);
    }
    // کجی واقعی صفحه با incl هم‌خوان است: مؤلفهٔ عمودی نرمال برابر cos(incl) است
    assert.ok(Math.abs(Math.abs(n.y) - Math.cos((incl * Math.PI) / 180)) < 1e-6, `${rp.id} plane tilt`);
  }
  assert.equal(new Set(incls).size, REAL_PLANETS.length, 'each planet has its own inclination');
  let angledPairs = 0;
  const ids = REAL_PLANETS.map((p) => p.id);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = normals[ids[i]];
      const b = normals[ids[j]];
      const ang = (Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z))) * 180) / Math.PI;
      if (ang > 5) angledPairs++;
    }
  }
  assert.ok(angledPairs >= 10, `orbit planes visibly differ (${angledPairs} pairs above 5°)`);
  // واقعیت: ترتیب کجی عطارد > ناهید > زمین نیست؛ فقط باید داده برای همهٔ سیارات موجود باشد
  assert.ok(REAL_MODEL.facts.some((f) => f.title.includes('صفحهٔ خودش')));
  const scene = read('src/games/solar/realSolarSystemScene.js');
  assert.ok(scene.includes('realOrbitPath(rp.id, 200)'));
  const data = read('src/games/solar/solarData.js');
  assert.ok(data.includes('displayNodeDeg'));
});

test('real model: Sun motion through space is obvious with streaming star layers and long wake', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.ok(REAL_MODEL.motionSpeed >= 2.2, 'faster travel through space');
  assert.ok(REAL_MODEL.fieldSpeed >= 2.0, 'field stars stream at comparable pace');
  assert.ok(REAL_MODEL.wakeLength >= 16, 'longer glowing wake behind the Sun');
  assert.ok(REAL_MODEL.trailSeconds >= 15, 'longer helical trails');
  const v = realMotionVec();
  assert.ok(Math.abs(v[0]) > 0.8, 'motion mostly sideways on screen so the Sun leads the frame');
  const scene = read('src/games/solar/realSolarSystemScene.js');
  for (const token of [
    'createStreamLayer',
    'streamLayers',
    'updateStream(t, camPos)',
    'nearFade',
    'overviewOffset',
    'refreshOverviewTarget',
    'motionLabel',
  ]) {
    assert.ok(scene.includes(token), `real scene motion token ${token}`);
  }
  // ستاره‌های جاری در لایه‌های نزدیک و دور جداگانه‌اند و از کنار دوربین نرم محو می‌شوند
  assert.ok(scene.includes('uMin: -82') && scene.includes('uMin: -155'));
  assert.ok(scene.includes('wakeSprites'));
});

test('solar moons layer: slower orbits and clickable name labels beside each moon', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const all = Object.values(PLANET_MOONS).flat();
  assert.ok(all.length >= 18);
  for (const m of all) assert.ok(m.period >= 4, `${m.id} period ${m.period} is slow enough to follow`);
  assert.ok(PLANET_MOONS.earth[0].period >= 10, 'Moon takes its time');
  assert.ok(PLANET_MOONS.saturn.find((m) => m.id === 'titan').period >= 12);
  assert.ok(PLANET_MOONS.neptune.find((m) => m.id === 'triton').period >= 10);
  const scene = read('src/games/solar/SolarScene.js');
  for (const token of [
    "kind: 'moon'",
    'fa: mo.data.fa',
    'parentR,',
    'mo.mesh.rotation.y += dt * 0.12',
    'if (state.layers.moons && PLANET_MOONS[b.id])',
  ]) {
    assert.ok(scene.includes(token), `SolarScene moon token ${token}`);
  }
  const game = read('src/games/solar/SolarGame.jsx');
  for (const token of ["s.kind === 'moon'", 's-label--moon', 'selectedBody === s.parent', 'onSelect(s.parent)', '{s.fa}']) {
    assert.ok(game.includes(token), `SolarGame moon label token ${token}`);
  }
  const css = read('src/styles/solar.css');
  assert.ok(css.includes('.s-label--moon'));
});
