import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('constellation game is renamed and its mobile completion panel keeps the figure visible', () => {
  const app = read('src/App.jsx');
  const landing = read('src/landing/Landing.jsx');
  const game = read('src/games/constellation/ConstellationGame.jsx');
  const canvas = read('src/games/constellation/StarCanvas.js');
  const css = read('src/styles/constellation.css');
  for (const src of [app, landing, game]) {
    assert.ok(src.includes('خط‌نگار آسمان'), 'new title present');
    assert.ok(!src.includes('خط‌نگار صورفلکی آسمان'), 'old title removed');
  }
  // در موبایل، پایین بوم برای پنل کامل‌شدن رزرو می‌شود تا شکل نهایی بالای پنل بماند
  assert.ok(canvas.includes('Math.max(218, h * 0.52)'), 'mobile bottom padding reserved');
  assert.ok(css.includes('max-height: 44%'), 'mobile completion panel capped');
  assert.ok(css.includes('width: min(310px, 44%)'), 'landscape completion panel is a side panel');
});

test('solar system detective wrong-answer message no longer starts with "این"', () => {
  const solar = read('src/games/solar/SolarGame.jsx');
  assert.ok(solar.includes('showToast(`${wrongBody.fa} نیست! ${quizBody.hint}`'));
  assert.ok(!solar.includes('`این ${wrongBody.fa} نیست!'));
  assert.ok(!solar.includes("fa: 'این جسم'"));
});

test('eclipse lab tones down the Sun glare and removes extra guide lines', () => {
  const scene = read('src/games/eclipse/eclipseScene.js');
  assert.ok(scene.includes('createSunMaterial({ intensity: 0.9'));
  assert.ok(scene.includes('createSunGlow({ halo: haloTex, opacity: 0.24 })'));
  assert.ok(scene.includes('strength: 0.24'));
  assert.ok(scene.includes('threshold: 0.9'));
  assert.ok(!scene.includes('eclipticRing'), 'blue ecliptic ring removed');
  assert.ok(!scene.includes('خط دید مرجع'), 'reference Earth–Sun line removed');
  assert.ok(!scene.includes('group.add(mesh, lines)'), 'shadow-cone outline strokes removed');
});

test('skydome exposes a 12-zodiac-constellation layer toggle', () => {
  const game = read('src/games/skydome/SkyDomeGame.jsx');
  const scene = read('src/games/skydome/skyDomeScene.js');
  assert.ok(game.includes("id: 'zodiac', fa: '۱۲ صورت دایرةالبروج'"));
  assert.ok(game.includes('zodiac: false'), 'zodiac layer starts off');
  assert.ok(scene.includes('ZODIAC_CONSTELLATION_IDS.includes(c.id)'));
});

test('geocentric model adds a toggleable Sun orbit and removes decorative colored rings', () => {
  const data = read('src/games/geocentric/geocentricData.js');
  const scene = read('src/games/geocentric/geocentricScene.js');
  const game = read('src/games/geocentric/GeocentricGame.jsx');
  assert.ok(data.includes('export const GEO_SUN'));
  assert.ok(data.includes('export const GEO_BODIES'));
  assert.ok(game.includes('GEO_BODIES.filter((p) => !p.isSun).map'));
  assert.ok(scene.includes('GEO_BODIES.forEach'));
  assert.ok(scene.includes('createSunMaterial'));
  assert.ok(game.includes("useState('mercury')"));
  assert.ok(!scene.includes('ringSpecs'), 'decorative rings removed');
  assert.ok(!scene.includes('0xa78bfa') && !scene.includes('0x6fd6ff'), 'no extra colored rings left in model');
});

