// دوربین مداری نرم و سینمایی با کنترل چرخش/زوم، اینرسی و بازنشانی فنری (Babylon.js)
// تعامل: درگ برای چرخش، چرخ ماوس/پینچ برای زوم، بدون جابه‌جایی هدف

import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { CriticalSpring } from './motion';

export interface OrbitConfig {
  alpha?: number;
  beta?: number;
  radius: number;
  target?: [number, number, number];
  minRadius?: number;
  maxRadius?: number;
  minBeta?: number;
  maxBeta?: number;
  fov?: number;
}

export interface OrbitRig {
  camera: ArcRotateCamera;
  resetView: (immediate?: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createOrbitCamera(scene: Scene, engine: AbstractEngine, canvas: HTMLCanvasElement, cfg: OrbitConfig): OrbitRig {
  const target = new Vector3(...(cfg.target ?? [0, 0, 0]));
  const home = {
    alpha: cfg.alpha ?? 0.78,
    beta: cfg.beta ?? 1.02,
    radius: cfg.radius,
    target: target.clone(),
  };
  const camera = new ArcRotateCamera('astro-orbit', home.alpha, home.beta, home.radius, target.clone(), scene);
  camera.fov = cfg.fov ?? 0.74; // ~۴۲ درجه
  camera.minZ = 0.08;
  camera.maxZ = 900;
  camera.lowerRadiusLimit = cfg.minRadius ?? 4.2;
  camera.upperRadiusLimit = cfg.maxRadius ?? 18;
  camera.lowerBetaLimit = cfg.minBeta ?? 0.24;
  camera.upperBetaLimit = cfg.maxBeta ?? 1.48;
  camera.inertia = 0.86;
  camera.angularSensibilityX = 720;
  camera.angularSensibilityY = 720;
  camera.panningSensibility = 0; // بدون جابه‌جایی هدف؛ هدف همیشه مرکز جسم است
  camera.wheelDeltaPercentage = 0.018;
  camera.pinchDeltaPercentage = 0.02;
  camera.useNaturalPinchZoom = true;
  camera.useBouncingBehavior = false;
  camera.useAutoRotationBehavior = false;
  camera.attachControl(canvas, true);

  // فنرهای نرم برای بازنشانی نما
  const sAlpha = new CriticalSpring(home.alpha, 6.5);
  const sBeta = new CriticalSpring(home.beta, 6.5);
  const sRadius = new CriticalSpring(home.radius, 6.5);
  let springing = false;
  let userDown = false;

  const onDown = () => {
    userDown = true;
    springing = false;
  };
  const onUp = () => {
    userDown = false;
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  const fitRadiusRef = cfg.radius;

  return {
    camera,
    resetView(immediate = false) {
      if (immediate) {
        camera.alpha = home.alpha;
        camera.beta = home.beta;
        camera.radius = home.radius;
        camera.target.copyFrom(home.target);
        springing = false;
        return;
      }
      sAlpha.snapTo(camera.alpha);
      sBeta.snapTo(camera.beta);
      sRadius.snapTo(camera.radius);
      sAlpha.setTarget(home.alpha);
      sBeta.setTarget(home.beta);
      sRadius.setTarget(home.radius);
      springing = true;
    },
    update(dt: number) {
      if (!springing || userDown) return;
      sAlpha.update(dt);
      sBeta.update(dt);
      sRadius.update(dt);
      camera.alpha = sAlpha.value;
      camera.beta = sBeta.value;
      camera.radius = sRadius.value;
      if (Math.abs(sAlpha.value - home.alpha) < 0.002 && Math.abs(sBeta.value - home.beta) < 0.002 && Math.abs(sRadius.value - home.radius) < 0.01) {
        springing = false;
      }
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      try {
        camera.detachControl();
      } catch {
        /* بی‌صدا */
      }
      camera.dispose();
      void fitRadiusRef;
      void engine;
    },
  };
}
