import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('procedural textures cover realistic Earth, Moon, planets, galaxies, nebulae, rocks and skybox', () => {
  const tex = read('src/engine/textures.js');
  for (const name of [
    'makeEarthTextures',
    'makeMoonMaps',
    'makeMoonTexture',
    'makePlanetTexture',
    'makePlanetBump',
    'makeGalaxyTexture',
    'makeNebulaTexture',
    'makeRockMaps',
    'makeSkyboxTexture',
    'makeRingTexture',
  ]) {
    assert.ok(tex.includes(`export function ${name}`), `${name} exported`);
  }
  // Earth maps include normal and night light maps with cached canvases
  assert.ok(tex.includes('return { dayMap, nightMap, specMap, cloudMap, normalMap }'));
  assert.ok(tex.includes('buildEarthCanvases'));
  assert.ok(tex.includes('buildMoonCanvases'));
  assert.ok(tex.includes('_skyboxCache') || tex.includes('skybox'));
});

test('shared Three.js engine provides PBR environment, skybox, lens flare and filmic grading', () => {
  const three = read('src/engine/three.js');
  assert.ok(three.includes('export function createSpaceEnvironment'));
  assert.ok(three.includes('export function createSkybox'));
  assert.ok(three.includes('PMREMGenerator'));
  assert.ok(three.includes('uSharpen'));
  assert.ok(three.includes('uContrast'));
  assert.ok(three.includes('uSaturation'));
  assert.ok(three.includes('uTexel'));
  assert.ok(three.includes('normalMap') && three.includes('twilight'));
  const flare = read('src/engine/lensflare.js');
  assert.ok(flare.includes('export function createLensFlare'));
  assert.ok(flare.includes('function update(camera, lightWorldPos, strength = 1)'));
});

test('audio engine has reverb bus, richer SFX suite and ambience presets', () => {
  const audio = read('src/engine/audio.js');
  assert.ok(audio.includes('ConvolverNode') || audio.includes('createConvolver'));
  assert.ok(audio.includes('DynamicsCompressorNode') || audio.includes('createDynamicsCompressor'));
  for (const preset of ['space', 'earth', 'twilight', 'cosmos', 'aurora', 'defense', 'lunar', 'mars', 'temple']) {
    assert.ok(audio.includes(`  ${preset}: {`), `ambience preset ${preset}`);
  }
  for (const name of [
    'defenseLaser',
    'defenseRailgun',
    'defenseMissile',
    'defenseExplosion',
    'defenseGravity',
    'defenseBuild',
    'defenseUpgrade',
    'defenseSell',
    'defenseSlot',
    'defenseWave',
    'defenseBoss',
    'defenseHit',
    'defenseWaveClear',
    'defenseVictory',
    'defenseDefeat',
    'modeSwitch',
    'stageTurn',
    'bodySwitch',
    'layerPick',
    'sweep',
    'flare',
    'warp',
    'chime',
    'impact',
  ]) {
    assert.ok(audio.includes(name), `sfx ${name}`);
  }
  assert.ok(audio.includes('sounds.startAmbience = startAmbience'));
  assert.ok(audio.includes('sounds.stopAmbience = stopAmbience'));
});

test('photoreal 3D scenes use skybox, environment lighting and disposal', () => {
  for (const p of [
    'src/games/defense/defenseScene.js',
    'src/games/earthmotion/earthMotionScene.js',
    'src/games/starlife/starLifeScene.js',
    'src/games/aurora/auroraScene.js',
    'src/games/transit/transitScene.js',
    'src/games/eclipse/eclipseScene.js',
    'src/games/moon/MoonScene.js',
    'src/games/zodiac/ZodiacScene.js',
    'src/games/geocentric/geocentricScene.js',
  ]) {
    const src = read(p);
    assert.ok(src.includes('createSkybox'), `${p} adds skybox`);
    assert.ok(src.includes('createSpaceEnvironment'), `${p} adds environment lighting`);
    assert.ok(src.includes('makeSkyboxTexture'), `${p} uses shared skybox texture`);
    assert.ok(src.includes('env.dispose()'), `${p} disposes environment`);
  }
  for (const p of [
    'src/games/solar/SolarScene.js',
    'src/games/eclipse/eclipseScene.js',
    'src/games/moon/MoonScene.js',
    'src/games/zodiac/ZodiacScene.js',
    'src/games/earthmotion/earthMotionScene.js',
    'src/games/starlife/starLifeScene.js',
    'src/games/aurora/auroraScene.js',
    'src/games/transit/transitScene.js',
    'src/games/defense/defenseScene.js',
  ]) {
    assert.ok(read(p).includes('createLensFlare'), `${p} uses lens flare`);
  }
});

