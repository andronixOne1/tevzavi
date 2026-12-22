import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BaseSpeciesId } from '../data/tackle';

export interface AnimatedFishInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  playMode: (mode: 'idle' | 'swim', timeScale?: number) => void;
  getMouthWorldPosition: (out: THREE.Vector3) => boolean;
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

/**
 * Creates a fresh wet-scale PBR material + Texture instances for the calling WebGLRenderer context
 * (never shares GPU texture handles across separate WebGL contexts!).
 */
function createFishPbrMaterial(species: BaseSpeciesId): {
  material: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
} {
  const texLoader = new THREE.TextureLoader();

  // glTF flips UV V-coordinate during export, so external TextureLoader maps use flipY = false
  const baseColor = texLoader.load(`/models/textures/${species}_basecolor.jpg`);
  baseColor.colorSpace = THREE.SRGBColorSpace;
  baseColor.flipY = false;
  baseColor.anisotropy = 8;

  const normalMap = texLoader.load(`/models/textures/${species}_normal.jpg`);
  normalMap.flipY = false;
  normalMap.anisotropy = 4;

  const roughnessMap = texLoader.load(`/models/textures/${species}_roughness.jpg`);
  roughnessMap.flipY = false;
  roughnessMap.anisotropy = 4;

  const material = new THREE.MeshPhysicalMaterial({
    map: baseColor,
    normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap,
    roughness: 0.64,
    metalness: 0.12,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16,
    side: THREE.DoubleSide,
  });

  return {
    material,
    textures: [baseColor, normalMap, roughnessMap],
  };
}

function loadFishAsset(species: BaseSpeciesId): Promise<CachedFishAsset> {
  if (assetCache[species]) return assetCache[species]!;

  const promise = (async () => {
    const resp = await fetch(`/models/${species}.glb`, { cache: 'force-cache' });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} loading /models/${species}.glb`);
    }
    const ab = await resp.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
      (resolve, reject) => {
        loader.parse(
          ab,
          '',
          (parsed) => resolve(parsed),
          (err) => reject(err)
        );
      }
    );
    const rootScene = gltf.scene;
    rootScene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rootScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.01);

    return {
      template: rootScene,
      animations: gltf.animations ?? [],
      centerOffset: center,
      maxDim,
    };
  })().catch((err) => {
    delete assetCache[species];
    throw err;
  });

  assetCache[species] = promise;
  return promise;
}

/**
 * Preloads both sculpted Perch and Pike GLB binaries into memory in the background.
 */
export function preloadFishModels(): void {
  loadFishAsset('perch').catch(() => {});
  loadFishAsset('pike').catch(() => {});
}

/**
 * Creates a centered, normalized, wet-scale PBR-textured, skeletally animated instance
 * of the sculpted Perch or Pike GLB model.
 */
export async function createAnimatedFishInstance(
  species: BaseSpeciesId,
  targetLengthWorld = 2.4,
  sideProfileOrientation = false
): Promise<AnimatedFishInstance> {
  const asset = await loadFishAsset(species);
  const cloned = SkeletonUtils.clone(asset.template) as THREE.Group;
  const { material: pbrMat, textures } = createFishPbrMaterial(species);

  cloned.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.material = pbrMat;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });

  const scale = targetLengthWorld / asset.maxDim;
  const innerPivot = new THREE.Group();
  cloned.scale.setScalar(scale);
  cloned.position.set(
    -asset.centerOffset.x * scale,
    -asset.centerOffset.y * scale,
    -asset.centerOffset.z * scale
  );
  innerPivot.add(cloned);

  // FBX fish length runs along Z; rotate 90° Y for broadside showcase view
  if (sideProfileOrientation) {
    innerPivot.rotation.y = Math.PI * 0.5;
  }

  const root = new THREE.Group();
  root.add(innerPivot);

  // Locate exact mouth/jaw bone socket ('jaw_end' -> 'jaw' -> 'head') for accurate line attachment!
  let jawBone: THREE.Object3D | null = null;
  let jawFallback: THREE.Object3D | null = null;
  let headFallback: THREE.Object3D | null = null;
  cloned.traverse((child) => {
    const nm = child.name.toLowerCase();
    if (nm === 'jaw_end' || nm.endsWith('jaw_end')) jawBone = child;
    else if (nm === 'jaw' || nm.endsWith('jaw')) jawFallback = child;
    else if (nm === 'head' || nm.endsWith('head')) headFallback = child;
  });
  const chosenSocket = jawBone ?? jawFallback ?? headFallback;
  const mouthAnchor = new THREE.Object3D();
  if (chosenSocket) {
    (chosenSocket as THREE.Object3D).add(mouthAnchor);
  } else {
    mouthAnchor.position.set(0, 0, -targetLengthWorld * 0.48);
    root.add(mouthAnchor);
  }

  const getMouthWorldPosition = (out: THREE.Vector3): boolean => {
    root.updateMatrixWorld(true);
    mouthAnchor.getWorldPosition(out);
    return true;
  };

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
    getMouthWorldPosition,
    update: (dt: number) => {
      mixer.update(dt);
    },
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      pbrMat.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}
