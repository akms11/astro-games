// صحنه سه‌بعدی آسمان شب: گنبد ستاره‌ها، صورت‌های فلکی، کانون بارش و شهاب‌ها
// دوربین در محل رصدگر قرار دارد و کاربر با کشیدن، روی افق می‌گردد.

import * as THREE from 'three';
import { CONSTELLATIONS, OBSERVER_LAT } from './meteorData.js';

const DEG = Math.PI / 180;
const R = 100;

export function createMeteorScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    70,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.1, 500
  );
  camera.position.set(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);
  renderer.domElement.classList.add('scene-canvas');

  const glowTex = makeGlowTexture();

  // ============ ستاره‌های پس‌زمینه ============
  const BG = 1700;
  const bgRa = new Float32Array(BG);
  const bgDec = new Float32Array(BG);
  const bgGeo = new THREE.BufferGeometry();
  const bgPosAttr = new THREE.BufferAttribute(new Float32Array(BG * 3), 3);
  bgGeo.setAttribute('position', bgPosAttr);
  const bgCol = new Float32Array(BG * 3);
  for (let i = 0; i < BG; i++) {
    bgRa[i] = Math.random() * 24;
    bgDec[i] = Math.asin(Math.random() * 2 - 1) / DEG;
    const c = 0.4 + Math.random() * 0.6;
    const tint = Math.random();
    bgCol[i * 3] = tint > 0.9 ? c * 0.8 : c;
    bgCol[i * 3 + 1] = c;
    bgCol[i * 3 + 2] = tint < 0.1 ? c * 0.85 : c;
  }
  bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
  const bgStars = new THREE.Points(bgGeo, new THREE.PointsMaterial({
    size: 1.9, sizeAttenuation: false, vertexColors: true,
    transparent: true, opacity: 0.85, depthWrite: false
  }));
  bgStars.frustumCulled = false;
  scene.add(bgStars);

  // ============ صورت‌های فلکی ============
  const constGroups = {};
  const starMatTiers = [
    new THREE.SpriteMaterial({ map: glowTex, color: 0xbfd8ff, transparent: true, opacity: 0.85, depthWrite: false }),
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }),
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2c8, transparent: true, opacity: 1, depthWrite: false })
  ];
  const starScaleTiers = [2.4, 3.6, 5.4];

  Object.keys(CONSTELLATIONS).forEach((id) => {
    const c = CONSTELLATIONS[id];
    const group = new THREE.Group();

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.lines.length * 6), 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x6f9dff, transparent: true, opacity: 0.4 });
    const lineSeg = new THREE.LineSegments(lineGeo, lineMat);
    lineSeg.frustumCulled = false;
    group.add(lineSeg);

    const keyIndex = {};
    const stars = [];
    Object.keys(c.pts).forEach((k, i) => {
      keyIndex[k] = i;
      const tier = i % 5 === 0 ? 2 : (i % 2 === 0 ? 1 : 0);
      const sp = new THREE.Sprite(starMatTiers[tier]);
      sp.scale.setScalar(starScaleTiers[tier]);
      group.add(sp);
      stars.push({ key: k, sprite: sp, ra: c.pts[k][0], dec: c.pts[k][1], world: new THREE.Vector3() });
    });

    scene.add(group);
    constGroups[id] = {
      id, group, lineGeo, lineMat, stars, keyIndex,
      centroid: new THREE.Vector3(0, 1, 0),
      altDeg: 0
    };
  });

  // ============ کوه‌های سه‌بعدی دور افق ============
  function mountainHeightDeg(azDeg, layer) {
    const az = azDeg * DEG;
    if (layer === 1) {
      return 2.0
        + Math.sin(az * 2.7 + 0.5) * 0.8
        + Math.sin(az * 6.3 + 1.9) * 0.4
        + Math.sin(az * 14.1 + 0.2) * 0.2;
    }
    return 4.0
      + Math.sin(az * 1.9 + 1.3) * 1.8
      + Math.sin(az * 4.7 + 0.7) * 0.9
      + Math.sin(az * 9.3 + 2.9) * 0.4
      + Math.sin(az * 19.1) * 0.2;
  }

  function buildMountainRing(radius, layer, color, rimColor, rimOpacity) {
    const N = 240;
    const positions = [];
    const rimPts = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const azDeg = (i / N) * 360;
      const hDeg = Math.min(mountainHeightDeg(azDeg, layer), 12);
      const h = Math.tan(hDeg * DEG) * radius;
      const x = Math.sin(a) * radius;
      const z = -Math.cos(a) * radius;
      positions.push(x, -3, z, x, h, z);
      rimPts.push(new THREE.Vector3(x, h, z));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    const idx = [];
    for (let i = 0; i < N; i++) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    geo.setIndex(idx);
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));

    const rim = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(rimPts),
      new THREE.LineBasicMaterial({ color: rimColor, transparent: true, opacity: rimOpacity })
    );
    scene.add(rim);
  }

  buildMountainRing(96, 1, 0x081022, 0x4dd0e1, 0.30);
  buildMountainRing(78, 2, 0x04070f, 0x2a9bb5, 0.45);

  // زمین
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(110, 48),
    new THREE.MeshBasicMaterial({ color: 0x02040a })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.5;
  scene.add(ground);

  // خط درخشان افق
  const hPts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    hPts.push(new THREE.Vector3(Math.sin(a) * 97, 0.3, -Math.cos(a) * 97));
  }
  scene.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(hPts),
    new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.35 })
  ));

  // ============ کانون بارش ============
  const radiantGroup = new THREE.Group();
  const radiantSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd166, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  radiantSprite.scale.setScalar(15);
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(3.6, 4.2, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(6.6, 7.1, 40),
    new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  radiantGroup.add(radiantSprite, ring1, ring2);
  radiantGroup.visible = false;
  scene.add(radiantGroup);

  // ============ شهاب‌ها ============
  const METEOR_N = 26;
  const meteors = [];
  for (let i = 0; i < METEOR_N; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({
      color: 0xffe6a0, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    line.frustumCulled = false;
    scene.add(line);
    meteors.push({
      line, active: false, t: 0, dur: 1,
      startDir: new THREE.Vector3(), dir: new THREE.Vector3(),
      travel: 0.5, len: 0.12
    });
  }

  // ============ state ============
  const state = {
    lst: 6,
    az: 0,
    alt: 25,
    fov: 70,
    hoverId: null,
    selectedId: null,
    correctId: null,
    radiantRa: 0,
    radiantDec: 0,
    radiantShown: false,
    meteorClock: 0
  };

  // ============ ریاضیات مختصات ============
  function eqToHoriz(raH, decD, lstH) {
    const ra = raH * 15 * DEG;
    const dec = decD * DEG;
    const lst = lstH * 15 * DEG;
    const lat = OBSERVER_LAT * DEG;
    const H = lst - ra;
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const y = -Math.sin(H) * Math.cos(dec);
    const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
    let az = Math.atan2(y, x) / DEG;
    if (az < 0) az += 360;
    return { alt: alt / DEG, az };
  }

  const tmpV = new THREE.Vector3();
  function setVecFromAltAz(v, altD, azD, r = R) {
    const alt = altD * DEG;
    const az = azD * DEG;
    v.set(
      r * Math.cos(alt) * Math.sin(az),
      r * Math.sin(alt),
      -r * Math.cos(alt) * Math.cos(az)
    );
    return v;
  }

  function updateSky() {
    // ستاره‌های پس‌زمینه
    const arr = bgGeo.attributes.position.array;
    for (let i = 0; i < BG; i++) {
      const { alt, az } = eqToHoriz(bgRa[i], bgDec[i], state.lst);
      setVecFromAltAz(tmpV, alt, az);
      arr[i * 3] = tmpV.x;
      arr[i * 3 + 1] = tmpV.y;
      arr[i * 3 + 2] = tmpV.z;
    }
    bgGeo.attributes.position.needsUpdate = true;

    // صورت‌های فلکی
    Object.values(constGroups).forEach((cg) => {
      const c = CONSTELLATIONS[cg.id];
      cg.stars.forEach((st) => {
        const { alt, az } = eqToHoriz(st.ra, st.dec, state.lst);
        setVecFromAltAz(st.world, alt, az);
        st.sprite.position.copy(st.world);
      });
      const lineArr = cg.lineGeo.attributes.position.array;
      let li = 0;
      c.lines.forEach(([a, b]) => {
        const pa = cg.stars[cg.keyIndex[a]].world;
        const pb = cg.stars[cg.keyIndex[b]].world;
        lineArr[li++] = pa.x; lineArr[li++] = pa.y; lineArr[li++] = pa.z;
        lineArr[li++] = pb.x; lineArr[li++] = pb.y; lineArr[li++] = pb.z;
      });
      cg.lineGeo.attributes.position.needsUpdate = true;

      // مرکز صورت فلکی برای برچسب و کلیک
      cg.centroid.set(0, 0, 0);
      cg.stars.forEach((st) => cg.centroid.add(st.world));
      cg.centroid.normalize();
      cg.altDeg = Math.asin(Math.max(-1, Math.min(1, cg.centroid.y))) / DEG;
      cg.azDeg = Math.atan2(cg.centroid.x, -cg.centroid.z) / DEG;
      if (cg.azDeg < 0) cg.azDeg += 360;
    });

    // موقعیت کانون
    if (state.radiantShown) {
      const { alt, az } = eqToHoriz(state.radiantRa, state.radiantDec, state.lst);
      setVecFromAltAz(tmpV, alt, az, R * 0.995);
      radiantGroup.position.copy(tmpV);
    }
  }

  function updateCamera() {
    setVecFromAltAz(tmpV, state.alt, state.az, 1);
    camera.lookAt(tmpV);
    camera.fov = state.fov;
    camera.updateProjectionMatrix();
  }
  updateCamera();

  // ============ کنترل‌ها ============
  let dragging = false;
  let lastX = 0, lastY = 0, downX = 0, downY = 0, moved = false;

  function onPointerDown(e) {
    if (e.target !== renderer.domElement) return;
    dragging = true;
    moved = false;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
  }
  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 6) moved = true;
    lastX = e.clientX;
    lastY = e.clientY;
    const k = state.fov / 900;
    state.az = ((state.az - dx * k) % 360 + 360) % 360;
    state.alt = Math.max(-12, Math.min(84, state.alt + dy * k));
    updateCamera();
    if (callbacks.onCameraChange) callbacks.onCameraChange({ az: state.az, alt: state.alt });
  }
  function onPointerUp() { dragging = false; }

  function onWheel(e) {
    e.preventDefault();
    state.fov = Math.max(40, Math.min(90, state.fov + e.deltaY * 0.03));
    updateCamera();
    if (callbacks.onCameraChange) callbacks.onCameraChange({ az: state.az, alt: state.alt });
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  // ============ تشخیص کلیک و hover روی صورت‌ها ============
  function getConstellationScreens() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    return Object.values(constGroups).map((cg) => {
      tmpV.copy(cg.centroid).multiplyScalar(R).project(camera);
      return {
        id: cg.id,
        x: (tmpV.x * 0.5 + 0.5) * w,
        y: (-tmpV.y * 0.5 + 0.5) * h,
        visible: tmpV.z < 1,
        altDeg: cg.altDeg,
        azDeg: cg.azDeg
      };
    });
  }

  function pickConstellation(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const screens = getConstellationScreens();
    let best = null;
    let bd = 75;
    for (const s of screens) {
      if (!s.visible || s.altDeg < -8) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) { bd = d; best = s.id; }
    }
    return best;
  }

  function onClick(e) {
    if (e.target !== renderer.domElement || moved) return;
    const id = pickConstellation(e.clientX, e.clientY);
    if (id && callbacks.onConstellationClick) callbacks.onConstellationClick(id);
  }
  renderer.domElement.addEventListener('click', onClick);

  let hoverPending = false;
  function onHoverMove(e) {
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      const id = pickConstellation(ev.clientX, ev.clientY);
      if (callbacks.onHover) callbacks.onHover(id);
    });
  }
  renderer.domElement.addEventListener('pointermove', onHoverMove);
  renderer.domElement.addEventListener('pointerleave', () => {
    if (callbacks.onHover) callbacks.onHover(null);
  });

  // ============ استایل صورت‌ها ============
  function applyStyles() {
    Object.values(constGroups).forEach((cg) => {
      const isSel = cg.id === state.selectedId;
      const isHover = cg.id === state.hoverId;
      const isCorrect = cg.id === state.correctId;
      if (isCorrect) {
        cg.lineMat.color.set(0x3ddc97);
        cg.lineMat.opacity = 0.95;
      } else if (isSel || isHover) {
        cg.lineMat.color.set(0xffd166);
        cg.lineMat.opacity = 0.9;
      } else {
        cg.lineMat.color.set(0x6f9dff);
        cg.lineMat.opacity = 0.4;
      }
    });
  }

  // ============ شهاب‌ها ============
  const spawnTmp = new THREE.Vector3();
  const headTmp = new THREE.Vector3();
  const tailTmp = new THREE.Vector3();

  function spawnMeteor() {
    const m = meteors.find((mm) => !mm.active);
    if (!m) return;
    const rd = radiantGroup.position.clone().normalize();
    spawnTmp.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    spawnTmp.addScaledVector(rd, -spawnTmp.dot(rd)).normalize();
    const start = rd.clone().addScaledVector(spawnTmp, 0.04 + Math.random() * 0.45).normalize();
    m.startDir.copy(start);
    m.dir.copy(start).addScaledVector(rd, -start.dot(rd)).normalize();
    m.travel = 0.5 + Math.random() * 0.7;
    m.len = 0.10 + Math.random() * 0.12;
    m.dur = 0.7 + Math.random() * 0.9;
    m.t = 0;
    m.active = true;
  }

  function updateMeteors(dt) {
    if (!state.radiantShown) return;
    state.meteorClock += dt;
    if (state.meteorClock > 0.12) {
      state.meteorClock = 0;
      spawnMeteor();
    }
    for (const m of meteors) {
      if (!m.active) continue;
      m.t += dt / m.dur;
      if (m.t >= 1) {
        m.active = false;
        m.line.material.opacity = 0;
        continue;
      }
      headTmp.copy(m.startDir).addScaledVector(m.dir, m.t * m.travel).normalize().multiplyScalar(R);
      const tt = Math.max(0, m.t - m.len);
      tailTmp.copy(m.startDir).addScaledVector(m.dir, tt * m.travel).normalize().multiplyScalar(R);
      const pa = m.line.geometry.attributes.position.array;
      pa[0] = headTmp.x; pa[1] = headTmp.y; pa[2] = headTmp.z;
      pa[3] = tailTmp.x; pa[4] = tailTmp.y; pa[5] = tailTmp.z;
      m.line.geometry.attributes.position.needsUpdate = true;
      m.line.material.opacity = Math.sin(Math.PI * Math.min(1, m.t * 1.15)) * 0.95;
    }
  }

  // ============ resize ============
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  const ro = new ResizeObserver(onResize);
  ro.observe(container);

  // ============ حلقه انیمیشن ============
  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now * 0.001;

    updateMeteors(dt);

    if (state.radiantShown) {
      const pulse = 1 + 0.18 * Math.sin(t * 4);
      ring1.scale.setScalar(pulse);
      ring2.scale.setScalar(1 + 0.1 * Math.sin(t * 3 + 1));
      ring1.quaternion.copy(camera.quaternion);
      ring2.quaternion.copy(camera.quaternion);
      radiantSprite.material.opacity = 0.8 + 0.15 * Math.sin(t * 5);
    }

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  updateSky();

  // ============ API ============
  return {
    setLST(h) { state.lst = h; updateSky(); },
    getLST() { return state.lst; },
    setFOV(v) {
      state.fov = Math.max(40, Math.min(90, v));
      updateCamera();
      if (callbacks.onCameraChange) callbacks.onCameraChange({ az: state.az, alt: state.alt });
    },
    zoomIn() { this.setFOV(state.fov - 8); },
    zoomOut() { this.setFOV(state.fov + 8); },
    resetView() {
      state.az = 0;
      state.alt = 25;
      state.fov = 70;
      updateCamera();
      if (callbacks.onCameraChange) callbacks.onCameraChange({ az: state.az, alt: state.alt });
    },
    gotoNorth() {
      state.az = 0;
      updateCamera();
      if (callbacks.onCameraChange) callbacks.onCameraChange({ az: state.az, alt: state.alt });
    },
    setHover(id) { state.hoverId = id; applyStyles(); },
    setSelected(id) { state.selectedId = id; applyStyles(); },
    setAnswerState(correctId) { state.correctId = correctId; applyStyles(); },
    showRadiant(ra, dec) {
      state.radiantRa = ra;
      state.radiantDec = dec;
      state.radiantShown = true;
      const { alt, az } = eqToHoriz(ra, dec, state.lst);
      setVecFromAltAz(tmpV, alt, az, R * 0.995);
      radiantGroup.position.copy(tmpV);
      radiantGroup.visible = true;
      state.meteorClock = 0;
    },
    hideRadiant() {
      state.radiantShown = false;
      radiantGroup.visible = false;
      meteors.forEach((m) => { m.active = false; m.line.material.opacity = 0; });
    },
    getConstellationScreens,
    dispose() {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('pointermove', onHoverMove);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  };
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
