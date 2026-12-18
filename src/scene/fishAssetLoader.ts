import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BaseSpeciesId } from '../data/tackle';

export interface AnimatedFishInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  playMode: (mode: 'idle' | 'swim', timeScale?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

interface CachedFishAsset {
  template: THREE.Group;
  animations: THREE.AnimationClip[];
  centerOffset: THREE.Vector3;
  maxDim: number;
}

const assetCache: Partial<Record<BaseSpeciesId, Promise<CachedFishAsset>>> = {};
const textureLoader = new THREE.TextureLoader();
const materialCache: Partial<Record<BaseSpeciesId, THREE.MeshStandardMaterial>> = {};

function getFishPbrMaterial(species: BaseSpeciesId): THREE.MeshStandardMaterial {
  if (materialCache[species]) return materialCache[species]!;

  const baseColor = textureLoader.load(`/models/textures/${species}_basecolor.png`);
  baseColor.colorSpace = THREE.SRGBColorSpace;
  baseColor.anisotropy = 8;

  const normalMap = textureLoader.load(`/models/textures/${species}_normal.png`);
  normalMap.anisotropy = 4;

  const roughnessMap = textureLoader.load(`/models/textures/${species}_roughness.png`);
  roughnessMap.anisotropy = 4;

  const mat = new THREE.MeshStandardMaterial({
    map: baseColor,
    normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap,
    roughness: 0.78,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  materialCache[species] = mat;
  return mat;
}

function loadFishAsset(species: BaseSpeciesId): Promise<CachedFishAsset> {
  if (assetCache[species]) return assetCache[species]!;

  const promise = new Promise<CachedFishAsset>((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(
      `/models/${species}.fbx`,
      (fbx) => {
        fbx.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(fbx);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.01);

        resolve({
          template: fbx,
          animations: fbx.animations ?? [],
          centerOffset: center,
          maxDim,
        });
      },
      undefined,
      (err) => {
        delete assetCache[species];
        reject(err);
      }
    );
  });

  assetCache[species] = promise;
  return promise;
}

/**
 * Preloads both Perch and Pike FBX + PBR textures in the background so fights & catch showcase open instantaneously.
 */
export function preloadFishModels(): void {
  loadFishAsset('perch').catch(() => {});
  loadFishAsset('pike').catch(() => {});
  getFishPbrMaterial('perch');
  getFishPbrMaterial('pike');
}

/**
 * Creates a centered, normalized, PBR-textured, skeletally animated instance of the real Perch or Pike FBX model.
 * @param species 'perch' | 'pike'
 * @param targetLengthWorld Desired nose-to-tail length in Three.js world units
 * @param sideProfileOrientation If true, rotates 90° Y so the fish displays broadside (for Catch Showcase)
 */
export async function createAnimatedFishInstance(
  species: BaseSpeciesId,
  targetLengthWorld = 2.4,
  sideProfileOrientation = false
): Promise<AnimatedFishInstance> {
  const asset = await loadFishAsset(species);
  const cloned = SkeletonUtils.clone(asset.template) as THREE.Group;
  const pbrMat = getFishPbrMaterial(species);

  cloned.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.material = pbrMat;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false; // Prevent SkinnedMesh bounding-box pop-out during animation
    }
  });

  // Normalize scale and center the offset mesh at (0, 0, 0)
  const scale = targetLengthWorld / asset.maxDim;
  const innerPivot = new THREE.Group();
  cloned.scale.setScalar(scale);
  cloned.position.set(
    -asset.centerOffset.x * scale,
    -asset.centerOffset.y * scale,
    -asset.centerOffset.z * scale
  );
  innerPivot.add(cloned);

  // FBX fish are oriented along Z; rotate 90° Y for broadside showcase view
  if (sideProfileOrientation) {
    innerPivot.rotation.y = Math.PI * 0.5;
  }

  const root = new THREE.Group();
  root.add(innerPivot);

  const mixer = new THREE.AnimationMixer(cloned);
  const idleClip =
    asset.animations.find((a) => /idle/i.test(a.name)) ?? asset.animations[0] ?? null;
  const swimClip =
    asset.animations.find((a) => /swim/i.test(a.name)) ?? asset.animations[0] ?? null;

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const swimAction = swimClip ? mixer.clipAction(swimClip) : null;
  let currentMode: 'idle' | 'swim' | null = null;

  const playMode = (mode: 'idle' | 'swim', timeScale = 1.0) => {
    const nextAction = mode === 'swim' ? swimAction : idleAction;
    if (!nextAction) return;
    nextAction.timeScale = timeScale;
    if (currentMode === mode) return;

    const prevAction = currentMode === 'swim' ? swimAction : idleAction;
    currentMode = mode;
    nextAction.reset();
    nextAction.setLoop(THREE.LoopRepeat, Infinity);
    nextAction.play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, 0.25, false);
    }
  };

  playMode('idle', 1.0);

  return {
    root,
    mixer,
    playMode,
    update: (dt: number) => {
      mixer.update(dt);
    },
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    },
  };
}
