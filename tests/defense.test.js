import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFENSE_FACTS,
  EARTH_MAX_HP,
  EARTH_RADIUS,
  ENEMY_TYPES,
  SELL_RATIO,
  SLOTS,
  START_CREDITS,
  TOTAL_WAVES,
  TOWER_MAX_LEVEL,
  TOWER_ORDER,
  TOWER_TYPES,
  WAVES,
  buildWaveQueue,
  damageAfterArmor,
  killScore,
  makeEnemyPath,
  pathLength,
  pathPoint,
  pathSpeedRate,
  sellValue,
  slotPosition,
  towerDps,
  towerStats,
  totalInvested,
  upgradeCost,
  waveClearBonus,
  waveEnemyCount,
  waveHasGiant,
  waveTitle,
} from '../src/games/defense/defenseData.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('defense arena has 12 orbital slots around a realistic Earth', () => {
  assert.equal(SLOTS.length, 12);
  assert.equal(new Set(SLOTS.map((s) => s.id)).size, 12);
  for (const s of SLOTS) {
    const p = slotPosition(s);
    const r = Math.hypot(p.x, p.z);
    assert.ok(r > EARTH_RADIUS * 1.7, `slot ${s.id} outside Earth`);
    assert.ok(r < 30, `slot ${s.id} inside camera playfield`);
    assert.ok(Math.abs(p.y) <= 5, `slot ${s.id} height`);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
  }
  const angles = SLOTS.map((s) => s.angle);
  assert.ok(new Set(angles.map((a) => a.toFixed(3))).size === 12, 'slots evenly spread');
  assert.ok(EARTH_RADIUS > 5 && EARTH_MAX_HP >= 10);
  assert.ok(START_CREDITS >= TOWER_TYPES.laser.cost, 'can afford at least one laser');
});

test('four tower types have sensible, growing stats and upgrade/sell economy', () => {
  assert.deepEqual(TOWER_ORDER, ['laser', 'railgun', 'missile', 'gravity']);
  for (const id of TOWER_ORDER) {
    const t = TOWER_TYPES[id];
    assert.ok(t.fa && t.en && t.role && t.desc, id);
    assert.ok(t.cost > 0 && t.color.startsWith('#'));
    const l1 = towerStats(id, 1);
    const l2 = towerStats(id, 2);
    const l3 = towerStats(id, 3);
    assert.equal(l1.level, 1);
    assert.equal(l1.damage, t.base.damage);
    assert.equal(l1.range, t.base.range);
    assert.ok(Math.abs(l1.fireRate - t.base.fireRate) < 1e-9);
    assert.ok(l2.damage > l1.damage && l3.damage > l2.damage, `${id} damage grows`);
    assert.ok(l2.range > l1.range && l3.range > l2.range, `${id} range grows`);
    assert.ok(l2.fireRate >= l1.fireRate && l3.fireRate >= l2.fireRate, `${id} fire rate grows`);
    assert.ok(towerDps(id, 3) > towerDps(id, 1), `${id} dps grows`);
    // سطح خارج از بازه به بازهٔ مجاز محدود می‌شود
    assert.equal(towerStats(id, 99).level, TOWER_MAX_LEVEL);
    assert.equal(towerStats(id, 0).level, 1);
    // ارتقا
    const c2 = upgradeCost(id, 1);
    const c3 = upgradeCost(id, 2);
    assert.ok(c2 > 0 && c3 > c2, `${id} upgrade cost grows`);
    assert.equal(upgradeCost(id, TOWER_MAX_LEVEL), null);
    assert.equal(totalInvested(id, 1), t.cost);
    assert.equal(totalInvested(id, 2), t.cost + c2);
    assert.equal(totalInvested(id, 3), t.cost + c2 + c3);
    assert.equal(sellValue(id, 1), Math.round(t.cost * SELL_RATIO));
    assert.ok(sellValue(id, 3) > sellValue(id, 2) && sellValue(id, 3) < totalInvested(id, 3));
  }
  // تعادل نقش‌ها
  assert.ok(TOWER_TYPES.laser.base.fireRate > TOWER_TYPES.railgun.base.fireRate * 3, 'laser fires much faster than railgun');
  assert.ok(TOWER_TYPES.railgun.base.damage > TOWER_TYPES.laser.base.damage * 3, 'railgun hits much harder');
  assert.ok(TOWER_TYPES.railgun.base.range > TOWER_TYPES.laser.base.range, 'railgun is longer ranged');
  assert.ok(TOWER_TYPES.missile.base.splash > 0, 'missile has splash');
  assert.ok(TOWER_TYPES.gravity.base.slow > 0 && TOWER_TYPES.gravity.base.slow < 1, 'gravity slows');
  // ارتقای تلهٔ گرانشی کندی را قوی‌تر می‌کند (ضریب کوچک‌تر)
  const g1 = towerStats('gravity', 1);
  const g3 = towerStats('gravity', 3);
  assert.ok(g3.slow < g1.slow, 'gravity slow strengthens with level');
  assert.ok(g3.slow >= 0.18 && g1.slow <= 1);
  assert.ok(g3.slowDur > g1.slowDur);
  assert.ok(towerStats('missile', 3).splash > towerStats('missile', 1).splash);
  assert.equal(towerStats('nope', 1), null);
  assert.equal(upgradeCost('nope', 1), null);
  assert.equal(sellValue('nope', 1), 0);
});