test('every game starts background ambience on start and stops it on unmount', () => {
  const games = {
    solar: 'space',
    eclipse: 'space',
    moon: 'earth',
    skydome: 'aurora',
    navigation: 'aurora',
    constellation: 'temple',
    meteor: 'cosmos',
    rover: 'lunar',
    saturn: 'cosmos',
    blackhole: 'cosmos',
    aliens: 'mars',
    geocentric: 'temple',
    zodiac: 'temple',
    earthmotion: 'earth',
    workshop: 'space',
    crescent: 'twilight',
    aurora: 'aurora',
    transit: 'space',
    starlife: 'cosmos',
    defense: 'defense',
  };
  for (const [id, preset] of Object.entries(games)) {
    const files = [
      `src/games/${id}/${id[0].toUpperCase()}${id.slice(1)}Game.jsx`,
      `src/games/${id}/${id[0].toUpperCase()}${id.slice(1).replace(/motion$/, 'Motion').replace(/life$/, 'Life')}Game.jsx`,
    ];
    const path =
      id === 'earthmotion'
        ? 'src/games/earthmotion/EarthMotionGame.jsx'
        : id === 'starlife'
          ? 'src/games/starlife/StarLifeGame.jsx'
          : id === 'skydome'
            ? 'src/games/skydome/SkyDomeGame.jsx'
            : id === 'blackhole'
              ? 'src/games/blackhole/BlackholeGame.jsx'
              : files[0];
    const src = read(path);
    assert.ok(src.includes(`sounds.startAmbience('${preset}'`), `${id} starts ${preset} ambience`);
    assert.ok(src.includes('sounds.stopAmbience()'), `${id} stops ambience on unmount`);
  }
});

test('moon and planet textures are upgraded with bump relief and Earth normal map', () => {
  for (const p of [
    'src/games/eclipse/eclipseScene.js',
    'src/games/moon/MoonScene.js',
    'src/games/zodiac/ZodiacScene.js',
    'src/games/geocentric/geocentricScene.js',
    'src/games/rover/roverScene.js',
  ]) {
    assert.ok(read(p).includes('earthTex.normalMap'), `${p} uses Earth normal map`);
  }
  assert.ok(read('src/games/transit/transitScene.js').includes("makePlanetBump('mercury')"));
  assert.ok(read('src/games/transit/transitScene.js').includes('teleStars'));
  assert.ok(read('src/games/solar/SolarScene.js').includes('makePlanetBump'));
});

test('rover lunar scene: procedural regolith PBR, smooth textured boulders, deep sky, lens flare and telemetry HUD', () => {
  const scene = read('src/games/rover/roverScene.js');
  const game = read('src/games/rover/RoverGame.jsx');
  assert.ok(scene.includes('buildRegolithCanvases') && scene.includes('normalMap: regolith.normalMap'));
  assert.ok(scene.includes('function makeBoulderGeo') && scene.includes("makeRockMaps('rock')"));
  assert.ok(scene.includes('createSpaceEnvironment') && scene.includes('createLensFlare'));
  assert.ok(scene.includes('makeNebulaTexture') && scene.includes('createMilkyWay'));
  assert.ok(scene.includes('PCFSoftShadowMap'));
  assert.ok(scene.includes('earthCloudMat') && scene.includes('createCloudMaterial'));
  assert.ok(scene.includes('boostLight') && scene.includes('uChroma.value'));
  assert.ok(!scene.includes('makeEnvironment'));
  assert.ok(game.includes('rv-speedo__dial') && game.includes('rv-objectives__bar'));
});

