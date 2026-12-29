// تشخیص سطح کیفیت دستگاه برای تنظیم پویا و بهینهٔ رندر Babylon.js

export type QualityTier = 'low' | 'mid' | 'high';

export interface QualityProfile {
  tier: QualityTier;
  /** سقف نسبت پیکسل رندر */
  pixelRatioCap: number;
  /** اندازهٔ نقشهٔ سایه */
  shadowMapSize: number;
  /** تقسیم‌بندی قطعات پوستهٔ کره: [segments دور، rings ارتفاع] */
  shellSeg: [number, number];
  /** تعداد نمونه‌های SSAO (صفر = خاموش) */
  ssaoSamples: number;
  ssaoRatio: number;
  /** عمق میدان سینمایی */
  dof: boolean;
  bloomKernel: number;
  maxParticles: number;
  anisotropy: number;
  msaaSamples: number;
  /** مقیاس داخلی رندر برای موبایل */
  hardwareScaling: number;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

export function detectQuality(): QualityProfile {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const mem = nav?.deviceMemory ?? 4;
  const cores = nav?.hardwareConcurrency ?? 4;
  const coarse = isCoarsePointer();
  const smallScreen = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 620;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  let tier: QualityTier = 'high';
  if ((coarse && (mem <= 4 || cores <= 4)) || mem <= 2 || cores <= 2) tier = 'low';
  else if (coarse || smallScreen || mem <= 4 || cores <= 6) tier = 'mid';

  if (tier === 'high') {
    return {
      tier,
      pixelRatioCap: 2,
      shadowMapSize: 2048,
      shellSeg: [84, 52],
      ssaoSamples: 16,
      ssaoRatio: 0.75,
      dof: true,
      bloomKernel: 64,
      maxParticles: 360,
      anisotropy: 8,
      msaaSamples: 4,
      hardwareScaling: 1,
    };
  }
  if (tier === 'mid') {
    return {
      tier,
      pixelRatioCap: dpr > 2 ? 1.75 : 1.5,
      shadowMapSize: 1024,
      shellSeg: [60, 38],
      ssaoSamples: 10,
      ssaoRatio: 0.6,
      dof: false,
      bloomKernel: 48,
      maxParticles: 220,
      anisotropy: 4,
      msaaSamples: 2,
      hardwareScaling: 1,
    };
  }
  return {
    tier,
    pixelRatioCap: 1.25,
    shadowMapSize: 512,
    shellSeg: [40, 26],
    ssaoSamples: 0,
    ssaoRatio: 0.5,
    dof: false,
    bloomKernel: 32,
    maxParticles: 120,
    anisotropy: 2,
    msaaSamples: 1,
    hardwareScaling: 0.85,
  };
}

/** پارامترهای آدرس‌دهی برای آزمون یا اجبار کیفیت: ‎?quality=low|mid|high‎ */
export function qualityOverridesFromUrl(): Partial<QualityProfile> | null {
  if (typeof window === 'undefined') return null;
  try {
    let q = new URLSearchParams(window.location.search).get('quality');
    if (!q) {
      const hash = window.location.hash || '';
      const qi = hash.indexOf('?');
      if (qi >= 0) q = new URLSearchParams(hash.slice(qi + 1)).get('quality');
    }
    if (!q) return null;
    const base = detectQuality();
    if (q === 'low') return { ...base, tier: 'low', ssaoSamples: 0, dof: false, shadowMapSize: 512, hardwareScaling: 0.85, pixelRatioCap: 1.25 };
    if (q === 'mid') return { ...base, tier: 'mid', dof: false, ssaoSamples: 8, shadowMapSize: 1024, hardwareScaling: 1, pixelRatioCap: 1.5 };
    if (q === 'high') return { ...base, tier: 'high', dof: true, ssaoSamples: 16, shadowMapSize: 2048, hardwareScaling: 1, pixelRatioCap: 2, shellSeg: [84, 52], msaaSamples: 4, bloomKernel: 64 };
  } catch {
    /* بی‌صدا */
  }
  return null;
}
