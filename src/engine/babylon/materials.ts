// کمک‌کننده‌های متریال PBR و Unlit برای Babylon.js (سازگار با WebGPU و WebGL2)

import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';

export interface PbrOptions {
  albedoColor?: string | Color3;
  albedoTexture?: BaseTexture | null;
  bumpTexture?: BaseTexture | null;
  bumpLevel?: number;
  emissiveColor?: string | Color3;
  emissiveTexture?: BaseTexture | null;
  emissiveIntensity?: number;
  metallic?: number;
  roughness?: number;
  environmentIntensity?: number;
  alpha?: number;
  transparent?: boolean;
  doubleSided?: boolean;
  unlit?: boolean;
  alphaFromTexture?: boolean;
}

const asColor3 = (c: string | Color3 | undefined): Color3 => {
  if (!c) return new Color3(1, 1, 1);
  return typeof c === 'string' ? Color3.FromHexString(c) : c;
};

export function createPbrMaterial(scene: Scene, name: string, opts: PbrOptions = {}): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = asColor3(opts.albedoColor);
  if (opts.albedoTexture) m.albedoTexture = opts.albedoTexture;
  if (opts.bumpTexture) {
    m.bumpTexture = opts.bumpTexture;
    m.bumpTexture.level = opts.bumpLevel ?? 0.8;
    m.invertNormalMapX = false;
    m.invertNormalMapY = false;
  }
  m.metallic = opts.metallic ?? 0.05;
  m.roughness = opts.roughness ?? 0.72;
  m.environmentIntensity = opts.environmentIntensity ?? 0.9;
  if (opts.emissiveColor) m.emissiveColor = asColor3(opts.emissiveColor);
  if (opts.emissiveTexture) m.emissiveTexture = opts.emissiveTexture;
  if (opts.emissiveIntensity !== undefined) m.emissiveIntensity = opts.emissiveIntensity;
  if (opts.unlit) m.unlit = true;
  if (opts.doubleSided) m.backFaceCulling = false;
  if (opts.alphaFromTexture) m.useAlphaFromAlbedoTexture = true;
  if (opts.transparent || opts.alpha !== undefined) {
    m.alpha = opts.alpha ?? 1;
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    m.backFaceCulling = opts.doubleSided ? false : m.backFaceCulling;
  }
  m.useRadianceOverAlpha = true;
  m.useSpecularOverAlpha = true;
  return m;
}

/** متریال افزودنی (هاله، جو، کمان انتخاب) — بدون نورپردازی و بدون نوشتن عمق */
export function createAdditiveMaterial(scene: Scene, name: string, color: string | Color3, alpha: number, doubleSided = true): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  const c = asColor3(color);
  m.disableLighting = true;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.emissiveColor = c;
  m.alpha = alpha;
  m.alphaMode = Constants.ALPHA_ADD;
  m.backFaceCulling = !doubleSided;
  m.disableDepthWrite = true;
  m.fogEnabled = false;
  return m;
}

/** متریال یکسره با بافت روی پایهٔ PBR (آسمان، برچسب) — سازگار با WebGPU و WebGL2 */
export function createUnlitTextureMaterial(
  scene: Scene,
  name: string,
  texture: BaseTexture,
  opts: { alpha?: number; hasAlpha?: boolean; doubleSided?: boolean; additive?: boolean } = {}
): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.unlit = true;
  m.albedoTexture = texture;
  m.albedoColor = new Color3(1, 1, 1);
  m.environmentIntensity = 0;
  m.metallic = 0;
  m.roughness = 1;
  if (opts.doubleSided) m.backFaceCulling = false;
  if (opts.hasAlpha || opts.alpha !== undefined) {
    m.useAlphaFromAlbedoTexture = true;
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    m.alpha = opts.alpha ?? 1;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
  }
  return m;
}
