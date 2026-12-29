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
    assert.ok(src.includes('خط‌نگار صورفلکی آسمان'), 'new title present');
    assert.ok(!src.includes('خط‌نگار آسمان'), 'old title removed');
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

test('eclipse lab tones down the Sun glare', () => {
  const scene = read('src/games/eclipse/eclipseScene.js');
  assert.ok(scene.includes('createSunMaterial({ intensity: 1.3'));
  assert.ok(scene.includes('createSunGlow({ halo: haloTex, opacity: 0.44 })'));
  assert.ok(scene.includes('strength: 0.34'));
  assert.ok(scene.includes('threshold: 0.84'));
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
  assert.ok(game.includes('GEO_BODIES.map'));
  assert.ok(scene.includes('GEO_BODIES.forEach'));
  assert.ok(scene.includes('createSunMaterial'));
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

test('landing lists the requested 12 games first, in order, one per row', () => {
  const landing = read('src/landing/Landing.jsx');
  const css = read('src/styles/landing.css');
  const order = [
    'کارگاه منظومه شمسی',
    'چرخ آسمان',
    'سایه‌های ماه و خورشید',
    'راز فازهای ماه',
    'قطب‌نمای آسمان',
    'مدل زمین مرکزی',
    'دایرةالبروج و مدار زمین',
    'خط‌نگار صورفلکی آسمان',
    'شکارچی کانون بارش‌ها',
    'ماه‌نورد',
    'بال‌های کیوان',
    'لبهٔ افق',
  ];
  const primaryBlock = landing.slice(landing.indexOf('const primaryList = ['), landing.indexOf('const moreList = ['));
  let pos = -1;
  for (const title of order) {
    const idx = primaryBlock.indexOf(`title: '${title}'`);
    assert.ok(idx > pos, `order of ${title}`);
    pos = idx;
  }
  // یک بازی در هر سطر: شبکه عمودی و کارت دو ستونی (پیش‌نمایش + متن)
  assert.ok(/\.games-grid\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s.test(css));
  assert.ok(/\.game-card\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(210px, 280px\) minmax\(0, 1fr\);/s.test(css));
});

test('six new game routes are registered, lazy-loaded, styled, tested and stored', () => {
  const app = read('src/App.jsx');
  const main = read('src/main.jsx');
  const storage = read('src/utils/storage.js');
  const routes = ['earthmotion', 'crescent', 'workshop', 'starlife', 'aurora', 'transit'];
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
});

test('metadata and version reflect 19 games and version 2.8.0', () => {
  const html = read('index.html');
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '2.8.0');
  assert.equal(read('docs/VERSION').trim(), '2.8.0');
  assert.ok(html.includes('۱۹ بازی'));
  assert.ok(!html.includes('۱۳ بازی'));
  assert.ok(html.includes('خط‌نگار صورفلکی آسمان'));
});
