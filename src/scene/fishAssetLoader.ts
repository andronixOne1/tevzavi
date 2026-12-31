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
const FISH_ASSET_VERSION = 'v7';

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
  santa_carpussy: '#dc2626',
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

  if (species === 'santa_carpussy') {
    const [baseImg, normalImg, roughImg] = await Promise.all([
      loadVerifiedImage(`${base}models/textures/santa_carpussy_basecolor.jpg?${FISH_ASSET_VERSION}`),
      loadVerifiedImage(`${base}models/textures/common_carp_normal.jpg?${FISH_ASSET_VERSION}`),
      loadVerifiedImage(`${base}models/textures/common_carp_roughness.jpg?${FISH_ASSET_VERSION}`),
    ]);
    const textures: THREE.Texture[] = [];
    const matParams: THREE.MeshStandardMaterialParameters = {
      roughness: 0.42,
      metalness: 0.22,
      emissive: new THREE.Color('#7f1d1d'),
      emissiveIntensity: 0.14,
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
      matParams.color = new THREE.Color('#dc2626');
    }
    if (normalImg) {
      const normalMap = new THREE.Texture(normalImg);
      normalMap.flipY = false;
      normalMap.anisotropy = Math.min(2, safeAniso);
      normalMap.needsUpdate = true;
      matParams.normalMap = normalMap;
      matParams.normalScale = new THREE.Vector2(1.05, 1.05);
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
    const glbSpecies =
      species === 'goldfish' || species === 'santa_carpussy' ? 'common_carp' : species;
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
 * Attaches sculpted 3D Santa Hat, Lit Cigarette (+ rising smoke wisps), and
 * smoky Dark Eyeshadows + winged eyeliner to the cloned common_carp head bone.
 * Verified head-local axes on common_carp.glb:
 *   +X = right cheek, +Y = forward (snout), -Z = UP (crown of head)
 */
function attachSantaCarpussyAccessories(headBone: THREE.Object3D): {
  update: (dt: number) => void;
  dispose: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const group = new THREE.Group();
  group.name = 'SantaCarpussy_Accessories';

  // ---- 1. SCULPTED 3D SANTA HAT ----
  const hatGroup = new THREE.Group();
  // Seat snugly on top of the forehead/crown behind the eyes, tilting slightly back
  hatGroup.position.set(0, 0.056, -0.056);
  // Orient hat local +Y along head-local -Z (UP), with a jaunty backward tilt
  hatGroup.rotation.set(-Math.PI * 0.5 - 0.16, 0, 0.04);

  const furMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.94,
      metalness: 0.02,
      emissive: '#e2e8f0',
      emissiveIntensity: 0.08,
    })
  );
  const velvetMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cc1622',
      roughness: 0.78,
      metalness: 0.05,
      emissive: '#7f1d1d',
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide,
    })
  );

  // Fluffy shearling rim torus + staggered fur puffs
  const rimTorusGeo = track(new THREE.TorusGeometry(0.036, 0.0115, 12, 26));
  const rimTorus = new THREE.Mesh(rimTorusGeo, furMat);
  rimTorus.rotation.x = Math.PI * 0.5;
  rimTorus.scale.set(1.02, 1.24, 1.0); // Slight oval matching carp head width/length
  hatGroup.add(rimTorus);

  const puffGeo = track(new THREE.SphereGeometry(0.011, 10, 8));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const puff = new THREE.Mesh(puffGeo, furMat);
    const radScale = i % 2 === 0 ? 1.04 : 0.96;
    puff.position.set(
      Math.cos(a) * 0.0365 * 1.02 * radScale,
      (i % 2 === 0 ? 0.002 : -0.002),
      Math.sin(a) * 0.0365 * 1.24 * radScale
    );
    puff.scale.setScalar(0.85 + (i % 3) * 0.14);
    hatGroup.add(puff);
  }

  // Curved flopped crimson velvet cone built along CatmullRomCurve3
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0.002, 0.044, -0.006),
    new THREE.Vector3(0.010, 0.084, -0.026),
    new THREE.Vector3(0.020, 0.104, -0.064),
    new THREE.Vector3(0.026, 0.094, -0.106),
  ]);
  const rings = 20;
  const segs = 20;
  const cPos: number[] = [];
  const cIdx: number[] = [];
  const frames = curve.computeFrenetFrames(rings, false);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const pt = curve.getPoint(t);
    const nrm = frames.normals[i];
    const bin = frames.binormals[i];
    const rBase = (1 - Math.pow(t, 0.85)) * 0.035 + 0.0035;
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      const sx = Math.cos(th) * rBase * (1.0 - t * 0.06);
      const sz = Math.sin(th) * rBase * (1.18 - t * 0.18);
      cPos.push(
        pt.x + nrm.x * sx + bin.x * sz,
        pt.y + nrm.y * sx + bin.y * sz,
        pt.z + nrm.z * sx + bin.z * sz
      );
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const b = (i + 1) * (segs + 1) + j;
      const c = (i + 1) * (segs + 1) + (j + 1);
      const d = i * (segs + 1) + (j + 1);
      cIdx.push(a, b, d, b, c, d);
    }
  }
  const coneGeo = track(new THREE.BufferGeometry());
  coneGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  coneGeo.setIndex(cIdx);
  coneGeo.computeVertexNormals();
  const coneMesh = new THREE.Mesh(coneGeo, velvetMat);
  hatGroup.add(coneMesh);

  // Fluffy pom-pom at tip of flopped hat
  const tipPt = curve.getPoint(1);
  const pomMainGeo = track(new THREE.SphereGeometry(0.0155, 12, 10));
  const pomGroup = new THREE.Group();
  pomGroup.position.copy(tipPt);
  pomGroup.add(new THREE.Mesh(pomMainGeo, furMat));
  const pomBumpGeo = track(new THREE.SphereGeometry(0.0085, 8, 8));
  for (let i = 0; i < 8; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 8);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const bump = new THREE.Mesh(pomBumpGeo, furMat);
    bump.position.set(
      Math.sin(phi) * Math.cos(theta) * 0.012,
      Math.cos(phi) * 0.012,
      Math.sin(phi) * Math.sin(theta) * 0.012
    );
    pomGroup.add(bump);
  }
  hatGroup.add(pomGroup);
  group.add(hatGroup);

  // ---- 2. SCULPTED 3D LIT CIGARETTE IN MOUTH + RISING SMOKE ----
  const cigGroup = new THREE.Group();
  cigGroup.position.set(0.008, 0.168, 0.013);
  // Barrel runs along local +Y -> point forward (+Y), slightly right (+X), slightly up (-Z)
  const cigDir = new THREE.Vector3(0.32, 0.92, -0.22).normalize();
  cigGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cigDir);

  const filterMat = track(new THREE.MeshStandardMaterial({ color: '#d49048', roughness: 0.85 }));
  const paperMat = track(new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.72 }));
  const ashMat = track(new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.96 }));
  const emberMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ff4500',
      emissive: '#ff3b00',
      emissiveIntensity: 2.3,
      roughness: 0.55,
    })
  );

  const filterGeo = track(new THREE.CylinderGeometry(0.0044, 0.0043, 0.020, 12));
  const filterMesh = new THREE.Mesh(filterGeo, filterMat);
  filterMesh.position.y = 0.010;
  cigGroup.add(filterMesh);

  const paperGeo = track(new THREE.CylinderGeometry(0.0043, 0.0043, 0.048, 12));
  const paperMesh = new THREE.Mesh(paperGeo, paperMat);
  paperMesh.position.y = 0.044;
  cigGroup.add(paperMesh);

  const ashGeo = track(new THREE.CylinderGeometry(0.0041, 0.0042, 0.006, 12));
  const ashMesh = new THREE.Mesh(ashGeo, ashMat);
  ashMesh.position.y = 0.071;
  cigGroup.add(ashMesh);

  const emberGeo = track(new THREE.SphereGeometry(0.0043, 10, 8));
  const emberMesh = new THREE.Mesh(emberGeo, emberMat);
  emberMesh.position.y = 0.0745;
  emberMesh.scale.set(1, 0.75, 1);
  cigGroup.add(emberMesh);

  // Soft radial-gradient glow sprite for the burning ember (no hard disc edge!)
  const makeSoftRadialTex = (stops: Array<[number, string]>) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      for (const [pos, col] of stops) g.addColorStop(pos, col);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return track(tex);
  };

  const emberGlowTex = makeSoftRadialTex([
    [0, 'rgba(255, 220, 140, 0.95)'],
    [0.32, 'rgba(255, 92, 18, 0.65)'],
    [0.7, 'rgba(220, 38, 0, 0.18)'],
    [1, 'rgba(220, 38, 0, 0)'],
  ]);
  const emberGlowMat = track(
    new THREE.SpriteMaterial({
      map: emberGlowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const emberGlow = new THREE.Sprite(emberGlowMat);
  emberGlow.position.y = 0.0755;
  emberGlow.scale.set(0.028, 0.028, 1);
  cigGroup.add(emberGlow);
  group.add(cigGroup);

  // Rising soft smoke wisps in head-local space (-Z is UP!)
  const smokeTipLocal = new THREE.Vector3(0, 0.078, 0)
    .applyQuaternion(cigGroup.quaternion)
    .add(cigGroup.position);
  const smokeTex = makeSoftRadialTex([
    [0, 'rgba(235, 240, 248, 0.8)'],
    [0.45, 'rgba(210, 218, 228, 0.36)'],
    [1, 'rgba(200, 208, 220, 0)'],
  ]);
  const smokeWisps: Array<{
    mesh: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    phase: number;
    driftX: number;
  }> = [];
  for (let i = 0; i < 6; i++) {
    const sMat = track(
      new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Sprite(sMat);
    group.add(mesh);
    smokeWisps.push({
      mesh,
      mat: sMat,
      phase: i / 6,
      driftX: (i % 2 === 0 ? 1 : -1) * 0.006,
    });
  }

  // ---- 3. SCULPTED 3D DARK EYESHADOWS + WINGED EYELINER (BOTH EYES) ----
  const shadowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e0b33',
      roughness: 0.88,
      metalness: 0.12,
      emissive: '#140624',
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    })
  );
  const linerMat = track(
    new THREE.MeshStandardMaterial({
      color: '#060508',
      roughness: 0.45,
      metalness: 0.2,
    })
  );

  // Smoky crescent eyeshadow ABOVE the eye (keeps the fiery gold iris fully visible!)
  const browShadowGeo = track(new THREE.TorusGeometry(0.0124, 0.0038, 10, 20, Math.PI * 1.15));
  const lowerShadowGeo = track(new THREE.TorusGeometry(0.0118, 0.0020, 8, 18, Math.PI * 0.85));
  const wingGeo = track(new THREE.ConeGeometry(0.0028, 0.022, 6));
  const lashGeo = track(new THREE.ConeGeometry(0.0014, 0.012, 5));

  for (const side of [-1, 1] as const) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.0306, 0.1071, -0.0238);

    // Bold smoky dark-plum upper eyeshadow arch (positioned cleanly above eyeball)
    const upperShadow = new THREE.Mesh(browShadowGeo, shadowMat);
    upperShadow.position.set(side * 0.0005, 0.0005, -0.0015);
    upperShadow.rotation.set(-0.18, Math.PI * 0.5, 0);
    // Align arc over the top (-Z) half of the eye
    upperShadow.rotation.x = Math.PI * 0.44;
    upperShadow.rotation.y = Math.PI * 0.5;
    upperShadow.rotation.z = side > 0 ? 0.08 : -0.08;
    eyeGrp.add(upperShadow);

    // Outer smoky halo puff slightly above/behind the eye for dramatic eyeshadow look
    const smokeLidGeo = track(new THREE.SphereGeometry(0.010, 12, 8));
    const smokeLid = new THREE.Mesh(smokeLidGeo, shadowMat);
    smokeLid.position.set(side * -0.0005, -0.0035, -0.0115);
    smokeLid.scale.set(0.32, 1.35, 0.52);
    eyeGrp.add(smokeLid);

    // Subtle dark smudged shadow hugging outer lower edge
    const lowerSmudge = new THREE.Mesh(lowerShadowGeo, shadowMat);
    lowerSmudge.position.set(side * 0.0003, 0, 0.001);
    lowerSmudge.rotation.set(-Math.PI * 0.56, Math.PI * 0.5, 0);
    eyeGrp.add(lowerSmudge);

    // Dramatic winged eyeliner flick sweeping back (-Y) and up (-Z)
    const wing = new THREE.Mesh(wingGeo, linerMat);
    wing.position.set(side * 0.0022, -0.014, -0.0095);
    wing.rotation.set(Math.PI + 0.55, 0, side * 0.14);
    eyeGrp.add(wing);

    // 4 sassy eyelashes fanning upward from the upper rim
    for (let l = 0; l < 4; l++) {
      const lash = new THREE.Mesh(lashGeo, linerMat);
      const t = (l - 1.5) * 0.34;
      lash.position.set(
        side * 0.0032,
        -0.002 - t * 0.009,
        -0.013 + Math.abs(t) * 0.0025
      );
      lash.rotation.set(-Math.PI * 0.5 + t * 0.58, 0, -side * 0.25);
      eyeGrp.add(lash);
    }

    group.add(eyeGrp);
  }

  headBone.add(group);

  let elapsed = 0;
  const updateSmoke = (t: number) => {
    for (const w of smokeWisps) {
      const p = (t * 0.42 + w.phase) % 1;
      w.mesh.position.set(
        smokeTipLocal.x + Math.sin(p * 6.0 + w.phase * 12) * 0.007 + w.driftX * p * 1.4,
        smokeTipLocal.y - p * 0.022,
        smokeTipLocal.z - p * 0.088 // -Z is UP in head-local!
      );
      const sc = 0.015 + p * 0.038;
      w.mesh.scale.set(sc, sc, 1);
      w.mat.opacity = Math.sin(p * Math.PI) * 0.56;
    }
  };
  updateSmoke(0.25);

  return {
    update: (dt: number) => {
      elapsed += dt;
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.22;
      emberMat.emissiveIntensity = 2.1 + Math.sin(elapsed * 5.2) * 0.65;
      emberGlow.scale.set(0.028 * pulse, 0.028 * pulse, 1);
      emberGlowMat.opacity = 0.68 + Math.sin(elapsed * 5.2) * 0.16;
      updateSmoke(elapsed);
    },
    dispose: () => {
      headBone.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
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

  let accessories: { update: (dt: number) => void; dispose: () => void } | null = null;
  if (species === 'santa_carpussy' && headFallback) {
    accessories = attachSantaCarpussyAccessories(headFallback);
  }

  return {
    root,
    mixer,
    playMode,
    getMouthWorldPosition,
    update: (dt: number) => {
      mixer.update(dt);
      accessories?.update(dt);
    },
    dispose: () => {
      accessories?.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      pbrMat.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}