test('solar system game: real self-hosted textures, Earth shader stack, Saturn ring shadows, MSAA composer and quality tiers', () => {
  const scene = read('src/games/solar/SolarScene.js');
  const game = read('src/games/solar/SolarGame.jsx');
  const css = read('src/styles/solar.css');
  const three = read('src/engine/three.js');

  // رندرر و کمپوزر: MSAA، نسبت پیکسل و کیفیت
  assert.ok(three.includes('pixelRatioCap'));
  assert.ok(three.includes('samples = 0') && three.includes('WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples })'));
  assert.ok(scene.includes('samples: highQ ? 4'));
  assert.ok(scene.includes('readQualityParam'));
  assert.ok(scene.includes("sunLight.castShadow = !lowQ"));
  assert.ok(scene.includes('renderer.shadowMap.enabled = true'));

  // بافت‌های واقعی خودمیزبان + بارگذاری تنبل + نوار پیشرفت
  assert.ok(scene.includes('assets/solar/'));
  assert.ok(scene.includes('earth_day_1k.webp') && scene.includes('earth_night_1k.webp'));
  assert.ok(scene.includes('earth_clouds_1k.webp') && scene.includes('earth_normal_1k.webp') && scene.includes('earth_spec_1k.webp'));
  assert.ok(scene.includes('saturn_ring_2k.webp') && scene.includes('emissiveMap: saturnRingTex'));
  assert.ok(scene.includes('upgradeBodyTexture'));
  assert.ok(game.includes('onProgress') && game.includes('onReady'));
  assert.ok(game.includes('s-loader__bar') && game.includes('loadProgress'));

  // زمین: شیدر روز/شب، ابر جداگانه و جو؛ خورشید: نمای غنی‌تر؛ آسمان واحد بدون اسکای‌باکس بلوری
  for (const token of ['createEarthMaterial', 'createCloudMaterial', 'createAtmosphereMaterial', 'rich: true', 'createLensFlare']) {
    assert.ok(scene.includes(token), `SolarScene uses ${token}`);
  }
  assert.ok(!scene.includes('createSkybox') && !scene.includes('makeSkyboxTexture') && !scene.includes('createNebula'));
  assert.ok(three.includes('rich = false') && three.includes('uRich'));

  // توقف رندر در تب پنهان و احترام به کاهش حرکت
  assert.ok(scene.includes("document.addEventListener('visibilitychange', onVisibility)"));
  assert.ok(scene.includes('prefers-reduced-motion: reduce'));

  // رابط: پالت تازه، مودال‌های هم‌رنگ، کارت جمع‌شونده و پنل کنترل‌های تعاملی
  assert.ok(game.includes('className="solar-modal"') && game.includes('cardCollapsed') && game.includes('controlsOpen'));
  assert.ok(css.includes('#05070f') && css.includes('#ffb454') && css.includes('.solar-modal') && css.includes('.solar-root .s-tools.is-open'));

  // دارایی‌ها و اعتبارنامه
  for (const f of [
    'earth_day_2k.webp',
    'earth_day_1k.webp',
    'earth_night_2k.webp',
    'earth_clouds_1k.webp',
    'earth_normal_1k.webp',
    'earth_spec_1k.webp',
    'mercury_2k.webp',
    'venus_2k.webp',
    'mars_2k.webp',
    'jupiter_2k.webp',
    'saturn_2k.webp',
    'saturn_ring_2k.webp',
    'uranus_2k.webp',
    'neptune_2k.webp',
  ]) {
    assert.ok(statSync(new URL(`../public/assets/solar/${f}`, import.meta.url)).size > 1500, `${f} exists`);
  }
  const credits = read('public/assets/solar/CREDITS.md');
  assert.ok(credits.includes('Solar System Scope') && credits.includes('CC BY 4.0'));
  const script = read('scripts/build-solar-assets.mjs');
  assert.ok(script.includes('solarsystemscope.com/textures') && script.includes('earth_clouds_1k.webp'));
});
