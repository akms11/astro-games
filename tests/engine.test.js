import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
    'src/games/workshop/workshopScene.js',
    'src/games/earthmotion/earthMotionScene.js',
    'src/games/starlife/starLifeScene.js',
    'src/games/aurora/auroraScene.js',
    'src/games/transit/transitScene.js',
    'src/games/solar/SolarScene.js',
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