test('blackhole game adds fullscreen, zoom controls, pinch zoom and smaller mobile framing', () => {
  const game = read('src/games/blackhole/BlackholeGame.jsx');
  const scene = read('src/games/blackhole/blackholeScene.js');
  const css = read('src/styles/blackhole.css');
  assert.ok(game.includes('تمام‌صفحه'));
  assert.ok(game.includes('toggleFullscreen'));
  assert.ok(game.includes('bh-zoom__btn'));
  assert.ok(scene.includes('zoomBy(factor)'));
  assert.ok(scene.includes('isNarrowView() ? 248 : 102'));
  assert.ok(scene.includes('isNarrowView() ? 58 : 48'));
  assert.ok(scene.includes('pinchSpread'));
  assert.ok(css.includes('.bh-zoom'));
});

test('saturn landmark card is compact on mobile with expandable facts', () => {
  const game = read('src/games/saturn/SaturnGame.jsx');
  const css = read('src/styles/saturn.css');
  assert.ok(game.includes('st-lm__morebtn'));
  assert.ok(game.includes('lmExpanded'));
  assert.ok(css.includes('max-height: 30vh'));
  assert.ok(css.includes('top: 48px'));
});

test('landing lists all 20 games in the exact requested order in one list, one per row', () => {
  const landing = read('src/landing/Landing.jsx');
  const css = read('src/styles/landing.css');
  const order = [
    'کارآگاه منظومه شمسی',
    'انواع حرکت سیاره زمین در فضا',
    'ساختار اجرام منظومه شمسی',
    'سایه‌های ماه و خورشید',
    'راز فازهای ماه',
    'چرخ آسمان',
    'قطب‌نمای آسمان',
    'خط‌نگار آسمان',
    'شکارچی کانون بارش‌ها',
    'ماه‌نورد',
    'رصد هلال ماه نو',
    'خورشید و شفق‌های قطبی',
    'گذر عطارد و ناهید',
    'مدل زمین‌مرکزی',
    'دایرةالبروج و مدار زمین',
    'زندگی ستاره‌ها',
    'بال‌های کیوان',
    'لبهٔ افق',
    'نبرد بیگانگان',
    'سپر زمین',
  ];
  assert.equal(order.length, 20);
  const listStart = landing.indexOf('const list = [');
  assert.ok(listStart > 0, 'single games list');
  const listBlock = landing.slice(listStart, landing.indexOf('return list.map'));
  assert.ok(!landing.includes('primaryList'), 'old split list removed');
  assert.ok(!landing.includes('moreList'), 'old more list removed');
  let pos = -1;
  for (const title of order) {
    const idx = listBlock.indexOf(`title: '${title}'`);
    assert.ok(idx > pos, `order of ${title}`);
    pos = idx;
  }
  // همهٔ ۲۰ کارت در یک شبکه و بدون بخش دوم
  assert.ok(landing.includes('filteredGames.map(renderCard)'));
  assert.ok(!landing.includes('filteredPrimary') && !landing.includes('filteredMore'));
  // بازی تازهٔ سپر زمین با برچسب «تازه» در انتهای فهرست است
  const defenseBlock = listBlock.slice(listBlock.indexOf("id: 'defense'"));
  assert.ok(defenseBlock.includes('isNew: true'), 'defense is tagged new');
  // یک بازی در هر سطر: شبکه عمودی و کارت دو ستونی (پیش‌نمایش + متن)
  assert.ok(/\.games-grid\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s.test(css));
  assert.ok(/\.game-card\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(210px, 280px\) minmax\(0, 1fr\);/s.test(css));
  // آمار صفحه به ۲۰ بازی و ۱۹ صحنهٔ سه‌بعدی به‌روز شده است
  assert.ok(landing.includes('>۲۰<'));
  assert.ok(landing.includes('بیست بازی تعاملی'));
  assert.ok(landing.includes('>۱۹<'));
});

