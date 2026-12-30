// حرکت و فیزیک سبک: فنر میراشدهٔ انتقادی، میرایی نمایی و easing برای دوربین و رابط صحنه

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * فنر میراشدهٔ انتقادی (بدون فراجهش) — برای حرکت‌های نرم و فیزیکی دوربین و انتخاب لایه‌ها.
 * معادله: x'' + 2ω x' + ω² (x - target) = 0
 */
export class CriticalSpring {
  value: number;
  velocity = 0;
  target: number;
  /** فرکانس طبیعی (rad/s) — هرچه بیشتر، سریع‌تر */
  omega: number;

  constructor(initial = 0, omega = 8) {
    this.value = initial;
    this.target = initial;
    this.omega = omega;
  }

  setTarget(v: number, immediate = false): void {
    this.target = v;
    if (immediate) {
      this.value = v;
      this.velocity = 0;
    }
  }

  /** جهش ناگهانی (مثلاً قطع‌شدن تعامل کاربر) */
  snap(v = this.target): void {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }

  /** مقدار فعلی را بدون تغییر هدف تنظیم می‌کند (شروع حرکت نرم از وضعیت جاری) */
  snapTo(v: number): void {
    this.value = v;
    this.velocity = 0;
  }

  update(dt: number): number {
    const w = this.omega;
    const x = this.value - this.target;
    const v = this.velocity;
    // حل تحلیلی تقریب‌زنندهٔ پایدار برای گام‌های متغیر
    const e = Math.exp(-w * dt);
    const c = v + w * x;
    this.value = this.target + (x + c * dt) * e;
    this.velocity = (v - w * c * dt) * e;
    return this.value;
  }
}

/** فاز نوسانی نرم برای تپش نورها و درخشش انتخاب */
export function pulse(t: number, speed = 1, phase = 0): number {
  return 0.5 + 0.5 * Math.sin(t * speed + phase);
}

export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 3);
}
