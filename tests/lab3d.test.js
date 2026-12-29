import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orbitVisible } from '../src/games/geocentric/geocentricData.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('shared lab3d helpers exist and are used by the new 3D scenes', () => {
  const helper = read('src/engine/lab3d.js');
  for (const name of ['makeLabelSprite', 'makeGlowSprite', 'makeStarsPoints', 'makeSpiralGalaxy', 'disposeObjectTree']) {
    assert.ok(helper.includes(`export function ${name}`), name);
  }
  for (const p of [
    'src/games/workshop/workshopScene.js',
    'src/games/earthmotion/earthMotionScene.js',
    'src/games/crescent/crescentScene.js',
    'src/games/starlife/starLifeScene.js',
    'src/games/aurora/auroraScene.js',
    'src/games/transit/transitScene.js',
    'src/games/defense/defenseScene.js',
  ]) {
    const src = read(p);
    assert.ok(src.includes("from '../../engine/lab3d.js'"), `${p} imports lab3d`);
    assert.ok(src.includes('createComposer'), `${p} uses bloom composer`);
    assert.ok(src.includes('disposeScene(scene)'), `${p} disposes scene`);
  }
});

test('workshop 3D cutaway: game hosts a WebGL scene with a partial-sphere cutaway and two cut faces', () => {
  const game = read('src/games/workshop/WorkshopGame.jsx');
  const scene = read('src/games/workshop/workshopScene.js');
  assert.ok(game.includes("from './workshopScene.js'"));
  assert.ok(game.includes('createWorkshopScene'));
  assert.ok(game.includes('workshop-canvas-host scene-container'));
  assert.ok(!game.includes('<canvas'));
  assert.ok(scene.includes('PHI_LEN'));
  assert.ok(scene.includes('SphereGeometry(rOut, 96, 64, PHI_START, PHI_LEN)'));
  assert.ok(scene.includes('createSunMaterial'));
  assert.ok(scene.includes('SmoothOrbit'));
  assert.ok(scene.includes('raycast') || scene.includes('Raycaster'));
});

test('crescent 3D sky dome supports west and east horizon views and free 360° look-around', () => {
  const game = read('src/games/crescent/CrescentGame.jsx');
  const scene = read('src/games/crescent/crescentScene.js');
  assert.ok(game.includes("from './crescentScene.js'"));
  assert.ok(game.includes('createCrescentScene'));
  assert.ok(game.includes('crescent-canvas-host scene-container'));
  assert.ok(!game.includes('CrescentSkyCanvas'));
  assert.ok(game.includes("fa: 'غرب (غروب)', az: 270"));
  assert.ok(game.includes("fa: 'شرق (طلوع)', az: 90"));
  assert.ok(scene.includes('setSky'));
  assert.ok(scene.includes('setView(az, pitch, fov)'));
  assert.ok(scene.includes('pointermove') && scene.includes('pointerdown'));
  assert.ok(scene.includes('view.targetAz'));
  assert.ok(scene.includes('createSunMaterial'));
});

test('starlife 3D scenes cover every stellar stage visual', () => {
  const game = read('src/games/starlife/StarLifeGame.jsx');
  const scene = read('src/games/starlife/starLifeScene.js');
  assert.ok(game.includes("from './starLifeScene.js'"));
  assert.ok(game.includes('createStarLifeScene'));
  assert.ok(game.includes('star-canvas-host scene-container'));
  assert.ok(!game.includes('<canvas') && !game.includes('StarStageCanvas'));
  for (const kind of ['nebula', 'protostar', 'main', 'giant', 'supergiant', 'planetary', 'white-dwarf', 'supernova', 'neutron', 'blackhole']) {
    assert.ok(scene.includes(`'${kind}'`), `stage visual ${kind}`);
  }
  assert.ok(scene.includes('createStarShader'));
  assert.ok(scene.includes('SmoothOrbit'));
});

