// بارگذاری دارایی‌های GLB/GLTF با Babylon.js (با ثبت بارگذار glTF و بهینه‌سازی پس از بارگذاری)

import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';

export interface LoadedGlb {
  meshes: AbstractMesh[];
  root: TransformNode | null;
  animationGroups: AnimationGroup[];
}

/** بارگذاری مدل GLB از آدرس محلی (بدون منبع خارجی) */
export async function loadGlb(scene: Scene, url: string, onProgress?: (ratio: number) => void): Promise<LoadedGlb> {
  const slash = url.lastIndexOf('/');
  const rootUrl = slash >= 0 ? url.slice(0, slash + 1) : '';
  const file = slash >= 0 ? url.slice(slash + 1) : url;
  const res = await SceneLoader.ImportMeshAsync(
    null,
    rootUrl,
    file,
    scene,
    (ev) => {
      if (onProgress && ev.total > 0) onProgress(Math.min(1, ev.loaded / ev.total));
    },
    '.glb'
  );
  const meshes = res.meshes ?? [];
  return {
    meshes,
    root: meshes.length ? meshes[0] : null,
    animationGroups: res.animationGroups ?? [],
  };
}
