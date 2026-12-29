import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const readBuf = (p) => readFileSync(new URL(`../${p}`, import.meta.url));

test('Babylon.js toolchain: TypeScript, WebGPU core, loaders and npm scripts are configured', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.dependencies['@babylonjs/core'], '@babylonjs/core installed');
  assert.ok(pkg.dependencies['@babylonjs/loaders'], '@babylonjs/loaders installed');
  assert.ok(pkg.devDependencies.typescript, 'typescript installed');
  assert.equal(pkg.scripts.typecheck, 'tsc --noEmit');
  assert.equal(pkg.scripts.assets, 'node scripts/build-babylon-assets.mjs');
  const ts = read('tsconfig.json');
  assert.ok(ts.includes('"strict": true'));
  assert.ok(ts.includes('"allowImportingTsExtensions": true'));
  assert.ok(ts.includes('vite/client'));
  assert.ok(existsSync(new URL('../scripts/build-babylon-assets.mjs', import.meta.url)));
});

test('Babylon engine wrapper prefers WebGPU and falls back automatically to WebGL2', () => {
  const src = read('src/engine/babylon/engine.ts');
  assert.ok(src.includes("from '@babylonjs/core/Engines/webgpuEngine'"));
  assert.ok(src.includes("from '@babylonjs/core/Engines/engine'"));
  assert.ok(src.includes('WebGPUEngine.IsSupportedAsync'));
  assert.ok(src.includes('initAsync()'));
  assert.ok(src.includes("backend: 'webgpu'"));
  assert.ok(src.includes("backend: 'webgl2'"));
  assert.ok(src.includes('renderer') && src.includes('webgl'));
  assert.ok(src.includes("import '@babylonjs/core/Culling/ray'"));
  assert.ok(src.includes('engine.multiRender'));
  assert.ok(src.includes('setHardwareScalingLevel') || read('src/games/workshop/workshopBabylonScene.ts').includes('setHardwareScalingLevel'));
});

test('Babylon engine modules cover PBR materials, HDR environment, shadows, post-processing, camera, particles and GLB loading', () => {
  const fx = read('src/engine/babylon/fx.ts');
  assert.ok(fx.includes('DefaultRenderingPipeline'));
  assert.ok(fx.includes('bloomEnabled'));
  assert.ok(fx.includes('depthOfFieldEnabled'));
  assert.ok(fx.includes('SSAO2RenderingPipeline'));
  assert.ok(fx.includes('TONEMAPPING_KHR_PBR_NEUTRAL'));
  assert.ok(fx.includes('chromaticAberrationEnabled'));
  assert.ok(fx.includes('grainEnabled'));

  const mats = read('src/engine/babylon/materials.ts');
  assert.ok(mats.includes("from '@babylonjs/core/Materials/PBR/pbrMaterial'"));
  assert.ok(mats.includes('PBRMATERIAL_ALPHABLEND'));
  assert.ok(mats.includes('ALPHA_ADD'));

  const cam = read('src/engine/babylon/orbitCamera.ts');
  assert.ok(cam.includes('ArcRotateCamera'));
  assert.ok(cam.includes('attachControl'));
  assert.ok(cam.includes('resetView'));
  assert.ok(cam.includes('CriticalSpring'));

  const tex = read('src/engine/babylon/textures.ts');
  for (const fn of ['getEarthMaps', 'getRockyMaps', 'getPlanetCanvas', 'getSunCanvas', 'getRingCanvas', 'getDeepSkyCanvas', 'makeLabelCanvas', 'canvasTexture']) {
    assert.ok(tex.includes(`export function ${fn}`), `textures.${fn}`);
  }
  assert.ok(tex.includes('DynamicTexture'));

  const particles = read('src/engine/babylon/particles.ts');
  assert.ok(particles.includes('ParticleSystem'));
  assert.ok(particles.includes('BLENDMODE_ADD'));
  assert.ok(particles.includes('createPlasmaSystem') && particles.includes('createStardust'));

  const assets = read('src/engine/babylon/assets.ts');
  assert.ok(assets.includes('SceneLoader.ImportMeshAsync'));
  assert.ok(assets.includes("@babylonjs/loaders/glTF/2.0/glTFLoader"));
});

test('workshop pilot is rebuilt on Babylon.js with cutaway layers, HDR shadows, 3D picking and GLB probe', () => {
  const game = read('src/games/workshop/WorkshopGame.jsx');
  const scene = read('src/games/workshop/workshopBabylonScene.ts');
  assert.ok(game.includes("from './workshopBabylonScene.ts'"));
  assert.ok(game.includes('onReady') && game.includes('onError'));
  assert.ok(game.includes('workshop-canvas-host scene-container'));
  assert.ok(!game.includes('<canvas'));
  assert.ok(!existsSync(new URL('../src/games/workshop/workshopScene.js', import.meta.url)), 'legacy Three.js workshop scene removed');
  assert.ok(scene.includes('export function createWorkshopScene'));
  assert.ok(scene.includes('PHI_LEN = Math.PI * 1.5'));
  assert.ok(scene.includes('function buildSphereShell'));
  assert.ok(scene.includes('function buildCutSector'));
  assert.ok(scene.includes('HDRCubeTexture'));
  assert.ok(scene.includes('createAstroEngine'));
  assert.ok(scene.includes('ShadowGenerator'));
  assert.ok(scene.includes('PBRMaterial'));
  assert.ok(scene.includes('scene.pick('));
  assert.ok(scene.includes('layerId'));
  assert.ok(scene.includes('loadGlb'));
  assert.ok(scene.includes('createPlasmaSystem'));
  assert.ok(scene.includes('createPostFx'));
  assert.ok(scene.includes('onPickLayer'));
  assert.ok(scene.includes('dispose()'));
  assert.ok(scene.includes('runRenderLoop'));
});

test('bundled Babylon assets: procedural HDR environment and animated GLB probe are valid', () => {
  const hdrUrl = new URL('../public/assets/env/astro_space_1k.hdr', import.meta.url);
  const glbUrl = new URL('../public/assets/models/workshop_probe.glb', import.meta.url);
  assert.ok(existsSync(hdrUrl), 'HDR environment exists');
  assert.ok(existsSync(glbUrl), 'probe GLB exists');
  const hdrHead = readBuf('public/assets/env/astro_space_1k.hdr').subarray(0, 128).toString('ascii');
  assert.ok(hdrHead.startsWith('#?RADIANCE'));
  assert.ok(hdrHead.includes('FORMAT=32-bit_rle_rgbe'));
  assert.ok(hdrHead.includes('-Y '));

  const glb = readBuf('public/assets/models/workshop_probe.glb');
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  const jsonLen = glb.readUInt32LE(12);
  assert.equal(glb.readUInt32LE(16), 0x4e4f534a);
  const json = JSON.parse(glb.toString('utf8', 20, 20 + jsonLen));
  assert.equal(json.asset.version, '2.0');
  assert.ok(json.materials.length >= 7, 'PBR materials in GLB');
  assert.ok(json.animations.length >= 1, 'GLB animation present');
  assert.ok(json.nodes.some((n) => n.name === 'DishHead'));
  assert.ok(json.nodes.some((n) => n.name === 'SolarArrays'));
  assert.equal(json.buffers[0].uri, undefined, 'self-contained binary buffer');
});
