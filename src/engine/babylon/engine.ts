// موتور رندر Babylon.js: اولویت با WebGPU و بازگشت خودکار به WebGL2
// import های مستقیم برای درخت‌تکانی بهتر (Babylon.js 9)

import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Engines/Extensions/engine.multiRender';
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender';
import { Engine } from '@babylonjs/core/Engines/engine';
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';

export type RenderBackend = 'webgpu' | 'webgl2';

export interface AstroEngineHandle {
  engine: Engine | WebGPUEngine;
  backend: RenderBackend;
  dispose: () => void;
}

export interface CreateEngineOptions {
  preferWebGPU?: boolean;
  antialias?: boolean;
  adaptToDeviceRatio?: boolean;
  powerPreference?: 'high-performance' | 'low-power' | 'default';
}

function paramFromUrl(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const search = new URLSearchParams(window.location.search).get(key);
    if (search) return search;
    const hash = window.location.hash || '';
    const qi = hash.indexOf('?');
    if (qi >= 0) return new URLSearchParams(hash.slice(qi + 1)).get(key);
  } catch {
    /* بی‌صدا */
  }
  return null;
}

function preferWebGLFromUrl(): boolean {
  const r = paramFromUrl('renderer');
  return r === 'webgl' || r === 'webgl2';
}

function preferWebGPUFromUrl(): boolean {
  return paramFromUrl('renderer') === 'webgpu';
}

/**
 * ساخت موتور با اولویت WebGPU و بازگشت خودکار به WebGL2.
 * در صورت وجود پارامتر ‎?renderer=webgl‎ یا ‎?renderer=webgpu‎ می‌توان مسیر را برای آزمون اجبار کرد.
 */
export async function createAstroEngine(canvas: HTMLCanvasElement, opts: CreateEngineOptions = {}): Promise<AstroEngineHandle> {
  const { preferWebGPU = true, antialias = true, adaptToDeviceRatio = true, powerPreference = 'high-performance' } = opts;
  const forceGL = preferWebGLFromUrl();
  const forceGPU = preferWebGPUFromUrl();

  if ((preferWebGPU || forceGPU) && !forceGL) {
    try {
      const hasGpu = typeof navigator !== 'undefined' && 'gpu' in navigator && navigator.gpu;
      const supported = hasGpu && (await WebGPUEngine.IsSupportedAsync);
      if (supported) {
        const gpuEngine = new WebGPUEngine(canvas, {
          antialias,
          adaptToDeviceRatio,
          powerPreference,
          stencil: true,
        });
        await gpuEngine.initAsync();
        if (gpuEngine.isDisposed) throw new Error('WebGPU engine disposed during init');
        return {
          engine: gpuEngine,
          backend: 'webgpu',
          dispose: () => {
            try {
              gpuEngine.dispose();
            } catch {
              /* بی‌صدا */
            }
          },
        };
      }
    } catch (err) {
      // بازگشت خودکار به WebGL2؛ فقط در حالت توسعه هشدار
      if (import.meta.env?.DEV) console.warn('[astro/babylon] WebGPU در دسترس نیست؛ بازگشت به WebGL2:', err);
    }
  }

  // WebGL2 (یا WebGL1 در مرورگرهای قدیمی‌تر)
  let glEngine: Engine;
  try {
    glEngine = new Engine(
      canvas,
      antialias,
      {
        powerPreference,
        adaptToDeviceRatio,
        preserveDrawingBuffer: false,
        stencil: true,
        alpha: false,
        antialias: antialias && (window.devicePixelRatio || 1) < 2,
      },
      false
    );
  } catch (err) {
    throw new Error(`WebGL2 نیز در دسترس نیست: ${String(err)}`);
  }
  if (!glEngine || glEngine.isDisposed) throw new Error('رندرر WebGL ساخته نشد');
  return {
    engine: glEngine,
    backend: 'webgl2',
    dispose: () => {
      try {
        glEngine.dispose();
      } catch {
        /* بی‌صدا */
      }
    },
  };
}

export function isWebGPUAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}