test('seven lab game routes (six 3D labs + defense) are registered, lazy-loaded, styled, tested and stored', () => {
  const app = read('src/App.jsx');
  const main = read('src/main.jsx');
  const storage = read('src/utils/storage.js');
  const routes = ['earthmotion', 'crescent', 'workshop', 'starlife', 'aurora', 'transit', 'defense'];
  for (const r of routes) {
    assert.ok(app.includes(`${r}: {`), `route ${r}`);
    assert.ok(main.includes(`styles/${r}.css`), `css ${r}`);
    assert.ok(storage.includes(`getBest('${r}'`), `best ${r}`);
  }
  for (const f of [
    'tests/earthmotion.test.js',
    'tests/crescent.test.js',
    'tests/workshop.test.js',
    'tests/starlife.test.js',
    'tests/aurora.test.js',
    'tests/transit.test.js',
  ]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  }
  assert.ok(main.includes("import './styles/lab.css';"));
  // lab.css باید پس از CSS بازی‌های تازه بیاید تا قاعده‌های موبایل/افقی برنده شوند
  assert.ok(main.indexOf("styles/lab.css") > main.indexOf("styles/transit.css"));
  assert.ok(main.indexOf("styles/lab.css") > main.indexOf("styles/defense.css"));
});

test('constellation sky map lets the figure be moved and zoomed out from under the text panel', () => {
  const engine = read('src/games/constellation/StarCanvas.js');
  const game = read('src/games/constellation/ConstellationGame.jsx');
  const css = read('src/styles/constellation.css');
  for (const token of [
    'function applyViewToLayout()',
    'function zoomAt(x, y, nextZoom)',
    'let panDrag = null;',
    'let pinch = null;',
    "canvas.addEventListener('wheel', onWheel, { passive: false });",
    'panBy(dx, dy)',
    'zoomBy(factor)',
    'resetView()',
    'getView()',
    'view = { zoom: 1, panX: 0, panY: 0 };',
  ]) assert.ok(engine.includes(token), `StarCanvas pan/zoom: ${token}`);
  assert.ok(game.includes('c-viewctl') && game.includes('zoomBy(1.18)') && game.includes('panBy(0, -38)') && game.includes('resetView()'));
  assert.ok(game.includes('c-viewctl') && game.includes("{phase === 'playing' && level && ("));
  assert.ok(css.includes('.c-viewctl') && css.includes('.c-viewctl__pad'));
});

test('meteor shower radiant sits exactly on the target constellation centre', () => {
  const scene = read('src/games/meteor/MeteorScene.js');
  const game = read('src/games/meteor/MeteorGame.jsx');
  assert.ok(scene.includes('function constellationEqCenter(id)'));
  assert.ok(scene.includes('const center = constId ? constellationEqCenter(constId) : null;'));
  assert.ok(scene.includes('const useRa = center ? center.raH : ra;'));
  assert.ok(scene.includes('state.radiantRa = useRa;'));
  assert.ok(game.includes('sceneApi?.showRadiant(shower.ra, shower.dec, shower.const);'));
});

test('skydome keeps only the yellow Sun daily path and drops planet/moon/ecliptic orbit lines', () => {
  const scene = read('src/games/skydome/skyDomeScene.js');
  const game = read('src/games/skydome/SkyDomeGame.jsx');
  assert.ok(scene.includes("addDiurnalArc(pathGroups.sun, sunDec, 0xffd166, { opacity: 0.85, label: 'مسیر روزانهٔ خورشید' });"));
  assert.ok(!scene.includes('pathGroups.moon') && !scene.includes('pathGroups.planets'));
  assert.ok(!scene.includes('eclipticGroup'));
  assert.ok(!game.includes("fa: 'مسیر ماه'") && !game.includes("fa: 'مسیر سیارات'") && !game.includes("fa: 'دایرةالبروج'"));
  assert.ok(game.includes('DEFAULT_LAYERS = { constellations: true, zodiac: false, sun: true }'));
});

test('metadata and version reflect 20 games and version 2.18.0', () => {
  const html = read('index.html');
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '2.18.0');
  assert.equal(read('docs/VERSION').trim(), '2.18.0');
  assert.ok(html.includes('۲۰ بازی'));
  assert.ok(!html.includes('۱۹ بازی'));
  assert.ok(!html.includes('۱۳ بازی'));
  assert.ok(html.includes('خط‌نگار آسمان'));
  assert.ok(html.includes('ساختار اجرام منظومهٔ شمسی'));
  assert.ok(html.includes('سپر زمین'));
});