test('aurora 3D scene combines the Sun, solar wind, magnetosphere, Van Allen belts and polar aurora', () => {
  const game = read('src/games/aurora/AuroraGame.jsx');
  const scene = read('src/games/aurora/auroraScene.js');
  assert.ok(game.includes("from './auroraScene.js'"));
  assert.ok(game.includes('createAuroraScene'));
  assert.ok(game.includes('aurora-canvas-host scene-container'));
  assert.ok(!game.includes('<canvas') && !game.includes('AuroraCanvas'));
  assert.ok(game.includes("['overview', 'نمای کلی']"));
  assert.ok(game.includes("['earth', 'زمین و شفق']"));
  assert.ok(game.includes("['sun', 'خورشید']"));
  assert.ok(scene.includes('createSunMaterial'));
  assert.ok(scene.includes('createEarthMaterial'));
  assert.ok(scene.includes('makeGlowSprite'));
  assert.ok(scene.includes('TorusGeometry'));
  assert.ok(scene.includes('uStrength'));
  assert.ok(scene.includes('vanallen') && scene.includes('magnetosphere'));
  assert.ok(scene.includes('updateWind'));
});

test('transit 3D scene shows tilted Mercury and Venus orbits, nodes, and orbit/telescope views', () => {
  const game = read('src/games/transit/TransitGame.jsx');
  const scene = read('src/games/transit/transitScene.js');
  assert.ok(game.includes("from './transitScene.js'"));
  assert.ok(game.includes('createTransitScene'));
  assert.ok(game.includes('transit-canvas-host scene-container'));
  assert.ok(!game.includes('TransitSunCanvas') && !game.includes('OrbitDiagram'));
  assert.ok(game.includes('نمای مداری'));
  assert.ok(game.includes('نمای تلسکوپی'));
  assert.ok(scene.includes('TRANSIT_PLANETS'));
  assert.ok(scene.includes('makePlanetTexture'));
  assert.ok(scene.includes('orbitLine'));
  assert.ok(scene.includes('گرهٔ مداری'));
  assert.ok(scene.includes("state.view === 'telescope'"));
  assert.ok(scene.includes('transitGeometry') && scene.includes('transitPosition'));
  assert.ok(scene.includes('createSunMaterial') && scene.includes('createEarthMaterial'));
});

test('geocentric model: selecting any body (including via scene labels) hides the Sun orbit and all other orbits', () => {
  const game = read('src/games/geocentric/GeocentricGame.jsx');
  const data = read('src/games/geocentric/geocentricData.js');
  // منطق خالص: در حالت فوکوس فقط جسم انتخاب‌شده دیده می‌شود
  assert.equal(orbitVisible('all', 'sun'), true);
  assert.equal(orbitVisible('all', 'mars'), true);
  assert.equal(orbitVisible('mars', 'mars'), true);
  assert.equal(orbitVisible('mars', 'sun'), false);
  assert.equal(orbitVisible('mars', 'venus'), false);
  assert.equal(orbitVisible('sun', 'sun'), true);
  assert.equal(orbitVisible('sun', 'mars'), false);
  assert.ok(data.includes('return focus === \'all\' || focus === planetId;'));
  // انتخاب از چیپ یا برچسب صحنه هر دو مدار را منفرد می‌کنند
  const handleStart = game.indexOf('const handlePlanet = useCallback(');
  assert.ok(handleStart > 0);
  const handleBlock = game.slice(handleStart, handleStart + 700);
  assert.ok(handleBlock.includes('const nextFocus = id;'));
  assert.ok(handleBlock.includes('setOrbitFocus(nextFocus)'));
  assert.ok(game.includes('onPickPlanet={handlePlanet}'));
  assert.ok(game.includes('فقط مدار ${planet.fa}'));
  assert.ok(game.includes('handleOrbitAll'));
  assert.ok(game.includes('همهٔ مدارها'));
  assert.ok(game.includes('مدار خورشید و بقیهٔ سیارات پنهان می‌مانند'));
});
