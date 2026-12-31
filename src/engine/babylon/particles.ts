// سیستم‌های ذره‌ای Babylon.js: پلاسمای درون خورشید و غبار ستاره‌ای محیط

import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { canvasTexture, getGlowCanvas, getSoftParticleCanvas } from './textures';
import type { QualityProfile } from './quality';

export interface ParticleHandle {
  system: ParticleSystem;
  start: () => void;
  stop: () => void;
  dispose: () => void;
}

/** پلاسمای داغ درون حفرهٔ برش‌خوردهٔ خورشید */
export function createPlasmaSystem(scene: Scene, quality: QualityProfile): ParticleHandle {
  const cap = Math.round((quality.maxParticles * 0.7) / 10) * 10 || 120;
  const ps = new ParticleSystem('sun-plasma', cap, scene);
  const tex = canvasTexture(scene, 'sun-plasma-tex', getGlowCanvas(), { hasAlpha: true, wrap: false });
  ps.particleTexture = tex;
  ps.emitter = new Vector3(0, 0, 0);
  ps.minEmitBox = new Vector3(-1.55, -1.55, -1.55);
  ps.maxEmitBox = new Vector3(1.65, 1.65, 1.65);
  ps.color1 = new Color4(1, 0.93, 0.7, 0.95);
  ps.color2 = new Color4(1, 0.52, 0.14, 0.85);
  ps.colorDead = new Color4(0.55, 0.08, 0.0, 0);
  ps.minSize = 0.055;
  ps.maxSize = 0.21;
  ps.minLifeTime = 1.6;
  ps.maxLifeTime = 3.8;
  ps.emitRate = quality.tier === 'low' ? 48 : quality.tier === 'mid' ? 78 : 110;
  ps.blendMode = ParticleSystem.BLENDMODE_ADD;
  ps.gravity = new Vector3(0, 0.12, 0);
  ps.direction1 = new Vector3(-0.45, -0.25, -0.45);
  ps.direction2 = new Vector3(0.45, 0.75, 0.45);
  ps.minEmitPower = 0.1;
  ps.maxEmitPower = 0.42;
  ps.updateSpeed = 0.016;
  ps.minAngularSpeed = -1.2;
  ps.maxAngularSpeed = 1.2;
  ps.preWarmCycles = 0;
  let started = false;

  return {
    system: ps,
    start() {
      if (started) return;
      started = true;
      ps.start();
    },
    stop() {
      started = false;
      ps.stop();
    },
    dispose() {
      try {
        ps.stop();
        ps.dispose();
      } catch {
        /* بی‌صدا */
      }
      try {
        tex.dispose();
      } catch {
        /* بی‌صدا */
      }
    },
  };
}

/** فواره‌های پلاسما از یک ناحیهٔ فعال روی لبهٔ خورشید (شراره/زبانه) */
export function createSunEjectaSystem(scene: Scene, quality: QualityProfile, emitter: AbstractMesh, dir: Vector3): ParticleHandle {
  const cap = quality.tier === 'low' ? 70 : quality.tier === 'mid' ? 120 : 180;
  const ps = new ParticleSystem('sun-ejecta', cap, scene);
  const tex = canvasTexture(scene, 'sun-ejecta-tex', getGlowCanvas(), { hasAlpha: true, wrap: false });
  ps.particleTexture = tex;
  ps.emitter = emitter;
  ps.minEmitBox = new Vector3(-0.06, -0.06, -0.06);
  ps.maxEmitBox = new Vector3(0.06, 0.06, 0.06);
  ps.color1 = new Color4(1, 0.9, 0.62, 0.95);
  ps.color2 = new Color4(1, 0.46, 0.14, 0.82);
  ps.colorDead = new Color4(0.6, 0.1, 0.02, 0);
  ps.minSize = 0.05;
  ps.maxSize = 0.17;
  ps.minLifeTime = 0.9;
  ps.maxLifeTime = 2.3;
  ps.emitRate = quality.tier === 'low' ? 16 : quality.tier === 'mid' ? 28 : 42;
  ps.blendMode = ParticleSystem.BLENDMODE_ADD;
  ps.gravity = new Vector3(0, 0.05, 0);
  const d = dir.clone().normalize();
  const up = Math.abs(d.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const t1 = Vector3.Cross(d, up).normalize();
  const t2 = Vector3.Cross(d, t1).normalize();
  const spread = 0.24;
  ps.direction1 = d.scale(0.45).add(t1.scale(-spread)).add(t2.scale(-spread));
  ps.direction2 = d.scale(0.85).add(t1.scale(spread)).add(t2.scale(spread));
  ps.minEmitPower = 0.4;
  ps.maxEmitPower = 1.05;
  ps.updateSpeed = 0.016;
  ps.minAngularSpeed = -1.6;
  ps.maxAngularSpeed = 1.6;
  ps.preWarmCycles = 0;
  let started = false;
  return {
    system: ps,
    start() {
      if (started) return;
      started = true;
      ps.start();
    },
    stop() {
      started = false;
      ps.stop();
    },
    dispose() {
      try {
        ps.stop();
        ps.dispose();
      } catch {
        /* بی‌صدا */
      }
      try {
        tex.dispose();
      } catch {
        /* بی‌صدا */
      }
    },
  };
}

/** غبار ریز و آرام فضایی برای عمق ادراکی */
export function createStardust(scene: Scene, quality: QualityProfile): ParticleHandle {
  const cap = quality.tier === 'low' ? 60 : 140;
  const ps = new ParticleSystem('star-dust', cap, scene);
  const tex = canvasTexture(scene, 'star-dust-tex', getSoftParticleCanvas(), { hasAlpha: true, wrap: false });
  ps.particleTexture = tex;
  ps.emitter = new Vector3(0, 0, 0);
  ps.minEmitBox = new Vector3(-16, -8, -16);
  ps.maxEmitBox = new Vector3(16, 8, 16);
  ps.color1 = new Color4(0.72, 0.84, 1.0, 0.55);
  ps.color2 = new Color4(1.0, 0.86, 0.66, 0.4);
  ps.colorDead = new Color4(0.4, 0.5, 0.8, 0);
  ps.minSize = 0.03;
  ps.maxSize = 0.1;
  ps.minLifeTime = 7;
  ps.maxLifeTime = 14;
  ps.emitRate = quality.tier === 'low' ? 6 : 12;
  ps.blendMode = ParticleSystem.BLENDMODE_ADD;
  ps.gravity = new Vector3(0, 0, 0);
  ps.direction1 = new Vector3(-0.08, -0.03, -0.08);
  ps.direction2 = new Vector3(0.08, 0.05, 0.08);
  ps.minEmitPower = 0.05;
  ps.maxEmitPower = 0.2;
  ps.updateSpeed = 0.016;
  let started = false;

  return {
    system: ps,
    start() {
      if (started) return;
      started = true;
      ps.start();
    },
    stop() {
      started = false;
      ps.stop();
    },
    dispose() {
      try {
        ps.stop();
        ps.dispose();
      } catch {
        /* بی‌صدا */
      }
      try {
        tex.dispose();
      } catch {
        /* بی‌صدا */
      }
    },
  };
}
