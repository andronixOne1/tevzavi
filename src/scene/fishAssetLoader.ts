import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BaseSpeciesId } from '../data/tackle';

export type FishAnimMode = 'idle' | 'swim' | 'candle';

export interface AnimatedFishInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  playMode: (mode: FishAnimMode, timeScale?: number) => void;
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
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
const FISH_ASSET_VERSION = 'v5';

const SPECIES_FALLBACK_COLOR: Record<BaseSpeciesId, string> = {
  perch: '#6b8e23',
  pike: '#3f6234',
  zander: '#7a8468',
  common_carp: '#b4832c',
  crucian_carp: '#c8a33a',
  grass_carp: '#6b8e5e',
  european_chub: '#94a3b8',
  common_roach: '#b8c4d0',
  wels_catfish: '#4c4f44',
  tench: '#4d6b2a',
  brown_trout: '#92622a',
  asp: '#7a8ea3',
  goldfish: '#f59e0b',
};

async function decodeImageBlob(blob: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve(img);
        } else {
          reject(new Error('Decoded image has zero dimensions'));
        }
      };
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadVerifiedImage(url: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(url);
  if (cached) return cached;

  const promise = (async () => {
    const attempt = async (fetchUrl: string, init?: RequestInit): Promise<HTMLImageElement> => {
      const resp = await fetch(fetchUrl, init);
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || !ct.startsWith('image/')) {
        throw new Error(`Invalid image response for ${fetchUrl}: HTTP ${resp.status} (${ct})`);
      }
      const blob = await resp.blob();
      return decodeImageBlob(blob);
    };

    try {
      return await attempt(url, { cache: 'force-cache' });
    } catch {
      try {
        const sep = url.includes('?') ? '&' : '?';
        return await attempt(`${url}${sep}cb=${Date.now()}`, { cache: 'reload' });
      } catch {
        imageCache.delete(url);
        return null;
      }
    }
  })();

  imageCache.set(url, promise);
  return promise;
}

/**
 * Loads verified, fully decoded PBR images and wraps them in fresh Texture instances
 * for the calling WebGLRenderer context (never shares GPU texture handles across contexts,
 * and never binds unloaded 1x1 black placeholder textures!).
 */
async function createFishPbrMaterial(
  species: BaseSpeciesId,
  maxAnisotropy = 1
): Promise<{
  material: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
}> {
  const safeAniso = Math.max(1, Math.min(4, Math.floor(maxAnisotropy || 1)));
  const base = import.meta.env.BASE_URL;

  if (species === 'goldfish') {
    const [normalImg, roughImg] = await Promise.all([
      loadVerifiedImage(`${base}models/textures/common_carp_normal.jpg?${FISH_ASSET_VERSION}`),
      loadVerifiedImage(`${base}models/textures/common_carp_roughness.jpg?${FISH_ASSET_VERSION}`),
    ]);
    const textures: THREE.Texture[] = [];
    const matParams: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color('#fbbf24'),
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.34,
      metalness: 0.62,
      roughness: 0.24,
      side: THREE.DoubleSide,
    };
    if (normalImg) {
      const normalMap = new THREE.Texture(normalImg);
      normalMap.flipY = false;
      normalMap.anisotropy = Math.min(2, safeAniso);
      normalMap.needsUpdate = true;
      matParams.normalMap = normalMap;
      matParams.normalScale = new THREE.Vector2(1.1, 1.1);
      textures.push(normalMap);
    }
    if (roughImg) {
      const roughnessMap = new THREE.Texture(roughImg);
      roughnessMap.flipY = false;
      roughnessMap.anisotropy = Math.min(2, safeAniso);
      roughnessMap.needsUpdate = true;
      matParams.roughnessMap = roughnessMap;
      textures.push(roughnessMap);
    }
    return {
      material: new THREE.MeshStandardMaterial(matParams),
      textures,
    };
  }

  const [baseImg, normalImg, roughImg] = await Promise.all([
    loadVerifiedImage(`${base}models/textures/${species}_basecolor.jpg?${FISH_ASSET_VERSION}`),
    loadVerifiedImage(`${base}models/textures/${species}_normal.jpg?${FISH_ASSET_VERSION}`),
    loadVerifiedImage(`${base}models/textures/${species}_roughness.jpg?${FISH_ASSET_VERSION}`),
  ]);

  const textures: THREE.Texture[] = [];
  const matParams: THREE.MeshStandardMaterialParameters = {
    roughness: 0.72,
    metalness: 0.14,
    side: THREE.DoubleSide,
  };

  if (baseImg) {
    const baseColor = new THREE.Texture(baseImg);
      baseColor.flipY = false;
    baseColor.colorSpace = THREE.SRGBColorSpace;
    baseColor.anisotropy = safeAniso;
    baseColor.needsUpdate = true;
    matParams.map = baseColor;
    textures.push(baseColor);
  } else {
    matParams.color = new THREE.Color(SPECIES_FALLBACK_COLOR[species] ?? '#6b8e23');
  }

  if (normalImg) {
    const normalMap = new THREE.Texture(normalImg);
      normalMap.flipY = false;
    normalMap.anisotropy = Math.min(2, safeAniso);
    normalMap.needsUpdate = true;
    matParams.normalMap = normalMap;
    matParams.normalScale = new THREE.Vector2(1.0, 1.0);
    textures.push(normalMap);
  }

  if (roughImg) {
    const roughnessMap = new THREE.Texture(roughImg);
      roughnessMap.flipY = false;
    roughnessMap.anisotropy = Math.min(2, safeAniso);
    roughnessMap.needsUpdate = true;
    matParams.roughnessMap = roughnessMap;
    textures.push(roughnessMap);
  }

  const material = new THREE.MeshStandardMaterial(matParams);

  return {
    material,
    textures,
  };
}