test('four enemy classes: armor, rewards, score and damage', () => {
  assert.deepEqual(Object.keys(ENEMY_TYPES), ['rock', 'comet', 'metal', 'giant']);
  for (const [id, e] of Object.entries(ENEMY_TYPES)) {
    assert.ok(e.fa && e.hp > 0 && e.speed > 0 && e.reward > 0 && e.damage > 0 && e.radius > 0, id);
    assert.ok(e.color.startsWith('#'));
    assert.ok(killScore(id) >= e.reward);
  }
  assert.ok(ENEMY_TYPES.comet.speed > ENEMY_TYPES.rock.speed, 'comet is fastest');
  assert.ok(ENEMY_TYPES.giant.hp > ENEMY_TYPES.metal.hp * 3, 'giant is toughest');
  assert.ok(ENEMY_TYPES.giant.damage > ENEMY_TYPES.rock.damage, 'giant hurts Earth more');
  assert.ok(ENEMY_TYPES.metal.armor > 0, 'metal is armored');
  assert.ok(Math.abs(damageAfterArmor('metal', 100) - 78) < 1e-9);
  assert.equal(damageAfterArmor('rock', 100), 100);
  assert.equal(damageAfterArmor('rock', 0.1), 1, 'minimum 1 damage');
  assert.equal(damageAfterArmor('unknown', 50), 50);
  assert.equal(killScore('rock'), ENEMY_TYPES.rock.reward * 10);
});

test('12 escalating waves: sorted queues, boss waves 10–12, bonuses', () => {
  assert.equal(WAVES.length, 12);
  assert.equal(TOTAL_WAVES, 12);
  let prevTotal = 0;
  for (let n = 1; n <= 12; n++) {
    const w = WAVES[n - 1];
    assert.equal(w.index, n);
    assert.ok(w.reward > 0 && w.hpMul >= 1);
    const q = buildWaveQueue(n);
    assert.ok(q.length === waveEnemyCount(n) && q.length > 0, `wave ${n} queue`);
    for (let i = 1; i < q.length; i++) {
      assert.ok(q[i].time >= q[i - 1].time, `wave ${n} sorted by time`);
    }
    assert.ok(q.every((e) => ENEMY_TYPES[e.type] && e.hpMul === w.hpMul));
    assert.ok(q.length >= prevTotal, `wave ${n} at least as large as previous`);
    prevTotal = q.length;
    assert.equal(waveHasGiant(n), n >= 10, `giant in wave ${n}`);
    assert.ok(waveTitle(n).includes('از ۱۲'));
  }
  assert.ok(buildWaveQueue(1).every((e) => e.type === 'rock'), 'wave 1 is rocks only');
  assert.ok(buildWaveQueue(12).length > buildWaveQueue(1).length * 4, 'final wave is far larger than the first');
  const all = WAVES.flatMap((w) => w.groups.map((g) => g.type));
  for (const t of Object.keys(ENEMY_TYPES)) assert.ok(all.includes(t), `enemy ${t} appears`);
  assert.ok(waveClearBonus(1) > 0 && waveClearBonus(3) > waveClearBonus(1));
  assert.ok(WAVES[11].hpMul > WAVES[0].hpMul);
  // ورودی خارج از بازه کلمپ می‌شود
  assert.deepEqual(buildWaveQueue(99), buildWaveQueue(12));
  assert.deepEqual(buildWaveQueue(-5), buildWaveQueue(1));
});

