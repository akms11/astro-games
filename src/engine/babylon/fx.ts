// پس‌پردازش سینمایی Babylon.js:
// DefaultRenderingPipeline (Bloom، Depth of Field، رنگ‌بندی ACES، وینیت، دانه، انحراف رنگی، شارپن)
// + SSAO2 برای سایه‌زنی محیطی (در صورت پشتیبانی موتور/دستگاه)

import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import { DepthOfFieldEffectBlurLevel } from '@babylonjs/core/PostProcesses/depthOfFieldEffect';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import type { QualityProfile } from './quality';

export interface PostFxHandle {
  pipeline: DefaultRenderingPipeline;
  ssao: SSAO2RenderingPipeline | null;
  /** به‌روزرسانی فاصلهٔ فوکوس عمق میدان بر پایهٔ فاصلهٔ دوربین */
  setFocus: (distance: number) => void;
  setBoost: (amount: number) => void;
  resize: () => void;
  dispose: () => void;
}

export interface PostFxOptions {
  quality: QualityProfile;
  dofFocus?: number;
  bloomThreshold?: number;
  bloomWeight?: number;
  exposure?: number;
  contrast?: number;
  vignette?: number;
  grainIntensity?: number;
}

export function createPostFx(scene: Scene, camera: Camera, opts: PostFxOptions): PostFxHandle {
  const { quality } = opts;
  const pipeline = new DefaultRenderingPipeline('astro-pipeline', true, scene, [camera]);
  pipeline.samples = quality.msaaSamples;
  pipeline.fxaaEnabled = true;

  // Bloom
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = opts.bloomThreshold ?? 0.76;
  pipeline.bloomWeight = opts.bloomWeight ?? 0.52;
  pipeline.bloomKernel = quality.bloomKernel;
  pipeline.bloomScale = quality.tier === 'low' ? 0.4 : 0.5;

  // عمق میدان (فقط دستگاه‌های capable)
  if (quality.dof) {
    pipeline.depthOfFieldEnabled = true;
    pipeline.depthOfFieldBlurLevel = DepthOfFieldEffectBlurLevel.Low;
    pipeline.depthOfField.focalLength = 46;
    pipeline.depthOfField.fStop = 2.4;
    pipeline.depthOfField.lensSize = 50;
    pipeline.depthOfField.focusDistance = (opts.dofFocus ?? 10) * 1000;
  }

  // رنگ‌بندی و پردازش تصویر
  pipeline.imageProcessingEnabled = true;
  const ip = pipeline.imageProcessing;
  ip.toneMappingEnabled = true;
  // نقشهٔ تُن خنثی Khronos: اشباع رنگ لایه‌های برش را حفظ می‌کند (ACES نارنجی‌ها را به کرم می‌برد)
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
  ip.exposure = opts.exposure ?? 1.04;
  ip.contrast = opts.contrast ?? 1.1;
  ip.vignetteEnabled = true;
  ip.vignetteWeight = opts.vignette ?? 2.2;
  ip.vignetteStretch = 0.45;
  ip.vignetteColor = new Color4(0.01, 0.015, 0.05, 1);
  ip.ditheringEnabled = true;

  // شارپن ملایم
  pipeline.sharpenEnabled = quality.tier !== 'low';
  pipeline.sharpen.edgeAmount = 0.22;
  pipeline.sharpen.colorAmount = 1.0;

  // انحراف رنگی و دانهٔ فیلم ملایم
  pipeline.chromaticAberrationEnabled = true;
  pipeline.chromaticAberration.aberrationAmount = 4;
  pipeline.chromaticAberration.radialIntensity = 0.6;
  pipeline.grainEnabled = true;
  pipeline.grain.intensity = opts.grainIntensity ?? 5;
  pipeline.grain.animated = true;

  // SSAO2 با محافظت کامل: اگر موتور/درایور پشتیبانی نکند، صحنه بدون آن ادامه می‌دهد
  let ssao: SSAO2RenderingPipeline | null = null;
  if (quality.ssaoSamples > 0) {
    try {
      ssao = new SSAO2RenderingPipeline(
        'astro-ssao',
        scene,
        { ssaoRatio: quality.ssaoRatio, blurRatio: 1 },
        [camera],
        false
      );
      ssao.radius = 1.35;
      ssao.totalStrength = 0.82;
      ssao.samples = quality.ssaoSamples;
      ssao.maxZ = 70;
      ssao.minZAspect = 0.25;
      ssao.expensiveBlur = false;
      ssao.bilateralSoften = 0.85;
      ssao.bilateralTolerance = 0.04;
    } catch (err) {
      ssao = null;
      if (import.meta.env?.DEV) console.warn('[astro/babylon] SSAO2 در دسترس نیست و خاموش شد:', err);
    }
  }

  const baseExposure = ip.exposure;
  let dispoed = false;

  return {
    pipeline,
    ssao,
    setFocus(distance: number) {
      if (!quality.dof) return;
      pipeline.depthOfField.focusDistance = Math.max(1, distance) * 1000;
    },
    setBoost(amount: number) {
      // هنگام انتخاب/تعامل، کمی انحراف رنگی و شارپن بیشتر می‌شود
      pipeline.chromaticAberration.aberrationAmount = 4 + amount * 8;
      ip.exposure = baseExposure + amount * 0.05;
    },
    resize() {
      // تغییر اندازهٔ خودکار از سوی موتور/کمپوزر مدیریت می‌شود
    },
    dispose() {
      if (dispoed) return;
      dispoed = true;
      try {
        pipeline.dispose();
      } catch {
        /* بی‌صدا */
      }
      try {
        ssao?.dispose();
      } catch {
        /* بی‌صدا */
      }
    },
  };
}