function loadFishAsset(species: BaseSpeciesId): Promise<CachedFishAsset> {
  if (assetCache[species]) return assetCache[species]!;

  const promise = (async () => {
    const base = import.meta.env.BASE_URL;
    const glbSpecies = species === 'goldfish' ? 'common_carp' : species;
    const url = `${base}models/${glbSpecies}.glb?${FISH_ASSET_VERSION}`;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    const fbx = gltf.scene;
    fbx.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(fbx);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.01);

    // Strip contaminated root/rig translation tracks (e.g. *_Rig.position shifting origin to [30, 0, 0])
    // and prefer species-native clips over leftover Perch_Rig clips on non-perch FBX exports.
    const rawClips = gltf.animations ?? [];
    const cleanedClips = rawClips.map((clip) => {
      const filteredTracks = clip.tracks.filter(
        (t) => !/(_Rig|\.Rig)\.position$/i.test(t.name)
      );
      if (filteredTracks.length === clip.tracks.length) return clip;
      return new THREE.AnimationClip(clip.name, clip.duration, filteredTracks);
    });
    const nativeClips =
      species !== 'perch'
        ? cleanedClips.filter((c) => !/perch_rig/i.test(c.name))
        : cleanedClips;
    const finalClips = nativeClips.length > 0 ? nativeClips : cleanedClips;

    return {
      template: fbx,
      animations: finalClips,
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
 * Preloads both Perch and Pike FBX binaries and textures into memory in the background.
 */
export function preloadFishModels(): void {
  const base = import.meta.env.BASE_URL;
  for (const sp of ['perch', 'pike'] as const) {
    loadFishAsset(sp).catch(() => {});
    loadVerifiedImage(`${base}models/textures/${sp}_basecolor.jpg?${FISH_ASSET_VERSION}`).catch(() => {});
    loadVerifiedImage(`${base}models/textures/${sp}_normal.jpg?${FISH_ASSET_VERSION}`).catch(() => {});
    loadVerifiedImage(`${base}models/textures/${sp}_roughness.jpg?${FISH_ASSET_VERSION}`).catch(() => {});
  }
}

/**
 * Creates a centered, normalized, PBR-textured, skeletally animated instance of the real fish FBX model.
 */
export async function createAnimatedFishInstance(
  species: BaseSpeciesId,
  targetLengthWorld = 2.4,
  sideProfileOrientation = false,
  maxAnisotropy = 1
): Promise<AnimatedFishInstance> {
  const [asset, { material: pbrMat, textures }] = await Promise.all([
    loadFishAsset(species),
    createFishPbrMaterial(species, maxAnisotropy),
  ]);
  const cloned = SkeletonUtils.clone(asset.template) as THREE.Group;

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
    mouthAnchor.position.set(0, 0, targetLengthWorld * 0.48);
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
  const candleClip =
    asset.animations.find((a) => /candle/i.test(a.name)) ?? null;

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const swimAction = swimClip ? mixer.clipAction(swimClip) : null;
  const candleAction = candleClip ? mixer.clipAction(candleClip) : null;
  let currentMode: FishAnimMode | null = null;

  const getActionForMode = (mode: FishAnimMode | null): THREE.AnimationAction | null => {
    if (mode === 'candle') return candleAction ?? swimAction;
    if (mode === 'swim') return swimAction;
    if (mode === 'idle') return idleAction;
    return null;
  };

  const playMode = (mode: FishAnimMode, timeScale = 1.0) => {
    const nextAction = getActionForMode(mode);
    if (!nextAction) return;
    nextAction.timeScale = timeScale;
    if (currentMode === mode) return;

    const prevAction = getActionForMode(currentMode);
    currentMode = mode;
    nextAction.reset();
    if (mode === 'candle' && candleAction) {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = true;
    } else {
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
    }
    nextAction.play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, mode === 'candle' ? 0.1 : 0.25, false);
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