test('enemy paths are deterministic, spiral inward from deep space to Earth, and speed maps to path rate', () => {
  const a1 = makeEnemyPath(3, 5);
  const a2 = makeEnemyPath(3, 5);
  const b = makeEnemyPath(3, 6);
  assert.deepEqual(a1, a2);
  assert.notDeepEqual(a1, b);
  const p0 = pathPoint(a1, 0);
  const p1 = pathPoint(a1, 1);
  const r0 = Math.hypot(p0.x, p0.z);
  const r1 = Math.hypot(p1.x, p1.z);
  assert.ok(Math.abs(r0 - a1.rStart) < 1e-9);
  assert.ok(r1 < EARTH_RADIUS + 1 && r1 > EARTH_RADIUS * 0.8, 'ends just above Earth surface');
  assert.ok(r0 > r1);
  // مسیر پیوسته است
  let prev = pathPoint(a1, 0);
  for (let i = 1; i <= 20; i++) {
    const p = pathPoint(a1, i / 20);
    assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) < 10);
    prev = p;
  }
  // u خارج از بازه کلمپ می‌شود
  assert.deepEqual(pathPoint(a1, -1), pathPoint(a1, 0));
  assert.deepEqual(pathPoint(a1, 2), pathPoint(a1, 1));
  const len = pathLength(a1);
  assert.ok(len > 30 && len < 130, `path length ${len}`);
  const rate = pathSpeedRate(a1, ENEMY_TYPES.rock.speed);
  assert.ok(rate > 0);
  const fast = pathSpeedRate(a1, ENEMY_TYPES.comet.speed);
  assert.ok(fast > rate, 'faster enemy advances u faster');
});

test('defense science facts are present', () => {
  assert.ok(DEFENSE_FACTS.length >= 4);
  const joined = DEFENSE_FACTS.join(' ');
  assert.ok(joined.includes('DART'));
  assert.ok(joined.includes('سیارک'));
});

test('defense game wiring: route, lazy chunk, 3D scene, UI, CSS order, storage and landing card', () => {
  const app = read('src/App.jsx');
  const main = read('src/main.jsx');
  const storage = read('src/utils/storage.js');
  const landing = read('src/landing/Landing.jsx');
  const previews = read('src/landing/previews.jsx');
  const game = read('src/games/defense/DefenseGame.jsx');
  const scene = read('src/games/defense/defenseScene.js');
  const css = read('src/styles/defense.css');

  assert.ok(app.includes("defense: {"));
  assert.ok(app.includes("import('./games/defense/DefenseGame.jsx')"));
  assert.ok(app.includes("title: 'سپر زمین'"));
  assert.ok(main.includes("import './styles/defense.css';"));
  assert.ok(main.indexOf("styles/lab.css") > main.indexOf("styles/defense.css"));
  assert.ok(storage.includes("getBest('defense', 'default')"));
  assert.ok(landing.includes("title: 'سپر زمین'"));
  assert.ok(landing.includes('<DefensePreview />'));
  assert.ok(previews.includes('export function DefensePreview'));

  // صحنهٔ سه‌بعدی واقع‌گرایانه
  assert.ok(scene.includes('export function createDefenseScene'));
  assert.ok(scene.includes('createEarthMaterial'));
  assert.ok(scene.includes('createCloudMaterial'));
  assert.ok(scene.includes('createAtmosphereMaterial'));
  assert.ok(scene.includes('SmoothOrbit'));
  assert.ok(scene.includes('makeAsteroidGeometry'));
  for (const id of ['laser', 'railgun', 'missile', 'gravity']) assert.ok(scene.includes(`'${id}'`), `tower ${id}`);
  assert.ok(scene.includes('fireBeam') && scene.includes('updateMissiles') && scene.includes('firePulse'));
  assert.ok(scene.includes('Raycaster'));
  assert.ok(scene.includes('disposeScene(scene)'));

  // رابط کاربری: ساخت/ارتقا/فروش، امواج، پایان و رکورد
  assert.ok(game.includes('createDefenseScene'));
  assert.ok(game.includes('defense-canvas-host scene-container'));
  assert.ok(game.includes('شروع موج'));
  assert.ok(game.includes('BuildOption'));
  assert.ok(game.includes('TowerDetails'));
  assert.ok(game.includes('onUpgrade'));
  assert.ok(game.includes('onSell'));
  assert.ok(game.includes('submitBest(\'defense\', \'default\', score)'));
  assert.ok(game.includes('رکورد تازه!'));
  assert.ok(game.includes('دفاع دوباره'));
  assert.ok(game.includes('setSpeed'));
  assert.ok(css.includes('.defense-buy'));
  assert.ok(css.includes('@media (max-width: 920px)'));
  assert.ok(css.includes('@media (orientation: landscape) and (max-height: 560px)'));
});
