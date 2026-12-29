// صحنه سه‌بعدی دایرةالبروج: خورشید زنده، زمین با شیدر روز/شب، مدار رنگی فصل‌ها،
// حلقه دایرةالبروج با دوازده جایگاه هولوگرام و صورت‌های فلکی سه‌بعدی

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  projectToScreen,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeGlowTexture,
  makeStarTexture,
  makeHaloTexture,
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { AXIAL_TILT, clamp, degToRad, easeOutBack, shortestAngleDelta } from '../../utils/math.js';
import { ZODIACS, SEASONAL_POINTS, SEASON_COLORS } from './zodiacData.js';
import { CONSTELLATIONS } from './constellations.js';

const ORBIT_R = 5.6;
const RING_R = 11;
const EARTH_R = 0.62;
const SLOT_FIGURE_SIZE = 2.45;
const TWO_PI = Math.PI * 2;

/* ============================================================
   شیدر نوار حلقه دایرةالبروج (رنگ فصلی، خطوط مرزی و موج نور)
============================================================ */
function createRingBandMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vXY;
      void main() {
        vXY = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vXY;
      void main() {
        const float PI = 3.14159265;
        float r = length(vXY);
        float ang = atan(-vXY.y, vXY.x);
        if (ang < 0.0) ang += 2.0 * PI;
        float sectorF = ang / (PI / 6.0);
        float sector = floor(sectorF);
        vec3 cSpring = vec3(0.37, 0.89, 0.66);
        vec3 cSummer = vec3(1.0, 0.76, 0.30);
        vec3 cAutumn = vec3(1.0, 0.54, 0.36);
        vec3 cWinter = vec3(0.50, 0.83, 1.0);
        vec3 col = sector < 3.0 ? cSpring : (sector < 6.0 ? cSummer : (sector < 9.0 ? cAutumn : cWinter));
        // لبه‌های نرم داخلی و خارجی
        float edge = smoothstep(9.9, 10.18, r) * (1.0 - smoothstep(11.82, 12.1, r));
        // درخشش نزدیک دایره جایگاه‌ها (r = 11)
        float slotBand = exp(-pow((r - 11.0) / 0.32, 2.0));
        // خط مرزی هر ۳۰ درجه
        float bd = abs(fract(sectorF + 0.5) - 0.5) * (PI / 6.0) * 11.0;
        float border = 1.0 - smoothstep(0.0, 0.055, bd);
        // موج آرام نور
        float wave = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 0.55 + r * 0.5);
        // بخش‌های هر فصل کمی روشن‌تر از بقیه
        float segFade = 0.78 + 0.22 * cos((fract(sectorF * 0.3333) - 0.5) * 6.2831853);
        float a = edge * (0.028 + slotBand * 0.075 + wave * 0.012 + segFade * 0.012);
        a += border * edge * 0.3;
        gl_FragColor = vec4(col * (a * 1.6 + border * edge * 0.22), a);
      }
    `,
  });
}

/* ============================================================
   ساخت صحنه
============================================================ */
const _sunOrigin = new THREE.Vector3(0, 0, 0);

export function createZodiacScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 3000);

  const renderer = createRenderer(container);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.44,
    radius: 0.46,
    threshold: 0.84,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  // شعاع دوربین بر اساس نسبت ابعاد صحنه طوری تنظیم می‌شود که کل حلقه و برچسب‌هایش جا شوند
  function fitRadius(aspect) {
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const a = Math.max(0.35, aspect || 1);
    return Math.max(13.1 / tanHalf, 12.7 / (tanHalf * a));
  }
  const initialRadius = fitRadius(container.clientWidth / Math.max(1, container.clientHeight));

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.0,
    phi: 0.84,
    radius: initialRadius,
    minPhi: 0.2,
    maxPhi: 1.22,
    minRadius: 9,
    maxRadius: 52,
    damping: 7,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });
  let defaultRadius = initialRadius;
  const DEFAULT_PHI = 0.84;

  /* ---------- بافت‌ها ---------- */
  const earthTex = makeEarthTextures();
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const starTex = makeStarTexture(128);

  /* ---------- آسمان ---------- */
  const skybox = createSkybox(makeSkyboxTexture(), 620);
  scene.add(skybox);
  const lensFlare = createLensFlare({ color: 0xffe2b4, intensity: 1, size: 0.8, ghosts: 4 });
  scene.add(lensFlare.group);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);

  const field = createStarfield({ count: 2000, rMin: 130, rMax: 270, size: 2.1, opacity: 0.9, seed: 7 });
  skyGroup.add(field.points);

  const milky = createMilkyWay({ count: 2500, rMin: 160, rMax: 280, size: 1.7, opacity: 0.55, seed: 17, tilt: [0.92, 0.35, 0.58] });
  skyGroup.add(milky.group);

  const nebula = createNebula({ textures: { halo: haloTex }, radius: 235, seed: 5 });
  skyGroup.add(nebula);

  /* ---------- خورشید ---------- */
  const sunMat = createSunMaterial({ intensity: 1.25, speed: 1 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.02, 48, 48), sunMat);
  scene.add(sun);
  const sunGlow = createSunGlow({ halo: haloTex, opacity: 0.62 });
  sunGlow.scale.setScalar(0.95);
  scene.add(sunGlow);

  /* ---------- مدار زمین + کمان‌های فصل ---------- */
  const orbitGroup = new THREE.Group();
  scene.add(orbitGroup);

  const orbitPts = [];
  for (let i = 0; i <= 256; i++) {
    const t = (i / 256) * TWO_PI;
    orbitPts.push(new THREE.Vector3(Math.cos(t) * ORBIT_R, 0, Math.sin(t) * ORBIT_R));
  }
  const orbitLine = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitPts),
    new THREE.LineBasicMaterial({ color: 0x6fb9ff, transparent: true, opacity: 0.28 })
  );
  orbitGroup.add(orbitLine);

  // کمان‌های رنگی فصل‌ها (بر اساس جهت حرکت زمین)
  const seasonArcs = [
    { from: 180, to: 270, color: SEASON_COLORS.spring }, // اعتدال بهاری → انقلاب تابستانی
    { from: 270, to: 360, color: SEASON_COLORS.summer },
    { from: 0, to: 90, color: SEASON_COLORS.autumn },
    { from: 90, to: 180, color: SEASON_COLORS.winter },
  ];
  seasonArcs.forEach((arc) => {
    const pts = [];
    const r = ORBIT_R + 0.08;
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const a = degToRad(arc.from + ((arc.to - arc.from) * i) / steps);
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: arc.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    orbitGroup.add(line);
  });

  // فلش‌های جهت حرکت زمین
  const arrowGeo = new THREE.ConeGeometry(0.11, 0.34, 6);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x9adcff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending });
  const UP = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * TWO_PI + 0.2;
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.set(Math.cos(t) * ORBIT_R, 0.03, Math.sin(t) * ORBIT_R);
    const tangent = new THREE.Vector3(-Math.sin(t), 0, Math.cos(t)).normalize();
    arrow.quaternion.setFromUnitVectors(UP, tangent);
    orbitGroup.add(arrow);
  }

  /* ---------- حلقه دایرةالبروج ---------- */
  const ringGroup = new THREE.Group();
  scene.add(ringGroup);

  const bandMat = createRingBandMaterial();
  const band = new THREE.Mesh(new THREE.RingGeometry(9.9, 12.1, 180, 1), bandMat);
  band.rotation.x = -Math.PI / 2;
  band.position.y = 0.005;
  ringGroup.add(band);

  // دایره‌های مرزی
  const circlePts = (radius, y = 0.02) => {
    const arr = [];
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * TWO_PI;
      arr.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
    }
    return arr;
  };
  ringGroup.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePts(12.1)),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5 })
    )
  );
  ringGroup.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePts(9.9)),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.26 })
    )
  );

  // خط‌های نشانه مرز هر ۳۰ درجه (فقط روی لبه‌های داخلی و بیرونی نوار، تا وسط جایگاه‌ها را نپوشانند)
  for (let i = 0; i < 12; i++) {
    const a = degToRad(i * 30);
    const isCardinal = i % 3 === 0;
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: isCardinal ? 0.6 : 0.3,
      blending: THREE.AdditiveBlending,
    });
    const seg = (r1, r2) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(a) * r1, 0.03, Math.sin(a) * r1),
        new THREE.Vector3(Math.cos(a) * r2, 0.03, Math.sin(a) * r2),
      ]);
      ringGroup.add(new THREE.Line(geo, mat));
    };
    seg(9.9, isCardinal ? 10.35 : 10.22);
    seg(isCardinal ? 11.65 : 11.78, 12.1);
  }

  /* ---------- جایگاه‌های دوازده‌گانه ---------- */
  const slots = [];

  // استوانه بین دو نقطه (خط سه‌بعدی صورت فلکی)
  function tubeBetween(p1, p2, radius, material) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, true);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    return mesh;
  }

  function buildConstellation3D(zodiac) {
    const c = CONSTELLATIONS[zodiac.id];
    const group = new THREE.Group();
    const s = SLOT_FIGURE_SIZE;
    const baseY = s * 0.5 + 0.06;
    const color = new THREE.Color(zodiac.color);

    const lineMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    // صورت فلکی به‌صورت عمودی بالای جایگاه می‌ایستد و همیشه رو به دوربین است
    const toWorld = (p) => new THREE.Vector3((p[0] - 0.5) * s, baseY + (p[1] - 0.5) * s, 0);

    c.lines.forEach(([a, b]) => {
      const pa = toWorld(c.points[a]);
      const pb = toWorld(c.points[b]);
      group.add(tubeBetween(pa, pb, 0.044, lineMat));
      group.add(tubeBetween(pa, pb, 0.015, coreMat));
    });

    c.points.forEach((p, i) => {
      const pos = toWorld(p);
      const big = i % 3 === 0;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: starTex,
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.copy(pos);
      sp.scale.setScalar(big ? 0.68 : 0.52);
      group.add(sp);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(big ? 0.085 : 0.06, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      core.position.copy(pos);
      group.add(core);
    });

    return group;
  }

  function buildSlot(zodiac) {
    const lamRad = degToRad(zodiac.startDeg);
    const g = new THREE.Group();
    g.position.set(Math.cos(lamRad) * RING_R, 0.02, Math.sin(lamRad) * RING_R);
    g.rotation.y = -lamRad - Math.PI / 2;

    const color = new THREE.Color(zodiac.color);
    const emptyGroup = new THREE.Group();
    g.add(emptyGroup);

    // صفحه هولوگرام
    const plate = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = 0.02;
    plate.renderOrder = 2;
    emptyGroup.add(plate);

    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.86, 48), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.renderOrder = 3;
    emptyGroup.add(ring);

    const ringOuterMat = new THREE.MeshBasicMaterial({ color: 0x9fb4ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ringOuter = new THREE.Mesh(new THREE.RingGeometry(0.965, 0.99, 48), ringOuterMat);
    ringOuter.rotation.x = -Math.PI / 2;
    ringOuter.position.y = 0.03;
    ringOuter.renderOrder = 3;
    emptyGroup.add(ringOuter);

    // پرتو نور عمودی هنگام هاور
    const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.82, 1.1, 28, 1, true), beamMat);
    beam.position.y = 0.56;
    emptyGroup.add(beam);

    // صفحه نورانی زیر صورت فلکیِ نشسته (روی حلقه)
    const placedPlateMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const placedPlate = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40), placedPlateMat);
    placedPlate.rotation.x = -Math.PI / 2;
    placedPlate.position.y = 0.035;
    placedPlate.visible = false;
    g.add(placedPlate);

    const fillGroup = new THREE.Group();
    g.add(fillGroup);

    const hit = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 20),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    hit.rotation.x = -Math.PI / 2;
    hit.position.y = 0.08;
    g.add(hit);

    g.userData = {
      kind: 'slot',
      zodiacId: zodiac.id,
      sunDeg: zodiac.startDeg,
      color: zodiac.color,
      emptyGroup,
      fillGroup,
      placedPlate,
      placedPlateMat,
      plate,
      ring,
      ringMat,
      ringOuterMat,
      beam,
      beamMat,
      hit,
      placedId: null,
      hoverT: 0,
      pop: 1,
      rand: Math.random() * 6,
    };
    hit.userData.slotRef = g;
    scene.add(g);
    slots.push(g);
  }

  ZODIACS.forEach(buildSlot);

  /* ---------- نشانگرهای چهار نقطه فصلی ---------- */
  const seasonals = [];
  SEASONAL_POINTS.forEach((p) => {
    const theta = degToRad(p.theta);
    const grp = new THREE.Group();
    grp.position.set(Math.cos(theta) * ORBIT_R, 0, Math.sin(theta) * ORBIT_R);
    const col = new THREE.Color(p.color);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(1.7);
    halo.position.y = 0.62;
    grp.add(halo);

    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.19, 0),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
    );
    star.position.y = 0.62;
    star.scale.set(0.8, 1.5, 0.8);
    grp.add(star);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    core.position.y = 0.62;
    grp.add(core);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.05, 1.55, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = 0.78;
    grp.add(beam);

    const baseMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.37, 32), baseMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.04;
    grp.add(baseRing);

    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = 0.45;
    hit.userData = { kind: 'seasonal', id: p.id };
    grp.add(hit);

    grp.userData = { kind: 'seasonal', id: p.id, halo, star, core, beam, baseRing, baseMat, hit, hoverT: 0 };
    scene.add(grp);
    seasonals.push(grp);
  });

  /* ---------- زمین ---------- */
  const earthSystem = new THREE.Group();
  scene.add(earthSystem);

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.x = AXIAL_TILT;
  earthSystem.add(tiltGroup);

  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.75,
    sunDirection: [1, 0, 0],
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 64), earthMat);
  tiltGroup.add(earthMesh);

  const cloudMat = createCloudMaterial(earthTex.cloudMap, [1, 0, 0], 0.92);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.035, 48, 48), cloudMat);
  tiltGroup.add(cloudMesh);

  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.2, 1.9);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.22, 40, 40), atmoMat);
  earthSystem.add(atmoMesh);

  // محور چرخش
  const axisMat = new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.92 });
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.16, 8), axisMat);
  tiltGroup.add(axis);
  const axisGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.16, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffa268, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  tiltGroup.add(axisGlow);
  const northTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff6b6b }));
  northTip.position.y = 1.09;
  tiltGroup.add(northTip);
  const southTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), new THREE.MeshBasicMaterial({ color: 0x6fb9ff }));
  southTip.position.y = -1.09;
  tiltGroup.add(southTip);

  /* ---------- خط دید خورشید ظاهری ---------- */
  const sunLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const sunLine = new THREE.Line(
    sunLineGeo,
    new THREE.LineDashedMaterial({ color: 0xffe2a0, dashSize: 0.22, gapSize: 0.14, transparent: true, opacity: 0.6, depthWrite: false })
  );
  scene.add(sunLine);

  const apparentSun = new THREE.Group();
  const appHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffd785, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  appHalo.scale.setScalar(2.1);
  const appCore = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
  apparentSun.add(appHalo, appCore);
  scene.add(apparentSun);

  /* ---------- وضعیت ---------- */
  const state = {
    theta: 180,
    paused: true,
    speed: 1,
    targetTheta: null,
    hoverSunDeg: null,
    hoverSeasonalId: null,
    time: 0,
  };

  const earthPos = new THREE.Vector3();
  const sunDir = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();

  function refreshEarth() {
    const t = degToRad(state.theta);
    earthPos.set(Math.cos(t) * ORBIT_R, 0, Math.sin(t) * ORBIT_R);
    earthSystem.position.copy(earthPos);
    sunDir.copy(earthPos).multiplyScalar(-1).normalize();
    earthMat.uniforms.uSunDir.value.copy(sunDir);
    cloudMat.uniforms.uSunDir.value.copy(sunDir);
    atmoMat.uniforms.uSunDir.value.copy(sunDir);

    // نشانگر خورشید ظاهری: امتداد خط زمین → خورشید تا حلقه
    const mx = sunDir.x * RING_R;
    const mz = sunDir.z * RING_R;
    apparentSun.position.set(mx, 0.22, mz);
    const arr = sunLineGeo.attributes.position.array;
    arr[0] = earthPos.x; arr[1] = 0.05; arr[2] = earthPos.z;
    arr[3] = mx; arr[4] = 0.22; arr[5] = mz;
    sunLineGeo.attributes.position.needsUpdate = true;
    sunLine.computeLineDistances();
  }
  refreshEarth();

  /* ---------- کنترل‌ها: کلیک، هاور ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const slotHits = slots.map((s) => s.userData.hit);
  const seasonalHits = seasonals.map((s) => s.userData.hit);

  function setRayFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }

  function pick(e) {
    setRayFromEvent(e);
    const sh = raycaster.intersectObjects(seasonalHits, false);
    if (sh.length) return { kind: 'seasonal', id: sh[0].object.userData.id };
    const sl = raycaster.intersectObjects(slotHits, false);
    if (sl.length) {
      const ref = sl[0].object.userData.slotRef;
      return { kind: 'slot', zodiacId: ref.userData.zodiacId, placedId: ref.userData.placedId, sunDeg: ref.userData.sunDeg };
    }
    return null;
  }

  let downX = 0;
  let downY = 0;
  function onPointerDown(e) {
    downX = e.clientX;
    downY = e.clientY;
  }
  function onPointerUp(e) {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
    const hit = pick(e);
    if (!hit) return;
    if (hit.kind === 'seasonal') {
      if (callbacks.onSeasonalClick) callbacks.onSeasonalClick(hit.id);
    } else if (hit.kind === 'slot') {
      if (hit.placedId) {
        if (callbacks.onSlotClick) callbacks.onSlotClick(hit.placedId);
      } else if (callbacks.onEmptySlotClick) {
        callbacks.onEmptySlotClick(hit.sunDeg);
      }
    }
  }

  let hoverPending = false;
  let lastHoverKey = '';
  function onPointerMove(e) {
    if (orbit._pointers.size > 0) return;
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      const hit = pick(ev);
      const seasonalId = hit && hit.kind === 'seasonal' ? hit.id : null;
      const slotDeg = hit && hit.kind === 'slot' ? hit.sunDeg : null;
      const key = `${seasonalId || ''}|${slotDeg === null ? '' : slotDeg}`;
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      if (key === lastHoverKey) return;
      lastHoverKey = key;
      if (callbacks.onSeasonalHover) callbacks.onSeasonalHover(seasonalId);
      if (callbacks.onSlotHover) callbacks.onSlotHover(slotDeg);
    });
  }
  function onPointerLeave() {
    if (lastHoverKey === '|') return;
    lastHoverKey = '|';
    renderer.domElement.style.cursor = 'grab';
    if (callbacks.onSeasonalHover) callbacks.onSeasonalHover(null);
    if (callbacks.onSlotHover) callbacks.onSlotHover(null);
  }

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nearDefault =
      Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.06 && orbit._pointers.size === 0;
    const nextDefault = fitRadius(camera.aspect);
    if (nearDefault && Math.abs(nextDefault - defaultRadius) > 0.2) {
      orbit.set({ radius: nextDefault });
      defaultRadius = nextDefault;
    } else if (!nearDefault) {
      defaultRadius = nextDefault;
    }
    if (callbacks.onViewChange) callbacks.onViewChange();
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  /* ---------- حلقه انیمیشن ---------- */
  const clock = { last: performance.now(), raf: 0 };
  let disposed = false;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - clock.last) / 1000));
    clock.last = now;
    state.time += dt;
    const t = state.time;

    // حرکت مداری
    if (state.targetTheta !== null) {
      const diff = shortestAngleDelta(state.theta, state.targetTheta);
      state.theta = (state.theta + diff * Math.min(1, dt * 4.2) + 360) % 360;
      if (Math.abs(diff) < 0.25) {
        state.theta = state.targetTheta;
        state.targetTheta = null;
      }
      refreshEarth();
    } else if (!state.paused) {
      state.theta = (state.theta + dt * state.speed * 10) % 360;
      refreshEarth();
    }

    // چرخش وضعی زمین و ابرها (محور ثابت در فضا)
    const spin = state.paused ? 0.22 : 0.22 + state.speed * 0.75;
    earthMesh.rotation.y += dt * spin;
    cloudMesh.rotation.y += dt * (spin * 1.22 + 0.03);

    // شیدرها
    sunMat.uniforms.uTime.value = t;
    bandMat.uniforms.uTime.value = t;
    field.material.uniforms.uTime.value = t;
    milky.material.uniforms.uTime.value = t;
    skyGroup.rotation.y += dt * 0.0035;

    // درخشش خورشید
    const glowLayers = sunGlow.children;
    glowLayers[0].material.opacity = 0.72 + Math.sin(t * 1.6) * 0.07;
    glowLayers[1].material.opacity = 0.28 + Math.sin(t * 1.1 + 0.6) * 0.05;
    glowLayers[2].material.opacity = 0.1 + Math.sin(t * 0.8 + 1.2) * 0.025;
    sunGlow.rotation.y = t * 0.04;

    // نشانگر خورشید ظاهری
    appHalo.material.opacity = 0.8 + Math.sin(t * 2.4) * 0.15;
    const appS = 1 + Math.sin(t * 2.4) * 0.07;
    appHalo.scale.setScalar(2.1 * appS);

    // جایگاه‌ها
    for (const g of slots) {
      const ud = g.userData;
      const isHover = state.hoverSunDeg === ud.sunDeg && !ud.placedId;
      ud.hoverT += ((isHover ? 1 : 0) - ud.hoverT) * Math.min(1, dt * 9);
      const hoverK = ud.hoverT;
      if (ud.placedId) {
        // صورت فلکی عمودی می‌ایستد و رو به دوربین می‌چرخد (بیلبورد حول محور عمود)
        const yaw = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
        ud.fillGroup.rotation.y = yaw - g.rotation.y;
        if (ud.pop < 1) {
          ud.pop = Math.min(1, ud.pop + dt * 1.6);
          const k = easeOutBack(ud.pop);
          ud.fillGroup.scale.setScalar(Math.max(0.001, k));
          ud.fillGroup.position.y = (1 - ud.pop) * 0.55;
        } else {
          ud.fillGroup.scale.setScalar(1);
          ud.fillGroup.position.y = Math.sin(t * 1.3 + ud.rand) * 0.045;
        }
        ud.placedPlateMat.opacity = 0.14 + Math.sin(t * 1.7 + ud.rand) * 0.04;
        ud.placedPlate.visible = true;
      } else {
        ud.placedPlate.visible = false;
        const s = 1 + hoverK * 0.16 + Math.sin(t * 1.4 + ud.rand) * 0.012;
        ud.emptyGroup.scale.set(s, 1, s);
        ud.ringMat.opacity = 0.62 + hoverK * 0.38 + Math.sin(t * 1.8 + ud.rand) * 0.06;
        ud.ringOuterMat.opacity = 0.26 + hoverK * 0.4;
        ud.beamMat.opacity = hoverK * 0.22;
        ud.plate.material.opacity = 0.07 + hoverK * 0.16;
      }
      g.rotation.z = 0;
    }

    // نشانگرهای فصلی
    seasonals.forEach((g, i) => {
      const ud = g.userData;
      const isHover = state.hoverSeasonalId === ud.id;
      ud.hoverT += ((isHover ? 1 : 0) - ud.hoverT) * Math.min(1, dt * 9);
      const hk = ud.hoverT;
      const s = 1 + hk * 0.28 + Math.sin(t * 1.6 + i * 1.3) * 0.04;
      g.scale.setScalar(s);
      ud.halo.material.opacity = 0.62 + Math.sin(t * 1.7 + i * 1.4) * 0.14 + hk * 0.3;
      ud.star.rotation.y = t * 0.7 + i * 0.8;
      ud.star.scale.set(0.8 + hk * 0.15, 1.5 + hk * 0.25, 0.8 + hk * 0.15);
      ud.baseRing.scale.setScalar(1 + Math.sin(t * 1.8 + i) * 0.09 + hk * 0.2);
      ud.beam.material.opacity = 0.3 + Math.sin(t * 2 + i) * 0.12 + hk * 0.25;
    });

    skybox.rotation.y += dt * 0.0012;
    orbit.update(dt);
    lensFlare.update(camera, _sunOrigin, 0.52);
    composer.render();
    clock.raf = requestAnimationFrame(animate);
  }
  clock.raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  function clientRect() {
    return renderer.domElement.getBoundingClientRect();
  }

  return {
    setPaused(v) {
      state.paused = !!v;
      if (!state.paused) state.targetTheta = null;
    },
    isPaused() {
      return state.paused;
    },
    setSpeed(v) {
      state.speed = clamp(v, 0.1, 4);
    },
    setEarthToTheta(deg) {
      state.targetTheta = ((deg % 360) + 360) % 360;
      state.paused = true;
      if (callbacks.onPausedChange) callbacks.onPausedChange(true);
    },
    getEarthTheta() {
      return state.theta;
    },
    getSunLongitude() {
      return (((state.theta - 180) % 360) + 360) % 360;
    },
    setHoverSlot(deg) {
      state.hoverSunDeg = deg;
    },
    setHoverSeasonal(id) {
      state.hoverSeasonalId = id;
    },
    setPlacedZodiacs(map) {
      for (const g of slots) {
        const ud = g.userData;
        let id = null;
        for (const k of Object.keys(map)) {
          if (map[k] === ud.sunDeg) {
            id = k;
            break;
          }
        }
        if (id !== ud.placedId) {
          while (ud.fillGroup.children.length) {
            const ch = ud.fillGroup.children.pop();
            ud.fillGroup.remove(ch);
          }
          if (id) {
            const z = ZODIACS.find((zz) => zz.id === id);
            if (z) ud.fillGroup.add(buildConstellation3D(z));
            ud.pop = 0;
            ud.fillGroup.scale.setScalar(0.001);
          }
          ud.placedId = id;
          ud.emptyGroup.visible = !id;
          ud.placedPlate.visible = !!id;
          if (!id) {
            ud.fillGroup.scale.setScalar(1);
            ud.fillGroup.position.y = 0;
          }
        }
      }
    },
    getSlotScreenPositions() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      return slots.map((g) => {
        const p = projectToScreen(g.position, camera, w, h);
        const dir = tmpV.set(g.position.x, 0, g.position.z).normalize();
        const cam = tmpV2.set(camera.position.x, 0, camera.position.z).normalize();
        return {
          sunDeg: g.userData.sunDeg,
          x: p.x,
          y: p.y,
          visible: p.visible,
          depth: dir.dot(cam),
          placedId: g.userData.placedId,
        };
      });
    },
    getSlotClientPositions() {
      const rect = clientRect();
      const w = container.clientWidth;
      const h = container.clientHeight;
      return slots.map((g) => {
        const p = projectToScreen(g.position, camera, w, h);
        return {
          sunDeg: g.userData.sunDeg,
          x: rect.left + p.x,
          y: rect.top + p.y,
          localX: p.x,
          localY: p.y,
          visible: p.visible,
          placedId: g.userData.placedId,
        };
      });
    },
    getSeasonalScreenPositions() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      return seasonals.map((g) => {
        const p = projectToScreen(g.position, camera, w, h);
        const dir = tmpV.set(g.position.x, 0, g.position.z).normalize();
        const cam = tmpV2.set(camera.position.x, 0, camera.position.z).normalize();
        return { id: g.userData.id, x: p.x, y: p.y - 14, visible: p.visible, depth: dir.dot(cam) };
      });
    },
    getApparentSunScreen() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const p = projectToScreen(apparentSun.position, camera, w, h);
      return { x: p.x, y: p.y, visible: p.visible, deg: (((state.theta - 180) % 360) + 360) % 360 };
    },
    resetView() {
      orbit.set({ theta: 0, phi: DEFAULT_PHI, radius: defaultRadius });
    },
    setViewTop() {
      orbit.set({ phi: 0.22, theta: 0, radius: defaultRadius * 1.04 });
    },
    zoomBy(factor) {
      orbit.set({ radius: orbit.desired.radius * factor });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(clock.raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      orbit.dispose();
      env.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
