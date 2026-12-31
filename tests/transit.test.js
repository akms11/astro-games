import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PLANET_ORDER,
  SUN_ANGULAR_RADIUS_DEG,
  TRANSIT_EVENTS,
  TRANSIT_FACTS,
  TRANSIT_PLANETS,
  TRANSIT_QUIZ,
  eventJalali,
  transitContact,
  transitGeometry,
  transitPosition,
} from '../src/games/transit/transitData.js';

test('transit planets carry realistic orbital and apparent-size data', () => {
  assert.deepEqual(PLANET_ORDER, ['mercury', 'venus']);
  const m = TRANSIT_PLANETS.mercury;
  const v = TRANSIT_PLANETS.venus;
  assert.ok(Math.abs(m.orbitAu - 0.387) < 0.01 && Math.abs(m.inclinationDeg - 7.0) < 0.01);
  assert.ok(Math.abs(v.orbitAu - 0.723) < 0.01 && Math.abs(v.inclinationDeg - 3.39) < 0.01);
  assert.ok(m.angularRatio < v.angularRatio, 'Venus looks larger');
  assert.ok(v.angularRatio < 0.05 && m.angularRatio < 0.01);
  assert.ok(m.speedKmS > v.speedKmS);
  assert.ok(m.synodicDays > 100 && m.synodicDays < 120 && v.synodicDays > 580 && v.synodicDays < 590);
  assert.ok(SUN_ANGULAR_RADIUS_DEG > 0.26 && SUN_ANGULAR_RADIUS_DEG < 0.27);
});

test('transit geometry: central alignment gives a full transit, far from node gives none', () => {
  const g0 = transitGeometry('mercury', 0);
  assert.equal(g0.transit, true);
  assert.equal(g0.type, 'full');
  assert.ok(g0.impactDeg < 1e-9 && g0.bSolar < 1e-9);
  assert.ok(g0.maxOffsetForTransitDeg > 3 && g0.maxOffsetForTransitDeg < 4, `mercury window ${g0.maxOffsetForTransitDeg}`);
  const gFar = transitGeometry('mercury', 10);
  assert.equal(gFar.transit, false);
  assert.equal(gFar.type, 'none');
  assert.ok(gFar.bSolar > 2);
  // پنجرهٔ ناهید از عطارد باریک‌تر است
  const v0 = transitGeometry('venus', 0);
  assert.equal(v0.transit, true);
  assert.equal(v0.type, 'full');
  assert.ok(v0.maxOffsetForTransitDeg > 1.5 && v0.maxOffsetForTransitDeg < 2.0, `venus window ${v0.maxOffsetForTransitDeg}`);
  assert.ok(v0.maxOffsetForTransitDeg < g0.maxOffsetForTransitDeg);
  assert.equal(transitGeometry('venus', 2.5).transit, false);
  // حدوث گذر جزئی در لبهٔ پنجره
  const edge = transitGeometry('mercury', 3.48);
  assert.ok(edge.bSolar > 0.5 && edge.bSolar < 1.2);
  // تقارن بالا/پایین
  assert.ok(transitGeometry('mercury', 2).signedB > 0);
  assert.ok(transitGeometry('mercury', -2).signedB < 0);
});

test('transit path, contacts and four-contact sequence work', () => {
  const g = transitGeometry('mercury', 0);
  const p0 = transitPosition(g, 0);
  const p1 = transitPosition(g, 1);
  assert.ok(p0.x < 0 && p1.x > 0 && Math.abs(p0.y) < 1e-9);
  assert.ok(Math.abs(p1.x - p0.x - g.pathLengthSolar) < 1e-9);
  assert.equal(transitPosition(transitGeometry('mercury', 10), 0.5), null);
  assert.equal(transitContact(transitGeometry('mercury', 10), 0.5).phase, 'none');
  assert.equal(transitContact(g, 0).phase, 'pre');
  assert.equal(transitContact(g, 0.002).phase, 'ingress');
  assert.equal(transitContact(g, 0.5).phase, 'inside');
  assert.equal(transitContact(g, 0.997).phase, 'egress');
  assert.equal(transitContact(g, 1).phase, 'post');
});

test('real transit events list: historical and future Mercury and Venus transits with Jalali dates', () => {
  assert.ok(TRANSIT_EVENTS.mercury.length >= 6);
  assert.ok(TRANSIT_EVENTS.venus.length >= 7);
  for (const id of PLANET_ORDER) {
    const list = TRANSIT_EVENTS[id];
    const years = list.map((e) => e.gy);
    assert.deepEqual(years, [...years].sort((a, b) => a - b), `${id} sorted`);
    for (const ev of list) {
      assert.ok(ev.durationFa && ev.note.length > 15, ev.id);
      const j = eventJalali(ev);
      assert.ok(/^[۰-۹]+ /.test(j), `Jalali digits ${j}`);
    }
  }
  const v2004 = TRANSIT_EVENTS.venus.find((e) => e.gy === 2004);
  const v2012 = TRANSIT_EVENTS.venus.find((e) => e.gy === 2012);
  assert.equal(v2012.gy - v2004.gy, 8, 'Venus pair 8 years apart');
  assert.ok(TRANSIT_EVENTS.venus.some((e) => e.gy === 2117));
  assert.ok(TRANSIT_EVENTS.mercury.some((e) => e.gy === 2032));
  assert.ok(TRANSIT_EVENTS.venus.some((e) => e.gy === 1639));
  assert.ok(eventJalali(TRANSIT_EVENTS.mercury.find((e) => e.gy === 2032)).includes('۱۴۱۱'));
});

test('transit facts and quiz are well-formed', () => {
  assert.ok(TRANSIT_FACTS.length >= 6);
  assert.ok(TRANSIT_QUIZ.length >= 7);
  for (const q of TRANSIT_QUIZ) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 40, q.id);
  }
});

test('transit planets carry real eccentricities and the scene draws only the active planet on its real ellipse', () => {
  assert.ok(Math.abs(TRANSIT_PLANETS.mercury.eccentricity - 0.2056) < 1e-3);
  assert.ok(Math.abs(TRANSIT_PLANETS.venus.eccentricity - 0.0068) < 1e-4);
  assert.ok(TRANSIT_PLANETS.mercury.eccentricity > TRANSIT_PLANETS.venus.eccentricity * 10);
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const scene = read('src/games/transit/transitScene.js');
  const game = read('src/games/transit/TransitGame.jsx');
  const css = read('src/styles/transit.css');
  assert.ok(scene.includes('function orbitPoint(id, nu)'));
  assert.ok(scene.includes('const r = (a * (1 - e * e)) / (1 + e * Math.cos(nu));'));
  assert.ok(scene.includes('pts.push(orbitPoint(id, (i / 220) * Math.PI * 2));'));
  assert.ok(scene.includes('o.mesh.visible = !tele && sel;'));
  assert.ok(scene.includes('o.orbitLine.visible = !tele && sel;'));
  assert.ok(scene.includes('o.nodes.forEach((n) => { n.visible = !tele && sel; });'));
  assert.ok(game.includes('tr-planet-toggles') && game.includes('tr-planet-toggle'));
  assert.ok(game.includes('role="radio"') || game.includes("role='radio'"));
  assert.ok(game.includes('tr-planet-toggle__state') && game.includes('فعال') && game.includes('خاموش'));
  assert.ok(game.includes('transit-side-toggle') && game.includes('transit-more'));
  assert.ok(css.includes('height: min(52vh, 470px)'));
  assert.ok(css.includes('.transit-root .lab-overlay-badge.transit-view-badge'));
});
