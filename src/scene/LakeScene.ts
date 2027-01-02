import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { getLureColorById } from '../data/lureColors';
import {
  getReelVisualProfile,
  getRodVisualProfile,
  type BaseSpeciesId,
  type FishActivityLevel,
  type FishingSpot,
  type LureSpec,
  type ReelSpec,
  type RigSpec,
  type RodActionId,
  type RodSpec,
  type TackleLoadout,
} from '../data/tackle';
import type { OwnedGearInstance } from '../data/rpgItems';
import { LISI_PIER_DX, LISI_PIER_DZ } from '../data/lisiMap';
import {
  getLakeConfig,
  getLakeDepthFor,
  signedDistanceToLakeShore,
  type LakeConfig,
  type LakeId,
  type WaterBorderSample,
} from '../data/lakesRegistry';
import type { LightPhase, WeatherCondition } from '../engine/lisiScanner';
import {
  createMistWispTexture,
  createSoftGlowSpriteTexture,
  createWaterNormalTexture,
} from './valheimTextures';
import {
  applyRealisticTerrainMaterial,
  applyStylizedWorldAO,
  ensureWorldBoxUVs,
  loadEnvTexturePack,
  type EnvTexturePack,
  type TerrainShaderHandle,
} from './envTextures';
import {
  createAnimatedFishInstance,
  preloadFishModels,
  type AnimatedFishInstance,
} from './fishAssetLoader';
import {
  cloneLureModel,
  cloneReelModel,
  cloneRodHandleModel,
  onTackleAssetsReady,
  preloadTackleModels,
} from './tackleAssetLoader';
import { PARTY_COLOR_SCHEMES, type PartyColorSlot } from '../services/partyService';

export interface ScenePartyMemberVisual {
  playerId: string;
  name: string;
  colorSlot: PartyColorSlot;
  x: number;
  z: number;
  facingYaw: number;
  spotLabel: string;
}

export interface ProjectedPartyMarker {
  playerId: string;
  name: string;
  colorSlot: PartyColorSlot;
  screenX: number;
  screenY: number;
  distanceM: number;
  isFar: boolean;
  visible: boolean;
}

const PARTY_FAR_HIDE_MESH_DIST_M = 145;

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface LakeWorldLoadStatus {
  loaded: boolean;
  progressPct: number;
  error?: string;
}

const GFX_STORAGE_KEY = 'tevzavi_gfx_quality';

const GFX_WATER_SEGS: Record<GraphicsQuality, [number, number]> = {
  low: [80, 60],
  medium: [120, 90],
  high: [148, 110],
};

const SHOWCASE_LEN_BY_SPECIES: Record<BaseSpeciesId, number> = {
  wels_catfish: 3.35,
  pike: 3.1,
  grass_carp: 3.0,
  zander: 2.95,
  asp: 2.85,
  common_carp: 2.8,
  brown_trout: 2.75,
  european_chub: 2.65,
  tench: 2.55,
  perch: 2.5,
  crucian_carp: 2.45,
  common_roach: 2.35,
  goldfish: 2.7,
  santa_carpussy: 2.8,
};

export function getSavedGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high';
  try {
    const raw = window.localStorage.getItem(GFX_STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  } catch {
    // ignore storage errors
  }
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  return isMobile ? 'medium' : 'high';
}

export function saveGraphicsQuality(q: GraphicsQuality): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GFX_STORAGE_KEY, q);
  } catch {
    // ignore storage errors
  }
}

export type SurfaceStrikeStyle = 'splash' | 'side_lunge' | 'leap';

export interface SceneVisualState {
  spot: FishingSpot;
  aimYawOffsetRad: number;
  /** Gyroscope free-look camera offsets (rad) */
  lookYawOffsetRad: number;
  lookPitchOffsetRad: number;
  /** Finger-slide free-look offsets while retrieving/fighting/snagged (rad) */
  touchLookYawOffsetRad?: number;
  touchLookPitchOffsetRad?: number;
  loadout: TackleLoadout;
  rodInstance?: OwnedGearInstance | null;
  reelInstance?: OwnedGearInstance | null;
  lureChameleon?: boolean;
  activity: FishActivityLevel;
  overallActivityScore?: number;
  weather: {
    condition: WeatherCondition;
    cloudCoverPct: number;
    windSpeedKmh: number;
    lightPhase: LightPhase;
  };
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight' | 'snagged';
  isReeling: boolean;
  retrieveSpeed: 1 | 2 | 3;
  fightReelBoost?: number;
  crosshairDistanceM: number;
  goldenRing?: {
    active: boolean;
    x: number;
    z: number;
    radiusM: number;
    remainingFrac: number;
  };
  sonarHotspots?: Array<{
    x: number;
    z: number;
    radiusM: number;
    intensity: number;
  }>;
  echoBuoy?: {
    x: number;
    z: number;
    radiusM: number;
    remainingFrac: number;
    chain: number;
  } | null;
  lureWorldPos: { x: number; y: number; z: number };
  lureVisible: boolean;
  rodBendLoad: number;
  rodLateralLoad: number;
  /** 0..1 erratic head-shake tremor on the rod tip */
  rodShakeAmplitude: number;
  /** 0..1 lateral subsurface hardbait wobble on the rod tip */
  lureWobbleAmplitude?: number;
  /** Wobble oscillation frequency in Hz (1 full left-right cycle) */
  lureWobbleFreqHz?: number;
  tipBiteDip: number;
  rodPitchImpulse: number;
  rodRollImpulse: number;
  /** Relative horizontal gyro swing (rad) so rod moves left/right while camera is locked during reeling */
  rodYawGyro: number;
  /** 0.18 (heavy overloaded smoothing) .. 1.0 (optimal) .. 2.0 (sharp under-test) */
  rodTipResponsiveness: number;
  /** Monotonic counter incremented on every jig flick / mormysh twitch / cast release */
  rodFlickSeq?: number;
  /** 0..1.5 flick strength */
  rodFlickStrength?: number;
  /** -1..1 lateral wrist impulse */
  rodFlickLateral?: number;
  /** True during delicate mormyshing micro-twitches */
  rodFlickIsMicro?: boolean;
  /** Total rigged weight (g) driving inertial blank deflection */
  rigTotalWeightG?: number;
  lineSlack: number;
  rodBroken: boolean;
  splashPulse: number;
  fishVisual: {
    speciesId: BaseSpeciesId;
    lengthCm: number;
    weightKg: number;
    headingYaw: number;
    isBursting: boolean;
    isRunningAway?: boolean;
    isFatigued?: boolean;
    isCandling?: boolean;
    candleProgress?: number;
    lateralVelRad?: number;
  } | null;
  partyMembers?: ScenePartyMemberVisual[];
}

const GUIDE_T_POSITIONS = [0.22, 0.36, 0.5, 0.63, 0.75, 0.87, 0.96];

const RATIO_ACCENT: Record<string, string> = {
  pg: '#eab308',
  std: '#cbd5e1',
  hg: '#ef4444',
  xg: '#38bdf8',
};

const SKY_VERTEX_SHADER = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = gl_Position.w * 0.9999;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uCloudCover;
  uniform float uNightFactor;
  uniform float uTime;
  varying vec3 vDir;

  float hash21(vec2 p) {
    p = mod(p, 289.0);
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(13.7, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);
    // Atmospheric horizon band blending into deep sky zenith (pow guarded against NaN on mobile GPUs)
    vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0001), 0.52));

    // Sun / Moon disk + atmospheric bloom halo (balanced for ACESFilmic + sRGB)
    float sunVis = 1.0 - clamp(uCloudCover * 0.78, 0.0, 0.85);
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0001);
    float wideScatter = pow(sunDot, 4.0) * 0.16 * sunVis * (1.0 - uNightFactor * 0.65);
    float halo = pow(sunDot, 14.0) * 0.28 * sunVis * (1.0 - uNightFactor * 0.45);
    float glow = pow(sunDot, 80.0) * 0.65 * sunVis;
    float core = smoothstep(0.9980, 0.9993, sunDot) * mix(1.6, 1.1, uNightFactor) * sunVis;
    sky += uSunColor * (wideScatter + halo + glow + core);

    // Subtle twinkling stars when night falls (clamped to avoid float16 overflow)
    if (uNightFactor > 0.3 && dir.y > 0.08) {
      float starVis = smoothstep(0.3, 0.85, uNightFactor) * (1.0 - clamp(uCloudCover * 0.9, 0.0, 0.95)) * smoothstep(0.08, 0.34, dir.y);
      vec2 starUv = clamp(dir.xz / (dir.y + 0.35), -4.0, 4.0) * 64.0;
      vec2 starCell = floor(starUv);
      float sr = hash21(starCell);
      if (sr > 0.990) {
        float twinkle = 0.6 + 0.4 * sin(mod(uTime, 628.0) * (2.0 + fract(sr * 37.0) * 3.0) + sr * 100.0);
        sky += vec3(0.75, 0.85, 1.0) * twinkle * starVis * smoothstep(0.990, 0.999, sr) * 1.1;
      }
    }

    // Stylized drifting clouds in proper linear space, faded seamlessly into horizon fog color
    if (dir.y > 0.05 && uCloudCover > 0.04) {
      vec2 cloudUv = clamp(dir.xz / (dir.y + 0.22), -8.0, 8.0) * 1.35 + vec2(mod(uTime * 0.012, 100.0), mod(uTime * 0.007, 100.0));
      float n = fbm(cloudUv);
      float thresh = mix(0.74, 0.22, uCloudCover);
      float cMask = smoothstep(thresh, thresh + 0.25, n) * smoothstep(0.05, 0.28, dir.y);
      vec3 dayBright = mix(vec3(0.62, 0.63, 0.62), vec3(0.20, 0.23, 0.27), uCloudCover * 0.78);
      vec3 nightBright = mix(vec3(0.035, 0.055, 0.095), vec3(0.018, 0.026, 0.045), uCloudCover * 0.7);
      vec3 cloudBright = mix(dayBright, nightBright, uNightFactor);
      vec3 cloudShade = mix(uHorizonColor * 0.72, vec3(0.05, 0.065, 0.085), uCloudCover * 0.75);
      vec3 cloudCol = mix(cloudShade, cloudBright, clamp(smoothstep(0.35, 0.82, n) + pow(sunDot, 4.0) * 0.24 * sunVis, 0.0, 1.0));
      sky = mix(sky, cloudCol, cMask * (0.45 + 0.45 * uCloudCover));
    }

    gl_FragColor = vec4(clamp(sky, vec3(0.0), vec3(4.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const MAX_WATER_RIPPLES = 8;

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWind;
  uniform float uHasRipples;
  uniform int uActiveRippleCount;
  uniform mat4 uReflMatrix;
  uniform vec4 uRipples[${MAX_WATER_RIPPLES}];
  uniform vec2 uRippleMeta[${MAX_WATER_RIPPLES}];
  attribute float aShoreDist;
  attribute float aWaterDepth;
  attribute float aGeomDepth;
  varying vec3 vWorldPos;
  varying vec4 vReflClip;
  varying vec4 vScreenClip;
  varying float vWaveH;
  varying float vRippleH;
  varying float vShoreDist;
  varying float vWaterDepth;
  varying float vGeomDepth;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float chop = 0.36 + uWind * 1.18;
    float shoreCalm = smoothstep(0.0, 5.2, aShoreDist);

    // 4-wave Gerstner-inspired ambient swell & cross-chop
    float w1 = sin(wp.x * 0.21 + wp.z * 0.09 + uTime * (1.32 + uWind * 0.95)) * 0.036;
    float w2 = cos(wp.z * 0.29 - wp.x * 0.11 + uTime * (1.14 + uWind * 0.85)) * 0.028;
    float w3 = sin((wp.x * 0.42 + wp.z * 0.34) - uTime * (1.85 + uWind * 1.1)) * 0.017;
    float w4 = cos((wp.x * 0.62 - wp.z * 0.54) + uTime * (2.25 + uWind * 1.25)) * 0.011;
    float ambientWave = (w1 + w2 + w3 + w4) * chop * (0.14 + 0.86 * shoreCalm) * smoothstep(-1.5, 0.0, aShoreDist);

    // Interactive expanding displacement waves from lure hits & fighting fish
    float rippleDisp = 0.0;
    if (uHasRipples > 0.5 && aShoreDist > -0.15) {
      for (int i = 0; i < ${MAX_WATER_RIPPLES}; i++) {
        if (i >= uActiveRippleCount) break;
        vec4 r = uRipples[i];
        float age = uTime - r.z;
        if (r.w > 0.001 && age > 0.0 && age < 4.6) {
          float dist = length(wp.xz - r.xy);
          float speed = uRippleMeta[i].x;
          float freq = uRippleMeta[i].y;
          float front = age * speed;
          float delta = dist - front;
          float bandWidth = 0.85 + age * 0.55;
          float ringEnv = exp(-(delta * delta) / (bandWidth * bandWidth));
          float decay = exp(-age * 0.72) * (1.0 - smoothstep(3.3, 4.6, age));
          rippleDisp += cos(delta * freq) * ringEnv * decay * r.w * 0.085;
        }
      }
      rippleDisp *= smoothstep(-0.15, 0.55, aShoreDist);
    }

    vec4 wpFlat = vec4(wp.x, 0.0, wp.z, 1.0);
    vReflClip = uReflMatrix * wpFlat;

    float totalWave = ambientWave + rippleDisp;
    wp.y += totalWave;
    vWaveH = ambientWave;
    vRippleH = rippleDisp;
    vShoreDist = aShoreDist;
    vWaterDepth = aWaterDepth;
    vGeomDepth = aGeomDepth;
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
    vScreenClip = gl_Position;
  }
`;

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uWind;
  uniform float uHasRipples;
  uniform int uActiveRippleCount;
  uniform float uNightFactor;
  uniform sampler2D uNormalMap;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uCloudCover;
  uniform sampler2D uPlanarReflMap;
  uniform float uHasPlanarRefl;
  uniform sampler2D uSceneDepthMap;
  uniform float uHasSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform vec4 uRipples[${MAX_WATER_RIPPLES}];
  uniform vec2 uRippleMeta[${MAX_WATER_RIPPLES}];
  varying vec3 vWorldPos;
  varying vec4 vReflClip;
  varying vec4 vScreenClip;
  varying float vWaveH;
  varying float vRippleH;
  varying float vShoreDist;
  varying float vWaterDepth;
  varying float vGeomDepth;

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float camDist = length(toCam);
    vec3 V = toCam / max(camDist, 0.001);

    float chop = 0.56 + uWind * 0.92;
    float flow = 0.018 + uWind * 0.028;

    // 3-layer high-resolution normal blending (fract-wrapped; skip 3rd texture fetch in the distance!)
    vec2 uvMacro = fract(vWorldPos.xz * 0.042 + vec2(uTime * flow * 0.55, uTime * flow * 0.31));
    vec2 uvMid   = fract(vWorldPos.xz * 0.115 - vec2(uTime * flow * 0.85, -uTime * flow * 0.62));

    vec3 n1 = texture2D(uNormalMap, uvMacro).rgb * 2.0 - 1.0;
    vec3 n2 = texture2D(uNormalMap, uvMid).rgb * 2.0 - 1.0;

    float fineFade = 1.0 - smoothstep(14.0, 52.0, camDist);
    vec2 n3xy = vec2(0.0);
    if (fineFade > 0.01) {
      vec2 uvFine = fract(vWorldPos.xz * 0.270 + vec2(-uTime * flow * 1.12, uTime * flow * 0.94));
      n3xy = texture2D(uNormalMap, uvFine).rg * 2.0 - 1.0;
    }
    vec2 baseSlope = (n1.xy * 0.42 + n2.xy * 0.48 + n3xy * 0.34 * fineFade) * chop;

    // Per-pixel analytical ripple gradients & aerated impact/fish-thrash crest foam
    vec2 rippleSlope = vec2(0.0);
    float rippleFoam = 0.0;
    if (uHasRipples > 0.5) {
      for (int i = 0; i < ${MAX_WATER_RIPPLES}; i++) {
        if (i >= uActiveRippleCount) break;
        vec4 r = uRipples[i];
        float age = uTime - r.z;
        if (r.w > 0.001 && age > 0.0 && age < 4.6) {
          vec2 dVec = vWorldPos.xz - r.xy;
          float dist = length(dVec);
          if (dist > 0.02 && dist < 24.0) {
            vec2 dir = dVec / dist;
            float speed = uRippleMeta[i].x;
            float freq = uRippleMeta[i].y;
            float front = age * speed;
            float delta = dist - front;
            float bandWidth = 0.85 + age * 0.55;
            float ringEnv = exp(-(delta * delta) / (bandWidth * bandWidth));
            float decay = exp(-age * 0.72) * (1.0 - smoothstep(3.3, 4.6, age));
            float amp = r.w * decay * ringEnv;
            // Exact analytical radial derivative dH/dDist
            float dWave = (-freq * sin(delta * freq) - (2.0 * delta / (bandWidth * bandWidth)) * cos(delta * freq)) * amp;
            rippleSlope += dir * (-dWave * 0.24);
            // Crisp aerated white foam rings on energetic splashes & surface fights
            float crestMask = smoothstep(0.45, 0.96, cos(delta * freq));
            float splashCore = exp(-dist * dist * 1.6) * exp(-age * 2.8) * r.w;
            rippleFoam += (crestMask * amp * 0.72 + splashCore * 0.85) * smoothstep(0.0, 0.35, vShoreDist);
          }
        }
      }
    }

    vec3 N = normalize(vec3(baseSlope.x + rippleSlope.x, 1.0, baseSlope.y + rippleSlope.y));

    // Physical Schlick Fresnel (F0 = 0.02 for clear freshwater; pow bases guarded against NaN)
    float NdotV = max(dot(N, V), 0.0);
    float oneMinusNdotV = max(1.0 - NdotV, 0.0001);
    float fresnel = 0.02 + 0.98 * pow(oneMinusNdotV, 5.0);

    // Pixel-accurate water-to-geometry depth from DepthTexture (Medium/High), falling back to baked vGeomDepth
    float contactFade = smoothstep(0.0, 0.36, vGeomDepth + vWaveH * 0.45);
    float contactDepthForFoam = vGeomDepth;
    float effWaterDepth = vWaterDepth;
    bool usedSceneDepth = false;
    if (uHasSceneDepth > 0.5 && vScreenClip.w > 0.001) {
      vec2 depthUv = clamp((vScreenClip.xy / vScreenClip.w) * 0.5 + 0.5, vec2(0.001), vec2(0.999));
      float rawSceneDepth = texture2D(uSceneDepthMap, depthUv).r;
      float sceneEyeZ = (uCameraNear * uCameraFar) / max(0.0001, uCameraFar - rawSceneDepth * (uCameraFar - uCameraNear));
      float waterEyeZ = (uCameraNear * uCameraFar) / max(0.0001, uCameraFar - gl_FragCoord.z * (uCameraFar - uCameraNear));
      // Guard against foreground occluder bleed (e.g. bush/rock silhouette in front of distant water)
      if (sceneEyeZ + 0.05 >= waterEyeZ) {
        float rayDepth = max(0.0, sceneEyeZ - waterEyeZ);
        float vertDepth = rayDepth * clamp(V.y, 0.14, 1.0);
        float edgeDepth = max(0.0, vertDepth + vWaveH * 0.30);
        contactFade = smoothstep(0.0, 0.48, edgeDepth) * smoothstep(0.0, 0.30, rayDepth);
        contactDepthForFoam = vertDepth;
        effWaterDepth = min(vWaterDepth, max(vertDepth, 0.0));
        usedSceneDepth = true;
      }
    }

    // Beer-Lambert progressive depth color absorption (clear gravel shallows -> jade -> deep slate)
    float depthAbsorb = 1.0 - exp(-max(0.0, effWaterDepth) * 0.78);
    vec3 waterBody = mix(uShallowColor, uDeepColor, clamp(depthAbsorb, 0.0, 1.0));

    // Subtle animated sunlight caustics visible in clear shallow water (< 2.2m)
    float sunVis = 1.0 - clamp(uCloudCover * 0.76, 0.0, 0.86);
    float shallowCausticMask = (1.0 - smoothstep(0.3, 2.2, effWaterDepth)) * smoothstep(0.02, 0.28, vShoreDist);
    vec2 cPair = fineFade > 0.01 ? n3xy : n1.xy;
    float causticRaw = max(0.0001, (n2.x * cPair.y - n2.y * cPair.x) * 3.8);
    float caustic = pow(clamp(causticRaw, 0.0001, 1.0), 1.6) * shallowCausticMask * sunVis * (1.0 - uNightFactor * 0.9);
    waterBody += uSunColor * caustic * 0.28;

    // Sky reflection fallback + live planar mirror reflection of shoreline, rocks, bushes, trees & mountains
    vec3 Nref = normalize(vec3(baseSlope.x * 0.45 + rippleSlope.x * 0.85, 1.0, baseSlope.y * 0.45 + rippleSlope.y * 0.85));
    vec3 R = reflect(-V, Nref);
    float refElev = clamp(R.y, 0.0001, 1.0);
    vec3 skyRef = mix(uHorizonColor, uSkyColor, pow(refElev, 0.55));
    if (uHasPlanarRefl > 0.5 && vReflClip.w > 0.001) {
      vec2 reflUv = (vReflClip.xy / vReflClip.w) * 0.5 + 0.5;
      // Gentle ripple distortion: calmer right at shoreline so headland/rock/bush edges read cleanly
      float shoreDistortScale = 0.42 + 0.58 * smoothstep(0.0, 2.8, vShoreDist);
      vec2 distOff = vec2(
        baseSlope.x * 0.024 + rippleSlope.x * 0.054,
        baseSlope.y * 0.014 + rippleSlope.y * 0.036
      ) * shoreDistortScale;
      vec2 sampleUv = clamp(reflUv + distOff, vec2(0.004), vec2(0.996));
      vec3 planarCol = texture2D(uPlanarReflMap, sampleUv).rgb;
      planarCol = clamp(planarCol * mix(1.06, 1.24, uNightFactor), vec3(0.0), vec3(3.4));
      float edgeFade =
        smoothstep(-0.08, 0.02, reflUv.x) * smoothstep(1.08, 0.98, reflUv.x) *
        smoothstep(-0.08, 0.02, reflUv.y) * smoothstep(1.08, 0.98, reflUv.y);
      skyRef = mix(skyRef, planarCol, 0.96 * edgeFade);
    }

    // Dual-lobe sun/moon specular (razor-sharp sparkle + softer wind-broadened glitter path)
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0001);
    float crispSpec = pow(NdotH, mix(340.0, 115.0, clamp(uWind, 0.0, 1.0))) * 1.55;
    float broadGlitter = pow(NdotH, mix(44.0, 18.0, clamp(uWind, 0.0, 1.0))) * 0.22;
    vec3 specular = uSunColor * (crispSpec + broadGlitter) * sunVis;

    // Subtle organic animated shoreline lapping foam anchored to real terrain contact
    float foamEdge = smoothstep(-0.25, 0.38, vShoreDist);
    float lapWave = sin(vShoreDist * 3.8 - uTime * 2.25 + n1.x * 2.6 + n2.y * 1.9);
    float geomFoamBand = smoothstep(0.015, 0.12, contactDepthForFoam) * (1.0 - smoothstep(0.11, 0.52, contactDepthForFoam));
    float polyFoamBand = 1.0 - smoothstep(0.0, 1.45, max(0.0, vShoreDist));
    float shoreFoam = (usedSceneDepth ? geomFoamBand : mix(polyFoamBand, geomFoamBand, 0.65) * foamEdge)
      * smoothstep(0.18, 0.82, lapWave)
      * (0.42 + uWind * 0.24);

    // Subtle wind-chop crest highlights + subsurface sunlit wave glow (linear foam color)
    float windCrest = smoothstep(0.048, 0.095, vWaveH) * clamp(uWind - 0.14, 0.0, 1.0) * 0.24;
    float sssBase = max(dot(V, -L), 0.0001);
    float sss = pow(sssBase, 3.0) * max(0.0, vWaveH + vRippleH) * 2.2 * sunVis;
    vec3 foamCol = mix(vec3(0.55, 0.60, 0.64), uSunColor, 0.22 * (1.0 - uNightFactor));

    float reflMix = clamp(0.32 + 0.62 * pow(oneMinusNdotV, 1.75), 0.0, 0.92);
    vec3 col = mix(waterBody, skyRef, reflMix)
      + specular
      + uShallowColor * sss * 0.65
      + foamCol * clamp(shoreFoam + rippleFoam * 0.85 + windCrest, 0.0, 0.92);

    // Exponential atmospheric distance fog matching exact live sky horizon color
    float fogArg = camDist * uFogDensity;
    float fogFactor = 1.0 - exp(-(fogArg * fogArg));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.96));
    col = clamp(col, vec3(0.0), vec3(4.0));

    // Progressive depth-fading transparency + smooth real-terrain contact fade
    float depthAlpha = mix(0.14, 0.92, pow(max(clamp(depthAbsorb, 0.0, 1.0), 0.0001), 0.85));
    float finalAlpha = max(depthAlpha, max(fresnel * 0.82, clamp(shoreFoam + rippleFoam * 0.9, 0.0, 0.92)));
    finalAlpha = clamp(finalAlpha * contactFade, 0.0, 0.96);

    gl_FragColor = vec4(col, finalAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function xzCellKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

/**
 * O(1) 2D XZ spatial triangle grid for exact vertical downward raycasts & analytical face slope.
 * Eliminates brute-force full-mesh THREE.Raycaster sweeps during walking & water-border queries.
 */
class SpatialVerticalMeshIndex {
  private triVerts: Float32Array = new Float32Array(0);
  private triSlopeTan: Float32Array = new Float32Array(0);
  private grid = new Map<number, number[]>();
  private readonly cellSize: number;
  public minX = Infinity;
  public maxX = -Infinity;
  public minZ = Infinity;
  public maxZ = -Infinity;

  constructor(cellSize: number) {
    this.cellSize = cellSize;
  }

  public get isEmpty(): boolean {
    return this.triSlopeTan.length === 0;
  }

  public clear(): void {
    this.triVerts = new Float32Array(0);
    this.triSlopeTan = new Float32Array(0);
    this.grid.clear();
    this.minX = Infinity;
    this.maxX = -Infinity;
    this.minZ = Infinity;
    this.maxZ = -Infinity;
  }

  public buildFromMeshes(meshes: THREE.Mesh[]): void {
    let totalTris = 0;
    for (const mesh of meshes) {
      const pos = mesh.geometry.attributes.position;
      if (!pos) continue;
      const idx = mesh.geometry.index;
      totalTris += idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    }

    this.triVerts = new Float32Array(totalTris * 9);
    this.triSlopeTan = new Float32Array(totalTris);
    this.grid.clear();
    if (totalTris === 0) return;

    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const cs = this.cellSize;
    let tIdx = 0;

    for (const mesh of meshes) {
      const pos = mesh.geometry.attributes.position;
      if (!pos) continue;
      const idx = mesh.geometry.index;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
      for (let i = 0; i < triCount; i++) {
        const a = idx ? idx.getX(i * 3) : i * 3;
        const b = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
        const c = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
        v0.fromBufferAttribute(pos, a).applyMatrix4(mesh.matrixWorld);
        v1.fromBufferAttribute(pos, b).applyMatrix4(mesh.matrixWorld);
        v2.fromBufferAttribute(pos, c).applyMatrix4(mesh.matrixWorld);

        const base = tIdx * 9;
        this.triVerts[base] = v0.x;
        this.triVerts[base + 1] = v0.y;
        this.triVerts[base + 2] = v0.z;
        this.triVerts[base + 3] = v1.x;
        this.triVerts[base + 4] = v1.y;
        this.triVerts[base + 5] = v1.z;
        this.triVerts[base + 6] = v2.x;
        this.triVerts[base + 7] = v2.y;
        this.triVerts[base + 8] = v2.z;

        const e1x = v1.x - v0.x;
        const e1y = v1.y - v0.y;
        const e1z = v1.z - v0.z;
        const e2x = v2.x - v0.x;
        const e2y = v2.y - v0.y;
        const e2z = v2.z - v0.z;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        this.triSlopeTan[tIdx] = Math.hypot(nx, nz) / Math.max(1e-4, Math.abs(ny));

        const minX = Math.min(v0.x, v1.x, v2.x);
        const maxX = Math.max(v0.x, v1.x, v2.x);
        const minZ = Math.min(v0.z, v1.z, v2.z);
        const maxZ = Math.max(v0.z, v1.z, v2.z);
        if (minX < this.minX) this.minX = minX;
        if (maxX > this.maxX) this.maxX = maxX;
        if (minZ < this.minZ) this.minZ = minZ;
        if (maxZ > this.maxZ) this.maxZ = maxZ;
        const minCx = Math.floor(minX / cs);
        const maxCx = Math.floor(maxX / cs);
        const minCz = Math.floor(minZ / cs);
        const maxCz = Math.floor(maxZ / cs);
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            const key = xzCellKey(cx, cz);
            let bucket = this.grid.get(key);
            if (!bucket) {
              bucket = [];
              this.grid.set(key, bucket);
            }
            bucket.push(tIdx);
          }
        }
        tIdx++;
      }
    }
  }

  public raycastDown(
    x: number,
    z: number,
    minY = -Infinity,
    maxY = Infinity
  ): { y: number; slopeTan: number } | null {
    const cs = this.cellSize;
    const bucket = this.grid.get(xzCellKey(Math.floor(x / cs), Math.floor(z / cs)));
    if (!bucket) return null;

    const verts = this.triVerts;
    const slopes = this.triSlopeTan;
    let bestY = -Infinity;
    let bestSlope = 0;

    for (let i = 0; i < bucket.length; i++) {
      const tIdx = bucket[i];
      const base = tIdx * 9;
      const ax = verts[base];
      const az = verts[base + 2];
      const bx = verts[base + 3];
      const bz = verts[base + 5];
      const cx = verts[base + 6];
      const cz = verts[base + 8];

      const minX = ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx;
      const maxX = ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx;
      if (x < minX || x > maxX) continue;
      const minZ = az < bz ? (az < cz ? az : cz) : bz < cz ? bz : cz;
      const maxZ = az > bz ? (az > cz ? az : cz) : bz > cz ? bz : cz;
      if (z < minZ || z > maxZ) continue;

      const v0x = cx - ax;
      const v0z = cz - az;
      const v1x = bx - ax;
      const v1z = bz - az;
      const denom = v0x * v1z - v0z * v1x;
      if (Math.abs(denom) < 1e-10) continue;

      const v2x = x - ax;
      const v2z = z - az;
      const invD = 1 / denom;
      const u = (v2x * v1z - v2z * v1x) * invD;
      if (u < -1e-5 || u > 1 + 1e-5) continue;
      const v = (v0x * v2z - v0z * v2x) * invD;
      if (v < -1e-5 || u + v > 1 + 1e-5) continue;

      const ay = verts[base + 1];
      const y = ay + u * (verts[base + 7] - ay) + v * (verts[base + 4] - ay);
      if (y >= minY && y <= maxY && y > bestY) {
        bestY = y;
        bestSlope = slopes[tIdx];
      }
    }

    return bestY > -Infinity ? { y: bestY, slopeTan: bestSlope } : null;
  }
}

export class LakeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private dockLanternLight: THREE.PointLight;

  private lampGlassMats: THREE.MeshBasicMaterial[] = [];
  private glbEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
  private lampHalos: THREE.Sprite[] = [];
  private lampLights: THREE.PointLight[] = [];
  private lampLightMeta: Array<{ light: THREE.PointLight; x: number; z: number }> = [];
  private lastLightCullX = Number.NaN;
  private lastLightCullZ = Number.NaN;
  private currentLampGlow = 0;
  private sharedLampHaloMat: THREE.SpriteMaterial | null = null;
  private sharedMistMat: THREE.SpriteMaterial | null = null;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private readonly rodTubularSegs = 22;
  private readonly rodRadialSegs = 7;
  private rodPosArray: Float32Array | null = null;
  private rodNormArray: Float32Array | null = null;
  private rodColArray: Float32Array | null = null;
  private rodCurveScratch: THREE.CatmullRomCurve3 | null = null;
  private readonly _rodP = new THREE.Vector3();
  private readonly _rodT = new THREE.Vector3();
  private readonly _rodN = new THREE.Vector3();
  private readonly _rodB = new THREE.Vector3();
  private readonly _rodRef = new THREE.Vector3(0, 1, 0);
  private readonly _rodAltRef = new THREE.Vector3(1, 0, 0);
  private readonly _rodCarbonCol = new THREE.Color('#192230');
  private readonly _rodWrapCol = new THREE.Color('#e2e8f0');
  private readonly _rodTipCol = new THREE.Color();
  private readonly _rodWhite = new THREE.Color('#ffffff');
  private readonly _rodRingCol = new THREE.Color();
  private mistSprites: Array<{ sprite: THREE.Sprite; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  private dustPoints: THREE.Points | null = null;
  private reedStalks: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];

  private skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uCloudCover: { value: number };
    uNightFactor: { value: number };
    uTime: { value: number };
  };
  private waterUniforms: {
    uTime: { value: number };
    uWind: { value: number };
    uHasRipples: { value: number };
    uActiveRippleCount: { value: number };
    uNightFactor: { value: number };
    uNormalMap: { value: THREE.Texture };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uCloudCover: { value: number };
    uPlanarReflMap: { value: THREE.Texture | null };
    uHasPlanarRefl: { value: number };
    uReflMatrix: { value: THREE.Matrix4 };
    uSceneDepthMap: { value: THREE.DepthTexture | null };
    uHasSceneDepth: { value: number };
    uCameraNear: { value: number };
    uCameraFar: { value: number };
    uRipples: { value: THREE.Vector4[] };
    uRippleMeta: { value: THREE.Vector2[] };
  };
  private planarReflRT: THREE.WebGLRenderTarget | null = null;
  private planarReflCamera = new THREE.PerspectiveCamera();
  private planarReflMatrix = new THREE.Matrix4();
  private reflClipNormal = new THREE.Vector3(0, 1, 0);
  private reflClipPoint = new THREE.Vector3(0, -0.04, 0);
  private reflClipPlane = new THREE.Plane();
  private reflClipVec = new THREE.Vector4();
  private reflClipQ = new THREE.Vector4();
  private lastReflCamPos = new THREE.Vector3(NaN, NaN, NaN);
  private lastReflCamQuat = new THREE.Quaternion();
  private planarReflFrame = 0;
  private planarReflDirty = true;
  private lastCamLookTarget = new THREE.Vector3(0, 0, -25);
  private depthCamera = new THREE.PerspectiveCamera();
  private lastDepthCamPos = new THREE.Vector3(NaN, NaN, NaN);
  private lastDepthCamQuat = new THREE.Quaternion();
  private sceneDepthDirty = true;
  private sceneDepthRT: THREE.WebGLRenderTarget | null = null;
  private sceneDepthMaterial = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
  });
  private shorelineDetailGroup: THREE.Group | null = null;
  private shoreGrassMesh: THREE.InstancedMesh | null = null;
  private shoreReedClumpMesh: THREE.InstancedMesh | null = null;
  private shorePebbleMesh: THREE.InstancedMesh | null = null;
  private underwaterWeedMesh: THREE.InstancedMesh | null = null;
  private underwaterFishMesh: THREE.InstancedMesh | null = null;
  private underwaterTimeUniform = { value: 0 };
  private underwaterFishTintUniform = { value: new THREE.Color('#7e9488') };
  private underwaterFogColorUniform = { value: new THREE.Color('#0c3844') };
  private envTextures: EnvTexturePack | null = null;
  private terrainShaderHandles: TerrainShaderHandle[] = [];
  private propNormalEntries: Array<{ mat: THREE.MeshStandardMaterial; normalTex: THREE.Texture }> = [];
  private lastShadowSpotX = NaN;
  private lastShadowSpotZ = NaN;
  private shadowMapDirty = true;
  private prevMistVis: boolean[] = [];
  private rawRipples: THREE.Vector4[] = Array.from({ length: MAX_WATER_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
  private rawRippleMeta: THREE.Vector2[] = Array.from({ length: MAX_WATER_RIPPLES }, () => new THREE.Vector2(2.8, 7.5));
  private scratchCamOffset = new THREE.Vector3();
  private scratchLookDir = new THREE.Vector3();
  private scratchTipWorld = new THREE.Vector3();
  private scratchLineTarget = new THREE.Vector3();
  private scratchTargetLocal = new THREE.Vector3();
  private scratchMidBlank = new THREE.Vector3();
  private scratchRodBaseDir = new THREE.Vector3();
  private scratchRodTargetDir = new THREE.Vector3();
  private scratchRodSegDir = new THREE.Vector3();
  private readonly yAxis = new THREE.Vector3(0, 1, 0);
  private rippleCursor = 0;
  private latestRippleEmitTime = -99;
  private prevSplashPulse = 0;
  private nextFishRippleTime = 0;
  private nextLureWakeTime = 0;
  private nextAmbientRippleTime = 2.5;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly rainCount = 300;

  private waterMesh: THREE.Mesh;
  private skyDome: THREE.Mesh;
  private terrainMeshes: THREE.Mesh[] = [];
  private terrainOnlyMeshes: THREE.Mesh[] = [];
  private pierMeshes: THREE.Mesh[] = [];
  private roadExcludeMeshes: THREE.Mesh[] = [];
  private terrainGrid = new SpatialVerticalMeshIndex(12);
  private pierGrid = new SpatialVerticalMeshIndex(6);
  private roadExcludeGrid = new SpatialVerticalMeshIndex(10);
  private waterBorderSegments: Float32Array = new Float32Array(0);
  private waterBorderGrid = new Map<number, number[]>();
  private readonly waterBorderCellSize = 25;
  private mouthWorldPos = new THREE.Vector3();
  private lineInitialized = false;
  private readonly lineSegments = 20;
  private lineNodes: THREE.Vector3[] = [];
  private smoothLineSlack = 0;
  private lineLateralBow = 0;
  private prevTipWorld = new THREE.Vector3();

  // Angler dock & rod rig
  private anglerGroup: THREE.Group;
  private rodPivot: THREE.Group;
  private rodButtAccent: THREE.Mesh;
  private rodSplitShaft!: THREE.Mesh;
  private rodHandleGroup: THREE.Group;
  private unsubTackleReady: (() => void) | null = null;
  private rodRearGrip!: THREE.Mesh;
  private rodForeGrip!: THREE.Mesh;
  private rodReelSeat!: THREE.Mesh;
  private rodGuideMat!: THREE.MeshStandardMaterial;
  private rodBlankMesh: THREE.Mesh;
  private rodGuides: THREE.Mesh[] = [];
  private rodTipAnchor: THREE.Object3D;
  private blankOscY = 0;
  private blankOscVelY = 0;
  private blankOscX = 0;
  private blankOscVelX = 0;
  private prevBlankPitchX = 0;
  private prevBlankPitchVel = 0;
  private prevBlankRollZ = 0;
  private prevBlankYawY = 0;
  private lastRodFlickSeq = 0;
  private blankInit = false;
  private reelGroup: THREE.Group;
  private reelHandlePivot: THREE.Group | null = null;
  private reelRotorPivot: THREE.Group | null = null;
  private animatedFish: AnimatedFishInstance | null = null;
  private fishLoadSeq = 0;
  private partyMeshes = new Map<
    string,
    {
      group: THREE.Group;
      colorSlot: PartyColorSlot;
      x: number;
      z: number;
      facingYaw: number;
      name: string;
      groundY: number;
    }
  >();
  private projVec = new THREE.Vector3();
  private contextLost = false;
  private catchShowcase: {
    seq: number;
    targetCanvas: HTMLCanvasElement;
    ctx2d: CanvasRenderingContext2D | null;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    group: THREE.Group;
    realFish: AnimatedFishInstance | null;
    preyFish: AnimatedFishInstance | null;
    dragYaw: number;
    elapsed: number;
    onStatus?: (status: 'loading' | 'ready' | 'error') => void;
  } | null = null;
  private catchShowcaseSeq = 0;
  private surfaceStrike: {
    group: THREE.Group;
    fishPivot: THREE.Group;
    realFish: AnimatedFishInstance | null;
    fallbackMesh: THREE.Group;
    sprayPoints: THREE.Points;
    sprayVel: Float32Array;
    x: number;
    z: number;
    yaw: number;
    side: number;
    style: SurfaceStrikeStyle;
    elapsed: number;
    duration: number;
    splashdownDone: boolean;
  } | null = null;
  private surfaceStrikeSeq = 0;

  // Fishing line
  private fishingLine: THREE.Line;
  private fishingLinePositions: Float32Array;

  // Detailed Lure & 3D Hooked Fish
  private lureGroup: THREE.Group;
  private fishGroup: THREE.Group;
  private fishTailPivot: THREE.Group | null = null;
  private currentFishKey = '';
  private smoothFishYaw = 0;
  private smoothFishYawVel = 0;
  private smoothFishRoll = 0;
  private smoothFishAnimSpeed = 1.0;
  private fishTailPhase = 0;
  private fishVisualActive = false;
  private fishTurnCommitDir = 0;

  private splashRing: THREE.Mesh;
  private crosshairGroup: THREE.Group;
  private goldenBeaconGroup: THREE.Group;
  private goldenBeaconTimerRing: THREE.Mesh;
  private goldenBeaconOuterMat: THREE.MeshBasicMaterial;
  private goldenBeaconFillMat: THREE.MeshBasicMaterial;
  private goldenBeaconBeamMat: THREE.MeshBasicMaterial;
  private goldenBeaconHaloRing: THREE.Mesh;
  private sonarHotspotGroups: Array<{ group: THREE.Group; ping: THREE.Mesh; pingMat: THREE.MeshBasicMaterial }> = [];
  private echoBuoyGroup: THREE.Group;
  private echoBuoyTimerRing: THREE.Mesh;
  private echoBuoyBeamMat: THREE.MeshBasicMaterial;

  // Reusable math objects
  private rodPoints: THREE.Vector3[] = [];
  private readonly rodSegments = 18;
  private clock = new THREE.Clock();
  private animFrameId = 0;
  private disposed = false;

  private latestState: SceneVisualState | null = null;
  private currentRodColor = '';
  private currentReelKey = '';
  private currentLureKey = '';
  private currentWeatherKey = '';

  // Lazy camera easing & loaded-rod taper smoothing state
  private smoothCamYaw: number | null = null;
  private smoothCamPitchY = -0.18;
  private lockedCamYaw: number | null = null;
  private lockedCamPitchY: number | null = null;
  private wasReeling = false;
  private wasTargetLocked = false;
  private camEaseBlend = 1.0;
  private smoothRodPitchX = 0.22;
  private smoothRodYawY = 0;
  private smoothRodRollZ = 0;
  private lastAnimTime = 0;

  private currentQuality: GraphicsQuality;
  private lakeId: LakeId;
  private onWorldLoadChange?: (status: LakeWorldLoadStatus) => void;

  constructor(
    container: HTMLElement,
    quality: GraphicsQuality = getSavedGraphicsQuality(),
    lakeId: LakeId = 'lisi_lake',
    onWorldLoadChange?: (status: LakeWorldLoadStatus) => void
  ) {
    this.container = container;
    this.currentQuality = quality;
    this.lakeId = lakeId;
    this.onWorldLoadChange = onWorldLoadChange;

    this.scene = new THREE.Scene();
    const initSkyColor = new THREE.Color('#83a7c4');
    this.scene.background = initSkyColor.clone();
    this.scene.fog = new THREE.FogExp2(initSkyColor, 0.0034);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const initLakeCfg = getLakeConfig(lakeId);
    const initLakeSpan = Math.hypot(initLakeCfg.maxX - initLakeCfg.minX, initLakeCfg.maxZ - initLakeCfg.minZ);
    const camNear = initLakeCfg.xzScale >= 1.8 ? 0.16 : 0.12;
    const camFar = Math.max(2600, Math.ceil(initLakeSpan * 1.15));
    // Keep far/near ratio healthy for 16-bit depth buffers on budget mobile GPUs
    // True natural human FOV (58° landscape / 68° portrait) prevents wide-angle shrinking
    this.camera = new THREE.PerspectiveCamera(this.computeCameraFov(width, height), width / height, camNear, camFar);
    this.depthCamera.layers.set(1);
    preloadFishModels();
    preloadTackleModels();
    this.unsubTackleReady = onTackleAssetsReady(() => {
      if (this.disposed) return;
      this.currentRodColor = '';
      this.currentReelKey = '';
      this.currentLureKey = '';
    });

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: quality !== 'low',
        powerPreference: 'high-performance',
        alpha: false,
        depth: true,
        stencil: false,
      });
    } catch {
      this.currentQuality = 'low';
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'default',
        alpha: false,
        depth: true,
        stencil: false,
        precision: 'mediump',
      });
    }
    this.renderer.setClearColor(initSkyColor, 1);
    this.renderer.setPixelRatio(this.getTargetPixelRatio(this.currentQuality));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = this.currentQuality !== 'low';
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    container.appendChild(this.renderer.domElement);

    // ==================== VALHEIM GOLDEN-HOUR SKY & SUN ====================
    const sunDirection = new THREE.Vector3(0.55, 0.28, -0.78).normalize();
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color('#245582') },
      uHorizonColor: { value: initSkyColor.clone() },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#ffe4a8') },
      uCloudCover: { value: 0.35 },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0 },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(120, 28, 18),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: true,
      })
    );
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -1000;
    this.scene.add(this.skyDome);

    // Rich Valheim warm-sun vs cool-sky lighting with soft shadows
    this.hemiLight = new THREE.HemisphereLight('#cde4f5', '#344732', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffebb8', 2.35);
    this.sunLight.position.copy(sunDirection).multiplyScalar(190);
    const initShadowSize = quality === 'high' ? 1024 : 512;
    this.sunLight.castShadow = quality !== 'low';
    this.sunLight.shadow.mapSize.width = initShadowSize;
    this.sunLight.shadow.mapSize.height = initShadowSize;
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 360;
    const sBound = quality === 'high' ? 88 : 60;
    this.sunLight.shadow.camera.left = -sBound;
    this.sunLight.shadow.camera.right = sBound;
    this.sunLight.shadow.camera.top = sBound;
    this.sunLight.shadow.camera.bottom = -sBound;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Load realistic 512x512 seamless PBR diffuse + normal textures once per scene
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy?.() ?? 1;
    this.envTextures = loadEnvTexturePack(maxAniso, () => {
      this.planarReflDirty = true;
    });

    // Build real Lisi Lake sculpted terrain, promenade, lamp posts, pier, bathhouse & foliage
    this.buildLisiLakeValheimWorld();

    // ==================== HIGH-RESOLUTION INTERACTIVE GLSL WATER ====================
    const [wSegX, wSegZ] = GFX_WATER_SEGS[quality];
    const waterGeo = this.buildWaterGeometry(wSegX, wSegZ);

    const waterNormalTex = createWaterNormalTexture();
    const initialRipples = Array.from({ length: MAX_WATER_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
    const initialRippleMeta = Array.from({ length: MAX_WATER_RIPPLES }, () => new THREE.Vector2(2.8, 7.5));
    this.waterUniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.3 },
      uHasRipples: { value: 0.0 },
      uActiveRippleCount: { value: 0 },
      uNightFactor: { value: 0.0 },
      uNormalMap: { value: waterNormalTex },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#ffebb8') },
      uSkyColor: { value: new THREE.Color('#245582') },
      uHorizonColor: { value: new THREE.Color('#d9c4a3') },
      uDeepColor: { value: new THREE.Color('#0c3844') },
      uShallowColor: { value: new THREE.Color('#2b6f63') },
      uFogColor: { value: new THREE.Color('#96b5c4') },
      uFogDensity: { value: 0.0038 },
      uCloudCover: { value: 0.35 },
      uPlanarReflMap: { value: null },
      uHasPlanarRefl: { value: 0.0 },
      uReflMatrix: { value: new THREE.Matrix4() },
      uSceneDepthMap: { value: null },
      uHasSceneDepth: { value: 0.0 },
      uCameraNear: { value: camNear },
      uCameraFar: { value: camFar },
      uRipples: { value: initialRipples },
      uRippleMeta: { value: initialRippleMeta },
    };
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      toneMapped: true,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = 0;
    this.scene.add(this.waterMesh);

    // ==================== LIVE 3D WEATHER RAIN PARTICLES ====================
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 42;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 42;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.08;
      this.rainPositions[i * 6 + 4] = ry - 0.65;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.54 })
    );
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // ==================== ANGLER GROUP (TRUE 1:1 METRIC SCALE) ====================
    this.anglerGroup = new THREE.Group();
    this.anglerGroup.scale.setScalar(1.0);
    this.scene.add(this.anglerGroup);

    this.dockLanternLight = new THREE.PointLight('#ffdca8', 0, 18, 1.5);
    this.scene.add(this.dockLanternLight);

    this.rodPivot = new THREE.Group();
    // Natural right-hand grip height for a 1.75m angler (eye at 1.65m)
    this.rodPivot.position.set(0.28, 1.28, -0.34);
    this.anglerGroup.add(this.rodPivot);

    const corkMat = new THREE.MeshStandardMaterial({ color: '#b5895a', roughness: 0.88, envMapIntensity: 0.25 });
    const evaMat = new THREE.MeshStandardMaterial({ color: '#1a2433', roughness: 0.9, envMapIntensity: 0.25 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.68, roughness: 0.34, envMapIntensity: 0.25 });

    const rearGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.014, 0.14, 10), evaMat.clone());
    rearGrip.rotation.x = Math.PI / 2;
    rearGrip.position.set(0, 0, 0.24);
    this.rodPivot.add(rearGrip);
    this.rodRearGrip = rearGrip;

    const splitShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.007, 0.14, 8), evaMat);
    splitShaft.rotation.x = Math.PI / 2;
    splitShaft.position.set(0, 0, 0.12);
    this.rodPivot.add(splitShaft);
    this.rodSplitShaft = splitShaft;

    this.rodHandleGroup = new THREE.Group();
    this.rodPivot.add(this.rodHandleGroup);

    const foreGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.013, 0.14, 10), corkMat.clone());
    foreGrip.rotation.x = Math.PI / 2;
    foreGrip.position.set(0, 0, -0.02);
    this.rodPivot.add(foreGrip);
    this.rodForeGrip = foreGrip;

    const reelSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.07, 10), chromeMat.clone());
    reelSeat.rotation.x = Math.PI / 2;
    reelSeat.position.set(0, 0, 0.04);
    this.rodPivot.add(reelSeat);
    this.rodReelSeat = reelSeat;

    this.rodButtAccent = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075, 0.009, 0.15, 10),
      new THREE.MeshStandardMaterial({ color: '#34d399', roughness: 0.42, metalness: 0.32, envMapIntensity: 0.25 })
    );
    this.rodButtAccent.rotation.x = Math.PI / 2;
    this.rodButtAccent.position.set(0, 0, -0.17);
    this.rodPivot.add(this.rodButtAccent);

    this.reelGroup = new THREE.Group();
    this.reelGroup.position.set(0, -0.055, -0.02);
    this.buildDetailedReel(2500, 'std');
    this.rodPivot.add(this.reelGroup);

    for (let i = 0; i <= this.rodSegments; i++) {
      this.rodPoints.push(new THREE.Vector3(0, 0, -(i / this.rodSegments) * 2.1));
    }
    // Vertex-colored blank: dark carbon shaft transitioning cleanly into each rod's painted tip color (NO ball!)
    const blankMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.22,
      envMapIntensity: 0.32,
    });
    this.rodBlankMesh = new THREE.Mesh(this.createPreallocatedRodGeometry(), blankMat);
    this.rodBlankMesh.frustumCulled = false;
    this.rodPivot.add(this.rodBlankMesh);

    const guideMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });
    this.rodGuideMat = guideMat;
    for (let i = 0; i < GUIDE_T_POSITIONS.length; i++) {
      const r = 0.017 - i * 0.0018;
      const gMesh = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.0045, r), 0.0016, 6, 12), guideMat);
      this.rodPivot.add(gMesh);
      this.rodGuides.push(gMesh);
    }

    // Invisible tip anchor (no sphere/ball on the rod tip!)
    this.rodTipAnchor = new THREE.Object3D();
    this.rodPivot.add(this.rodTipAnchor);

    for (let i = 0; i <= this.lineSegments; i++) {
      this.lineNodes.push(new THREE.Vector3());
    }
    this.fishingLinePositions = new Float32Array((this.lineSegments + 1) * 3);
    const flGeo = new THREE.BufferGeometry();
    flGeo.setAttribute('position', new THREE.BufferAttribute(this.fishingLinePositions, 3));
    this.fishingLine = new THREE.Line(
      flGeo,
      new THREE.LineBasicMaterial({ color: '#f0f9ff', transparent: true, opacity: 0.88 })
    );
    this.fishingLine.frustumCulled = false;
    this.scene.add(this.fishingLine);

    this.lureGroup = new THREE.Group();
    this.lureGroup.visible = false;
    this.scene.add(this.lureGroup);

    this.fishGroup = new THREE.Group();
    this.fishGroup.visible = false;
    this.scene.add(this.fishGroup);

    this.splashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.10, 0.20, 28),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      })
    );
    this.splashRing.rotation.x = -Math.PI / 2;
    this.splashRing.position.y = 0.07;
    this.splashRing.visible = false;
    this.splashRing.renderOrder = 3;
    this.scene.add(this.splashRing);

    this.crosshairGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.32, 32),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.06, 16),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
      })
    );
    innerDot.rotation.x = -Math.PI / 2;
    innerDot.position.y = 0.02;
    this.crosshairGroup.add(outerRing, innerDot);
    this.crosshairGroup.position.y = 0.09;
    this.crosshairGroup.renderOrder = 4;
    this.crosshairGroup.visible = false;
    this.scene.add(this.crosshairGroup);

    this.goldenBeaconGroup = new THREE.Group();
    this.goldenBeaconFillMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const goldenFill = new THREE.Mesh(
      new THREE.CircleGeometry(0.92, 48),
      this.goldenBeaconFillMat
    );
    goldenFill.rotation.x = -Math.PI / 2;
    goldenFill.renderOrder = 6;
    this.goldenBeaconOuterMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const goldenOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.02, 48),
      this.goldenBeaconOuterMat
    );
    goldenOuter.rotation.x = -Math.PI / 2;
    goldenOuter.position.y = 0.02;
    goldenOuter.renderOrder = 6;
    this.goldenBeaconTimerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.79, 48),
      new THREE.MeshBasicMaterial({
        color: '#ff5a3c',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    this.goldenBeaconTimerRing.rotation.x = -Math.PI / 2;
    this.goldenBeaconTimerRing.position.y = 0.04;
    this.goldenBeaconTimerRing.renderOrder = 6;

    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 32;
    beamCanvas.height = 128;
    const beamCtx = beamCanvas.getContext('2d');
    if (beamCtx) {
      const grad = beamCtx.createLinearGradient(0, beamCanvas.height, 0, 0);
      grad.addColorStop(0.0, 'rgba(253, 224, 71, 0.68)');
      grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.24)');
      grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
      beamCtx.fillStyle = grad;
      beamCtx.fillRect(0, 0, beamCanvas.width, beamCanvas.height);
    }
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    beamTex.colorSpace = THREE.SRGBColorSpace;
    this.goldenBeaconBeamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const goldenBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.95, 3.2, 32, 1, true),
      this.goldenBeaconBeamMat
    );
    goldenBeam.position.y = 1.6;
    goldenBeam.renderOrder = 6;

    this.goldenBeaconHaloRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.90, 44),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.goldenBeaconHaloRing.rotation.x = -Math.PI / 2;
    this.goldenBeaconHaloRing.position.y = 0.1;
    this.goldenBeaconHaloRing.renderOrder = 6;

    this.goldenBeaconGroup.add(
      goldenFill,
      goldenOuter,
      this.goldenBeaconTimerRing,
      goldenBeam,
      this.goldenBeaconHaloRing
    );
    this.goldenBeaconGroup.position.y = 0.18;
    this.goldenBeaconGroup.renderOrder = 6;
    this.goldenBeaconGroup.visible = false;
    this.scene.add(this.goldenBeaconGroup);

    // Preallocate 3 Live Sonar Hotspot ring groups (zero per-frame allocs!)
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 0.94, 40),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.renderOrder = 5;
      const fillDisk = new THREE.Mesh(
        new THREE.CircleGeometry(0.78, 40),
        new THREE.MeshBasicMaterial({
          color: '#06b6d4',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      fillDisk.rotation.x = -Math.PI / 2;
      fillDisk.position.y = -0.01;
      fillDisk.renderOrder = 5;
      const pingMat = new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const ping = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.78, 40), pingMat);
      ping.rotation.x = -Math.PI / 2;
      ping.position.y = 0.03;
      ping.renderOrder = 5;
      grp.add(fillDisk, baseRing, ping);
      grp.position.y = 0.14;
      grp.visible = false;
      this.scene.add(grp);
      this.sonarHotspotGroups.push({ group: grp, ping, pingMat });
    }

    // Preallocate Echo Spool Buoy (magenta/violet escalating trophy rematch marker)
    this.echoBuoyGroup = new THREE.Group();
    const echoOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.0, 44),
      new THREE.MeshBasicMaterial({
        color: '#e879f9',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    echoOuter.rotation.x = -Math.PI / 2;
    echoOuter.renderOrder = 6;
    const echoFill = new THREE.Mesh(
      new THREE.CircleGeometry(0.82, 44),
      new THREE.MeshBasicMaterial({
        color: '#c026d3',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    echoFill.rotation.x = -Math.PI / 2;
    echoFill.position.y = -0.01;
    echoFill.renderOrder = 6;
    this.echoBuoyTimerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.64, 0.74, 44),
      new THREE.MeshBasicMaterial({
        color: '#f5d0fe',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    this.echoBuoyTimerRing.rotation.x = -Math.PI / 2;
    this.echoBuoyTimerRing.position.y = 0.03;
    this.echoBuoyTimerRing.renderOrder = 6;
    this.echoBuoyBeamMat = new THREE.MeshBasicMaterial({
      color: '#e879f9',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const echoBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.72, 2.4, 24, 1, true),
      this.echoBuoyBeamMat
    );
    echoBeam.position.y = 1.2;
    echoBeam.renderOrder = 6;
    this.echoBuoyGroup.add(echoFill, echoOuter, this.echoBuoyTimerRing, echoBeam);
    this.echoBuoyGroup.position.y = 0.16;
    this.echoBuoyGroup.visible = false;
    this.scene.add(this.echoBuoyGroup);

    window.addEventListener('resize', this.handleResize);
    this.animate();
  }

  private buildLisiLakeValheimWorld(): void {
    const glowTex = createSoftGlowSpriteTexture();
    const mistTex = createMistWispTexture();

    // Load the true-to-scale 1:1 Blender Valheim Lisi Lake GLB (SRTM 30m terrain,
    // 3km asphalt loop, hero L-pier, cafes, octagonal rotunda, Valheim pines/oaks,
    // marsh reeds, coastal pebbles/rocks, and 34 lakeside light posts).
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const lakeCfg = getLakeConfig(this.lakeId);
    const modelUrl = `${import.meta.env.BASE_URL}models/${lakeCfg.modelFile}`;

    this.onWorldLoadChange?.({ loaded: false, progressPct: 5 });

    loader.load(
      modelUrl,
      (gltf) => {
        if (this.disposed) return;
        const root = gltf.scene;

        root.scale.set(1, 1, 1);
        root.position.set(0, 0, 0);
        root.updateMatrixWorld(true);

        if (lakeCfg.xzScale !== 1) {
          this.applyHorizontalLakeScale(root, lakeCfg);
          root.updateMatrixWorld(true);
        }

        const seenEmissive = new Set<THREE.MeshStandardMaterial>();
        this.terrainMeshes = [];
        this.terrainOnlyMeshes = [];
        this.pierMeshes = [];
        this.roadExcludeMeshes = [];
        this.terrainGrid.clear();
        this.pierGrid.clear();
        this.roadExcludeGrid.clear();
        this.waterBorderSegments = new Float32Array(0);
        this.waterBorderGrid.clear();
        let lightPostIdx = 0;

        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const name = child.name || '';
            const isGround =
              name.includes('Terrain') ||
              name.includes('Track') ||
              name.includes('Pier') ||
              name.includes('Landmarks_Wood') ||
              name.includes('Pebbles') ||
              name.includes('Rocks') ||
              name.includes('RipRap') ||
              name.includes('Reed') ||
              name.includes('LampBulb');

            const isTerrain = name.includes('Terrain');
            const isPier =
              name.includes('Pier') ||
              ((this.lakeId === 'turtle_lake' || this.lakeId === 'tbilisi_sea') &&
                name.includes('Landmarks_Wood'));
            if (isTerrain) {
              child.layers.enable(1);
              this.terrainMeshes.push(child);
              this.terrainOnlyMeshes.push(child);
            } else if (isPier) {
              if (this.lakeId === 'turtle_lake' && name.includes('Landmarks_Wood')) {
                this.relocateTurtleLakePier(child);
              }
              child.layers.enable(1);
              this.terrainMeshes.push(child);
              this.pierMeshes.push(child);
            } else if (
              !name.includes('RipRap') &&
              /Track|Asphalt|Concrete|Cafe|Kiosk|Bathhouse|Rotunda|Dam|Building/i.test(name)
            ) {
              this.roadExcludeMeshes.push(child);
            }

            child.receiveShadow = !name.includes('LampBulb');
            child.castShadow = !isGround || name.includes('Pier');

            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const useNormalMaps = this.currentQuality !== 'low';
            const envPack = this.envTextures;
            for (const m of mats) {
              if (!m) continue;
              if (m instanceof THREE.MeshStandardMaterial) {
                const mName = m.name || '';
                if (mName.includes('Mat_Lamp_Glow') || mName.includes('Mat_Cafe_Window') || name.includes('LampBulb')) {
                  if (!seenEmissive.has(m)) {
                    seenEmissive.add(m);
                    this.glbEmissiveMats.push({
                      mat: m,
                      baseIntensity: mName.includes('Mat_Lamp_Glow') || name.includes('LampBulb') ? 3.2 : 1.6,
                    });
                  }
                  continue;
                }
                if (mName.includes('TrackLine') || !envPack) continue;

                const tag = `${name} ${mName}`;
                if (isTerrain || mName.includes('Terrain')) {
                  const handle = applyRealisticTerrainMaterial(m, envPack, useNormalMaps);
                  this.terrainShaderHandles.push(handle);
                } else if (/PierWood|RailWood|Wood|Cafe/i.test(tag)) {
                  ensureWorldBoxUVs(child, 2.2);
                  m.map = envPack.wood.diffuse;
                  m.normalMap = useNormalMaps ? envPack.wood.normal : null;
                  m.normalScale.set(0.74, 0.74);
                  m.color.set('#f4ede4');
                  m.roughness = 0.76;
                  applyStylizedWorldAO(m, 0.55);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.wood.normal });
                } else if (/Asphalt/i.test(tag)) {
                  ensureWorldBoxUVs(child, 3.4);
                  m.map = envPack.asphalt.diffuse;
                  m.normalMap = useNormalMaps ? envPack.asphalt.normal : null;
                  m.normalScale.set(0.58, 0.58);
                  m.color.set('#e8e4dc');
                  m.roughness = 0.84;
                  applyStylizedWorldAO(m, 0.35);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.asphalt.normal });
                } else if (/Concrete|Landmark/i.test(tag)) {
                  ensureWorldBoxUVs(child, 2.8);
                  m.map = envPack.concrete.diffuse;
                  m.normalMap = useNormalMaps ? envPack.concrete.normal : null;
                  m.normalScale.set(0.70, 0.70);
                  m.color.set('#f2efe8');
                  m.roughness = 0.82;
                  applyStylizedWorldAO(m, 0.58);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.concrete.normal });
                } else if (/RipRap|Stone|Rocks|Pebbles/i.test(tag)) {
                  ensureWorldBoxUVs(child, 1.8);
                  m.map = envPack.rock.diffuse;
                  m.normalMap = useNormalMaps ? envPack.rock.normal : null;
                  m.normalScale.set(0.84, 0.84);
                  m.color.set('#eceae4');
                  m.roughness = 0.84;
                  applyStylizedWorldAO(m, 0.68);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.rock.normal });
                } else if (/Bark|TreeTrunks/i.test(tag)) {
                  ensureWorldBoxUVs(child, 1.5);
                  m.map = envPack.bark.diffuse;
                  m.normalMap = useNormalMaps ? envPack.bark.normal : null;
                  m.normalScale.set(0.78, 0.78);
                  m.color.set('#ebd8c4');
                  m.roughness = 0.86;
                  applyStylizedWorldAO(m, 0.62);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.bark.normal });
                } else if (/Pine|Willow|Reed/i.test(tag)) {
                  ensureWorldBoxUVs(child, 2.4);
                  m.map = envPack.foliage.diffuse;
                  m.normalMap = useNormalMaps ? envPack.foliage.normal : null;
                  m.normalScale.set(0.54, 0.54);
                  m.color.set('#e8f2e2');
                  m.roughness = 0.80;
                  applyStylizedWorldAO(m, 0.52);
                  this.propNormalEntries.push({ mat: m, normalTex: envPack.foliage.normal });
                }
              }
            }
          }

          // Hook up lakeside lamp bulbs to LakeScene dynamic dusk/night glow halos & PointLights.
          // NOTE: GLB lamp vertices are baked in world space with node origin (0,0,0), so we MUST
          // read each bulb mesh's geometry bounding-box center rather than getWorldPosition().
          if (child instanceof THREE.Mesh && child.name && child.name.startsWith('Lisi_LampBulb_')) {
            child.geometry.computeBoundingBox();
            const bbox = child.geometry.boundingBox;
            if (bbox) {
              const bulbPos = new THREE.Vector3();
              bbox.getCenter(bulbPos);
              child.localToWorld(bulbPos);

              // Guard against ever spawning a lamp halo or light over the center of the lake
              if (Math.hypot(bulbPos.x, bulbPos.z) > 18) {
                if (!this.sharedLampHaloMat) {
                  this.sharedLampHaloMat = new THREE.SpriteMaterial({
                    map: glowTex,
                    color: '#ffb74d',
                    transparent: true,
                    opacity: 0.42,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                  });
                }
                const halo = new THREE.Sprite(this.sharedLampHaloMat);
                halo.position.copy(bulbPos);
                halo.scale.set(2.4, 2.4, 1);
                this.scene.add(halo);
                this.lampHalos.push(halo);

                // Real warm PointLight pools on every 2nd lakeside light post (culled to 3 closest at night, 0 in daytime!)
                if (lightPostIdx % 2 === 0) {
                  const ptLight = new THREE.PointLight('#ffb347', 1.4, 36, 1.45);
                  ptLight.position.set(bulbPos.x, bulbPos.y - 0.15, bulbPos.z);
                  ptLight.visible = false;
                  this.scene.add(ptLight);
                  this.lampLights.push(ptLight);
                  this.lampLightMeta.push({ light: ptLight, x: bulbPos.x, z: bulbPos.z });
                }
                lightPostIdx++;
              }
            }
          }
        });

        this.scene.add(root);

        // Immediately sync loaded lamps/windows with current weather & time-of-day
        if (this.latestState) {
          this.applyWeatherAtmosphere(this.latestState.weather);
        }

        this.onWorldLoadChange?.({ loaded: false, progressPct: 96 });
        requestAnimationFrame(() => {
          if (this.disposed) return;
          requestAnimationFrame(() => {
            if (this.disposed) return;
            this.onWorldLoadChange?.({ loaded: true, progressPct: 100 });
          });
        });
        this.rebuildWaterBorderIndex();
        this.bakeWaterGeometryDepthFade();
        this.rebuildInstancedShorelineDetails();
        this.planarReflDirty = true;
        this.sceneDepthDirty = true;
        this.shadowMapDirty = true;
      },
      (xhr) => {
        if (this.disposed) return;
        if (xhr.lengthComputable && xhr.total > 0) {
          const pct = Math.max(8, Math.min(92, Math.round((xhr.loaded / xhr.total) * 92)));
          this.onWorldLoadChange?.({ loaded: false, progressPct: pct });
        }
      },
      (err) => {
        console.error(`[LakeScene] Failed to load ${lakeCfg.modelFile}:`, err);
        if (!this.disposed) {
          this.onWorldLoadChange?.({ loaded: true, progressPct: 100, error: String(err) });
        }
      }
    );

    // Drifting Valheim lake mist wisps & floating golden pollen/firefly motes
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    if (!this.sharedMistMat) {
      this.sharedMistMat = new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
    }
    const mistSpanX = Math.max(170, (getLakeConfig(this.lakeId).maxX - getLakeConfig(this.lakeId).minX) * 0.8);
    const mistSpanZ = Math.max(110, (getLakeConfig(this.lakeId).maxZ - getLakeConfig(this.lakeId).minZ) * 0.8);
    for (let i = 0; i < 8; i++) {
      const mx = (rand() - 0.5) * mistSpanX;
      const mz = (rand() - 0.5) * mistSpanZ;
      const sp = new THREE.Sprite(this.sharedMistMat);
      const scale = 28 + rand() * 26;
      sp.scale.set(scale, scale * 0.35, 1);
      sp.position.set(mx, 1.4 + rand() * 2.2, mz);
      this.scene.add(sp);
      this.mistSprites.push({
        sprite: sp,
        baseX: mx,
        baseZ: mz,
        speed: 0.4 + rand() * 0.6,
        phase: rand() * Math.PI * 2,
      });
    }

    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (rand() - 0.5) * mistSpanX * 1.15;
      motePos[i * 3 + 1] = 1.0 + rand() * 11;
      motePos[i * 3 + 2] = (rand() - 0.5) * mistSpanZ * 1.15;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: '#ffe4a3',
        size: 0.24,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustPoints);
  }

  private buildDetailedReel(
    size: number,
    ratioId: string,
    reelSpec?: ReelSpec,
    reelInstance?: OwnedGearInstance | null
  ): void {
    while (this.reelGroup.children.length > 0) {
      this.reelGroup.remove(this.reelGroup.children[0]);
    }
    const scale = 0.74 + ((size - 1000) / 7000) * 0.78;
    const visual = reelSpec ? getReelVisualProfile(reelSpec, ratioId, reelInstance) : null;

    // Prefer our exported 3D Blender reel model (26 distinct brand/model silhouettes & pure materials)
    if (reelSpec) {
      const glbReel = cloneReelModel(reelSpec);
      if (glbReel) {
        // Align reel foot cleanly to the underside of the rod reel seat
        glbReel.position.set(0, 0.042, 0.02);
        this.reelGroup.add(glbReel);
        this.reelRotorPivot = null;
        this.reelHandlePivot = null;
        return;
      }
    }

    const accentHex = visual?.accentHex ?? RATIO_ACCENT[ratioId] ?? '#cbd5e1';

    const bodyMat = new THREE.MeshStandardMaterial({
      color: visual?.bodyHex ?? '#334155',
      metalness: visual?.bodyMetalness ?? 0.68,
      roughness: visual?.bodyRoughness ?? 0.28,
    });
    const spoolMat = new THREE.MeshStandardMaterial({
      color: visual?.spoolHex ?? '#e2e8f0',
      metalness: 0.88,
      roughness: 0.2,
    });
    const braidSpoolMat = new THREE.MeshStandardMaterial({
      color: visual?.braidHex ?? '#38bdf8',
      roughness: 0.65,
    });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.74, roughness: 0.24 });
    const knobMat = new THREE.MeshStandardMaterial({ color: visual?.knobHex ?? '#1e293b', roughness: 0.55 });

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.058, 0.018), bodyMat);
    stem.position.set(0, 0.024, 0);

    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.024 * scale, 12, 10), bodyMat);
    housing.scale.set(0.85, 1.0, 1.3);
    housing.position.set(0, -0.012, 0.014);

    const spoolCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023 * scale, 0.023 * scale, 0.036 * scale, 16),
      braidSpoolMat
    );
    spoolCore.rotation.x = Math.PI / 2;
    spoolCore.position.set(0, -0.01, -0.024 * scale);

    const spoolLip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027 * scale, 0.027 * scale, 0.008 * scale, 16),
      spoolMat
    );
    spoolLip.rotation.x = Math.PI / 2;
    spoolLip.position.set(0, -0.01, -0.041 * scale);

    const ratioRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.025 * scale, 0.0025 * scale, 8, 18),
      accentMat
    );
    ratioRing.position.set(0, -0.01, -0.007 * scale);

    const rotorPivot = new THREE.Group();
    rotorPivot.position.set(0, -0.01, -0.022 * scale);
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.005 * scale, 0.006 * scale, 0.042 * scale), bodyMat);
    arm1.position.set(0.03 * scale, 0, 0);
    const arm2 = arm1.clone();
    arm2.position.set(-0.03 * scale, 0, 0);
    const bail = new THREE.Mesh(
      new THREE.TorusGeometry(0.03 * scale, 0.0018 * scale, 6, 16, Math.PI),
      spoolMat
    );
    bail.position.set(0, 0, -0.016 * scale);
    rotorPivot.add(arm1, arm2, bail);
    this.reelRotorPivot = rotorPivot;

    const handlePivot = new THREE.Group();
    handlePivot.position.set(-0.024 * scale, -0.012, 0.012);
    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.046 * scale, 0.007), spoolMat);
    crankArm.position.set(-0.008 * scale, 0.02 * scale, 0);
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008 * scale, 0.007 * scale, 0.024 * scale, 8),
      knobMat
    );
    knob.rotation.z = Math.PI / 2;
    knob.position.set(-0.02 * scale, 0.042 * scale, 0);
    handlePivot.add(crankArm, knob);
    this.reelHandlePivot = handlePivot;

    this.reelGroup.add(stem, housing, spoolCore, spoolLip, ratioRing, rotorPivot, handlePivot);
  }

  private buildDetailedLure(
    lure: LureSpec,
    rig: RigSpec,
    weightGrams: number,
    lureColorId: string
  ): void {
    while (this.lureGroup.children.length > 0) {
      this.lureGroup.remove(this.lureGroup.children[0]);
    }
    // Exact 1:1 metric lure scaling relative to a 1.75m player and real rod length!
    const L = Math.max(0.024, lure.lengthMm / 1000);
    const colHex = getLureColorById(lureColorId, lure.category).primaryHex || lure.colorHex;
    const leadMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.35 });

    // Prefer our exported 3D Blender lure model (37 distinct pure-material silhouettes!)
    const glbLure = cloneLureModel(lure, colHex);
    if (glbLure) {
      this.lureGroup.add(glbLure);
      if (lure.category === 'softbait' && weightGrams > 0) {
        const wRadius = Math.max(0.003, Math.min(0.018, 0.0038 * Math.cbrt(weightGrams)));
        if (rig.id === 'dropshot') {
          const dropLine = new THREE.Mesh(
            new THREE.CylinderGeometry(0.001, 0.001, 0.28, 5),
            new THREE.MeshBasicMaterial({ color: '#cbd5e1' })
          );
          dropLine.position.set(0, -0.14, 0);
          const dropSinker = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.2, 8), leadMat);
          dropSinker.position.set(0, -0.29, 0);
          this.lureGroup.add(dropLine, dropSinker);
        } else if (rig.id === 'texas' || rig.id === 'carolina') {
          const bullet = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.0, 8), leadMat);
          bullet.rotation.x = -Math.PI / 2;
          bullet.position.set(0, 0, -(L * 0.5 + wRadius * 1.1));
          this.lureGroup.add(bullet);
        } else {
          const head = new THREE.Mesh(new THREE.SphereGeometry(wRadius, 10, 10), leadMat);
          head.position.set(0, 0, -(L * 0.48 + wRadius * 0.7));
          this.lureGroup.add(head);
        }
      }
      return;
    }

    const lureMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: lure.category === 'spoon' ? 0.88 : 0.15,
    });
    const hookMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 });

    if (lure.category === 'spoon') {
      const blade = new THREE.Mesh(new THREE.SphereGeometry(L * 0.26, 10, 8), lureMat);
      blade.scale.set(0.65, 0.14, 1.92);
      const treble = new THREE.Mesh(new THREE.ConeGeometry(L * 0.11, L * 0.20, 3), hookMat);
      treble.rotation.x = Math.PI / 2;
      treble.position.set(0, 0, L * 0.52);
      this.lureGroup.add(blade, treble);
    } else if (lure.category === 'hardbait') {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(L * 0.095, L * 0.72, 6, 12), lureMat);
      body.rotation.x = Math.PI / 2;
      const belly = new THREE.Mesh(
        new THREE.CapsuleGeometry(L * 0.068, L * 0.62, 6, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
      );
      belly.rotation.x = Math.PI / 2;
      belly.position.set(0, -L * 0.04, 0);

      const lipDepth = (lure.targetRunDepthM ?? 1.5) > 2.5 ? 0.28 : 0.17;
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(L * 0.18, Math.max(0.0015, L * 0.015), lipDepth * L),
        new THREE.MeshPhongMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 })
      );
      lip.position.set(0, -L * 0.05, -L * 0.47);
      lip.rotation.x = 0.55;

      const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(L * 0.032, 6, 6), eyeMat);
      eyeL.position.set(L * 0.082, L * 0.028, -L * 0.28);
      const eyeR = eyeL.clone();
      eyeR.position.x = -L * 0.082;

      this.lureGroup.add(body, belly, lip, eyeL, eyeR);
    } else {
      const softBody = new THREE.Mesh(new THREE.CapsuleGeometry(L * 0.08, L * 0.66, 6, 10), lureMat);
      softBody.rotation.x = Math.PI / 2;
      const paddleTail = new THREE.Mesh(
        new THREE.BoxGeometry(L * 0.14, L * 0.20, Math.max(0.002, L * 0.03)),
        lureMat
      );
      paddleTail.position.set(0, -L * 0.015, L * 0.44);
      paddleTail.rotation.x = 0.4;
      this.lureGroup.add(softBody, paddleTail);

      if (weightGrams > 0) {
        // Real lead-density sphere radius: 0.5g=6mm dia, 5g=13mm dia, 20g=20.6mm dia, 80g=32.8mm dia
        const wRadius = Math.max(0.003, Math.min(0.018, 0.0038 * Math.cbrt(weightGrams)));
        if (rig.id === 'dropshot') {
          const dropLine = new THREE.Mesh(
            new THREE.CylinderGeometry(0.001, 0.001, 0.28, 5),
            new THREE.MeshBasicMaterial({ color: '#cbd5e1' })
          );
          dropLine.position.set(0, -0.14, 0);
          const dropSinker = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.2, 8), leadMat);
          dropSinker.position.set(0, -0.29, 0);
          this.lureGroup.add(dropLine, dropSinker);
        } else if (rig.id === 'texas' || rig.id === 'carolina') {
          const bullet = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.0, 8), leadMat);
          bullet.rotation.x = -Math.PI / 2;
          bullet.position.set(0, 0, -(L * 0.44 + wRadius * 1.1));
          this.lureGroup.add(bullet);
        } else {
          const head = new THREE.Mesh(new THREE.SphereGeometry(wRadius, 10, 10), leadMat);
          head.position.set(0, 0, -(L * 0.42 + wRadius * 0.7));
          this.lureGroup.add(head);
        }
      }
    }
  }

  private getSafeAnisotropy(): number {
    return this.currentQuality === 'low'
      ? 1
      : Math.min(4, this.renderer.capabilities.getMaxAnisotropy() || 1);
  }

  public startCatchShowcase(
    targetCanvas: HTMLCanvasElement,
    baseSpecies: BaseSpeciesId,
    lengthCm: number,
    ambushPrey?: { baseSpecies: BaseSpeciesId; lengthCm: number },
    onStatus?: (status: 'loading' | 'ready' | 'error') => void
  ): void {
    this.stopCatchShowcase();
    const seq = ++this.catchShowcaseSeq;

    const showcaseScene = new THREE.Scene();
    const hasPrey = Boolean(ambushPrey);
    const camera = new THREE.PerspectiveCamera(36, 1.5, 0.1, 50);
    camera.position.set(0, hasPrey ? 0.28 : 0.3, hasPrey ? 4.95 : 4.3);
    camera.lookAt(0, 0, 0);

    // Rich 3-point studio lighting + subtle ambient fill to highlight wet scales & darker species
    const ambient = new THREE.AmbientLight('#dbeafe', 0.42);
    showcaseScene.add(ambient);

    const hemi = new THREE.HemisphereLight('#f0f9ff', '#334155', 1.35);
    showcaseScene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff4dd', 2.6);
    keyLight.position.set(3.8, 4.5, 4.5);
    showcaseScene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.65);
    rimLight.position.set(-4.2, 1.8, -3.5);
    showcaseScene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#fde68a', 0.85);
    fillLight.position.set(-2.5, -2.0, 2.8);
    showcaseScene.add(fillLight);

    const showcaseGroup = new THREE.Group();
    showcaseScene.add(showcaseGroup);

    const ctx2d = targetCanvas.getContext('2d');
    const state = {
      seq,
      targetCanvas,
      ctx2d,
      scene: showcaseScene,
      camera,
      group: showcaseGroup,
      realFish: null as AnimatedFishInstance | null,
      preyFish: null as AnimatedFishInstance | null,
      dragYaw: 0,
      elapsed: 0,
      onStatus,
    };
    this.catchShowcase = state;
    onStatus?.('loading');

    const safeAniso = this.getSafeAnisotropy();
    const targetShowcaseLen = SHOWCASE_LEN_BY_SPECIES[baseSpecies] ?? 2.6;

    if (ambushPrey) {
      const preyLen = Math.max(
        0.85,
        Math.min(1.55, targetShowcaseLen * (ambushPrey.lengthCm / Math.max(1, lengthCm)))
      );
      Promise.all([
        createAnimatedFishInstance(baseSpecies, targetShowcaseLen, true, safeAniso),
        createAnimatedFishInstance(ambushPrey.baseSpecies, preyLen, true, safeAniso),
      ])
        .then(([predInst, preyInst]) => {
          if (seq !== this.catchShowcaseSeq || this.disposed) {
            predInst.dispose();
            preyInst.dispose();
            return;
          }
          state.realFish = predInst;
          state.preyFish = preyInst;
          predInst.root.position.set(0.08, 0.36, -0.15);
          preyInst.root.position.set(-0.18, -0.46, 0.22);
          predInst.playMode('idle', 1.0);
          preyInst.playMode('idle', 1.15);
          showcaseGroup.add(predInst.root, preyInst.root);
          onStatus?.('ready');
        })
        .catch((err) => {
          console.error('[Tevzavi] Failed to load double-catch FBX fish models:', err);
          if (seq === this.catchShowcaseSeq && !this.disposed) {
            onStatus?.('error');
          }
        });
    } else {
      createAnimatedFishInstance(baseSpecies, targetShowcaseLen, true, safeAniso)
        .then((inst) => {
          if (seq !== this.catchShowcaseSeq || this.disposed) {
            inst.dispose();
            return;
          }
          state.realFish = inst;
          inst.playMode('idle', 1.0);
          showcaseGroup.add(inst.root);
          onStatus?.('ready');
        })
        .catch((err) => {
          console.error('[Tevzavi] Failed to load FBX fish model:', err);
          if (seq === this.catchShowcaseSeq && !this.disposed) {
            onStatus?.('error');
          }
        });
    }
  }

  public setCatchShowcaseYaw(dragYaw: number): void {
    if (this.catchShowcase) {
      this.catchShowcase.dragYaw = dragYaw;
    }
  }

  public stopCatchShowcase(): void {
    this.catchShowcaseSeq++;
    const sc = this.catchShowcase;
    this.catchShowcase = null;
    if (sc) {
      sc.realFish?.dispose();
      sc.preyFish?.dispose();
    }
  }

  private buildHookedFishMesh(speciesId: BaseSpeciesId, lengthCm: number, weightKg: number): void {
    const seq = ++this.fishLoadSeq;
    if (this.animatedFish) {
      this.animatedFish.dispose();
      this.animatedFish = null;
    }
    while (this.fishGroup.children.length > 0) {
      this.fishGroup.remove(this.fishGroup.children[0]);
    }
    this.fishTailPivot = null;

    // True 1:1 metric fish length (10 cm roach = 0.10 m, 285 cm wels catfish = 2.85 m)
    const targetLen = Math.max(0.09, Math.min(2.9, lengthCm / 100));

    // Load the real PBR-textured, skeletally animated FBX fish model!
    createAnimatedFishInstance(speciesId, targetLen, false, this.getSafeAnisotropy())
      .then((inst) => {
        if (seq !== this.fishLoadSeq) {
          inst.dispose();
          return;
        }
        while (this.fishGroup.children.length > 0) {
          this.fishGroup.remove(this.fishGroup.children[0]);
        }
        this.animatedFish = inst;
        inst.playMode('swim', this.smoothFishAnimSpeed);
        this.fishGroup.add(inst.root);
      })
      .catch(() => {
        // Fallback procedural mesh if FBX fails to load (1:1 metric length)
        if (seq !== this.fishLoadSeq) return;
        const sc = Math.max(0.09, Math.min(2.9, lengthCm / 100));
        const fallbackColors: Record<BaseSpeciesId, { body: string; fin: string }> = {
          perch: { body: '#5c8a28', fin: '#dc2626' },
          pike: { body: '#2e5c34', fin: '#6b705c' },
          common_carp: { body: '#b4832c', fin: '#c25e28' },
          crucian_carp: { body: '#c8a33a', fin: '#b45309' },
          grass_carp: { body: '#6b8e5e', fin: '#5f6858' },
          european_chub: { body: '#94a3b8', fin: '#dc4f26' },
          zander: { body: '#6c7557', fin: '#8b836a' },
          common_roach: { body: '#9ca3af', fin: '#c2410c' },
          wels_catfish: { body: '#3f3b33', fin: '#2c2924' },
          tench: { body: '#4d6b2a', fin: '#36441e' },
          brown_trout: { body: '#92622a', fin: '#b45309' },
          asp: { body: '#7a8ea3', fin: '#52606d' },
          goldfish: { body: '#f59e0b', fin: '#fef08a' },
          santa_carpussy: { body: '#dc2626', fin: '#991b1b' },
        };
        const fc = fallbackColors[speciesId] ?? fallbackColors.perch;
        const bodyMat = new THREE.MeshStandardMaterial({ color: fc.body, roughness: 0.35, metalness: 0.2, flatShading: true });
        const finMat = new THREE.MeshStandardMaterial({ color: fc.fin, roughness: 0.5, flatShading: true });
        const body = new THREE.Mesh(new THREE.SphereGeometry(sc * 0.24, 10, 8), bodyMat);
        body.scale.set(0.42, 0.72, 2.08 + Math.min(0.18, weightKg * 0.002));
        const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.025 * sc, 0.14 * sc, 0.28 * sc), finMat);
        dorsal.position.set(0, 0.16 * sc, 0.04 * sc);
        this.fishGroup.add(body, dorsal);
      });
  }

  private applyWeatherAtmosphere(weather: SceneVisualState['weather']): void {
    const cloud01 = Math.max(0, Math.min(1, weather.cloudCoverPct / 100));
    const wind01 = Math.max(0, Math.min(1.2, weather.windSpeedKmh / 35));
    this.skyUniforms.uCloudCover.value = cloud01;
    this.waterUniforms.uCloudCover.value = cloud01;
    this.waterUniforms.uWind.value = wind01;

    const isRain = weather.condition === 'rain' || weather.condition === 'storm';
    this.rainLines.visible = isRain;

    let baseHorizon = new THREE.Color('#8bb0cc');
    let fogDensity = 0.0036;
    let lampGlow = 0.2;
    let nightFactor = 0.0;

    if (weather.lightPhase === 'night') {
      nightFactor = 1.0;
      this.skyUniforms.uTopColor.value.set('#0f213b');
      baseHorizon.set('#1e3758');
      this.skyUniforms.uSunColor.value.set('#e0f0ff');
      this.skyUniforms.uSunDir.value.set(-0.42, 0.38, -0.82).normalize();
      fogDensity = 0.0038;
      this.sunLight.color.set('#c8e0ff');
      this.sunLight.intensity = 1.48;
      this.hemiLight.color.set('#8cb6ec');
      this.hemiLight.groundColor.set('#355046');
      this.hemiLight.intensity = 1.28;
      this.waterUniforms.uSkyColor.value.set('#356192');
      this.waterUniforms.uSunColor.value.set('#e8f4ff');
      this.waterUniforms.uDeepColor.value.set('#0c2738');
      this.waterUniforms.uShallowColor.value.set('#1d4d52');
      this.renderer.toneMappingExposure = 1.32;
      lampGlow = 1.0;
    } else if (weather.lightPhase === 'dawn' || weather.lightPhase === 'dusk') {
      nightFactor = 0.22;
      const isDawn = weather.lightPhase === 'dawn';
      this.skyUniforms.uTopColor.value.set(isDawn ? '#224570' : '#1b345c');
      baseHorizon.set(isDawn ? '#bf805d' : '#ae6c52');
      if (isRain || cloud01 > 0.55) {
        baseHorizon.lerp(new THREE.Color(isDawn ? '#576b7a' : '#4c5d6b'), isRain ? 0.65 : (cloud01 - 0.55) * 1.1);
      }
      this.skyUniforms.uSunColor.value.set('#ffd075');
      this.skyUniforms.uSunDir.value.set(0.68, 0.16, -0.71).normalize();
      fogDensity = 0.0044;
      this.sunLight.color.set('#ffc575');
      this.sunLight.intensity = isRain ? 1.05 : 2.15;
      this.hemiLight.color.set('#f5c99f');
      this.hemiLight.groundColor.set('#2c3322');
      this.hemiLight.intensity = 0.78;
      this.waterUniforms.uSkyColor.value.set('#c98f68');
      this.waterUniforms.uSunColor.value.set('#ffdb96');
      this.waterUniforms.uDeepColor.value.set('#0d303c');
      this.waterUniforms.uShallowColor.value.set('#326356');
      this.renderer.toneMappingExposure = 1.1;
      lampGlow = 0.88;
    } else if (isRain || weather.condition === 'overcast') {
      const isStorm = weather.condition === 'storm';
      this.skyUniforms.uTopColor.value.set(isStorm ? '#1c2630' : isRain ? '#2d3c4a' : '#3b4d5c');
      baseHorizon.set(isStorm ? '#34414d' : isRain ? '#495b69' : '#576b7a');
      this.skyUniforms.uSunColor.value.set('#cfd8e0');
      this.skyUniforms.uSunDir.value.set(0.35, 0.58, -0.73).normalize();
      fogDensity = isRain ? 0.0056 : 0.0045;
      this.sunLight.color.set('#d2dce4');
      this.sunLight.intensity = isStorm ? 0.78 : 1.25;
      this.hemiLight.color.set('#b4c4cf');
      this.hemiLight.groundColor.set('#2c362a');
      this.hemiLight.intensity = isStorm ? 0.72 : 0.88;
      this.waterUniforms.uSkyColor.value.set(isStorm ? '#3f4f5c' : '#5f7484');
      this.waterUniforms.uSunColor.value.set('#d8e2ea');
      this.waterUniforms.uDeepColor.value.set('#0f2d36');
      this.waterUniforms.uShallowColor.value.set('#2b524b');
      this.renderer.toneMappingExposure = isStorm ? 0.98 : 1.06;
      lampGlow = isStorm ? 0.78 : 0.58;
    } else if (weather.condition === 'partly_cloudy' || cloud01 > 0.35) {
      // Soft partly-cloudy Caucasus daylight
      this.skyUniforms.uTopColor.value.set('#2b5c8a');
      baseHorizon.set('#7ea0ba').lerp(new THREE.Color('#62798a'), Math.min(1, cloud01 * 0.85));
      this.skyUniforms.uSunColor.value.set('#ffebc2');
      this.skyUniforms.uSunDir.value.set(0.5, 0.42, -0.75).normalize();
      fogDensity = 0.0036;
      this.sunLight.color.set('#fff0cf');
      this.sunLight.intensity = 1.95 - cloud01 * 0.35;
      this.hemiLight.color.set('#cde1f0');
      this.hemiLight.groundColor.set('#384a31');
      this.hemiLight.intensity = 0.94;
      this.waterUniforms.uSkyColor.value.set('#7aa3bf');
      this.waterUniforms.uSunColor.value.set('#fff0cf');
      this.waterUniforms.uDeepColor.value.set('#0c3642');
      this.waterUniforms.uShallowColor.value.set('#2b6d61');
      this.renderer.toneMappingExposure = 1.12;
      lampGlow = 0.24;
    } else {
      // Crisp clear sunlit daylight
      this.skyUniforms.uTopColor.value.set('#2462a3');
      baseHorizon.set('#8bb0cc');
      this.skyUniforms.uSunColor.value.set('#ffe7ad');
      this.skyUniforms.uSunDir.value.set(0.55, 0.45, -0.7).normalize();
      fogDensity = 0.0031;
      this.sunLight.color.set('#ffedc2');
      this.sunLight.intensity = 2.4;
      this.hemiLight.color.set('#d1e6f7');
      this.hemiLight.groundColor.set('#3a4c30');
      this.hemiLight.intensity = 0.98;
      this.waterUniforms.uSkyColor.value.set('#82b4d6');
      this.waterUniforms.uSunColor.value.set('#ffedc2');
      this.waterUniforms.uDeepColor.value.set('#0a3b47');
      this.waterUniforms.uShallowColor.value.set('#2e7a6b');
      this.renderer.toneMappingExposure = 1.16;
      lampGlow = 0.14;
    }

    // Derive fog color directly from the live lower-sky color so fog ALWAYS matches the sky!
    const fogColor = baseHorizon.clone().lerp(this.skyUniforms.uTopColor.value, 0.18);
    const lakeCfg = getLakeConfig(this.lakeId);
    const effFogDensity = fogDensity * lakeCfg.fogScale;
    this.skyUniforms.uNightFactor.value = nightFactor;
    this.skyUniforms.uHorizonColor.value.copy(fogColor);
    this.waterUniforms.uNightFactor.value = nightFactor;
    this.waterUniforms.uHorizonColor.value.copy(fogColor);
    this.waterUniforms.uSunDir.value.copy(this.skyUniforms.uSunDir.value);
    if (this.lakeId !== 'lisi_lake') {
      this.waterUniforms.uDeepColor.value.lerp(new THREE.Color(lakeCfg.waterDeepHex), 0.55);
      this.waterUniforms.uShallowColor.value.lerp(new THREE.Color(lakeCfg.waterShallowHex), 0.55);
    }
    this.scene.fog = new THREE.FogExp2(fogColor, effFogDensity);
    this.scene.background = fogColor.clone();
    this.renderer.setClearColor(fogColor, 1);
    this.waterUniforms.uFogColor.value.copy(fogColor);
    this.waterUniforms.uFogDensity.value = effFogDensity;

    // Update all Lisi Lake lamp posts & dock lantern warmth dynamically
    this.currentLampGlow = lampGlow;
    const glassCol = new THREE.Color().lerpColors(
      new THREE.Color('#d4b78a'),
      new THREE.Color('#ffda7a'),
      lampGlow
    );
    for (const mat of this.lampGlassMats) {
      mat.color.copy(glassCol);
    }
    for (const item of this.glbEmissiveMats) {
      item.mat.emissiveIntensity = item.baseIntensity * (0.1 + lampGlow * 1.35);
    }
    if (this.sharedLampHaloMat) {
      this.sharedLampHaloMat.opacity = 0.14 + lampGlow * 0.84;
    }
    for (const light of this.lampLights) {
      light.intensity = 0.08 + lampGlow * 4.2;
    }
    this.dockLanternLight.intensity =
      weather.lightPhase === 'night'
        ? 1.35
        : weather.lightPhase === 'dawn' || weather.lightPhase === 'dusk'
        ? 0.65
        : 0;
    this.dockLanternLight.visible = this.dockLanternLight.intensity > 0.01;
    this.updateActiveLampLights(
      this.latestState?.spot.x ?? 0,
      this.latestState?.spot.z ?? 0,
      true
    );
    this.rebuildSkyEnvironmentMap(nightFactor);
    if (weather.lightPhase === 'night') {
      this.underwaterFishTintUniform.value.set('#3a5562');
    } else if (weather.lightPhase === 'dawn' || weather.lightPhase === 'dusk') {
      this.underwaterFishTintUniform.value.set('#5e6b62');
    } else if (weather.condition === 'rain' || weather.condition === 'storm' || weather.condition === 'overcast') {
      this.underwaterFishTintUniform.value.set('#6a7c75');
    } else {
      this.underwaterFishTintUniform.value.set('#7e9488');
    }
    this.underwaterFogColorUniform.value.copy(this.waterUniforms.uDeepColor.value);
    this.planarReflDirty = true;
    this.sceneDepthDirty = true;
    this.shadowMapDirty = true;
  }

  private rebuildSkyEnvironmentMap(nightFactor = 0): void {
    if (this.currentQuality === 'low') {
      if (this.envRenderTarget) {
        this.envRenderTarget.dispose();
        this.envRenderTarget = null;
      }
      this.scene.environment = null;
      return;
    }
    try {
      if (!this.pmremGenerator) {
        this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.pmremGenerator.compileEquirectangularShader();
      }
      const envScene = new THREE.Scene();
      const envGeo = new THREE.SphereGeometry(20, 16, 10);
      const envMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      const envMesh = new THREE.Mesh(envGeo, envMat);
      envScene.add(envMesh);
      const nextRT = this.pmremGenerator.fromScene(envScene, 0.04);
      envGeo.dispose();
      envMat.dispose();
      if (this.envRenderTarget) {
        this.envRenderTarget.dispose();
      }
      this.envRenderTarget = nextRT;
      this.scene.environment = nextRT.texture;
      if ('environmentIntensity' in this.scene) {
        (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
          Math.max(0.45, 0.78 - nightFactor * 0.35);
      }
    } catch {
      this.scene.environment = null;
    }
  }

  private updateActiveLampLights(anglerX: number, anglerZ: number, force = false): void {
    if (this.lampLightMeta.length === 0) return;
    if (
      !force &&
      !Number.isNaN(this.lastLightCullX) &&
      Math.hypot(anglerX - this.lastLightCullX, anglerZ - this.lastLightCullZ) < 4.0
    ) {
      return;
    }
    this.lastLightCullX = anglerX;
    this.lastLightCullZ = anglerZ;

    if (this.currentLampGlow < 0.35) {
      for (let i = 0; i < this.lampLightMeta.length; i++) {
        this.lampLightMeta[i].light.visible = false;
      }
      return;
    }

    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const maxActive = this.currentQuality === 'low' ? 1 : isMobile ? 2 : this.currentQuality === 'high' ? 3 : 2;
    const ranked = this.lampLightMeta
      .map((item) => {
        const dx = item.x - anglerX;
        const dz = item.z - anglerZ;
        return { light: item.light, d2: dx * dx + dz * dz };
      })
      .sort((a, b) => a.d2 - b.d2);

    for (let i = 0; i < ranked.length; i++) {
      ranked[i].light.visible = i < maxActive;
    }
  }

  /**
   * Scales lake terrain/roads horizontally in XZ while keeping vertical depth (Y) and all props,
   * piers, buildings, trees, reeds, and stones at true 1:1 human scale attached to their scaled positions.
   */
  private applyHorizontalLakeScale(root: THREE.Object3D, lakeCfg: LakeConfig): void {
    const s = lakeCfg.xzScale;
    if (s === 1) return;

    const getMeshWorldCenterXZ = (mesh: THREE.Mesh): [number, number] => {
      mesh.updateMatrixWorld(true);
      const pos = mesh.geometry.attributes.position;
      if (!pos || pos.count === 0) return [0, 0];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
      }
      return [(minX + maxX) * 0.5, (minZ + maxZ) * 0.5];
    };

    const bakeMeshTransform = (
      mesh: THREE.Mesh,
      mode: 'scaleXZ' | 'translate' | 'islands',
      tx = 0,
      tz = 0
    ): void => {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos || pos.count === 0) return;
      mesh.updateMatrixWorld(true);
      const mw = mesh.matrixWorld;
      const count = pos.count;
      const outPos = new Float32Array(count * 3);
      const norm = geo.attributes.normal;
      const outNorm = norm ? new Float32Array(count * 3) : null;
      const nMat = norm ? new THREE.Matrix3().getNormalMatrix(mw) : null;
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mw);
        if (mode === 'scaleXZ') {
          outPos[i * 3] = v.x * s;
          outPos[i * 3 + 1] = v.y;
          outPos[i * 3 + 2] = v.z * s;
        } else if (mode === 'translate') {
          outPos[i * 3] = v.x + tx;
          outPos[i * 3 + 1] = v.y;
          outPos[i * 3 + 2] = v.z + tz;
        } else {
          outPos[i * 3] = v.x;
          outPos[i * 3 + 1] = v.y;
          outPos[i * 3 + 2] = v.z;
        }
        if (norm && nMat && outNorm) {
          n.fromBufferAttribute(norm, i).applyMatrix3(nMat);
          if (mode === 'scaleXZ') {
            n.x /= s;
            n.z /= s;
          }
          n.normalize();
          outNorm[i * 3] = n.x;
          outNorm[i * 3 + 1] = n.y;
          outNorm[i * 3 + 2] = n.z;
        }
      }

      if (mode === 'islands') {
        // Partition merged foliage/reed/stone meshes into connected islands so each stays 1:1 scale
        const parent = new Int32Array(count);
        for (let i = 0; i < count; i++) parent[i] = i;
        const find = (x: number): number => {
          let r = x;
          while (parent[r] !== r) r = parent[r];
          let curr = x;
          while (parent[curr] !== r) {
            const nxt = parent[curr];
            parent[curr] = r;
            curr = nxt;
          }
          return r;
        };
        const unite = (a: number, b: number): void => {
          const ra = find(a);
          const rb = find(b);
          if (ra !== rb) parent[rb] = ra;
        };

        const idx = geo.index;
        if (idx) {
          const arr = idx.array;
          for (let i = 0; i + 2 < arr.length; i += 3) {
            const a = arr[i];
            const b = arr[i + 1];
            const c = arr[i + 2];
            unite(a, b);
            unite(b, c);
          }
        } else {
          for (let i = 0; i + 2 < count; i += 3) {
            unite(i, i + 1);
            unite(i + 1, i + 2);
          }
        }

        // Stitch split-normal seams sharing the same quantized world vertex (1cm precision)
        const quantScale = 100;
        const vertBuckets = new Map<string, number>();
        for (let i = 0; i < count; i++) {
          const key = `${Math.round(outPos[i * 3] * quantScale)},${Math.round(
            outPos[i * 3 + 1] * quantScale
          )},${Math.round(outPos[i * 3 + 2] * quantScale)}`;
          const prev = vertBuckets.get(key);
          if (prev !== undefined) {
            unite(i, prev);
          } else {
            vertBuckets.set(key, i);
          }
        }

        const bounds = new Map<number, [number, number, number, number]>();
        for (let i = 0; i < count; i++) {
          const r = find(i);
          const px = outPos[i * 3];
          const pz = outPos[i * 3 + 2];
          const bb = bounds.get(r);
          if (!bb) {
            bounds.set(r, [px, px, pz, pz]);
          } else {
            if (px < bb[0]) bb[0] = px;
            if (px > bb[1]) bb[1] = px;
            if (pz < bb[2]) bb[2] = pz;
            if (pz > bb[3]) bb[3] = pz;
          }
        }

        for (let i = 0; i < count; i++) {
          const bb = bounds.get(find(i));
          if (!bb) continue;
          const cx = (bb[0] + bb[1]) * 0.5;
          const cz = (bb[2] + bb[3]) * 0.5;
          outPos[i * 3] += cx * (s - 1);
          outPos[i * 3 + 2] += cz * (s - 1);
        }
      }

      geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
      if (outNorm) {
        geo.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
      }
      if (geo.attributes.uv && !mesh.name.includes('TrackLine')) {
        geo.deleteAttribute('uv');
      }
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(1, 1, 1);
      mesh.updateMatrixWorld(true);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    };

    // Collect anchor offsets for paired structures so bulbs/windows/railings stay locked
    const meshByName = new Map<string, THREE.Mesh>();
    const meshes: THREE.Mesh[] = [];
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        meshes.push(child);
        if (child.name) meshByName.set(child.name, child);
      }
    });

    const pairedOffsets = new Map<string, [number, number]>();
    if (lakeCfg.id === 'lisi_lake') {
      pairedOffsets.set('Lisi_Pier', [LISI_PIER_DX, LISI_PIER_DZ]);
      pairedOffsets.set('Lisi_Railing_Pier', [LISI_PIER_DX, LISI_PIER_DZ]);
      const cafeMesh = meshByName.get('Lisi_Cafe_Kiosk');
      if (cafeMesh) {
        const [cx, cz] = getMeshWorldCenterXZ(cafeMesh);
        const off: [number, number] = [cx * (s - 1), cz * (s - 1)];
        pairedOffsets.set('Lisi_Cafe_Kiosk', off);
        pairedOffsets.set('Lisi_Cafe_Window', off);
      }
      for (const m of meshes) {
        const match = /^Lisi_LightPost_(\d+)$/.exec(m.name || '');
        if (!match) continue;
        const [cx, cz] = getMeshWorldCenterXZ(m);
        const off: [number, number] = [cx * (s - 1), cz * (s - 1)];
        pairedOffsets.set(m.name, off);
        pairedOffsets.set(`Lisi_LampBulb_${match[1]}`, off);
      }
    }

    for (const m of meshes) {
      const name = m.name || '';
      const paired = pairedOffsets.get(name);
      if (paired) {
        bakeMeshTransform(m, 'translate', paired[0], paired[1]);
      } else if (
        name.includes('Terrain') ||
        name.includes('Track') ||
        name.includes('RipRap') ||
        name.includes('Landmarks_Concrete') ||
        name === 'Bazaleti_Landmarks_Wood' ||
        name === 'TbilisiSea_Landmarks_Wood'
      ) {
        bakeMeshTransform(m, 'scaleXZ');
      } else if (
        name.includes('Pines') ||
        name.includes('TreeTrunks') ||
        name.includes('Willows') ||
        name.includes('Reeds_Stalks') ||
        name.includes('Reeds_Plumes') ||
        name.includes('Spot_Stones')
      ) {
        bakeMeshTransform(m, 'islands');
      } else {
        const [cx, cz] = getMeshWorldCenterXZ(m);
        bakeMeshTransform(m, 'translate', cx * (s - 1), cz * (s - 1));
      }
    }
  }

  /**
   * Relocates Turtle Lake's hero wooden pier from the West end to the opposite (East) shore
   * by baking its Meshopt-scaled Int16 geometry into world-space Float32, sinking the old
   * overlapping inland East dock, and rotating the hero pier 180° around Y onto the East bank.
   */
  private relocateTurtleLakePier(mesh: THREE.Mesh): void {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    if (!pos) return;

    mesh.updateMatrixWorld(true);
    const mw = mesh.matrixWorld;
    const count = pos.count;
    const outPos = new Float32Array(count * 3);
    const v = new THREE.Vector3();

    const norm = geo.attributes.normal;
    const outNorm = norm ? new Float32Array(count * 3) : null;
    const nMat = norm ? new THREE.Matrix3().getNormalMatrix(mw) : null;
    const n = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      let wx = v.x;
      let wy = v.y;
      let wz = v.z;
      let nx = 0;
      let ny = 1;
      let nz = 0;
      if (norm && nMat) {
        n.fromBufferAttribute(norm, i).applyMatrix3(nMat).normalize();
        nx = n.x;
        ny = n.y;
        nz = n.z;
      }

      // Pass 1: sink the old small inland East pier so it cannot Z-fight with the relocated pier
      if (wx > 175 && wz > -45 && wz < -20) {
        wy -= 25;
      } else if (wx < -150 && wz > 15 && wz < 70) {
        // Pass 2: rotate the hero pier 180° around Y (det = +1 preserves winding & normals)
        wx = -wx - 5.0;
        wy = wy + 0.12;
        wz = -wz + 28.0;
        nx = -nx;
        nz = -nz;
      }

      outPos[i * 3] = wx;
      outPos[i * 3 + 1] = wy;
      outPos[i * 3 + 2] = wz;
      if (outNorm) {
        outNorm[i * 3] = nx;
        outNorm[i * 3 + 1] = ny;
        outNorm[i * 3 + 2] = nz;
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    if (outNorm) {
      geo.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
    }
    if (geo.attributes.uv) {
      geo.deleteAttribute('uv');
    }
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    mesh.updateMatrixWorld(true);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }

  /** Fast O(1) vertical height lookup against the active lake's spatial terrain & pier grids. */
  public getGroundHeight(x: number, z: number): number | null {
    if (this.terrainGrid.isEmpty && this.pierGrid.isEmpty) return null;
    const tHit = this.terrainGrid.raycastDown(x, z);
    const pierY = this.getPierDeckHeight(x, z);
    if (tHit && pierY !== null) return Math.max(tHit.y, pierY);
    return tHit?.y ?? pierY ?? null;
  }

  /** Returns the rendered underwater lakebed Y (m, negative below surface), accounting for GPU bed undulation. */
  private getVisualFloorY(x: number, z: number): number | null {
    if (this.terrainGrid.isEmpty) return null;
    const hit = this.terrainGrid.raycastDown(x, z);
    if (!hit) return null;
    // Account for applyRealisticTerrainMaterial GPU bed undulation (+0.087m max peak below y = -0.12)
    const dispPad = hit.y < -0.12 ? 0.095 : 0.02;
    return hit.y + dispPad;
  }

  /** Returns positive underwater depth (m) directly to the rendered lakebed mesh. */
  public getUnderwaterFloorDepth(x: number, z: number): number | null {
    const floorY = this.getVisualFloorY(x, z);
    if (floorY === null) return null;
    return Math.max(0.12, -floorY);
  }

  private bakeWaterGeometryDepthFade(): void {
    if (this.terrainGrid.isEmpty) return;
    const geo = this.waterMesh.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    const shoreAttr = geo.attributes.aShoreDist as THREE.BufferAttribute | undefined;
    const waterDepthAttr = geo.attributes.aWaterDepth as THREE.BufferAttribute | undefined;
    const geomDepthAttr = geo.attributes.aGeomDepth as THREE.BufferAttribute | undefined;
    if (!pos || !shoreAttr || !waterDepthAttr || !geomDepthAttr) return;

    for (let i = 0; i < pos.count; i++) {
      const sd = shoreAttr.getX(i);
      if (sd >= -10.0 && sd <= 18.0) {
        const wx = pos.getX(i);
        const wz = pos.getZ(i);
        const tHit = this.terrainGrid.raycastDown(wx, wz);
        if (tHit !== null) {
          const gDepth = Math.max(0, -tHit.y);
          geomDepthAttr.setX(i, gDepth);
          if (tHit.y < 0) {
            waterDepthAttr.setX(i, Math.min(waterDepthAttr.getX(i), Math.max(0.02, gDepth)));
          }
        }
      } else if (sd > 18.0 && geomDepthAttr.getX(i) < 2.0) {
        geomDepthAttr.setX(i, Math.max(2.0, waterDepthAttr.getX(i)));
      }
    }
    geomDepthAttr.needsUpdate = true;
    waterDepthAttr.needsUpdate = true;
  }

  private computePlanarReflSize(): [number, number] {
    const shortSide = this.currentQuality === 'high' ? 224 : 192;
    const aspect = Math.max(0.35, Math.min(2.8, this.camera.aspect || 1));
    if (aspect < 1) {
      return [shortSide, Math.min(448, Math.max(shortSide, Math.round(shortSide / aspect)))];
    }
    return [Math.min(448, Math.max(shortSide, Math.round(shortSide * aspect))), shortSide];
  }

  private ensurePlanarReflectionTarget(): THREE.WebGLRenderTarget | null {
    if (this.currentQuality === 'low') {
      this.waterUniforms.uHasPlanarRefl.value = 0.0;
      this.waterUniforms.uPlanarReflMap.value = null;
      if (this.planarReflRT) {
        this.planarReflRT.dispose();
        this.planarReflRT = null;
      }
      this.planarReflDirty = false;
      return null;
    }

    const [rw, rh] = this.computePlanarReflSize();
    if (!this.planarReflRT) {
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const useHalfFloat =
        !isMobile &&
        this.renderer.capabilities.isWebGL2 &&
        (this.renderer.extensions.has('EXT_color_buffer_half_float') ||
          this.renderer.extensions.has('EXT_color_buffer_float'));
      this.planarReflRT = new THREE.WebGLRenderTarget(rw, rh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        type: useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
        generateMipmaps: false,
      });
    } else if (this.planarReflRT.width !== rw || this.planarReflRT.height !== rh) {
      this.planarReflRT.setSize(rw, rh);
    }
    return this.planarReflRT;
  }

  private renderPlanarWaterReflection(targetX: number, targetY: number, targetZ: number): void {
    const rt = this.ensurePlanarReflectionTarget();
    if (!rt) return;

    const camY = Math.max(0.15, this.camera.position.y);
    this.planarReflCamera.fov = this.camera.fov;
    this.planarReflCamera.aspect = this.camera.aspect;
    this.planarReflCamera.near = this.camera.near;
    this.planarReflCamera.far = Math.min(this.camera.far, 4200);
    this.planarReflCamera.updateProjectionMatrix();
    this.planarReflCamera.position.set(this.camera.position.x, -camY, this.camera.position.z);
    this.planarReflCamera.up.set(0, 1, 0);
    this.planarReflCamera.lookAt(targetX, -targetY, targetZ);
    this.planarReflCamera.updateMatrixWorld(true);

    // Save exact un-skewed mirror projection matrix for water UV lookup BEFORE oblique clip
    this.planarReflMatrix.multiplyMatrices(
      this.planarReflCamera.projectionMatrix,
      this.planarReflCamera.matrixWorldInverse
    );

    // Lengyel oblique near-plane clip at y = -0.04 (zero renderer.clippingPlanes program thrash!)
    this.reflClipPlane.setFromNormalAndCoplanarPoint(this.reflClipNormal, this.reflClipPoint);
    this.reflClipPlane.applyMatrix4(this.planarReflCamera.matrixWorldInverse);
    this.reflClipVec.set(
      this.reflClipPlane.normal.x,
      this.reflClipPlane.normal.y,
      this.reflClipPlane.normal.z,
      this.reflClipPlane.constant
    );
    const e = this.planarReflCamera.projectionMatrix.elements;
    this.reflClipQ.set(
      (Math.sign(this.reflClipVec.x) + e[8]) / e[0],
      (Math.sign(this.reflClipVec.y) + e[9]) / e[5],
      -1.0,
      (1.0 + e[10]) / e[14]
    );
    const clipDot = this.reflClipVec.dot(this.reflClipQ);
    if (Math.abs(clipDot) > 1e-6) {
      this.reflClipVec.multiplyScalar(2.0 / clipDot);
      e[2] = this.reflClipVec.x;
      e[6] = this.reflClipVec.y;
      e[10] = this.reflClipVec.z + 1.0;
      e[14] = this.reflClipVec.w;
    }

    const prevRT = this.renderer.getRenderTarget();
    const prevToneMapping = this.renderer.toneMapping;
    const prevWater = this.waterMesh.visible;
    const prevAngler = this.anglerGroup.visible;
    const prevLure = this.lureGroup.visible;
    const prevLine = this.fishingLine.visible;
    const prevRain = this.rainLines.visible;
    const prevSplash = this.splashRing.visible;
    const prevCrosshair = this.crosshairGroup.visible;
    const prevGolden = this.goldenBeaconGroup.visible;
    const prevEcho = this.echoBuoyGroup.visible;
    const prevSonarVis = this.sonarHotspotGroups.map((s) => s.group.visible);
    const prevDust = this.dustPoints ? this.dustPoints.visible : false;
    const prevGrass = this.shoreGrassMesh ? this.shoreGrassMesh.visible : false;
    const prevReed = this.shoreReedClumpMesh ? this.shoreReedClumpMesh.visible : false;
    const prevPebble = this.shorePebbleMesh ? this.shorePebbleMesh.visible : false;
    const prevWeed = this.underwaterWeedMesh ? this.underwaterWeedMesh.visible : false;
    const prevUwFish = this.underwaterFishMesh ? this.underwaterFishMesh.visible : false;
    const prevSkyPos = this.skyDome.position.clone();
    this.prevMistVis.length = this.mistSprites.length;
    for (let i = 0; i < this.mistSprites.length; i++) this.prevMistVis[i] = this.mistSprites[i].sprite.visible;

    try {
      this.waterMesh.visible = false;
      this.anglerGroup.visible = false;
      this.lureGroup.visible = false;
      this.fishingLine.visible = false;
      this.rainLines.visible = false;
      this.splashRing.visible = false;
      this.crosshairGroup.visible = false;
      this.goldenBeaconGroup.visible = false;
      this.echoBuoyGroup.visible = false;
      for (let i = 0; i < this.sonarHotspotGroups.length; i++) {
        this.sonarHotspotGroups[i].group.visible = false;
      }
      if (this.dustPoints) this.dustPoints.visible = false;
      if (this.shoreGrassMesh) this.shoreGrassMesh.visible = false;
      if (this.shoreReedClumpMesh) this.shoreReedClumpMesh.visible = false;
      if (this.shorePebbleMesh) this.shorePebbleMesh.visible = false;
      if (this.underwaterWeedMesh) this.underwaterWeedMesh.visible = false;
      if (this.underwaterFishMesh) this.underwaterFishMesh.visible = false;
      for (let i = 0; i < this.mistSprites.length; i++) this.mistSprites[i].sprite.visible = false;
      for (let i = 0; i < this.terrainShaderHandles.length; i++) {
        this.terrainShaderHandles[i].reflMode.value = 1.0;
      }

      this.skyDome.position.copy(this.planarReflCamera.position);
      this.renderer.toneMapping = THREE.NoToneMapping;

      this.renderer.setRenderTarget(rt);
      this.renderer.clear();
      this.renderer.render(this.scene, this.planarReflCamera);

      this.waterUniforms.uReflMatrix.value.copy(this.planarReflMatrix);
      this.waterUniforms.uPlanarReflMap.value = rt.texture;
      this.waterUniforms.uHasPlanarRefl.value = 1.0;
      this.lastReflCamPos.copy(this.camera.position);
      this.lastReflCamQuat.copy(this.camera.quaternion);
      this.planarReflDirty = false;
    } catch {
      this.waterUniforms.uHasPlanarRefl.value = 0.0;
      this.planarReflDirty = false;
    } finally {
      for (let i = 0; i < this.terrainShaderHandles.length; i++) {
        this.terrainShaderHandles[i].reflMode.value = 0.0;
      }
      this.renderer.setRenderTarget(prevRT);
      this.renderer.toneMapping = prevToneMapping;
      this.waterMesh.visible = prevWater;
      this.anglerGroup.visible = prevAngler;
      this.lureGroup.visible = prevLure;
      this.fishingLine.visible = prevLine;
      this.rainLines.visible = prevRain;
      this.splashRing.visible = prevSplash;
      this.crosshairGroup.visible = prevCrosshair;
      this.goldenBeaconGroup.visible = prevGolden;
      this.echoBuoyGroup.visible = prevEcho;
      for (let i = 0; i < this.sonarHotspotGroups.length; i++) {
        this.sonarHotspotGroups[i].group.visible = prevSonarVis[i];
      }
      if (this.dustPoints) this.dustPoints.visible = prevDust;
      if (this.shoreGrassMesh) this.shoreGrassMesh.visible = prevGrass;
      if (this.shoreReedClumpMesh) this.shoreReedClumpMesh.visible = prevReed;
      if (this.shorePebbleMesh) this.shorePebbleMesh.visible = prevPebble;
      if (this.underwaterWeedMesh) this.underwaterWeedMesh.visible = prevWeed;
      if (this.underwaterFishMesh) this.underwaterFishMesh.visible = prevUwFish;
      for (let i = 0; i < this.mistSprites.length; i++) this.mistSprites[i].sprite.visible = this.prevMistVis[i];
      this.skyDome.position.copy(prevSkyPos);
    }
  }

  private computeSceneDepthSize(): [number, number] {
    const scale = this.currentQuality === 'high' ? 0.65 : 0.50;
    const maxSide = this.currentQuality === 'high' ? 720 : 540;
    let dw = Math.max(64, Math.round(Math.max(1, this.container.clientWidth) * scale));
    let dh = Math.max(64, Math.round(Math.max(1, this.container.clientHeight) * scale));
    const maxDim = Math.max(dw, dh);
    if (maxDim > maxSide) {
      const k = maxSide / maxDim;
      dw = Math.max(64, Math.round(dw * k));
      dh = Math.max(64, Math.round(dh * k));
    }
    return [dw, dh];
  }

  private ensureSceneDepthTarget(): THREE.WebGLRenderTarget | null {
    const depthSupported =
      this.renderer.capabilities.isWebGL2 ||
      this.renderer.extensions.has('WEBGL_depth_texture');
    if (this.currentQuality === 'low' || !depthSupported) {
      this.waterUniforms.uHasSceneDepth.value = 0.0;
      this.waterUniforms.uSceneDepthMap.value = null;
      if (this.sceneDepthRT) {
        this.sceneDepthRT.depthTexture?.dispose();
        this.sceneDepthRT.dispose();
        this.sceneDepthRT = null;
      }
      return null;
    }

    const [dw, dh] = this.computeSceneDepthSize();
    if (!this.sceneDepthRT) {
      const depthTex = new THREE.DepthTexture(dw, dh, THREE.UnsignedIntType);
      this.sceneDepthRT = new THREE.WebGLRenderTarget(dw, dh, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        stencilBuffer: false,
        generateMipmaps: false,
        depthTexture: depthTex,
      });
    } else if (this.sceneDepthRT.width !== dw || this.sceneDepthRT.height !== dh) {
      this.sceneDepthRT.setSize(dw, dh);
    }
    return this.sceneDepthRT;
  }

  private renderSceneDepthPass(): void {
    const rt = this.ensureSceneDepthTarget();
    if (!rt || !rt.depthTexture) return;

    // Skip depth re-render completely when camera hasn't moved (0 draw calls, 0 Metal FBO stall!)
    if (
      !this.sceneDepthDirty &&
      this.waterUniforms.uHasSceneDepth.value > 0.5 &&
      this.camera.position.distanceToSquared(this.lastDepthCamPos) < 0.000016 &&
      1 - Math.abs(this.camera.quaternion.dot(this.lastDepthCamQuat)) < 0.0000002
    ) {
      return;
    }

    this.depthCamera.fov = this.camera.fov;
    this.depthCamera.aspect = this.camera.aspect;
    this.depthCamera.near = this.camera.near;
    this.depthCamera.far = this.camera.far;
    this.depthCamera.position.copy(this.camera.position);
    this.depthCamera.quaternion.copy(this.camera.quaternion);
    this.depthCamera.updateProjectionMatrix();
    this.depthCamera.updateMatrixWorld(true);

    const prevRT = this.renderer.getRenderTarget();
    const prevOverride = this.scene.overrideMaterial;
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;

    try {
      // Layer 1 contains ONLY water-contact geometry (terrain, piers, instanced shoreline rocks)
      this.scene.overrideMaterial = this.sceneDepthMaterial;
      this.scene.background = null;
      this.scene.fog = null;

      this.renderer.setRenderTarget(rt);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.depthCamera);

      this.waterUniforms.uSceneDepthMap.value = rt.depthTexture;
      this.waterUniforms.uHasSceneDepth.value = 1.0;
      this.waterUniforms.uCameraNear.value = this.camera.near;
      this.waterUniforms.uCameraFar.value = this.camera.far;
      this.lastDepthCamPos.copy(this.camera.position);
      this.lastDepthCamQuat.copy(this.camera.quaternion);
      this.sceneDepthDirty = false;
    } catch {
      this.waterUniforms.uHasSceneDepth.value = 0.0;
      this.sceneDepthDirty = false;
    } finally {
      this.renderer.setRenderTarget(prevRT);
      this.scene.overrideMaterial = prevOverride;
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
    }
  }

  private clearShorelineDetails(): void {
    if (!this.shorelineDetailGroup) return;
    this.scene.remove(this.shorelineDetailGroup);
    this.shorelineDetailGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          for (const m of child.material) m.dispose();
        } else {
          child.material?.dispose();
        }
      }
    });
    this.shorelineDetailGroup = null;
    this.shoreGrassMesh = null;
    this.shoreReedClumpMesh = null;
    this.shorePebbleMesh = null;
    this.underwaterWeedMesh = null;
    this.underwaterFishMesh = null;
  }

  private mergeBufferGeos(
    geos: THREE.BufferGeometry[],
    withColors = false,
    withUVs = false
  ): THREE.BufferGeometry {
    const nonIdx = geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
    let totalVerts = 0;
    for (const g of nonIdx) {
      totalVerts += g.attributes.position.count;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const col = withColors ? new Float32Array(totalVerts * 3) : null;
    const uv = withUVs ? new Float32Array(totalVerts * 2) : null;
    let offset = 0;
    for (const g of nonIdx) {
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const c = withColors ? g.attributes.color : undefined;
      const u = withUVs ? g.attributes.uv : undefined;
      for (let i = 0; i < p.count; i++) {
        const i3 = (offset + i) * 3;
        pos[i3] = p.getX(i);
        pos[i3 + 1] = p.getY(i);
        pos[i3 + 2] = p.getZ(i);
        norm[i3] = n.getX(i);
        norm[i3 + 1] = n.getY(i);
        norm[i3 + 2] = n.getZ(i);
        if (col && c) {
          col[i3] = c.getX(i);
          col[i3 + 1] = c.getY(i);
          col[i3 + 2] = c.getZ(i);
        }
        if (uv && u) {
          const i2 = (offset + i) * 2;
          uv[i2] = u.getX(i);
          uv[i2 + 1] = u.getY(i);
        }
      }
      offset += p.count;
      g.dispose();
    }
    for (const g of geos) g.dispose();
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  }

  private rebuildInstancedShorelineDetails(): void {
    this.clearShorelineDetails();
    if (this.terrainGrid.isEmpty || this.waterBorderSegments.length < 4) return;

    const lakeCfg = getLakeConfig(this.lakeId);
    const segs = this.waterBorderSegments;
    const segCount = Math.floor(segs.length / 4);
    if (segCount === 0) return;

    // Deterministic seeded PRNG keyed by lakeId
    let seed = 2166136261;
    for (let i = 0; i < this.lakeId.length; i++) {
      seed = Math.imul(seed ^ this.lakeId.charCodeAt(i), 16777619) >>> 0;
    }
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const nearSpotSegs: number[] = [];
    const spots = lakeCfg.presetSpots;
    for (let s = 0; s < segCount; s++) {
      const mx = (segs[s * 4] + segs[s * 4 + 2]) * 0.5;
      const mz = (segs[s * 4 + 1] + segs[s * 4 + 3]) * 0.5;
      for (let p = 0; p < spots.length; p++) {
        if (Math.hypot(mx - spots[p].x, mz - spots[p].z) <= 38) {
          nearSpotSegs.push(s);
          break;
        }
      }
    }

    const nearSpotBias = lakeCfg.xzScale > 1.2 ? 0.72 : 0.55;
    const pickShorePoint = (
      minInland: number,
      maxInland: number,
      biasNearSpots: boolean
    ): { x: number; z: number; y: number; slopeTan: number } | null => {
      const useNear = biasNearSpots && nearSpotSegs.length > 0 && rand() < nearSpotBias;
      const sIdx = useNear
        ? nearSpotSegs[Math.floor(rand() * nearSpotSegs.length)]
        : Math.floor(rand() * segCount);
      const off = sIdx * 4;
      const x1 = segs[off];
      const z1 = segs[off + 1];
      const x2 = segs[off + 2];
      const z2 = segs[off + 3];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) return null;
      const t = rand();
      const bx = x1 + dx * t;
      const bz = z1 + dz * t;
      let nx = -dz / len;
      let nz = dx / len;
      const probePlus = this.getTerrainElevation(bx + nx * 1.4, bz + nz * 1.4);
      const probeMinus = this.getTerrainElevation(bx - nx * 1.4, bz - nz * 1.4);
      if (probeMinus !== null && (probePlus === null || probeMinus > probePlus)) {
        nx = -nx;
        nz = -nz;
      }
      const d = minInland + rand() * (maxInland - minInland);
      const x = bx + nx * d;
      const z = bz + nz * d;
      if (this.getPierDeckHeight(x, z) !== null) return null;
      const hit = this.terrainGrid.raycastDown(x, z);
      if (!hit) return null;
      return { x, z, y: hit.y, slopeTan: hit.slopeTan };
    };

    const isFarFromSpots = (x: number, z: number, minDist: number): boolean => {
      for (let i = 0; i < spots.length; i++) {
        if (Math.hypot(x - spots[i].x, z - spots[i].z) < minDist) return false;
      }
      return true;
    };

    const q = this.currentQuality;
    const grassTarget = q === 'low' ? 650 : q === 'medium' ? 1450 : 2300;
    const reedClumpTarget = q === 'low' ? 120 : q === 'medium' ? 280 : 460;
    const shrubTarget = q === 'low' ? 180 : q === 'medium' ? 420 : 700;
    const treeTotalTarget = q === 'low' ? 320 : q === 'medium' ? 740 : 1260;
    const rockTarget = q === 'low' ? 200 : q === 'medium' ? 420 : 620;
    const pebbleTarget = q === 'low' ? 320 : q === 'medium' ? 680 : 1050;
    const weedTarget = q === 'low' ? 140 : q === 'medium' ? 320 : 520;
    const fishTarget = q === 'low' ? 18 : q === 'medium' ? 40 : 64;

    const groveNoise = (x: number, z: number): number => {
      const a = Math.sin(x * 0.017 + z * 0.013) * 0.5 + 0.5;
      const b = Math.cos(x * 0.041 - z * 0.029) * 0.5 + 0.5;
      const c = Math.sin((x + z) * 0.0085 + 1.3) * 0.5 + 0.5;
      return a * 0.45 + b * 0.30 + c * 0.25;
    };

    const isRoadOrBuilding = (x: number, z: number): boolean =>
      !this.roadExcludeGrid.isEmpty && this.roadExcludeGrid.raycastDown(x, z) !== null;

    const group = new THREE.Group();
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // 1) Grass Tufts (3 crossed tapered blades = 6 triangles per tuft, vertex-colored base -> tip)
    const grassBlades: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI) / 3;
      const w = 0.085;
      const h = 0.42;
      const cx = Math.cos(ang) * w;
      const cz = Math.sin(ang) * w;
      const tipShiftX = (b - 1) * 0.04;
      const tipShiftZ = (b === 1 ? 0.035 : -0.025);
      const blade = new THREE.BufferGeometry();
      const verts = new Float32Array([
        -cx, 0, -cz,
        cx, 0, cz,
        tipShiftX, h, tipShiftZ,
        cx, 0, cz,
        tipShiftX + cx * 0.25, h * 0.52, tipShiftZ + cz * 0.25,
        tipShiftX, h, tipShiftZ,
      ]);
      const cols = new Float32Array([
        0.22, 0.33, 0.16,
        0.22, 0.33, 0.16,
        0.80, 0.90, 0.50,
        0.22, 0.33, 0.16,
        0.54, 0.68, 0.34,
        0.80, 0.90, 0.50,
      ]);
      blade.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      blade.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      blade.computeVertexNormals();
      grassBlades.push(blade);
    }
    const grassGeo = this.mergeBufferGeos(grassBlades, true);
    const grassMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassTarget);
    grassMesh.castShadow = false;
    grassMesh.receiveShadow = false;
    grassMesh.matrixAutoUpdate = false;
    const grassPalette = ['#7fa14a', '#6b8f3e', '#92aa50', '#a3a858', '#5c7f36'];
    let grassPlaced = 0;
    for (let a = 0; a < grassTarget * 5 && grassPlaced < grassTarget; a++) {
      const pt = pickShorePoint(0.45, 26.0, true);
      if (!pt || pt.y < 0.10 || pt.y > 10.5 || pt.slopeTan >= 0.78) continue;
      if (isRoadOrBuilding(pt.x, pt.z)) continue;
      dummy.position.set(pt.x, pt.y - 0.03, pt.z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      const sXZ = 0.75 + rand() * 0.95;
      const sY = 0.65 + rand() * 1.15;
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(grassPlaced, dummy.matrix);
      tmpColor.set(grassPalette[Math.floor(rand() * grassPalette.length)]);
      grassMesh.setColorAt(grassPlaced, tmpColor);
      grassPlaced++;
    }
    grassMesh.count = grassPlaced;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    group.add(grassMesh);

    // 2) Shore Foliage / Shrubs & Fern Clumps (3-lobe faceted organic bush)
    const lobes: THREE.BufferGeometry[] = [];
    const lobeSpecs = [
      { x: 0, y: 0.28, z: 0, sx: 0.42, sy: 0.34, sz: 0.38 },
      { x: 0.24, y: 0.20, z: 0.14, sx: 0.30, sy: 0.24, sz: 0.28 },
      { x: -0.22, y: 0.22, z: -0.14, sx: 0.32, sy: 0.26, sz: 0.30 },
    ];
    for (const ls of lobeSpecs) {
      const lGeo = new THREE.IcosahedronGeometry(1, 0);
      lGeo.scale(ls.sx, ls.sy, ls.sz);
      lGeo.translate(ls.x, ls.y, ls.z);
      lobes.push(lGeo);
    }
    const shrubGeo = this.mergeBufferGeos(lobes, false, true);
    {
      const sPos = shrubGeo.attributes.position;
      const sCols = new Float32Array(sPos.count * 3);
      for (let i = 0; i < sPos.count; i++) {
        const vx = sPos.getX(i);
        const vy = sPos.getY(i);
        const vz = sPos.getZ(i);
        const h01 = Math.max(0, Math.min(1, (vy + 0.08) / 0.68));
        const rad01 = Math.max(0, Math.min(1, Math.hypot(vx, vz) / 0.52));
        const ao = Math.max(0.46, Math.min(1.05, 0.48 + 0.38 * h01 + 0.18 * rad01));
        sCols[i * 3] = ao * 0.94;
        sCols[i * 3 + 1] = ao * 1.0;
        sCols[i * 3 + 2] = ao * 0.95;
      }
      shrubGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
    }
    const useDetailNorms = q !== 'low';
    const shrubMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      map: this.envTextures?.foliage.diffuse ?? null,
      normalMap: useDetailNorms ? this.envTextures?.foliage.normal ?? null : null,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: 0.84,
      metalness: 0.02,
      flatShading: false,
    });
    const shrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubTarget);
    shrubMesh.castShadow = false;
    shrubMesh.receiveShadow = false;
    shrubMesh.matrixAutoUpdate = false;
    const shrubPalette = ['#c8d8b8', '#d2e2c2', '#dce8cc', '#e4ecd4', '#bfd2ae'];
    let shrubPlaced = 0;
    const nearShrubQuota = Math.floor(shrubTarget * 0.55);
    for (let a = 0; a < shrubTarget * 6 && shrubPlaced < shrubTarget; a++) {
      const useNear = shrubPlaced < nearShrubQuota;
      const pt = useNear ? pickShorePoint(1.5, 28.0, true) : pickShorePoint(18.0, 110.0, false);
      if (!pt || pt.y < 0.22 || pt.y > 42.0 || pt.slopeTan >= 0.92) continue;
      if (!useNear && groveNoise(pt.x, pt.z) < 0.36) continue;
      if (isRoadOrBuilding(pt.x, pt.z)) continue;
      if (!isFarFromSpots(pt.x, pt.z, 3.2)) continue;
      dummy.position.set(pt.x, pt.y - 0.06, pt.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.72 + rand() * 1.25;
      dummy.scale.set(s * (0.9 + rand() * 0.25), s * (0.75 + rand() * 0.45), s * (0.9 + rand() * 0.25));
      dummy.updateMatrix();
      shrubMesh.setMatrixAt(shrubPlaced, dummy.matrix);
      tmpColor.set(shrubPalette[Math.floor(rand() * shrubPalette.length)]);
      shrubMesh.setColorAt(shrubPlaced, tmpColor);
      shrubPlaced++;
    }
    shrubMesh.count = shrubPlaced;
    shrubMesh.instanceMatrix.needsUpdate = true;
    if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
    group.add(shrubMesh);

    // 2b) Lakeside Reed / Cattail Clumps (1 instanced draw call, 5 crossed stalks + 2 cattail tips)
    const reedGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 5; b++) {
      const ang = (b * Math.PI * 2) / 5 + 0.18;
      const rad = 0.06 + (b % 2) * 0.07;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const h = 0.95 + (b % 3) * 0.28;
      const stalk = new THREE.CylinderGeometry(0.012, 0.028, h, 4, 1);
      stalk.translate(0, h * 0.5, 0);
      stalk.rotateZ((b - 2) * 0.07);
      stalk.rotateX(((b % 2) - 0.5) * 0.09);
      stalk.translate(ox, 0, oz);
      const sp = stalk.attributes.position;
      const sc = new Float32Array(sp.count * 3);
      for (let i = 0; i < sp.count; i++) {
        const t = Math.max(0, Math.min(1, sp.getY(i) / h));
        sc[i * 3] = 0.34 + t * 0.38;
        sc[i * 3 + 1] = 0.42 + t * 0.42;
        sc[i * 3 + 2] = 0.18 + t * 0.22;
      }
      stalk.setAttribute('color', new THREE.BufferAttribute(sc, 3));
      reedGeos.push(stalk);
      if (b === 1 || b === 3) {
        const head = new THREE.CylinderGeometry(0.032, 0.032, 0.18, 5, 1);
        head.translate(ox, h * 0.86, oz);
        const hp = head.attributes.position;
        const hc = new Float32Array(hp.count * 3);
        for (let i = 0; i < hp.count; i++) {
          hc[i * 3] = 0.34;
          hc[i * 3 + 1] = 0.19;
          hc[i * 3 + 2] = 0.10;
        }
        head.setAttribute('color', new THREE.BufferAttribute(hc, 3));
        reedGeos.push(head);
      }
    }
    const reedGeo = this.mergeBufferGeos(reedGeos, true);
    const reedMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedClumpTarget);
    reedMesh.castShadow = false;
    reedMesh.receiveShadow = false;
    reedMesh.matrixAutoUpdate = false;
    const reedPalette = ['#cdd8a0', '#b8ca86', '#d8d29c', '#a9be7c'];
    let reedPlaced = 0;
    for (let a = 0; a < reedClumpTarget * 8 && reedPlaced < reedClumpTarget; a++) {
      const pt = pickShorePoint(0.05, 2.8, false);
      if (!pt || pt.y < 0.02 || pt.y > 0.9 || pt.slopeTan >= 0.65) continue;
      if (isRoadOrBuilding(pt.x, pt.z)) continue;
      if (!isFarFromSpots(pt.x, pt.z, 3.8)) continue;
      dummy.position.set(pt.x, pt.y - 0.06, pt.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sXZ = 0.85 + rand() * 0.7;
      const sY = 0.75 + rand() * 0.85;
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();
      reedMesh.setMatrixAt(reedPlaced, dummy.matrix);
      tmpColor.set(reedPalette[Math.floor(rand() * reedPalette.length)]);
      reedMesh.setColorAt(reedPlaced, tmpColor);
      reedPlaced++;
    }
    reedMesh.count = reedPlaced;
    reedMesh.instanceMatrix.needsUpdate = true;
    if (reedMesh.instanceColor) reedMesh.instanceColor.needsUpdate = true;
    group.add(reedMesh);

    // 2c) Biome-Tailored Instanced Forest (3 draw calls total: shared trunks + 3-tier pines + broadleaf oaks)
    const biomeCfg: Record<
      LakeId,
      { pineRatio: number; maxY: number; maxSlope: number; pines: string[]; broadleaf: string[] }
    > = {
      algeti_reservoir: {
        pineRatio: 0.78,
        maxY: 95,
        maxSlope: 1.28,
        pines: ['#314d2e', '#3b5c34', '#2a4229', '#45683d'],
        broadleaf: ['#5d7a3c', '#6c8742', '#7a8a46', '#4d6b34'],
      },
      turtle_lake: {
        pineRatio: 0.45,
        maxY: 68,
        maxSlope: 1.28,
        pines: ['#345232', '#3f6138', '#2c472b', '#4d7042'],
        broadleaf: ['#60803c', '#749043', '#8ca04e', '#507234'],
      },
      lisi_lake: {
        pineRatio: 0.52,
        maxY: 42,
        maxSlope: 1.18,
        pines: ['#385432', '#446338', '#2e472b', '#4e6c3f'],
        broadleaf: ['#6b8842', '#7d964b', '#8e9f52', '#567536'],
      },
      bazaleti_lake: {
        pineRatio: 0.38,
        maxY: 42,
        maxSlope: 1.18,
        pines: ['#375434', '#436339', '#2f492d', '#4f7141'],
        broadleaf: ['#5e823b', '#709142', '#879d4b', '#4d7033'],
      },
      tbilisi_sea: {
        pineRatio: 0.62,
        maxY: 55,
        maxSlope: 1.18,
        pines: ['#3d5434', '#4a613b', '#33482d', '#546b42'],
        broadleaf: ['#75864c', '#859154', '#687946', '#949c5a'],
      },
    };
    const biome = biomeCfg[this.lakeId];

    // Shared 5-sided tapered trunk (10 tris, unit height 1m scaled per tree)
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.22, 1.0, 5, 1);
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshLambertMaterial({
      color: '#b89a7a',
      map: this.envTextures?.bark.diffuse ?? null,
    });

    // 3-tier sculpted pine canopy (normalized so base starts at y=0, total height ~1m)
    const pineTiers: THREE.BufferGeometry[] = [];
    const tierDefs = [
      { r: 0.42, h: 0.46, y: 0.22, rot: 0.0 },
      { r: 0.33, h: 0.44, y: 0.48, rot: 0.52 },
      { r: 0.22, h: 0.40, y: 0.74, rot: 1.05 },
    ];
    for (const td of tierDefs) {
      const cone = new THREE.ConeGeometry(td.r, td.h, 6, 1);
      cone.rotateY(td.rot);
      cone.translate(0, td.y, 0);
      const cp = cone.attributes.position;
      const cc = new Float32Array(cp.count * 3);
      for (let i = 0; i < cp.count; i++) {
        const py = cp.getY(i);
        const rad = Math.hypot(cp.getX(i), cp.getZ(i));
        const h01 = Math.max(0, Math.min(1, py / 1.0));
        const ao = Math.max(0.45, Math.min(1.08, 0.46 + 0.42 * h01 + 0.20 * Math.min(1, rad / Math.max(0.05, td.r))));
        cc[i * 3] = ao;
        cc[i * 3 + 1] = ao;
        cc[i * 3 + 2] = ao;
      }
      cone.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      pineTiers.push(cone);
    }
    const pineCanopyGeo = this.mergeBufferGeos(pineTiers, true, true);
    const pineCanopyMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      vertexColors: true,
      map: this.envTextures?.foliage.diffuse ?? null,
    });

    // 4-lobe organic broadleaf crown (normalized around unit height ~1m)
    const broadLobes: THREE.BufferGeometry[] = [];
    const broadSpecs = [
      { x: 0, y: 0.44, z: 0, sx: 0.42, sy: 0.34, sz: 0.40 },
      { x: 0.24, y: 0.38, z: 0.14, sx: 0.29, sy: 0.26, sz: 0.28 },
      { x: -0.23, y: 0.40, z: -0.14, sx: 0.30, sy: 0.25, sz: 0.29 },
      { x: 0.04, y: 0.62, z: -0.05, sx: 0.28, sy: 0.24, sz: 0.27 },
    ];
    for (const bs of broadSpecs) {
      const lobe = new THREE.IcosahedronGeometry(1, 0);
      lobe.scale(bs.sx, bs.sy, bs.sz);
      lobe.translate(bs.x, bs.y, bs.z);
      const bp = lobe.attributes.position;
      const bc = new Float32Array(bp.count * 3);
      for (let i = 0; i < bp.count; i++) {
        const py = bp.getY(i);
        const h01 = Math.max(0, Math.min(1, (py - 0.08) / 0.78));
        const ao = Math.max(0.46, Math.min(1.06, 0.48 + 0.56 * h01));
        bc[i * 3] = ao;
        bc[i * 3 + 1] = ao;
        bc[i * 3 + 2] = ao;
      }
      lobe.setAttribute('color', new THREE.BufferAttribute(bc, 3));
      broadLobes.push(lobe);
    }
    const broadCanopyGeo = this.mergeBufferGeos(broadLobes, true, true);
    const broadCanopyMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      vertexColors: true,
      map: this.envTextures?.foliage.diffuse ?? null,
    });

    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTotalTarget);
    const pineMesh = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, treeTotalTarget);
    const broadMesh = new THREE.InstancedMesh(broadCanopyGeo, broadCanopyMat, treeTotalTarget);
    for (const m of [trunkMesh, pineMesh, broadMesh]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.matrixAutoUpdate = false;
    }

    const hasTerrainBounds =
      Number.isFinite(this.terrainGrid.minX) &&
      Number.isFinite(this.terrainGrid.maxX) &&
      this.terrainGrid.maxX > this.terrainGrid.minX;
    const nearTreeQuota = Math.floor(treeTotalTarget * 0.38);
    let trunkPlaced = 0;
    let pinePlaced = 0;
    let broadPlaced = 0;
    const placedTreeXZ: Array<[number, number]> = [];
    const maxAttempts = treeTotalTarget * 10;

    for (let a = 0; a < maxAttempts && trunkPlaced < treeTotalTarget; a++) {
      const useNear = trunkPlaced < nearTreeQuota || !hasTerrainBounds;
      let pt: { x: number; z: number; y: number; slopeTan: number } | null = null;
      if (useNear) {
        pt = pickShorePoint(4.5, 36.0, false);
      } else {
        const tx = this.terrainGrid.minX + rand() * (this.terrainGrid.maxX - this.terrainGrid.minX);
        const tz = this.terrainGrid.minZ + rand() * (this.terrainGrid.maxZ - this.terrainGrid.minZ);
        if (this.getPierDeckHeight(tx, tz) !== null) continue;
        const hit = this.terrainGrid.raycastDown(tx, tz);
        if (hit) pt = { x: tx, z: tz, y: hit.y, slopeTan: hit.slopeTan };
      }
      if (!pt || pt.y < 0.45 || pt.y > biome.maxY) continue;
      const isPine = rand() < biome.pineRatio;
      const maxSlp = isPine ? biome.maxSlope : 1.18;
      if (pt.slopeTan >= maxSlp) continue;
      if (groveNoise(pt.x, pt.z) < 0.34) continue;
      if (isRoadOrBuilding(pt.x, pt.z)) continue;
      if (!isFarFromSpots(pt.x, pt.z, 7.5)) continue;

      // Light spacing guard against stacking two trees right on top of each other
      let tooClose = false;
      const minSpacing = useNear ? 3.4 : 4.2;
      const startCheck = Math.max(0, placedTreeXZ.length - 80);
      for (let k = startCheck; k < placedTreeXZ.length; k++) {
        if (Math.hypot(pt.x - placedTreeXZ[k][0], pt.z - placedTreeXZ[k][1]) < minSpacing) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      placedTreeXZ.push([pt.x, pt.z]);

      const yaw = rand() * Math.PI * 2;
      const leanX = (rand() - 0.5) * 0.10;
      const leanZ = (rand() - 0.5) * 0.10;
      const baseY = pt.y - 0.35;

      if (isPine) {
        const h = 5.5 + rand() * 7.5;
        const rScale = h * (0.72 + rand() * 0.34);
        const trunkH = h * 0.48;
        const trunkR = 0.72 + (h / 13) * 0.65;
        dummy.position.set(pt.x, baseY, pt.z);
        dummy.rotation.set(leanX, yaw, leanZ);
        dummy.scale.set(trunkR, trunkH, trunkR);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(trunkPlaced, dummy.matrix);
        trunkPlaced++;

        dummy.position.set(pt.x, baseY + h * 0.24, pt.z);
        dummy.rotation.set(leanX, yaw, leanZ);
        dummy.scale.set(rScale, h * 0.86, rScale);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(pinePlaced, dummy.matrix);
        tmpColor.set(biome.pines[Math.floor(rand() * biome.pines.length)]);
        pineMesh.setColorAt(pinePlaced, tmpColor);
        pinePlaced++;
      } else {
        const h = 4.5 + rand() * 6.0;
        const rScale = h * (0.86 + rand() * 0.36);
        const trunkH = h * 0.54;
        const trunkR = 0.82 + (h / 10.5) * 0.72;
        dummy.position.set(pt.x, baseY, pt.z);
        dummy.rotation.set(leanX, yaw, leanZ);
        dummy.scale.set(trunkR, trunkH, trunkR);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(trunkPlaced, dummy.matrix);
        trunkPlaced++;

        dummy.position.set(pt.x, baseY + h * 0.30, pt.z);
        dummy.rotation.set(leanX * 0.5, yaw, leanZ * 0.5);
        dummy.scale.set(rScale, h * 0.78, rScale);
        dummy.updateMatrix();
        broadMesh.setMatrixAt(broadPlaced, dummy.matrix);
        tmpColor.set(biome.broadleaf[Math.floor(rand() * biome.broadleaf.length)]);
        broadMesh.setColorAt(broadPlaced, tmpColor);
        broadPlaced++;
      }
    }

    trunkMesh.count = trunkPlaced;
    trunkMesh.instanceMatrix.needsUpdate = true;
    group.add(trunkMesh);

    pineMesh.count = pinePlaced;
    pineMesh.instanceMatrix.needsUpdate = true;
    if (pineMesh.instanceColor) pineMesh.instanceColor.needsUpdate = true;
    group.add(pineMesh);

    broadMesh.count = broadPlaced;
    broadMesh.instanceMatrix.needsUpdate = true;
    if (broadMesh.instanceColor) broadMesh.instanceColor.needsUpdate = true;
    group.add(broadMesh);

    // 3) Shoreline Rocks & Boulders (textured 20-tri icosahedron, embedded 30% into terrain)
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.envTextures?.rock.diffuse ?? null,
      normalMap: useDetailNorms ? this.envTextures?.rock.normal ?? null : null,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughness: 0.84,
      metalness: 0.04,
      flatShading: false,
    });
    applyStylizedWorldAO(rockMat, 0.72);
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockTarget);
    rockMesh.layers.enable(1);
    rockMesh.castShadow = false;
    rockMesh.receiveShadow = false;
    rockMesh.matrixAutoUpdate = false;
    const wetRockPalette = ['#a8b2b6', '#b6bfc2', '#9ea9ae', '#bcc2bc'];
    const dryRockPalette = ['#d0cec6', '#dcd8ce', '#c6c8be', '#e0d9cc', '#c4ccb8'];
    const submergedRockPalette = ['#4e6258', '#5c6c60', '#4a5a56', '#626d5c', '#546466'];
    const submergedRockQuota = Math.floor(rockTarget * 0.4);
    let rockPlaced = 0;
    for (let a = 0; a < rockTarget * 6 && rockPlaced < rockTarget; a++) {
      const wantSubmerged = rockPlaced < submergedRockQuota;
      const pt = wantSubmerged
        ? pickShorePoint(-12.0, -0.35, true)
        : pickShorePoint(-0.4, 6.5, true);
      if (!pt || pt.slopeTan >= 1.15) continue;
      if (wantSubmerged) {
        if (pt.y < -2.4 || pt.y > -0.08) continue;
      } else {
        if (pt.y < -0.25 || pt.y > 3.4) continue;
        if (!isFarFromSpots(pt.x, pt.z, 2.2)) continue;
      }
      const rBase = wantSubmerged
        ? 0.20 + Math.pow(rand(), 1.6) * 0.62
        : 0.14 + Math.pow(rand(), 1.9) * 0.56;
      const sx = rBase * (0.85 + rand() * 0.65);
      const sy = rBase * (0.42 + rand() * 0.40);
      const sz = rBase * (0.85 + rand() * 0.65);
      dummy.position.set(pt.x, pt.y + sy * 0.40 - sy * 0.32, pt.z);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(rockPlaced, dummy.matrix);
      const pal = wantSubmerged
        ? submergedRockPalette
        : pt.y < 0.25
        ? wetRockPalette
        : dryRockPalette;
      tmpColor.set(pal[Math.floor(rand() * pal.length)]);
      rockMesh.setColorAt(rockPlaced, tmpColor);
      rockPlaced++;
    }
    rockMesh.count = rockPlaced;
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    group.add(rockMesh);

    // 4) Coastal Pebbles & Gravel Clusters (3 merged flattened pebbles = 3x density per draw call)
    const pebGeos: THREE.BufferGeometry[] = [];
    const pebOffsets = [
      { x: 0, z: 0, sx: 1.0, sy: 0.42, sz: 0.85 },
      { x: 0.22, z: 0.12, sx: 0.78, sy: 0.38, sz: 0.68 },
      { x: -0.18, z: 0.16, sx: 0.68, sy: 0.35, sz: 0.80 },
    ];
    for (const po of pebOffsets) {
      const pg = new THREE.IcosahedronGeometry(0.11, 0);
      pg.scale(po.sx, po.sy, po.sz);
      pg.translate(po.x, 0.02, po.z);
      pebGeos.push(pg);
    }
    const pebbleGeo = this.mergeBufferGeos(pebGeos, false, true);
    {
      const pPos = pebbleGeo.attributes.position;
      const pCols = new Float32Array(pPos.count * 3);
      for (let i = 0; i < pPos.count; i++) {
        const vy = pPos.getY(i);
        const h01 = Math.max(0, Math.min(1, (vy + 0.02) / 0.08));
        const ao = Math.max(0.52, Math.min(1.04, 0.54 + 0.48 * h01));
        pCols[i * 3] = ao;
        pCols[i * 3 + 1] = ao;
        pCols[i * 3 + 2] = ao;
      }
      pebbleGeo.setAttribute('color', new THREE.BufferAttribute(pCols, 3));
    }
    const pebbleMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      map: this.envTextures?.gravel.diffuse ?? null,
      normalMap: useDetailNorms ? this.envTextures?.gravel.normal ?? null : null,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughness: 0.80,
      metalness: 0.03,
      flatShading: false,
    });
    const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleTarget);
    pebbleMesh.castShadow = false;
    pebbleMesh.receiveShadow = false;
    pebbleMesh.matrixAutoUpdate = false;
    const wetPebPalette = ['#a8b0b4', '#b4b8b8', '#a0a8ae', '#beb6ac'];
    const dryPebPalette = ['#d6d2c8', '#e0dad0', '#ccc8be', '#e4dcd0'];
    let pebPlaced = 0;
    for (let a = 0; a < pebbleTarget * 6 && pebPlaced < pebbleTarget; a++) {
      const pt = pickShorePoint(-5.5, 3.0, true);
      if (!pt || pt.y < -1.45 || pt.y > 1.45) continue;
      dummy.position.set(pt.x, pt.y + 0.01, pt.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.70 + rand() * 1.15;
      dummy.scale.set(s, 0.7 + rand() * 0.6, s);
      dummy.updateMatrix();
      pebbleMesh.setMatrixAt(pebPlaced, dummy.matrix);
      const pal = pt.y < 0.16 ? wetPebPalette : dryPebPalette;
      tmpColor.set(pal[Math.floor(rand() * pal.length)]);
      pebbleMesh.setColorAt(pebPlaced, tmpColor);
      pebPlaced++;
    }
    pebbleMesh.count = pebPlaced;
    pebbleMesh.instanceMatrix.needsUpdate = true;
    if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
    group.add(pebbleMesh);

    // 5) Swaying Underwater Foliage / Pondweed Clumps (1 instanced draw call, 100% GPU sway)
    const weedBlades: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI * 2) / 4 + 0.28;
      const bw = 0.075;
      const bh = 0.44 + (b % 2) * 0.18;
      const cx = Math.cos(ang) * bw;
      const cz = Math.sin(ang) * bw;
      const ox = Math.cos(ang) * 0.05;
      const oz = Math.sin(ang) * 0.05;
      const leanX = Math.cos(ang) * 0.14;
      const leanZ = Math.sin(ang) * 0.14;
      const frond = new THREE.BufferGeometry();
      const verts = new Float32Array([
        ox - cx, 0, oz - cz,
        ox + cx, 0, oz + cz,
        ox + leanX * 0.45 + cx * 0.75, bh * 0.52, oz + leanZ * 0.45 + cz * 0.75,
        ox - cx, 0, oz - cz,
        ox + leanX * 0.45 + cx * 0.75, bh * 0.52, oz + leanZ * 0.45 + cz * 0.75,
        ox + leanX * 0.45 - cx * 0.75, bh * 0.52, oz + leanZ * 0.45 - cz * 0.75,
        ox + leanX * 0.45 - cx * 0.75, bh * 0.52, oz + leanZ * 0.45 - cz * 0.75,
        ox + leanX * 0.45 + cx * 0.75, bh * 0.52, oz + leanZ * 0.45 + cz * 0.75,
        ox + leanX, bh, oz + leanZ,
      ]);
      const cols = new Float32Array([
        0.14, 0.25, 0.13,
        0.14, 0.25, 0.13,
        0.24, 0.42, 0.20,
        0.14, 0.25, 0.13,
        0.24, 0.42, 0.20,
        0.24, 0.42, 0.20,
        0.24, 0.42, 0.20,
        0.24, 0.42, 0.20,
        0.38, 0.58, 0.30,
      ]);
      frond.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      frond.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      frond.computeVertexNormals();
      weedBlades.push(frond);
    }
    const weedGeo = this.mergeBufferGeos(weedBlades, true);
    const weedMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    weedMat.customProgramCacheKey = () => 'tevzavi_uw_weed_v1';
    weedMat.onBeforeCompile = (shader) => {
      shader.uniforms.uUwTime = this.underwaterTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uUwTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vec4 uwWeedWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  uwWeedWp = instanceMatrix * uwWeedWp;
#endif
uwWeedWp = modelMatrix * uwWeedWp;
float uwH = clamp(transformed.y / 0.62, 0.0, 1.0);
float uwPhase = uwWeedWp.x * 0.65 + uwWeedWp.z * 0.55;
float uwSway = sin(uUwTime * 1.45 + uwPhase) * 0.14 * pow(uwH, 1.5);
transformed.x += uwSway;
transformed.z += cos(uUwTime * 1.15 + uwPhase * 1.2) * 0.08 * pow(uwH, 1.5);
if (uwWeedWp.y > -0.06) {
  transformed.y -= (uwWeedWp.y + 0.06);
}`
        );
    };
    const weedMesh = new THREE.InstancedMesh(weedGeo, weedMat, weedTarget);
    weedMesh.castShadow = false;
    weedMesh.receiveShadow = false;
    weedMesh.matrixAutoUpdate = false;
    const weedPalette = ['#7fa870', '#6d9a66', '#92b476', '#5f8f62', '#8aa268'];
    let weedPlaced = 0;
    for (let a = 0; a < weedTarget * 7 && weedPlaced < weedTarget; a++) {
      const pt = pickShorePoint(-14.0, -0.65, true);
      if (!pt || pt.y < -2.6 || pt.y > -0.22 || pt.slopeTan >= 0.85) continue;
      const maxScaleY = Math.max(0.22, (-pt.y - 0.10) / 0.62);
      const sXZ = 0.75 + rand() * 0.95;
      const sY = Math.min(maxScaleY, 0.55 + rand() * 1.05);
      dummy.position.set(pt.x, pt.y - 0.04, pt.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();
      weedMesh.setMatrixAt(weedPlaced, dummy.matrix);
      tmpColor.set(weedPalette[Math.floor(rand() * weedPalette.length)]);
      weedMesh.setColorAt(weedPlaced, tmpColor);
      weedPlaced++;
    }
    weedMesh.count = weedPlaced;
    weedMesh.instanceMatrix.needsUpdate = true;
    if (weedMesh.instanceColor) weedMesh.instanceColor.needsUpdate = true;
    group.add(weedMesh);

    // 6) 2D Flat Swimming Ambient Fish (1 instanced draw call, 100% GPU orbit & tail wiggle)
    const fPos = new Float32Array([
      // Left front cheek
       0.000, 0, -0.500,  -0.125, 0, -0.180,   0.000, 0, -0.050,
      // Right front cheek
       0.000, 0, -0.500,   0.000, 0, -0.050,   0.125, 0, -0.180,
      // Left mid body
      -0.125, 0, -0.180,  -0.105, 0,  0.080,   0.000, 0, -0.050,
      // Right mid body
       0.125, 0, -0.180,   0.000, 0, -0.050,   0.105, 0,  0.080,
      // Left rear taper
       0.000, 0, -0.050,  -0.105, 0,  0.080,   0.000, 0,  0.300,
      // Right rear taper
       0.000, 0, -0.050,   0.000, 0,  0.300,   0.105, 0,  0.080,
      // Left tail fork
       0.000, 0,  0.300,  -0.120, 0,  0.500,   0.000, 0,  0.400,
      // Right tail fork
       0.000, 0,  0.300,   0.000, 0,  0.400,   0.120, 0,  0.500,
    ]);
    const fDark = [0.42, 0.48, 0.46];
    const fMid = [0.76, 0.80, 0.76];
    const fCore = [0.92, 0.94, 0.90];
    const fTail = [0.36, 0.40, 0.38];
    const fCols = new Float32Array([
      ...fDark, ...fMid, ...fCore,
      ...fDark, ...fCore, ...fMid,
      ...fMid, ...fMid, ...fCore,
      ...fMid, ...fCore, ...fMid,
      ...fCore, ...fMid, ...fDark,
      ...fCore, ...fDark, ...fMid,
      ...fDark, ...fTail, ...fTail,
      ...fDark, ...fTail, ...fTail,
    ]);
    const uwFishGeo = new THREE.BufferGeometry();
    uwFishGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    uwFishGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));

    const orbitArr = new Float32Array(fishTarget * 4);
    const phaseArr = new Float32Array(fishTarget * 4);
    const tintArr = new Float32Array(fishTarget * 3);
    const fishPalette: Array<[number, number, number]> = [
      [0.42, 0.56, 0.38], // dark perch olive
      [0.72, 0.76, 0.78], // silvery roach / chub
      [0.70, 0.56, 0.36], // bronze carp
      [0.34, 0.38, 0.36], // shadowy predator
    ];

    let fishPlaced = 0;
    for (let a = 0; a < fishTarget * 8 && fishPlaced < fishTarget; a++) {
      const pt = pickShorePoint(-15.0, -1.4, true);
      if (!pt || pt.y > -0.45 || pt.y < -3.8) continue;

      const baseRx = 0.9 + rand() * 1.7;
      const baseRz = 0.7 + rand() * 1.5;
      let minBedY = pt.y;
      let clearWater = true;
      const probes = [
        [pt.x + baseRx, pt.z],
        [pt.x - baseRx, pt.z],
        [pt.x, pt.z + baseRz],
        [pt.x, pt.z - baseRz],
      ];
      for (let k = 0; k < 4; k++) {
        const hit = this.terrainGrid.raycastDown(probes[k][0], probes[k][1]);
        if (!hit || hit.y > -0.30) {
          clearWater = false;
          break;
        }
        if (hit.y > minBedY) minBedY = hit.y;
      }
      if (!clearWater) continue;

      const schoolSize = rand() < 0.65 ? Math.min(fishTarget - fishPlaced, 2 + Math.floor(rand() * 3)) : 1;
      const pal = fishPalette[Math.floor(rand() * fishPalette.length)];
      const baseDir = rand() < 0.5 ? 1 : -1;
      const baseSpeed = baseDir * (0.28 + rand() * 0.28);
      const baseAngle = rand() * Math.PI * 2;

      for (let m = 0; m < schoolSize && fishPlaced < fishTarget; m++) {
        const cx = pt.x + (m === 0 ? 0 : (rand() - 0.5) * 0.9);
        const cz = pt.z + (m === 0 ? 0 : (rand() - 0.5) * 0.9);
        const rx = Math.max(0.75, baseRx + (m === 0 ? 0 : (rand() - 0.5) * 0.55));
        const rz = Math.max(0.60, baseRz + (m === 0 ? 0 : (rand() - 0.5) * 0.45));
        const spd = baseSpeed * (0.90 + rand() * 0.22);
        const startAng = baseAngle + m * 0.45 + (rand() - 0.5) * 0.25;
        const fScale = 0.24 + rand() * 0.28;

        // Validate full 12-point figure-8 orbit + center against rendered lakebed (with GPU undulation)
        let maxOrbFloorY = this.getVisualFloorY(cx, cz);
        if (maxOrbFloorY === null || maxOrbFloorY > -0.36) continue;
        let orbitClear = true;
        for (let k = 0; k < 12; k++) {
          const ang = (k * Math.PI * 2) / 12;
          const ox = cx + Math.cos(ang) * rx;
          const oz = cz + Math.sin(ang) * rz + Math.sin(ang * 2) * rz * 0.16;
          const fy = this.getVisualFloorY(ox, oz);
          if (fy === null || fy > -0.36) {
            orbitClear = false;
            break;
          }
          if (fy > maxOrbFloorY) maxOrbFloorY = fy;
        }
        if (!orbitClear) continue;
        const safeMinY = maxOrbFloorY + 0.24;
        if (safeMinY > -0.14) continue;
        const depthY = safeMinY + (-0.14 - safeMinY) * (0.25 + rand() * 0.65);

        orbitArr[fishPlaced * 4] = cx;
        orbitArr[fishPlaced * 4 + 1] = Math.min(-0.14, depthY);
        orbitArr[fishPlaced * 4 + 2] = cz;
        orbitArr[fishPlaced * 4 + 3] = rx;

        phaseArr[fishPlaced * 4] = rz;
        phaseArr[fishPlaced * 4 + 1] = spd;
        phaseArr[fishPlaced * 4 + 2] = startAng;
        phaseArr[fishPlaced * 4 + 3] = fScale;

        const shade = 0.85 + rand() * 0.30;
        tintArr[fishPlaced * 3] = Math.min(1, pal[0] * shade);
        tintArr[fishPlaced * 3 + 1] = Math.min(1, pal[1] * shade);
        tintArr[fishPlaced * 3 + 2] = Math.min(1, pal[2] * shade);
        fishPlaced++;
      }
    }

    uwFishGeo.setAttribute('aFishOrbit', new THREE.InstancedBufferAttribute(orbitArr, 4));
    uwFishGeo.setAttribute('aFishPhase', new THREE.InstancedBufferAttribute(phaseArr, 4));
    uwFishGeo.setAttribute('aFishTint', new THREE.InstancedBufferAttribute(tintArr, 3));

    const uwFishMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.underwaterTimeUniform,
        uFishTint: this.underwaterFishTintUniform,
        uWaterDeepColor: this.underwaterFogColorUniform,
      },
      vertexShader: `
        uniform float uTime;
        attribute vec3 color;
        attribute vec4 aFishOrbit;
        attribute vec4 aFishPhase;
        attribute vec3 aFishTint;
        varying vec3 vColor;
        varying float vDepth;
        varying float vCamDist;

        void main() {
          float ang = aFishPhase.z + uTime * aFishPhase.y;
          float rx = aFishOrbit.w;
          float rz = aFishPhase.x;
          float w8 = 0.16;

          // Smooth elliptical + gentle figure-8 patrol path
          float ox = aFishOrbit.x + cos(ang) * rx;
          float oz = aFishOrbit.z + sin(ang) * rz + sin(ang * 2.0) * rz * w8;

          // Exact analytical velocity tangent so nose faces travel direction
          float vx = -sin(ang) * rx * aFishPhase.y;
          float vz = (cos(ang) + 2.0 * cos(ang * 2.0) * w8) * rz * aFishPhase.y;
          float spd = max(length(vec2(vx, vz)), 0.001);
          vec2 fwd = vec2(vx, vz) / spd;
          vec2 right = vec2(-fwd.y, fwd.x);

          // S-wave lateral tail wiggle increasing from shoulder to tail fork
          float tailFlex = smoothstep(-0.25, 0.50, position.z);
          float tailFreq = 4.8 + abs(aFishPhase.y) * 9.0;
          float localX = position.x + sin(uTime * tailFreq + aFishPhase.z * 3.1 - position.z * 5.2) * tailFlex * 0.13;
          float s = aFishPhase.w;
          float lx = localX * s;
          float lz = -position.z * s; // nose is local -Z, align with +fwd

          vec2 worldXZ = vec2(ox, oz) + right * lx + fwd * lz;
          vec3 wp = vec3(worldXZ.x, aFishOrbit.y, worldXZ.y);
          vColor = color * aFishTint;
          vDepth = max(0.0, -wp.y);
          vCamDist = length(cameraPosition - wp);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uFishTint;
        uniform vec3 uWaterDeepColor;
        varying vec3 vColor;
        varying float vDepth;
        varying float vCamDist;

        void main() {
          vec3 col = vColor * uFishTint;
          float depthFade = smoothstep(0.15, 2.2, vDepth);
          float distFade = smoothstep(14.0, 48.0, vCamDist);
          col = mix(col, uWaterDeepColor, clamp(max(depthFade * 0.62, distFade * 0.72), 0.0, 0.85));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      toneMapped: true,
    });

    const uwFishMesh = new THREE.InstancedMesh(uwFishGeo, uwFishMat, fishPlaced);
    const identityMat = new THREE.Matrix4();
    for (let i = 0; i < fishPlaced; i++) {
      uwFishMesh.setMatrixAt(i, identityMat);
    }
    uwFishMesh.count = fishPlaced;
    uwFishMesh.instanceMatrix.needsUpdate = true;
    uwFishMesh.frustumCulled = false;
    uwFishMesh.castShadow = false;
    uwFishMesh.receiveShadow = false;
    uwFishMesh.matrixAutoUpdate = false;
    group.add(uwFishMesh);

    this.shoreGrassMesh = grassMesh;
    this.shoreReedClumpMesh = reedMesh;
    this.shorePebbleMesh = pebbleMesh;
    this.underwaterWeedMesh = weedMesh;
    this.underwaterFishMesh = uwFishMesh;
    this.shorelineDetailGroup = group;
    this.scene.add(group);
    this.sceneDepthDirty = true;
  }

  /**
   * Builds exact 2D intersection segments where the terrain geometry crosses the y = 0 water plane,
   * plus O(1) XZ spatial triangle grids for vertical rays & analytical slope checks.
   */
  private rebuildWaterBorderIndex(): void {
    this.terrainGrid.buildFromMeshes(this.terrainOnlyMeshes);
    this.pierGrid.buildFromMeshes(this.pierMeshes);
    this.roadExcludeGrid.buildFromMeshes(this.roadExcludeMeshes);

    const segCoords: number[] = [];
    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const edges: Array<[THREE.Vector3, THREE.Vector3]> = [
      [v0, v1],
      [v1, v2],
      [v2, v0],
    ];
    const pts: Array<[number, number]> = [];

    for (const mesh of this.terrainOnlyMeshes) {
      const pos = mesh.geometry.attributes.position;
      if (!pos) continue;
      const idx = mesh.geometry.index;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
      for (let i = 0; i < triCount; i++) {
        const a = idx ? idx.getX(i * 3) : i * 3;
        const b = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
        const c = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
        v0.fromBufferAttribute(pos, a).applyMatrix4(mesh.matrixWorld);
        v1.fromBufferAttribute(pos, b).applyMatrix4(mesh.matrixWorld);
        v2.fromBufferAttribute(pos, c).applyMatrix4(mesh.matrixWorld);
        const mn = Math.min(v0.y, v1.y, v2.y);
        const mx = Math.max(v0.y, v1.y, v2.y);
        if (mn >= 0 || mx <= 0) continue;

        pts.length = 0;
        for (let e = 0; e < 3; e++) {
          const pA = edges[e][0];
          const pB = edges[e][1];
          if ((pA.y < 0 && pB.y >= 0) || (pB.y < 0 && pA.y >= 0)) {
            const denom = pB.y - pA.y;
            if (Math.abs(denom) < 1e-8) continue;
            const t = -pA.y / denom;
            pts.push([pA.x + (pB.x - pA.x) * t, pA.z + (pB.z - pA.z) * t]);
          }
        }
        if (pts.length >= 2) {
          const dx = pts[1][0] - pts[0][0];
          const dz = pts[1][1] - pts[0][1];
          if (dx * dx + dz * dz > 1e-6) {
            segCoords.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
          }
        }
      }
    }

    this.waterBorderSegments = new Float32Array(segCoords);
    this.waterBorderGrid.clear();
    const cs = this.waterBorderCellSize;
    for (let off = 0; off < this.waterBorderSegments.length; off += 4) {
      const x1 = this.waterBorderSegments[off];
      const z1 = this.waterBorderSegments[off + 1];
      const x2 = this.waterBorderSegments[off + 2];
      const z2 = this.waterBorderSegments[off + 3];
      const minCx = Math.floor(Math.min(x1, x2) / cs);
      const maxCx = Math.floor(Math.max(x1, x2) / cs);
      const minCz = Math.floor(Math.min(z1, z2) / cs);
      const maxCz = Math.floor(Math.max(z1, z2) / cs);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = xzCellKey(cx, cz);
          let bucket = this.waterBorderGrid.get(key);
          if (!bucket) {
            bucket = [];
            this.waterBorderGrid.set(key, bucket);
          }
          bucket.push(off);
        }
      }
    }
  }

  private getTerrainElevation(x: number, z: number): number | null {
    return this.terrainGrid.raycastDown(x, z)?.y ?? null;
  }

  private getPierDeckHeight(x: number, z: number): number | null {
    const maxPierY = this.lakeId === 'turtle_lake' ? 1.15 : 4.0;
    const hit = this.pierGrid.raycastDown(x, z, 0.05, maxPierY);
    if (!hit || hit.slopeTan > 0.85) return null;
    return hit.y;
  }

  private nearestWaterBorder(
    x: number,
    z: number
  ): { distM: number; tangentX: number; tangentZ: number } | null {
    const segs = this.waterBorderSegments;
    if (segs.length === 0) return null;
    const cs = this.waterBorderCellSize;
    const ccx = Math.floor(x / cs);
    const ccz = Math.floor(z / cs);

    let bestDistSq = Infinity;
    let bestTx = 1;
    let bestTz = 0;
    const checkSeg = (off: number) => {
      const x1 = segs[off];
      const z1 = segs[off + 1];
      const x2 = segs[off + 2];
      const z2 = segs[off + 3];
      const abx = x2 - x1;
      const abz = z2 - z1;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - x1) * abx + (z - z1) * abz) / lenSq)) : 0;
      const dx = x - (x1 + abx * t);
      const dz = z - (z1 + abz * t);
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        const len = Math.sqrt(lenSq) || 1;
        bestTx = abx / len;
        bestTz = abz / len;
      }
    };

    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const bucket = this.waterBorderGrid.get(xzCellKey(ccx + ox, ccz + oz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          checkSeg(bucket[i]);
        }
      }
    }

    if (!Number.isFinite(bestDistSq)) {
      for (let off = 0; off < segs.length; off += 4) {
        checkSeg(off);
      }
    }

    if (!Number.isFinite(bestDistSq)) return null;
    return { distM: Math.sqrt(bestDistSq), tangentX: bestTx, tangentZ: bestTz };
  }

  /** Fast O(1) vertical-ray & analytical-slope sample against the loaded lake geometry. */
  public sampleWaterBorder(x: number, z: number): WaterBorderSample | null {
    if (this.terrainGrid.isEmpty || this.waterBorderSegments.length === 0) return null;
    const terrainHit = this.terrainGrid.raycastDown(x, z);
    const pierY = this.getPierDeckHeight(x, z);
    const nearest = this.nearestWaterBorder(x, z);
    if (!nearest) return null;

    return {
      terrainY: terrainHit?.y ?? null,
      pierY,
      distToBorderM: nearest.distM,
      tangentX: nearest.tangentX,
      tangentZ: nearest.tangentZ,
      slopeTan: terrainHit && pierY === null ? terrainHit.slopeTan : 0,
    };
  }

  /** Vertical-ray check: true iff (x, z) is strictly inside open water with >= marginM clearance. */
  public isPointInWaterBorder(x: number, z: number, marginM = 0.25): boolean | null {
    if (this.terrainGrid.isEmpty || this.waterBorderSegments.length === 0) return null;
    const terrainY = this.getTerrainElevation(x, z);
    const pierY = this.getPierDeckHeight(x, z);
    if (terrainY === null || terrainY >= -0.04 || pierY !== null) return false;
    if (marginM > 0) {
      const nearest = this.nearestWaterBorder(x, z);
      return (nearest?.distM ?? 0) >= marginM;
    }
    return true;
  }

  /**
   * Intersects a cast ray with the exact 3D water-plane (y = 0) × terrain border segments
   * and verifies open water via vertical rays. Returns 0 when facing away from water.
   */
  public getMaxWaterDistanceAlongRay3D(
    originX: number,
    originZ: number,
    yaw: number,
    maxDistM = 200
  ): number | null {
    const segs = this.waterBorderSegments;
    if (this.terrainOnlyMeshes.length === 0 || segs.length === 0) return null;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);

    const rawCrossings: number[] = [];
    for (let off = 0; off < segs.length; off += 4) {
      const x1 = segs[off];
      const z1 = segs[off + 1];
      const sx = segs[off + 2] - x1;
      const sz = segs[off + 3] - z1;
      const denom = fx * sz - fz * sx;
      if (Math.abs(denom) < 1e-8) continue;
      const qpx = x1 - originX;
      const qpz = z1 - originZ;
      const t = (qpx * sz - qpz * sx) / denom;
      if (t <= 0.05 || t > maxDistM) continue;
      const u = (qpx * fz - qpz * fx) / denom;
      if (u >= -1e-4 && u <= 1 + 1e-4) {
        rawCrossings.push(t);
      }
    }
    rawCrossings.sort((a, b) => a - b);
    const crossings: number[] = [];
    for (let i = 0; i < rawCrossings.length; i++) {
      if (crossings.length === 0 || rawCrossings[i] - crossings[crossings.length - 1] > 0.15) {
        crossings.push(rawCrossings[i]);
      }
    }

    const isOpenWaterAt = (d: number) => {
      const wx = originX + fx * d;
      const wz = originZ + fz * d;
      const ty = this.getTerrainElevation(wx, wz);
      const py = this.getPierDeckHeight(wx, wz);
      return ty !== null && ty < -0.015 && py === null;
    };
    const isDryAt = (d: number) => {
      const ty = this.getTerrainElevation(originX + fx * d, originZ + fz * d);
      return ty === null || ty >= -0.015;
    };

    // Hybrid ray-march entry check: handles standing right at shallow waterline (-0.02m),
    // gentle sloped beaches, and standing anywhere on a pier deck looking out past it.
    let dEnter: number | null = null;
    for (let d = 1.0; d <= 26.0; d += 0.75) {
      if (isOpenWaterAt(d) && (isOpenWaterAt(d + 1.0) || isOpenWaterAt(d + 2.0))) {
        dEnter = d;
        break;
      }
    }
    if (dEnter === null) return 0;

    // Refine far-shore water exit using exact y=0 border crossings first
    let dExit = maxDistM;
    for (const c of crossings) {
      if (c > dEnter + 0.5 && isDryAt(c + 0.6) && isDryAt(c + 1.5)) {
        dExit = Math.max(0, c - 0.65);
        break;
      }
    }

    // Coarse verification march catches islands / mesh edges missing a y=0 crossing
    const verifyLimit = Math.min(dExit, maxDistM);
    for (let d = dEnter + 3.0; d <= verifyLimit; d += 4.0) {
      if (isDryAt(d) && isDryAt(d + 1.5)) {
        let refined = d;
        for (let back = d - 0.75; back >= dEnter + 0.5; back -= 0.75) {
          if (!isDryAt(back)) {
            refined = back;
            break;
          }
          refined = back;
        }
        dExit = Math.min(dExit, Math.max(0, refined - 0.25));
        break;
      }
    }

    return dExit - dEnter >= 2.0 ? dExit : 0;
  }

  public updateState(state: SceneVisualState): void {
    this.latestState = state;
  }

  /**
   * Builds a simple static (un-animated) 1.75 m fisherman model in one of 4 party color schemes.
   */
  private buildStaticFishermanMesh(colorSlot: PartyColorSlot): THREE.Group {
    const scheme = PARTY_COLOR_SCHEMES[colorSlot] ?? PARTY_COLOR_SCHEMES[0];
    const group = new THREE.Group();

    const jacketMat = new THREE.MeshStandardMaterial({
      color: scheme.jacketHex,
      roughness: 0.72,
      metalness: 0.06,
    });
    const waderMat = new THREE.MeshStandardMaterial({
      color: scheme.wadersHex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: scheme.capHex,
      roughness: 0.65,
      metalness: 0.05,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#e5b899',
      roughness: 0.65,
      metalness: 0.02,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.85,
    });
    const rodMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.6,
    });

    // Boots & legs
    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.24), bootMat);
      boot.position.set(side * 0.13, 0.06, -0.04);
      group.add(boot);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.76, 8), waderMat);
      leg.position.set(side * 0.13, 0.5, 0);
      group.add(leg);
    }

    // Torso / fishing jacket
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.56, 10), jacketMat);
    torso.scale.set(1.12, 1.0, 0.78);
    torso.position.set(0, 1.15, 0);
    group.add(torso);

    // Arms holding a simple static rod angled over the water (-Z)
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 7), jacketMat);
      arm.rotation.x = Math.PI * 0.38;
      arm.rotation.z = side * 0.18;
      arm.position.set(side * 0.24, 1.24, -0.18);
      group.add(arm);
    }

    // Simple static fishing rod held forward toward water
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.018, 2.25, 6), rodMat);
    rod.rotation.x = -Math.PI * 0.34;
    rod.position.set(0.12, 1.62, -1.05);
    group.add(rod);

    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 8), capMat);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.12, 1.22, -0.34);
    group.add(reel);

    // Head & brimmed cap
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skinMat);
    head.position.set(0, 1.59, 0);
    group.add(head);

    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat
    );
    capDome.position.set(0, 1.62, 0);
    group.add(capDome);

    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.02, 0.14), capMat);
    capBrim.position.set(0, 1.625, -0.14);
    group.add(capBrim);

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });

    return group;
  }

  private syncPartyMeshes(members: ScenePartyMemberVisual[]): void {
    const aliveIds = new Set<string>();
    for (const m of members) {
      aliveIds.add(m.playerId);
      let entry = this.partyMeshes.get(m.playerId);
      if (entry && entry.colorSlot !== m.colorSlot) {
        this.scene.remove(entry.group);
        this.disposeObject3D(entry.group);
        this.partyMeshes.delete(m.playerId);
        entry = undefined;
      }
      if (!entry) {
        const group = this.buildStaticFishermanMesh(m.colorSlot);
        const groundH = this.getGroundHeight(m.x, m.z);
        const groundY = groundH !== null ? Math.max(0.22, Math.min(3.5, groundH)) : 0.3;
        group.position.set(m.x, groundY, m.z);
        group.rotation.y = m.facingYaw;
        this.scene.add(group);
        entry = {
          group,
          colorSlot: m.colorSlot,
          x: m.x,
          z: m.z,
          facingYaw: m.facingYaw,
          name: m.name,
          groundY,
        };
        this.partyMeshes.set(m.playerId, entry);
      } else if (
        Math.abs(entry.x - m.x) > 0.05 ||
        Math.abs(entry.z - m.z) > 0.05 ||
        Math.abs(entry.facingYaw - m.facingYaw) > 0.01
      ) {
        const groundH = this.getGroundHeight(m.x, m.z);
        const groundY = groundH !== null ? Math.max(0.22, Math.min(3.5, groundH)) : 0.3;
        entry.x = m.x;
        entry.z = m.z;
        entry.facingYaw = m.facingYaw;
        entry.groundY = groundY;
        entry.group.position.set(m.x, groundY, m.z);
        entry.group.rotation.y = m.facingYaw;
      } else {
        entry.name = m.name;
      }

      const dist = Math.hypot(m.x - this.camera.position.x, m.z - this.camera.position.z);
      entry.group.visible = dist <= PARTY_FAR_HIDE_MESH_DIST_M;
    }

    for (const [id, entry] of this.partyMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        this.disposeObject3D(entry.group);
        this.partyMeshes.delete(id);
      }
    }
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          for (const mat of child.material) mat.dispose();
        } else {
          child.material?.dispose();
        }
      }
    });
  }

  public getProjectedPartyMarkers(): ProjectedPartyMarker[] {
    if (this.disposed || this.partyMeshes.size === 0) return [];
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const out: ProjectedPartyMarker[] = [];

    for (const [playerId, entry] of this.partyMeshes.entries()) {
      const dist = Math.hypot(entry.x - this.camera.position.x, entry.z - this.camera.position.z);
      this.projVec.set(entry.x, entry.groundY + 2.02, entry.z);
      this.projVec.project(this.camera);
      const inFront = this.projVec.z >= -1 && this.projVec.z <= 1;
      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      const visible =
        inFront && sx >= -24 && sx <= width + 24 && sy >= -24 && sy <= height + 24;
      out.push({
        playerId,
        name: entry.name,
        colorSlot: entry.colorSlot,
        screenX: sx,
        screenY: sy,
        distanceM: Math.round(dist),
        isFar: dist > PARTY_FAR_HIDE_MESH_DIST_M,
        visible,
      });
    }
    return out;
  }

  /** Snaps camera & rod back to dead-center after spot teleports or gyro recenter. */
  public recenterView(): void {
    this.smoothCamYaw = null;
    this.smoothCamPitchY = -0.18;
    this.lockedCamYaw = null;
    this.lockedCamPitchY = null;
    this.wasReeling = false;
    this.wasTargetLocked = false;
    this.camEaseBlend = 1.0;
    this.smoothRodPitchX = 0.22;
    this.smoothRodYawY = 0;
    this.smoothRodRollZ = 0;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.renderer.shadowMap.enabled = false;
    this.sunLight.castShadow = false;
  };

  private handleContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    this.setGraphicsQuality('low');
    this.handleResize();
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      // ignore transient GPU error; next animation frame will retry
    }
  };

  private computeCameraFov(width: number, height: number): number {
    return width / Math.max(1, height) < 0.85 ? 68 : 58;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.fov = this.computeCameraFov(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.planarReflDirty = true;
    this.sceneDepthDirty = true;
  };

  private static readonly BLANK_ACTION_FLEX: Record<RodActionId, number> = {
    slow: 1.38,
    moderate_slow: 1.18,
    moderate: 0.96,
    moderate_fast: 0.68,
    fast: 0.44,
    extra_fast: 0.26,
  };
  private static readonly BLANK_OMEGA_BASE: Record<RodActionId, number> = {
    slow: 16.5,
    moderate_slow: 19.5,
    moderate: 23.0,
    moderate_fast: 28.0,
    fast: 34.0,
    extra_fast: 40.0,
  };
  private static readonly BLANK_ZETA_BASE: Record<RodActionId, number> = {
    slow: 0.14,
    moderate_slow: 0.18,
    moderate: 0.23,
    moderate_fast: 0.32,
    fast: 0.44,
    extra_fast: 0.56,
  };
  private static readonly BLANK_OSC_POWER: Record<RodActionId, number> = {
    slow: 1.15,
    moderate_slow: 1.35,
    moderate: 1.55,
    moderate_fast: 1.9,
    fast: 2.3,
    extra_fast: 2.75,
  };

  private computeBlankPhysicsProfile(rod: RodSpec): {
    compliance: number;
    omega: number;
    zeta: number;
    oscPower: number;
    blankScale: number;
    guideScale: number;
  } {
    const testNorm = Math.max(
      0,
      Math.min(1, Math.log10(Math.max(1, rod.maxTestG)) / Math.log10(110))
    );
    const dimNorm = Math.max(
      0,
      Math.min(1, Math.log10(Math.max(1, rod.maxTestG)) / Math.log10(80))
    );
    const act: RodActionId = rod.action ?? 'moderate_fast';
    const actionFlex = LakeScene.BLANK_ACTION_FLEX[act] ?? 0.68;
    const testFlexMult = 1.45 - testNorm * 0.92;
    const compliance = actionFlex * testFlexMult;
    const omega = (LakeScene.BLANK_OMEGA_BASE[act] ?? 28.0) * (0.86 + testNorm * 0.38);
    const zeta = Math.min(0.74, (LakeScene.BLANK_ZETA_BASE[act] ?? 0.32) + testNorm * 0.14);
    const oscPower = LakeScene.BLANK_OSC_POWER[act] ?? 1.9;
    const blankScale = 0.44 + dimNorm * 0.56;
    const guideScale = 0.46 + dimNorm * 0.54;
    return { compliance, omega, zeta, oscPower, blankScale, guideScale };
  }

  private updateRodGeometry(
    lengthM: number,
    stiffness: number,
    tipAction: number,
    bendLoad: number,
    lateralLoad: number,
    shakeAmplitude: number,
    tipBiteDip: number,
    broken: boolean,
    pullDirLocal: THREE.Vector3 | null,
    rodTipHex: string,
    isBiting: boolean,
    elapsed: number,
    lureWobbleAmp = 0,
    lureWobbleFreqHz = 0,
    blankOscY = 0,
    blankOscX = 0,
    blankOscVelY = 0,
    oscPower = 1.9,
    blankScale = 1.0,
    guideScale = 1.0
  ): THREE.Vector3 {
    const visualLen = Math.max(1.3, Math.min(2.75, lengthM)) * 0.92;
    const segLen = visualLen / this.rodSegments;
    const blankFlex = (1.38 - stiffness * 0.58) * Math.min(1.85, bendLoad);

    const baseDir = this.scratchRodBaseDir.set(0, 0.04, -1).normalize();
    const targetDir = this.scratchRodTargetDir;
    if (pullDirLocal) {
      targetDir.copy(pullDirLocal);
      targetDir.y = Math.min(targetDir.y, -0.35);
      targetDir.normalize();
    } else {
      targetDir.set(lateralLoad * 0.55, -0.92, -0.35).normalize();
    }

    const tipAlign = Math.min(1.0, blankFlex * 0.92);
    const curvePower = 1.15 + tipAction * 1.45;
    const shakeDown =
      shakeAmplitude > 0.001
        ? (0.5 + 0.5 * Math.sin(elapsed * 38)) * shakeAmplitude * 0.22
        : 0;

    this.rodPoints[0].set(0, 0, 0);
    const segDir = this.scratchRodSegDir;
    for (let i = 1; i <= this.rodSegments; i++) {
      const t = i / this.rodSegments;
      const w = Math.min(1, Math.pow(t, curvePower) * tipAlign);
      segDir.lerpVectors(baseDir, targetDir, w);

      if (shakeDown > 0.001) {
        segDir.y -= Math.pow(t, 1.8) * shakeDown;
      }
      if (lureWobbleAmp > 0.001 && t > 0.52) {
        const tipW = Math.pow((t - 0.52) / 0.48, 1.5);
        const wAngle = elapsed * Math.PI * 2 * Math.max(2, lureWobbleFreqHz);
        segDir.x += Math.sin(wAngle) * tipW * lureWobbleAmp * 0.095;
        segDir.y -= Math.abs(Math.sin(wAngle)) * tipW * lureWobbleAmp * 0.055;
      }
      if (tipBiteDip > 0.001 && t > 0.62) {
        const tipT = (t - 0.62) / 0.38;
        segDir.y -= Math.pow(tipT, 1.5) * tipBiteDip * 0.45;
      }
      if (!broken) {
        if (Math.abs(blankOscY) > 0.0004 || Math.abs(blankOscX) > 0.0004) {
          const oscW = Math.pow(t, oscPower);
          segDir.y += oscW * blankOscY;
          segDir.x += oscW * blankOscX;
        }
        if (Math.abs(blankOscVelY) > 0.02) {
          const whipWave = Math.sin(t * Math.PI) * t;
          segDir.y -= whipWave * Math.max(-0.14, Math.min(0.14, blankOscVelY * 0.012));
        }
      }
      if (broken && t > 0.55) {
        segDir.set(0.25, -0.92, -0.22);
      }

      segDir.normalize();
      this.rodPoints[i]
        .copy(this.rodPoints[i - 1])
        .addScaledVector(segDir, segLen);
    }

    const curve =
      this.rodCurveScratch ?? (this.rodCurveScratch = new THREE.CatmullRomCurve3(this.rodPoints));
    curve.points = this.rodPoints;
    const tubularSegs = this.rodTubularSegs;
    const radialSegs = this.rodRadialSegs;
    const geo = this.rodBlankMesh.geometry;
    if (!this.rodPosArray || !this.rodNormArray || !this.rodColArray) {
      this.rodBlankMesh.geometry = this.createPreallocatedRodGeometry();
    }
    const posArr = this.rodPosArray!;
    const normArr = this.rodNormArray!;
    const colArr = this.rodColArray!;
    const ringVerts = radialSegs + 1;

    this._rodTipCol.set(rodTipHex);
    if (isBiting) {
      this._rodTipCol.lerp(this._rodWhite, 0.45);
    }

    for (let ring = 0; ring <= tubularSegs; ring++) {
      const t = ring / tubularSegs;
      curve.getPointAt(t, this._rodP);
      curve.getTangentAt(t, this._rodT).normalize();
      const upRef = Math.abs(this._rodT.dot(this._rodRef)) > 0.92 ? this._rodAltRef : this._rodRef;
      this._rodN.crossVectors(upRef, this._rodT).normalize();
      this._rodB.crossVectors(this._rodT, this._rodN).normalize();
      const radius = Math.max(0.0011, 0.0068 * blankScale * (1.15 * (1 - t) + 0.28 * t));

      if (t >= 0.81) {
        this._rodRingCol.copy(this._rodTipCol);
      } else if (t >= 0.77) {
        this._rodRingCol.copy(this._rodWrapCol);
      } else {
        this._rodRingCol.copy(this._rodCarbonCol);
      }

      for (let r = 0; r < ringVerts; r++) {
        const theta = (r / radialSegs) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const nx = this._rodN.x * ct + this._rodB.x * st;
        const ny = this._rodN.y * ct + this._rodB.y * st;
        const nz = this._rodN.z * ct + this._rodB.z * st;
        const idx3 = (ring * ringVerts + r) * 3;
        posArr[idx3] = this._rodP.x + nx * radius;
        posArr[idx3 + 1] = this._rodP.y + ny * radius;
        posArr[idx3 + 2] = this._rodP.z + nz * radius;
        normArr[idx3] = nx;
        normArr[idx3 + 1] = ny;
        normArr[idx3 + 2] = nz;
        colArr[idx3] = this._rodRingCol.r;
        colArr[idx3 + 1] = this._rodRingCol.g;
        colArr[idx3 + 2] = this._rodRingCol.b;
      }
    }
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    const guidePos = new THREE.Vector3();
    for (let i = 0; i < this.rodGuides.length; i++) {
      const gt = GUIDE_T_POSITIONS[i];
      if (broken && gt > 0.55) {
        this.rodGuides[i].visible = false;
        continue;
      }
      this.rodGuides[i].visible = true;
      this.rodGuides[i].scale.setScalar(guideScale);
      curve.getPointAt(gt, guidePos);
      const drop = (0.022 - i * 0.0022) * guideScale;
      this.rodGuides[i].position.set(guidePos.x, guidePos.y - drop, guidePos.z);
    }

    const tipLocal = this.rodPoints[this.rodSegments];
    this.rodTipAnchor.position.copy(tipLocal);
    return tipLocal;
  }

  private createPreallocatedRodGeometry(): THREE.BufferGeometry {
    const tubularSegs = this.rodTubularSegs;
    const radialSegs = this.rodRadialSegs;
    const ringVerts = radialSegs + 1;
    const vertCount = (tubularSegs + 1) * ringVerts;
    this.rodPosArray = new Float32Array(vertCount * 3);
    this.rodNormArray = new Float32Array(vertCount * 3);
    this.rodColArray = new Float32Array(vertCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * ringVerts + j;
        const b = (i + 1) * ringVerts + j;
        const c = (i + 1) * ringVerts + (j + 1);
        const d = i * ringVerts + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(this.rodPosArray, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.rodNormArray, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.rodColArray, 3));
    return geo;
  }

  private buildProceduralSurfaceFish(species: BaseSpeciesId, lengthM: number): THREE.Group {
    const g = new THREE.Group();
    const palette: Record<BaseSpeciesId, { body: string; fin: string }> = {
      pike: { body: '#3f5a3c', fin: '#a15a34' },
      perch: { body: '#4d6f44', fin: '#d9532f' },
      zander: { body: '#5a6b65', fin: '#94a3b8' },
      common_carp: { body: '#9a7b45', fin: '#b45309' },
      crucian_carp: { body: '#b0894a', fin: '#92400e' },
      grass_carp: { body: '#7c8d64', fin: '#a3a88b' },
      european_chub: { body: '#6e7e7a', fin: '#c2573d' },
      common_roach: { body: '#9aa4ad', fin: '#d95e3d' },
      wels_catfish: { body: '#3b403c', fin: '#525852' },
      tench: { body: '#4d6b2a', fin: '#36441e' },
      brown_trout: { body: '#92622a', fin: '#b45309' },
      asp: { body: '#7a8ea3', fin: '#52606d' },
      goldfish: { body: '#f59e0b', fin: '#fef08a' },
      santa_carpussy: { body: '#dc2626', fin: '#991b1b' },
    };
    const pal = palette[species] ?? palette.pike;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: pal.body,
      roughness: 0.32,
      metalness: 0.25,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: pal.fin,
      roughness: 0.48,
    });
    const r = Math.max(0.032, lengthM * 0.11);
    const body = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bodyMat);
    body.scale.set(0.65, 1.0, (lengthM * 0.5) / r);
    g.add(body);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, lengthM * 0.28, 4), finMat);
    tail.rotation.x = Math.PI / 2;
    tail.scale.set(0.28, 1, 1);
    tail.position.set(0, 0, lengthM * 0.48);
    g.add(tail);

    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(r * 0.14, r * 0.85, lengthM * 0.32), finMat);
    dorsal.position.set(0, r * 0.82, lengthM * 0.08);
    g.add(dorsal);

    return g;
  }

  private clearSurfaceStrike(): void {
    const ss = this.surfaceStrike;
    if (!ss) return;
    this.surfaceStrike = null;
    this.scene.remove(ss.group);
    ss.realFish?.dispose();
    ss.sprayPoints.geometry.dispose();
    (ss.sprayPoints.material as THREE.Material).dispose();
    this.disposeObject3D(ss.fallbackMesh);
  }

  public spawnTopwaterSplash(worldX: number, worldZ: number, strength = 1.0): void {
    if (this.disposed) return;
    const s = Math.max(0.35, Math.min(1.6, strength));
    this.emitWaterRipple(worldX, worldZ, 0.72 * s, 'default');
    this.emitWaterRipple(
      worldX + (Math.random() - 0.5) * 0.28,
      worldZ + (Math.random() - 0.5) * 0.28,
      0.48 * s,
      'default'
    );
  }

  public spawnNearShoreThrash(worldX: number, worldZ: number, scale = 1.0): void {
    if (this.disposed) return;
    const s = Math.max(0.5, Math.min(1.8, scale));
    this.emitWaterRipple(worldX, worldZ, 1.15 * s, 'fish_thrash');
    this.emitWaterRipple(
      worldX + (Math.random() - 0.5) * 0.45,
      worldZ + (Math.random() - 0.5) * 0.45,
      0.85 * s,
      'default'
    );
  }

  public triggerSurfaceBiteStrike(opts: {
    x: number;
    z: number;
    species: BaseSpeciesId;
    lengthCm: number;
    style: SurfaceStrikeStyle;
  }): void {
    if (this.disposed) return;
    this.clearSurfaceStrike();
    const seq = ++this.surfaceStrikeSeq;

    const group = new THREE.Group();
    const fishPivot = new THREE.Group();
    const side = Math.random() < 0.5 ? 1 : -1;
    const camDx = opts.x - this.camera.position.x;
    const camDz = opts.z - this.camera.position.z;
    const yaw = Math.atan2(camDx, camDz) + (side * Math.PI) / 2;
    const targetLenM = Math.max(0.45, Math.min(1.4, (opts.lengthCm / 100) * 1.25));

    const fallbackMesh = this.buildProceduralSurfaceFish(opts.species, targetLenM);
    fishPivot.add(fallbackMesh);
    fishPivot.position.set(opts.x, -0.18, opts.z);
    fishPivot.rotation.y = yaw;
    group.add(fishPivot);

    // 28 water spray droplets shooting upward & outward from the surface strike
    const dropCount = 28;
    const dropPos = new Float32Array(dropCount * 3);
    const sprayVel = new Float32Array(dropCount * 3);
    const upBoost = opts.style === 'splash' ? 4.8 : opts.style === 'leap' ? 3.8 : 3.2;
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 2.1;
      dropPos[i * 3] = opts.x + Math.cos(ang) * 0.14;
      dropPos[i * 3 + 1] = 0.04;
      dropPos[i * 3 + 2] = opts.z + Math.sin(ang) * 0.14;
      sprayVel[i * 3] = Math.cos(ang) * spd;
      sprayVel[i * 3 + 1] = upBoost * (0.55 + Math.random() * 0.65);
      sprayVel[i * 3 + 2] = Math.sin(ang) * spd;
    }
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const dropMat = new THREE.PointsMaterial({
      color: '#e0f2fe',
      size: opts.style === 'splash' ? 0.19 : 0.15,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const sprayPoints = new THREE.Points(dropGeo, dropMat);
    group.add(sprayPoints);

    this.scene.add(group);
    const duration =
      opts.style === 'leap' ? 0.88 : opts.style === 'side_lunge' ? 0.72 : 0.65;

    this.surfaceStrike = {
      group,
      fishPivot,
      realFish: null,
      fallbackMesh,
      sprayPoints,
      sprayVel,
      x: opts.x,
      z: opts.z,
      yaw,
      side,
      style: opts.style,
      elapsed: 0,
      duration,
      splashdownDone: false,
    };

    // Energetic impact ripples right at the lure
    this.emitWaterRipple(opts.x, opts.z, opts.style === 'splash' ? 1.42 : 1.28, 'fish_thrash');
    this.emitWaterRipple(
      opts.x + (Math.random() - 0.5) * 0.55,
      opts.z + (Math.random() - 0.5) * 0.55,
      0.95,
      'default'
    );

    // Swap in the real cached 3D fish model seamlessly if available while strike plays
    createAnimatedFishInstance(opts.species, targetLenM, false, 1)
      .then((inst) => {
        if (this.disposed || !this.surfaceStrike || this.surfaceStrikeSeq !== seq) {
          inst.dispose();
          return;
        }
        inst.playMode('swim', 2.4);
        this.surfaceStrike.fallbackMesh.visible = false;
        this.surfaceStrike.fishPivot.add(inst.root);
        this.surfaceStrike.realFish = inst;
      })
      .catch(() => {});
  }

  private emitWaterRipple(
    x: number,
    z: number,
    intensity: number,
    style: 'default' | 'fish_thrash' | 'ambient_rise' = 'default'
  ): void {
    const idx = this.rippleCursor % MAX_WATER_RIPPLES;
    this.rippleCursor = (this.rippleCursor + 1) % MAX_WATER_RIPPLES;
    const t = this.waterUniforms.uTime.value;
    this.latestRippleEmitTime = t;
    this.rawRipples[idx].set(
      x,
      z,
      t,
      Math.max(0.12, Math.min(1.45, intensity))
    );
    if (style === 'fish_thrash') {
      this.rawRippleMeta[idx].set(2.45, 5.8);
    } else if (style === 'ambient_rise') {
      this.rawRippleMeta[idx].set(
        1.95 + Math.random() * 0.45,
        5.2 + Math.random() * 1.6
      );
    } else {
      this.rawRippleMeta[idx].set(3.05, 8.6);
    }
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);
    if (this.contextLost) return;

    const elapsed = this.clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0.001, elapsed - this.lastAnimTime));
    this.lastAnimTime = elapsed;

    // Single-context Catch Showcase mode: pause lake scene rendering & blit showcase fish to 2D canvas
    const sc = this.catchShowcase;
    if (sc) {
      sc.elapsed += dt;
      sc.group.rotation.y = sc.elapsed * 0.55 + sc.dragYaw;
      sc.group.rotation.z = Math.sin(sc.elapsed * 1.4) * 0.04;
      sc.group.position.y = Math.sin(sc.elapsed * 2.0) * 0.05;
      if (sc.realFish) sc.realFish.update(dt);
      if (sc.preyFish) sc.preyFish.update(dt);

      const dpr = this.renderer.getPixelRatio();
      const fullBufW = this.renderer.domElement.width;
      const fullBufH = this.renderer.domElement.height;
      if (fullBufW > 0 && fullBufH > 0) {
        const maxCssW = Math.max(1, Math.floor(fullBufW / dpr));
        const maxCssH = Math.max(1, Math.floor(fullBufH / dpr));
        const cssW = Math.max(1, Math.min(maxCssW, Math.round(sc.targetCanvas.clientWidth || 320)));
        const cssH = Math.max(1, Math.min(maxCssH, Math.round(sc.targetCanvas.clientHeight || 220)));
        const physW = Math.max(1, Math.min(fullBufW, Math.round(cssW * dpr)));
        const physH = Math.max(1, Math.min(fullBufH, Math.round(cssH * dpr)));

        if (sc.targetCanvas.width !== physW || sc.targetCanvas.height !== physH) {
          sc.targetCanvas.width = physW;
          sc.targetCanvas.height = physH;
        }
        if (Math.abs(sc.camera.aspect - cssW / cssH) > 0.001) {
          sc.camera.aspect = cssW / cssH;
          sc.camera.updateProjectionMatrix();
        }

        const prevToneMapping = this.renderer.toneMapping;
        const prevExposure = this.renderer.toneMappingExposure;
        const prevClearColor = new THREE.Color();
        this.renderer.getClearColor(prevClearColor);
        const prevClearAlpha = this.renderer.getClearAlpha();
        const prevShadowEnabled = this.renderer.shadowMap.enabled;

        try {
          this.renderer.shadowMap.enabled = false;
          this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
          this.renderer.toneMappingExposure = 1.25;
          this.renderer.setClearColor(0x090b10, 1);
          this.renderer.setScissorTest(true);
          this.renderer.setViewport(0, 0, cssW, cssH);
          this.renderer.setScissor(0, 0, cssW, cssH);
          this.renderer.clear(true, true, false);
          this.renderer.render(sc.scene, sc.camera);

          if (sc.ctx2d) {
            const srcY = Math.max(0, fullBufH - physH);
            sc.ctx2d.clearRect(0, 0, sc.targetCanvas.width, sc.targetCanvas.height);
            sc.ctx2d.drawImage(
              this.renderer.domElement,
              0,
              srcY,
              physW,
              physH,
              0,
              0,
              sc.targetCanvas.width,
              sc.targetCanvas.height
            );
          }
        } catch (err) {
          console.error('[Tevzavi] Showcase render failed:', err);
          sc.onStatus?.('error');
          this.stopCatchShowcase();
        } finally {
          this.renderer.setScissorTest(false);
          this.renderer.setViewport(
            0,
            0,
            Math.max(1, this.container.clientWidth),
            Math.max(1, this.container.clientHeight)
          );
          this.renderer.setClearColor(prevClearColor, prevClearAlpha);
          this.renderer.toneMapping = prevToneMapping;
          this.renderer.toneMappingExposure = prevExposure;
          this.renderer.shadowMap.enabled = prevShadowEnabled;
        }
      }
      return;
    }

    this.skyUniforms.uTime.value = elapsed;
    this.waterUniforms.uTime.value = elapsed;
    this.underwaterTimeUniform.value = elapsed;
    for (let i = 0; i < this.terrainShaderHandles.length; i++) {
      this.terrainShaderHandles[i].time.value = elapsed;
    }
    let activeRipples = 0;
    if (elapsed - this.latestRippleEmitTime < 4.7) {
      for (let i = 0; i < MAX_WATER_RIPPLES; i++) {
        const r = this.rawRipples[i];
        const age = elapsed - r.z;
        if (r.w > 0.001 && age > 0 && age < 4.6) {
          this.waterUniforms.uRipples.value[activeRipples].copy(r);
          this.waterUniforms.uRippleMeta.value[activeRipples].copy(this.rawRippleMeta[i]);
          activeRipples++;
        }
      }
    }
    this.waterUniforms.uActiveRippleCount.value = activeRipples;
    this.waterUniforms.uHasRipples.value = activeRipples > 0 ? 1.0 : 0.0;

    // Gentle Valheim reed sway & drifting mist wisps
    const windAmt = this.waterUniforms.uWind.value;
    for (let i = 0; i < this.reedStalks.length; i++) {
      const r = this.reedStalks[i];
      r.mesh.rotation.z =
        r.baseRotZ + Math.sin(elapsed * (1.4 + windAmt) + r.phase) * (0.04 + windAmt * 0.07);
    }
    for (let i = 0; i < this.mistSprites.length; i++) {
      const m = this.mistSprites[i];
      m.sprite.position.x = m.baseX + Math.sin(elapsed * 0.08 * m.speed + m.phase) * 14;
      m.sprite.position.z = m.baseZ + Math.cos(elapsed * 0.06 * m.speed + m.phase) * 8;
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y = elapsed * 0.008;
    }

    // Animate active 3D surface lure strike (leap / side lunge / big splash)
    const ss = this.surfaceStrike;
    if (ss) {
      ss.elapsed += dt;
      const t = Math.min(1, ss.elapsed / ss.duration);
      const posAttr = ss.sprayPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < ss.sprayVel.length / 3; i++) {
        const i3 = i * 3;
        ss.sprayVel[i3 + 1] -= 9.8 * dt;
        const nx = posAttr.getX(i) + ss.sprayVel[i3] * dt;
        const ny = Math.max(-0.08, posAttr.getY(i) + ss.sprayVel[i3 + 1] * dt);
        const nz = posAttr.getZ(i) + ss.sprayVel[i3 + 2] * dt;
        posAttr.setXYZ(i, nx, ny, nz);
      }
      posAttr.needsUpdate = true;
      (ss.sprayPoints.material as THREE.PointsMaterial).opacity = Math.max(0, (1 - t) * 0.95);

      const dirX = Math.sin(ss.yaw);
      const dirZ = Math.cos(ss.yaw);
      if (ss.style === 'leap') {
        const travel = (t - 0.5) * 1.45;
        const arcH = Math.sin(t * Math.PI) * 0.82 - 0.22;
        ss.fishPivot.position.set(ss.x + dirX * travel, arcH, ss.z + dirZ * travel);
        ss.fishPivot.rotation.set(-Math.cos(t * Math.PI) * 0.78, ss.yaw, Math.sin(t * Math.PI * 2) * 0.14);
        if (t >= 0.78 && !ss.splashdownDone) {
          ss.splashdownDone = true;
          this.emitWaterRipple(ss.x + dirX * 0.6, ss.z + dirZ * 0.6, 1.25, 'fish_thrash');
        }
      } else if (ss.style === 'side_lunge') {
        const travel = (t - 0.5) * 1.85;
        const breachY = Math.sin(t * Math.PI) * 0.24 - 0.14;
        ss.fishPivot.position.set(ss.x + dirX * travel, breachY, ss.z + dirZ * travel);
        ss.fishPivot.rotation.set(-Math.cos(t * Math.PI) * 0.3, ss.yaw, ss.side * 0.35 * Math.sin(t * Math.PI));
        if (t >= 0.45 && !ss.splashdownDone) {
          ss.splashdownDone = true;
          this.emitWaterRipple(ss.x, ss.z, 1.12, 'fish_thrash');
        }
      } else {
        const breachY = Math.sin(t * Math.PI) * 0.32 - 0.18;
        ss.fishPivot.position.set(ss.x, breachY, ss.z);
        ss.fishPivot.rotation.set(-Math.cos(t * Math.PI) * 0.65, ss.yaw, Math.sin(t * 14) * 0.12);
      }

      if (ss.realFish) ss.realFish.update(dt);
      if (t >= 1) {
        this.clearSurfaceStrike();
      }
    }

    const st = this.latestState;
    if (st) {
      const wKey = `${st.weather.condition}_${st.weather.cloudCoverPct}_${st.weather.windSpeedKmh}_${st.weather.lightPhase}`;
      if (this.currentWeatherKey !== wKey) {
        this.applyWeatherAtmosphere(st.weather);
        this.currentWeatherKey = wKey;
      }

      // Keep sun shadow frustum centered near the angler (re-bake only when moving >2.5m)
      if (
        Number.isNaN(this.lastShadowSpotX) ||
        Math.hypot(st.spot.x - this.lastShadowSpotX, st.spot.z - this.lastShadowSpotZ) > 2.5
      ) {
        this.sunLight.target.position.set(st.spot.x, 0, st.spot.z);
        this.sunLight.position
          .copy(this.skyUniforms.uSunDir.value)
          .multiplyScalar(170)
          .add(this.sunLight.target.position);
        this.lastShadowSpotX = st.spot.x;
        this.lastShadowSpotZ = st.spot.z;
        this.shadowMapDirty = true;
      }
      this.updateActiveLampLights(st.spot.x, st.spot.z);

      if (this.rainLines.visible) {
        const dropSpeed = st.weather.condition === 'storm' ? 24 : 17;
        const windDrift = (st.weather.windSpeedKmh / 20) * 1.4;
        this.rainLines.position.set(st.spot.x, 0, st.spot.z);
        for (let i = 0; i < this.rainCount; i++) {
          let y = this.rainPositions[i * 6 + 1] - dropSpeed * dt;
          let x = this.rainPositions[i * 6] - windDrift * dt;
          if (y < 0.1) {
            y = 14 + Math.random() * 5;
            x = (Math.random() - 0.5) * 42;
          }
          const z = this.rainPositions[i * 6 + 2];
          this.rainPositions[i * 6] = x;
          this.rainPositions[i * 6 + 1] = y;
          this.rainPositions[i * 6 + 3] = x - windDrift * 0.04;
          this.rainPositions[i * 6 + 4] = y - 0.65;
          this.rainPositions[i * 6 + 5] = z;
        }
        this.rainLines.geometry.attributes.position.needsUpdate = true;
      }

      const castYaw = st.spot.facingYaw + st.aimYawOffsetRad;
      const freeCamYaw = castYaw + st.lookYawOffsetRad;
      const freePitchY = Math.max(-0.62, Math.min(0.45, -0.18 + st.lookPitchOffsetRad * 0.55));
      const groundH = this.getGroundHeight(st.spot.x, st.spot.z);
      const bankBaseY = groundH !== null ? Math.max(0.25, Math.min(3.5, groundH)) : 0.3;
      const isFighting = st.phase === 'fight';
      const isSnagged = st.phase === 'snagged';
      const isTargetLocked = isFighting || isSnagged;

      // Smoothly transition into/out of target-locked camera (fish fight or snag, zero snap!)
      if (isTargetLocked !== this.wasTargetLocked) {
        this.wasTargetLocked = isTargetLocked;
        this.lockedCamYaw = null;
        this.lockedCamPitchY = null;
        this.camEaseBlend = 0.0;
      }

      const touchYaw = st.touchLookYawOffsetRad ?? 0;
      const touchPitch = st.touchLookPitchOffsetRad ?? 0;
      const hasTouchLook = Math.abs(touchYaw) > 0.001 || Math.abs(touchPitch) > 0.001;

      if (!isTargetLocked) {
        // When pressing REEL: lock camera smoothly at its current angle (zero snap!)
        // When releasing REEL: gently ease the camera back to follow your gyro/rod angle
        if (st.isReeling && !this.wasReeling) {
          this.lockedCamYaw = (this.smoothCamYaw ?? freeCamYaw) - touchYaw;
          this.lockedCamPitchY = this.smoothCamPitchY - touchPitch;
          this.camEaseBlend = 0.0;
        } else if (!st.isReeling && this.wasReeling) {
          this.lockedCamYaw = null;
          this.lockedCamPitchY = null;
          this.camEaseBlend = 0.0; // Ramp smoothly back into following the rod/gyro
        }
      }
      this.wasReeling = st.isReeling;
      this.camEaseBlend = Math.min(1.0, this.camEaseBlend + dt * (isTargetLocked ? 1.1 : 1.45));

      let targetCamYaw: number;
      let targetPitchY: number;
      let anglerBaseYaw = castYaw;
      if (isTargetLocked) {
        const dx = st.lureWorldPos.x - st.spot.x;
        const dz = st.lureWorldPos.z - st.spot.z;
        const horizDist = Math.max(1.2, Math.hypot(dx, dz));
        const lockCamYaw = Math.atan2(-dx, -dz);
        const eyeY = bankBaseY + 1.65;
        const aimY = Math.max(-0.55, st.lureWorldPos.y * 0.45);
        const rawPitchY = (aimY - eyeY) / Math.max(2.6, horizDist);
        anglerBaseYaw = lockCamYaw;
        targetCamYaw = lockCamYaw + touchYaw;
        targetPitchY = Math.max(-0.62, Math.min(0.45, rawPitchY + 0.04 + touchPitch));
      } else {
        targetCamYaw =
          (st.isReeling && this.lockedCamYaw !== null ? this.lockedCamYaw : freeCamYaw) + touchYaw;
        // Subtle vertical camera sway while reeling so the rod & water feel alive to the gyroscope
        const basePitchY =
          st.isReeling && this.lockedCamPitchY !== null
            ? this.lockedCamPitchY + Math.max(-0.14, Math.min(0.14, (freePitchY - this.lockedCamPitchY) * 0.28))
            : freePitchY;
        targetPitchY = Math.max(-0.62, Math.min(0.45, basePitchY + touchPitch));
      }

      if (this.smoothCamYaw === null) {
        this.smoothCamYaw = targetCamYaw;
        this.smoothCamPitchY = targetPitchY;
      } else {
        // Smooth S-curve ease during press/release & fight/snag transitions so it never feels snappy
        const easeScale = 0.35 + 0.65 * (this.camEaseBlend * this.camEaseBlend * (3 - 2 * this.camEaseBlend));
        let yawErr = targetCamYaw - this.smoothCamYaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        const pitchErr = targetPitchY - this.smoothCamPitchY;
        const lockYawRate = Math.abs(yawErr) < 0.04 ? 1.8 : 2.9;
        const lockPitchRate = Math.abs(pitchErr) < 0.03 ? 1.6 : 2.6;
        const baseYawRate = (isTargetLocked ? lockYawRate : Math.abs(yawErr) < 0.018 ? 1.4 : 4.0) * easeScale;
        const yawRate = hasTouchLook ? Math.max(baseYawRate, 7.5) : baseYawRate;
        this.smoothCamYaw += yawErr * (1 - Math.exp(-yawRate * dt));

        const basePitchRate = (isTargetLocked ? lockPitchRate : Math.abs(pitchErr) < 0.015 ? 1.4 : 4.0) * easeScale;
        const pitchRate = hasTouchLook ? Math.max(basePitchRate, 7.5) : basePitchRate;
        this.smoothCamPitchY += pitchErr * (1 - Math.exp(-pitchRate * dt));
      }

      this.anglerGroup.position.set(st.spot.x, bankBaseY, st.spot.z);
      this.syncPartyMeshes(st.partyMembers ?? []);
      let camCastDiff = this.smoothCamYaw - castYaw;
      while (camCastDiff > Math.PI) camCastDiff -= Math.PI * 2;
      while (camCastDiff < -Math.PI) camCastDiff += Math.PI * 2;
      this.anglerGroup.rotation.y = isTargetLocked
        ? anglerBaseYaw
        : castYaw + camCastDiff * 0.25;
      this.dockLanternLight.position.set(st.spot.x, bankBaseY + 2.4, st.spot.z);

      const camOffset = this.scratchCamOffset.set(0, 1.65, 0.35);
      camOffset.applyAxisAngle(this.yAxis, this.smoothCamYaw);
      this.camera.position.set(
        st.spot.x + camOffset.x,
        bankBaseY + camOffset.y,
        st.spot.z + camOffset.z
      );
      this.skyDome.position.copy(this.camera.position);
      const lookDir = this.scratchLookDir.set(0, this.smoothCamPitchY, -1).applyAxisAngle(
        this.yAxis,
        this.smoothCamYaw
      );
      this.lastCamLookTarget.set(
        this.camera.position.x + lookDir.x * 25,
        this.camera.position.y + lookDir.y * 25,
        this.camera.position.z + lookDir.z * 25
      );
      this.camera.lookAt(this.lastCamLookTarget);

      const rodVisKey = `${st.loadout.rod.id}_${st.rodInstance?.instanceId ?? 'b'}_${st.rodInstance?.rarity ?? 'basic'}_${Object.values(st.rodInstance?.upgrades ?? {}).join(',')}`;
      if (this.currentRodColor !== rodVisKey) {
        const rv = getRodVisualProfile(st.loadout.rod, st.rodInstance);
        // Swap in the exported 3D Blender rod handle (5 distinct handle architectures & brand liveries)
        while (this.rodHandleGroup.children.length > 0) {
          this.rodHandleGroup.remove(this.rodHandleGroup.children[0]);
        }
        const glbHandle = cloneRodHandleModel(st.loadout.rod);
        const hasGlbHandle = glbHandle !== null;
        if (glbHandle) {
          this.rodHandleGroup.add(glbHandle);
        }
        this.rodRearGrip.visible = !hasGlbHandle;
        this.rodSplitShaft.visible = !hasGlbHandle;
        this.rodForeGrip.visible = !hasGlbHandle;
        this.rodReelSeat.visible = !hasGlbHandle;
        this.rodButtAccent.visible = !hasGlbHandle;

        (this.rodButtAccent.material as THREE.MeshStandardMaterial).color.set(rv.accentHex);
        (this.rodRearGrip.material as THREE.MeshStandardMaterial).color.set(rv.gripHex);
        (this.rodForeGrip.material as THREE.MeshStandardMaterial).color.set(rv.gripHex);
        (this.rodReelSeat.material as THREE.MeshStandardMaterial).color.set(rv.seatHex);
        this.rodGuideMat.color.set(rv.guideHex);
        const bm = this.rodBlankMesh.material as THREE.MeshStandardMaterial;
        bm.roughness = rv.blankRoughness;
        bm.metalness = rv.blankMetalness;
        this.currentRodColor = rodVisKey;
      }

      const reelKey = `${st.loadout.reel.id}_${st.loadout.gearRatio.id}_${st.reelInstance?.instanceId ?? 'b'}_${st.reelInstance?.rarity ?? 'basic'}_${Object.values(st.reelInstance?.upgrades ?? {}).join(',')}`;
      if (this.currentReelKey !== reelKey) {
        this.buildDetailedReel(
          st.loadout.reel.size,
          st.loadout.gearRatio.id,
          st.loadout.reel,
          st.reelInstance
        );
        this.currentReelKey = reelKey;
      }

      const lureKey = `${st.loadout.lure.id}_${st.loadout.lureColorId}_${st.loadout.rig.id}_${st.loadout.weight.grams}_${st.lureChameleon ? 'cham' : 'std'}`;
      if (this.currentLureKey !== lureKey) {
        this.buildDetailedLure(
          st.loadout.lure,
          st.loadout.rig,
          st.loadout.weight.grams,
          st.loadout.lureColorId
        );
        this.currentLureKey = lureKey;
      }
      if (st.lureChameleon && this.lureGroup.children.length > 0) {
        const firstMesh = this.lureGroup.children[0] as THREE.Mesh;
        const m = firstMesh?.material as THREE.MeshStandardMaterial | undefined;
        if (m && m.color && m.emissive) {
          const hue = (elapsed * 0.14) % 1;
          m.color.setHSL(hue, 0.72, 0.56);
          m.emissive.setHSL(hue, 0.72, 0.36);
        }
      }

      if (st.isReeling && this.reelHandlePivot && this.reelRotorPivot) {
        const fightBoostMult = st.phase === 'fight' ? 1 + (st.fightReelBoost ?? 0) * 1.15 : 1;
        const spinRate =
          0.16 * st.retrieveSpeed * st.loadout.gearRatio.retrieveMultiplier * fightBoostMult;
        this.reelHandlePivot.rotation.x -= spinRate;
        this.reelRotorPivot.rotation.z += spinRate * st.loadout.gearRatio.ratio * 0.35;
      }

      const idleBreath = Math.sin(elapsed * 2.1) * 0.015;
      const fightPitchGyro = Math.max(-0.22, Math.min(0.32, st.lookPitchOffsetRad * 0.34));
      const snagPitchGyro = Math.max(
        -0.28,
        Math.min(0.46, st.lookPitchOffsetRad * 0.48 + st.rodPitchImpulse * 0.42)
      );
      const targetRodPitchX = isFighting
        ? 0.24 + idleBreath + fightPitchGyro
        : isSnagged
        ? 0.24 + idleBreath + snagPitchGyro
        : 0.22 + idleBreath + st.rodPitchImpulse * 0.55;
      // Under-test = very sharp snappy tip; optimal = crisp; over-test = heavy sluggish smoothing
      const rodPitchSpeed = isFighting
        ? 3.8
        : isSnagged
        ? 6.5
        : Math.max(2.2, Math.min(26.0, 11.0 * st.rodTipResponsiveness));
      this.smoothRodPitchX += (targetRodPitchX - this.smoothRodPitchX) * (1 - Math.exp(-rodPitchSpeed * dt));
      this.rodPivot.rotation.x = this.smoothRodPitchX;
      // During fight/snag (camera locked), move only the rod smoothly inside view via gyro
      const targetRodRollZ = isFighting
        ? Math.max(-0.18, Math.min(0.18, -st.rodRollImpulse * 0.18))
        : isSnagged
        ? Math.max(-0.28, Math.min(0.28, -st.rodRollImpulse * 0.24))
        : -st.rodRollImpulse * 0.35;
      this.smoothRodRollZ += (targetRodRollZ - this.smoothRodRollZ) * (1 - Math.exp(-9.0 * dt));
      this.rodPivot.rotation.z = this.smoothRodRollZ;
      // While reeling/locked, gyroscope yaw directly swings the rod smoothly inside the view!
      const targetRodYawY = isFighting
        ? Math.max(-0.26, Math.min(0.26, st.rodYawGyro * 0.32)) -
          Math.max(-0.12, Math.min(0.12, st.rodRollImpulse * 0.14))
        : isSnagged
        ? Math.max(-0.42, Math.min(0.42, st.rodYawGyro * 0.48)) -
          Math.max(-0.15, Math.min(0.15, st.rodRollImpulse * 0.16))
        : -st.rodRollImpulse * 0.25 +
          (st.isReeling ? Math.max(-0.65, Math.min(0.65, st.rodYawGyro * 0.72)) : 0);
      this.smoothRodYawY += (targetRodYawY - this.smoothRodYawY) * (1 - Math.exp(-9.0 * dt));
      this.rodPivot.rotation.y = this.smoothRodYawY;

      // 2-axis elastic cantilever rod blank oscillator (lower test + slower action = more bend & wiggle)
      const blankProf = this.computeBlankPhysicsProfile(st.loadout.rod);
      const physDt = Math.min(0.033, Math.max(0.001, dt));
      if (!this.blankInit) {
        this.blankInit = true;
        this.prevBlankPitchX = this.smoothRodPitchX;
        this.prevBlankRollZ = this.smoothRodRollZ;
        this.prevBlankYawY = this.smoothRodYawY;
        this.prevBlankPitchVel = 0;
        this.lastRodFlickSeq = st.rodFlickSeq ?? 0;
      } else {
        const pitchVel = (this.smoothRodPitchX - this.prevBlankPitchX) / physDt;
        const pitchAccel = (pitchVel - this.prevBlankPitchVel) / physDt;
        const rollVel = (this.smoothRodRollZ - this.prevBlankRollZ) / physDt;
        const yawVel = (this.smoothRodYawY - this.prevBlankYawY) / physDt;
        this.prevBlankPitchX = this.smoothRodPitchX;
        this.prevBlankRollZ = this.smoothRodRollZ;
        this.prevBlankYawY = this.smoothRodYawY;
        this.prevBlankPitchVel = pitchVel;

        const loadRatio = Math.min(
          1.5,
          (st.rigTotalWeightG ?? 3) / Math.max(0.5, st.loadout.rod.maxTestG)
        );
        const weightLoadMult = 0.72 + loadRatio * 0.48;
        const tensionDamp = isFighting || isSnagged ? 0.28 : 1.0;
        const zetaEff =
          isFighting || isSnagged ? Math.min(0.82, blankProf.zeta + 0.25) : blankProf.zeta;

        // Continuous inertial lag from butt acceleration / wrist swings
        const driveY = Math.max(
          -14,
          Math.min(14, -pitchAccel * 0.014 * blankProf.compliance * weightLoadMult * tensionDamp)
        );
        const driveX = Math.max(
          -12,
          Math.min(12, -(yawVel * 0.35 + rollVel * 0.55) * blankProf.compliance * tensionDamp)
        );
        this.blankOscVelY += driveY * physDt * 8.0;
        this.blankOscVelX += driveX * physDt * 8.0;

        // Discrete flick / mormysh micro-twitch / cast whip impulse
        const seq = st.rodFlickSeq ?? 0;
        if (seq !== this.lastRodFlickSeq) {
          this.lastRodFlickSeq = seq;
          const str = Math.max(0.15, Math.min(1.5, st.rodFlickStrength ?? 0.6));
          const lat = Math.max(-1, Math.min(1, st.rodFlickLateral ?? 0));
          if (st.rodFlickIsMicro) {
            const kickY = -(2.4 + 2.8 * str) * blankProf.compliance * tensionDamp;
            const altLat = Math.abs(lat) > 0.05 ? lat : seq % 2 === 0 ? 0.35 : -0.35;
            const kickX = altLat * (1.8 + 1.4 * str) * blankProf.compliance * tensionDamp;
            this.blankOscVelY += kickY;
            this.blankOscVelX += kickX;
          } else {
            const kickY =
              -(3.4 + 3.6 * str) * blankProf.compliance * weightLoadMult * tensionDamp;
            const kickX =
              (lat * 2.6 + (Math.random() - 0.5) * 0.4) * blankProf.compliance * tensionDamp;
            this.blankOscVelY += kickY;
            this.blankOscVelX += kickX;
          }
          this.blankOscVelY = Math.max(-16, Math.min(16, this.blankOscVelY));
          this.blankOscVelX = Math.max(-16, Math.min(16, this.blankOscVelX));
        }

        // Sub-stepped damped harmonic oscillator (stable even at 30fps on Extra Fast rods)
        const omega = blankProf.omega;
        const omegaSq = omega * omega;
        const subSteps = 2;
        const h = physDt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          const ay = -omegaSq * this.blankOscY - 2 * zetaEff * omega * this.blankOscVelY;
          const ax = -omegaSq * this.blankOscX - 2 * zetaEff * omega * this.blankOscVelX;
          this.blankOscVelY = Math.max(-18, Math.min(18, this.blankOscVelY + ay * h));
          this.blankOscVelX = Math.max(-16, Math.min(16, this.blankOscVelX + ax * h));
          this.blankOscY = Math.max(-0.55, Math.min(0.55, this.blankOscY + this.blankOscVelY * h));
          this.blankOscX = Math.max(-0.42, Math.min(0.42, this.blankOscX + this.blankOscVelX * h));
        }
      }

      // Update fish mesh & sample mouth bone BEFORE rod bending so rod aims directly at the jaw!
      let hasMouthAnchor = false;
      if (st.fishVisual) {
        const stepDt = Math.min(0.05, Math.max(0.001, dt));
        const fKey = `${st.fishVisual.speciesId}_${st.fishVisual.lengthCm.toFixed(1)}`;
        const isNewFish = !this.fishVisualActive || this.currentFishKey !== fKey;
        if (this.currentFishKey !== fKey) {
          this.buildHookedFishMesh(st.fishVisual.speciesId, st.fishVisual.lengthCm, st.fishVisual.weightKg);
          this.currentFishKey = fKey;
        }
        const isRunningFast = Boolean(st.fishVisual.isBursting || st.fishVisual.isRunningAway);
        const targetAnimSpeed = isRunningFast ? 2.0 : st.fishVisual.isFatigued ? 0.75 : 1.0;
        if (isNewFish) {
          this.smoothFishYaw = st.fishVisual.headingYaw;
          this.smoothFishYawVel = 0;
          this.smoothFishRoll = 0;
          this.fishTurnCommitDir = 0;
          this.smoothFishAnimSpeed = targetAnimSpeed;
          this.fishVisualActive = true;
        }

        // Shortest wrapped angular error with 180° U-turn commitment so fish never flip-flop
        let diff = st.fishVisual.headingYaw - this.smoothFishYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 2.35) {
          if (this.fishTurnCommitDir === 0) {
            this.fishTurnCommitDir = (st.fishVisual.lateralVelRad ?? 0) >= 0 ? 1 : -1;
          }
          if (diff * this.fishTurnCommitDir < 0) {
            diff += this.fishTurnCommitDir * Math.PI * 2;
          }
        } else if (Math.abs(diff) < 0.75) {
          this.fishTurnCommitDir = 0;
        }

        // Critically damped angular spring for silky acceleration/deceleration through turns
        const omega = 6.2;
        const accel = omega * omega * diff - 2 * omega * this.smoothFishYawVel;
        this.smoothFishYawVel = Math.max(-5.2, Math.min(5.2, this.smoothFishYawVel + accel * stepDt));
        this.smoothFishYaw += this.smoothFishYawVel * stepDt;
        if (Math.abs(this.smoothFishYaw) > Math.PI * 4) {
          this.smoothFishYaw -= Math.round(this.smoothFishYaw / (Math.PI * 2)) * (Math.PI * 2);
        }

        // Subtle banking roll proportional to turning speed
        const targetRoll = Math.max(-0.26, Math.min(0.26, -this.smoothFishYawVel * 0.065));
        this.smoothFishRoll += (targetRoll - this.smoothFishRoll) * (1 - Math.exp(-7.5 * stepDt));

        // Smooth swim animation speed blending (2x burst/run-away, 1x pull-in, 0.75x fatigued)
        this.smoothFishAnimSpeed +=
          (targetAnimSpeed - this.smoothFishAnimSpeed) * (1 - Math.exp(-5.5 * stepDt));

        let fishY = st.lureWorldPos.y;
        let slopePitchX = 0;
        if (!st.fishVisual.isCandling && !this.terrainGrid.isEmpty) {
          const fishLenM = Math.max(0.15, Math.min(2.9, (st.fishVisual.lengthCm ?? 40) / 100));
          const noseOff = fishLenM * 0.56;
          const midOff = fishLenM * 0.28;
          const flankOff = Math.max(0.16, fishLenM * 0.18);
          const fwdX = Math.sin(this.smoothFishYaw);
          const fwdZ = Math.cos(this.smoothFishYaw);
          const rightX = fwdZ;
          const rightZ = -fwdX;
          const fx = st.lureWorldPos.x;
          const fz = st.lureWorldPos.z;
          const centerY = this.getVisualFloorY(fx, fz);
          const midHeadY = this.getVisualFloorY(fx + fwdX * midOff, fz + fwdZ * midOff);
          const noseY = this.getVisualFloorY(fx + fwdX * noseOff, fz + fwdZ * noseOff);
          const midTailY = this.getVisualFloorY(fx - fwdX * midOff, fz - fwdZ * midOff);
          const tailY = this.getVisualFloorY(fx - fwdX * noseOff, fz - fwdZ * noseOff);
          const leftY = this.getVisualFloorY(fx - rightX * flankOff, fz - rightZ * flankOff);
          const rightY = this.getVisualFloorY(fx + rightX * flankOff, fz + rightZ * flankOff);

          let maxFloorY = -Infinity;
          let headFloorY = -Infinity;
          let tailFloorY = -Infinity;
          const headSamples = [centerY, midHeadY, noseY];
          for (let i = 0; i < headSamples.length; i++) {
            const fy = headSamples[i];
            if (fy !== null) {
              if (fy > headFloorY) headFloorY = fy;
              if (fy > maxFloorY) maxFloorY = fy;
            }
          }
          const tailSamples = [centerY, midTailY, tailY];
          for (let i = 0; i < tailSamples.length; i++) {
            const fy = tailSamples[i];
            if (fy !== null) {
              if (fy > tailFloorY) tailFloorY = fy;
              if (fy > maxFloorY) maxFloorY = fy;
            }
          }
          if (leftY !== null && leftY > maxFloorY) maxFloorY = leftY;
          if (rightY !== null && rightY > maxFloorY) maxFloorY = rightY;

          if (maxFloorY > -Infinity) {
            const shallowPebblePad = maxFloorY > -0.65 ? 0.06 : 0;
            const bellyClear = Math.max(0.20, fishLenM * 0.26) + shallowPebblePad;
            const minAllowedY = Math.min(0.28, maxFloorY + bellyClear);
            if (fishY < minAllowedY) fishY = minAllowedY;
          }
          if (
            headFloorY > -Infinity &&
            tailFloorY > -Infinity &&
            headFloorY > tailFloorY + 0.04
          ) {
            // Negative X rotation pitches nose UP on +Z forward fish models
            slopePitchX = -Math.max(
              0,
              Math.min(0.36, Math.atan2(headFloorY - tailFloorY, Math.max(0.3, fishLenM * 0.85)))
            );
          }
        }
        this.fishGroup.visible = true;
        this.fishGroup.position.set(st.lureWorldPos.x, fishY, st.lureWorldPos.z);

        // During a Pike Candle jump, pitch the fish vertically nose-up at launch/apex and dive nose-first on re-entry,
        // with rapid airborne head-thrash yaw/roll so it's unmistakably visible even from 25m away!
        let candlePitchX = slopePitchX;
        let candleShakeYaw = 0;
        let candleShakeRoll = 0;
        if (st.fishVisual.isCandling) {
          const p = Math.max(0, Math.min(1, st.fishVisual.candleProgress ?? 0.5));
          const env = Math.sin(p * Math.PI);
          if (p < 0.25) {
            candlePitchX = -0.95 * (p / 0.25);
          } else if (p < 0.72) {
            candlePitchX = -0.95 + 0.25 * ((p - 0.25) / 0.47);
          } else {
            const u = (p - 0.72) / 0.28;
            candlePitchX = -0.70 * (1 - u) + 0.65 * u;
          }
          candleShakeYaw = Math.sin(elapsed * 30) * 0.32 * env;
          candleShakeRoll = Math.cos(elapsed * 30) * 0.28 * env;
        }

        this.fishGroup.rotation.set(
          candlePitchX,
          this.smoothFishYaw + candleShakeYaw,
          this.smoothFishRoll + candleShakeRoll
        );
        this.fishGroup.updateMatrixWorld(true);
        if (this.animatedFish) {
          if (st.fishVisual.isCandling) {
            this.animatedFish.playMode('candle', 1.0);
          } else {
            this.animatedFish.playMode('swim', this.smoothFishAnimSpeed);
          }
          this.animatedFish.update(dt);
          hasMouthAnchor = this.animatedFish.getMouthWorldPosition(this.mouthWorldPos);
        } else if (this.fishTailPivot) {
          this.fishTailPhase += stepDt * (12 * this.smoothFishAnimSpeed);
          const tailAmp = 0.22 + Math.max(0, this.smoothFishAnimSpeed - 1.0) * 0.24;
          this.fishTailPivot.rotation.y = Math.sin(this.fishTailPhase) * tailAmp;
        }
      } else {
        this.fishGroup.visible = false;
        this.fishVisualActive = false;
        this.fishTurnCommitDir = 0;
        this.smoothFishYawVel = 0;
        this.smoothFishRoll = 0;
      }

      const lineTargetWorld = hasMouthAnchor
        ? this.mouthWorldPos
        : this.scratchLineTarget.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);

      this.anglerGroup.updateMatrixWorld(true);
      let pullDirLocal: THREE.Vector3 | null = null;
      if (
        st.lureVisible &&
        (st.phase === 'fight' || st.phase === 'bite' || st.phase === 'snagged' || st.rodBendLoad > 0.08)
      ) {
        const targetLocal = this.scratchTargetLocal.copy(lineTargetWorld);
        this.rodPivot.worldToLocal(targetLocal);
        const visualLen = Math.max(1.3, Math.min(2.75, st.loadout.rod.lengthM)) * 0.92;
        this.scratchMidBlank.set(0, 0.04, -visualLen * 0.55);
        pullDirLocal = targetLocal.sub(this.scratchMidBlank).normalize();
      }

      const isBiting = st.phase === 'bite' || st.tipBiteDip > 0.15;
      this.updateRodGeometry(
        st.loadout.rod.lengthM,
        st.loadout.rod.stiffness,
        st.loadout.rod.tipAction,
        st.rodBendLoad,
        st.rodLateralLoad,
        st.rodShakeAmplitude,
        st.tipBiteDip,
        st.rodBroken,
        pullDirLocal,
        st.loadout.rod.accentColor,
        isBiting,
        elapsed,
        st.lureWobbleAmplitude ?? 0,
        st.lureWobbleFreqHz ?? 0,
        this.blankOscY,
        this.blankOscX,
        this.blankOscVelY,
        blankProf.oscPower,
        blankProf.blankScale,
        blankProf.guideScale
      );

      this.anglerGroup.updateMatrixWorld(true);
      const tipWorld = this.scratchTipWorld;
      this.rodTipAnchor.getWorldPosition(tipWorld);

      if (st.phase === 'aiming') {
        this.crosshairGroup.visible = true;
        const forwardX = -Math.sin(castYaw);
        const forwardZ = -Math.cos(castYaw);
        const cx = st.spot.x + forwardX * st.crosshairDistanceM;
        const cz = st.spot.z + forwardZ * st.crosshairDistanceM;
        this.crosshairGroup.position.set(cx, 0.09, cz);
        this.crosshairGroup.scale.setScalar(1 + Math.sin(elapsed * 10) * 0.1);
      } else {
        this.crosshairGroup.visible = false;
      }

      if (st.goldenRing?.active) {
        this.goldenBeaconGroup.visible = true;
        this.goldenBeaconGroup.position.set(
          st.goldenRing.x,
          0.18 + Math.sin(elapsed * 5.2) * 0.03,
          st.goldenRing.z
        );
        const rPulse = st.goldenRing.radiusM * (1 + Math.sin(elapsed * 7.5) * 0.045);
        this.goldenBeaconGroup.scale.set(rPulse, 1, rPulse);
        const rem = Math.max(0.05, Math.min(1, st.goldenRing.remainingFrac));
        this.goldenBeaconTimerRing.scale.setScalar(0.25 + 0.75 * rem);
        this.goldenBeaconOuterMat.opacity = 0.82 + Math.sin(elapsed * 10) * 0.16;
        this.goldenBeaconFillMat.opacity = 0.24 + Math.sin(elapsed * 6) * 0.08;
        this.goldenBeaconBeamMat.opacity = 0.65 + Math.sin(elapsed * 6.5) * 0.2;
        const haloPhase = (elapsed * 0.75) % 1;
        this.goldenBeaconHaloRing.position.y = 0.1 + haloPhase * 2.2;
        this.goldenBeaconHaloRing.scale.setScalar(0.95 - haloPhase * 0.35);
        (this.goldenBeaconHaloRing.material as THREE.MeshBasicMaterial).opacity =
          (1 - haloPhase) * 0.78;
      } else {
        this.goldenBeaconGroup.visible = false;
      }

      const hotspots = st.sonarHotspots;
      for (let i = 0; i < this.sonarHotspotGroups.length; i++) {
        const slot = this.sonarHotspotGroups[i];
        const hs = hotspots?.[i];
        if (hs) {
          slot.group.visible = true;
          slot.group.position.set(hs.x, 0.14, hs.z);
          slot.group.scale.set(hs.radiusM, 1, hs.radiusM);
          const phase = (elapsed * 0.65 + i * 0.33) % 1;
          slot.ping.scale.setScalar(0.35 + phase * 0.9);
          slot.pingMat.opacity = (1 - phase) * (0.45 + Math.min(0.45, hs.intensity * 0.45));
        } else {
          slot.group.visible = false;
        }
      }

      if (st.echoBuoy) {
        this.echoBuoyGroup.visible = true;
        this.echoBuoyGroup.position.set(
          st.echoBuoy.x,
          0.16 + Math.sin(elapsed * 4.5) * 0.03,
          st.echoBuoy.z
        );
        const pulse = st.echoBuoy.radiusM * (1 + Math.sin(elapsed * 6.5) * 0.05);
        this.echoBuoyGroup.scale.set(pulse, 1, pulse);
        this.echoBuoyTimerRing.scale.setScalar(
          0.25 + 0.75 * Math.max(0.05, Math.min(1, st.echoBuoy.remainingFrac))
        );
        this.echoBuoyBeamMat.opacity = 0.22 + Math.sin(elapsed * 5.2) * 0.1;
      } else {
        this.echoBuoyGroup.visible = false;
      }

      if (st.lureVisible) {
        const lineEndVec = hasMouthAnchor
          ? this.mouthWorldPos
          : this.lureGroup.position.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);

        this.lureGroup.visible = !st.fishVisual;
        if (hasMouthAnchor) {
          this.lureGroup.position.copy(this.mouthWorldPos);
        } else {
          this.lureGroup.position.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);
        }
        this.lureGroup.rotation.y = castYaw + (st.isReeling ? Math.sin(elapsed * 22) * 0.28 : 0);

        this.fishingLine.visible = true;
        const isTautLine = st.phase === 'fight' || st.phase === 'snagged';
        const safeDt = Math.min(0.05, Math.max(0.001, dt));

        if (isTautLine) {
          // Perfectly straight, tensioned line during fish fights & snags (no sag!)
          for (let i = 0; i <= this.lineSegments; i++) {
            const t = i / this.lineSegments;
            this.lineNodes[i].lerpVectors(tipWorld, lineEndVec, t);
          }
          this.smoothLineSlack = 0;
          this.lineLateralBow = 0;
          this.prevTipWorld.copy(tipWorld);
          this.lineInitialized = true;
        } else {
          const straightDist = tipWorld.distanceTo(lineEndVec);
          const targetSlack = Math.max(0, Math.min(1.25, st.lineSlack));
          // Faster tightening when reeling, smooth gravity droop when slackening
          const slackRate = targetSlack < this.smoothLineSlack ? 9.0 : 3.6;
          this.smoothLineSlack +=
            (targetSlack - this.smoothLineSlack) * (1 - Math.exp(-slackRate * safeDt));

          // Smooth single-arch lateral curve from rod-tip movement & breeze (cannot zig-zag!)
          const chordX = lineEndVec.x - tipWorld.x;
          const chordZ = lineEndVec.z - tipWorld.z;
          const horizLen = Math.hypot(chordX, chordZ);
          const rightX = horizLen > 0.01 ? -chordZ / horizLen : 1;
          const rightZ = horizLen > 0.01 ? chordX / horizLen : 0;

          if (this.lineInitialized && this.prevTipWorld.distanceTo(tipWorld) < 6) {
            const tipMoveX = tipWorld.x - this.prevTipWorld.x;
            const tipMoveZ = tipWorld.z - this.prevTipWorld.z;
            const latStep = Math.max(-0.25, Math.min(0.25, tipMoveX * rightX + tipMoveZ * rightZ));
            this.lineLateralBow -= latStep * (0.4 + this.smoothLineSlack * 0.55);
          }
          const windBias = Math.min(0.45, st.weather.windSpeedKmh * 0.01) * this.smoothLineSlack;
          this.lineLateralBow += (windBias - this.lineLateralBow) * (1 - Math.exp(-2.8 * safeDt));
          const maxBow = Math.min(1.1, straightDist * 0.04 * (0.25 + this.smoothLineSlack));
          this.lineLateralBow = Math.max(-maxBow, Math.min(maxBow, this.lineLateralBow));

          const sagMax = Math.min(
            2.3,
            straightDist * 0.075 * this.smoothLineSlack + this.smoothLineSlack * 0.25
          );
          const snapReset = !this.lineInitialized || this.lineNodes[0].distanceTo(tipWorld) > 10;
          const targetPos = new THREE.Vector3();

          for (let i = 0; i <= this.lineSegments; i++) {
            const t = i / this.lineSegments;
            targetPos.lerpVectors(tipWorld, lineEndVec, t);
            const sagY = 4 * t * (1 - t) * sagMax;
            const chordY = targetPos.y;
            if (chordY > 0.02 && chordY - sagY < 0.03) {
              // Slack braid naturally floats/drapes onto the water surface rather than buckling
              targetPos.y = Math.max(0.025, chordY - sagY * 0.65);
            } else {
              targetPos.y = chordY - sagY;
            }
            const bowOffset = Math.sin(Math.PI * t) * this.lineLateralBow;
            targetPos.x += rightX * bowOffset;
            targetPos.z += rightZ * bowOffset;
            const floorMin = -Math.max(0.1, getLakeDepthFor(this.lakeId, targetPos.x, targetPos.z)) + 0.03;
            if (targetPos.y < floorMin) targetPos.y = floorMin;

            if (snapReset || i === 0 || i === this.lineSegments) {
              this.lineNodes[i].copy(targetPos);
            } else {
              // Smooth traveling-wave follow: fast near endpoints, gently delayed at center
              const rate = 10 + 18 * Math.abs(t - 0.5) * 2;
              this.lineNodes[i].lerp(targetPos, 1 - Math.exp(-rate * safeDt));
            }
          }
          this.prevTipWorld.copy(tipWorld);
          this.lineInitialized = true;
        }

        for (let i = 0; i <= this.lineSegments; i++) {
          const n = this.lineNodes[i];
          this.fishingLinePositions[i * 3] = n.x;
          this.fishingLinePositions[i * 3 + 1] = n.y;
          this.fishingLinePositions[i * 3 + 2] = n.z;
        }
        this.fishingLine.geometry.attributes.position.needsUpdate = true;
      } else {
        this.lureGroup.visible = false;
        this.fishingLine.visible = false;
        this.lineInitialized = false;
      }

      // Emit expanding 3D surface displacement waves on lure splash, wake & surface fish fights
      if (st.splashPulse > this.prevSplashPulse + 0.12) {
        const weightG = st.loadout.lure.weightG + (st.loadout.lure.supportsRig ? st.loadout.weight.grams : 0);
        const splashStrength =
          st.phase === 'fight'
            ? 1.05
            : Math.max(0.38, Math.min(1.18, 0.34 + Math.sqrt(Math.max(0.2, weightG)) * 0.16));
        this.emitWaterRipple(
          st.lureWorldPos.x,
          st.lureWorldPos.z,
          splashStrength,
          st.phase === 'fight' ? 'fish_thrash' : 'default'
        );
      }
      this.prevSplashPulse = st.splashPulse;

      if (
        st.lureVisible &&
        st.phase === 'in_water' &&
        st.lureWorldPos.y > -0.35 &&
        (st.isReeling || st.rodPitchImpulse > 0.18) &&
        elapsed >= this.nextLureWakeTime
      ) {
        const surfFactor = Math.max(0.2, 1.0 - Math.max(0, -st.lureWorldPos.y) / 0.35);
        this.emitWaterRipple(
          st.lureWorldPos.x,
          st.lureWorldPos.z,
          (0.22 + (st.isReeling ? 0.12 : 0.18)) * surfFactor,
          'default'
        );
        this.nextLureWakeTime = elapsed + 0.28;
      }

      if (
        st.fishVisual &&
        st.phase === 'fight' &&
        st.lureWorldPos.y > -0.95 &&
        elapsed >= this.nextFishRippleTime
      ) {
        const prox = Math.max(0.18, 1.0 - Math.max(0, -st.lureWorldPos.y) / 0.95);
        const massBoost = Math.min(1.35, 0.65 + Math.sqrt(Math.max(0.05, st.fishVisual.weightKg)) * 0.35);
        const thrashPower = (st.fishVisual.isBursting ? 1.05 : 0.56) * prox * massBoost;
        this.emitWaterRipple(st.lureWorldPos.x, st.lureWorldPos.z, thrashPower, 'fish_thrash');
        if (st.fishVisual.isBursting) {
          this.emitWaterRipple(
            st.lureWorldPos.x + (Math.random() - 0.5) * 0.65,
            st.lureWorldPos.z + (Math.random() - 0.5) * 0.65,
            thrashPower * 0.72,
            'default'
          );
        }
        this.nextFishRippleTime = elapsed + (st.fishVisual.isBursting ? 0.19 : 0.36);
      }

      // Occasional ambient fish-rise ripples driven by total lake fish activity
      if (elapsed >= this.nextAmbientRippleTime) {
        if (st.phase === 'fight' || this.surfaceStrike !== null) {
          this.nextAmbientRippleTime = elapsed + 1.8;
        } else {
          const rawScore =
            typeof st.overallActivityScore === 'number' && Number.isFinite(st.overallActivityScore)
              ? st.overallActivityScore
              : st.activity === 'active'
              ? 78
              : st.activity === 'neutral'
              ? 50
              : 22;
          const act01 = Math.max(0, Math.min(1, (rawScore - 15) / 75));
          const minGapS = 14.0 - act01 * 10.6;
          const maxGapS = 24.0 - act01 * 16.8;
          this.nextAmbientRippleTime = elapsed + minGapS + Math.random() * (maxGapS - minGapS);

          const isValidRippleWater = (wx: number, wz: number): boolean => {
            const inBorder = this.isPointInWaterBorder(wx, wz, 1.5);
            return (
              inBorder === true ||
              (inBorder === null &&
                signedDistanceToLakeShore(this.lakeId, wx, wz) > 1.8 &&
                getLakeDepthFor(this.lakeId, wx, wz) >= 0.45)
            );
          };

          const viewYaw = st.spot.facingYaw + st.aimYawOffsetRad + st.lookYawOffsetRad;
          for (let attempt = 0; attempt < 8; attempt++) {
            const angle = viewYaw + (Math.random() - 0.5) * 1.55;
            const distM = 7 + Math.random() * 44;
            const rx = st.spot.x - Math.sin(angle) * distM;
            const rz = st.spot.z - Math.cos(angle) * distM;
            if (!isValidRippleWater(rx, rz)) continue;

            const intensity = 0.36 + Math.random() * (0.22 + act01 * 0.14);
            this.emitWaterRipple(rx, rz, intensity, 'ambient_rise');
            if (act01 > 0.45 && Math.random() < 0.18) {
              const pairAngle = Math.random() * Math.PI * 2;
              const pairDist = 0.8 + Math.random() * 1.4;
              const px = rx + Math.cos(pairAngle) * pairDist;
              const pz = rz + Math.sin(pairAngle) * pairDist;
              if (isValidRippleWater(px, pz)) {
                this.emitWaterRipple(px, pz, intensity * 0.65, 'ambient_rise');
              }
            }
            break;
          }
        }
      }

      if (st.splashPulse > 0.01) {
        this.splashRing.visible = true;
        this.splashRing.position.set(st.lureWorldPos.x, 0.08, st.lureWorldPos.z);
        const s = 0.45 + (1 - st.splashPulse) * 1.8;
        this.splashRing.scale.setScalar(s);
        // Subtle foam accent so the real 3D shader displacement waves lead the visual!
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = st.splashPulse * 0.34;
      } else {
        this.splashRing.visible = false;
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }

    if (this.currentQuality === 'low') {
      if (this.planarReflRT) {
        this.ensurePlanarReflectionTarget();
      }
      if (this.sceneDepthRT) {
        this.ensureSceneDepthTarget();
      }
    } else if (!this.terrainGrid.isEmpty) {
      const camMoved =
        this.camera.position.distanceToSquared(this.lastReflCamPos) > 0.0004 ||
        1 - Math.abs(this.camera.quaternion.dot(this.lastReflCamQuat)) > 0.00002;
      const reflStride = camMoved
        ? this.currentQuality === 'high'
          ? 2
          : 3
        : 6;
      this.planarReflFrame = (this.planarReflFrame + 1) % reflStride;
      if (this.planarReflDirty || this.planarReflFrame === 0) {
        this.renderPlanarWaterReflection(
          this.lastCamLookTarget.x,
          this.lastCamLookTarget.y,
          this.lastCamLookTarget.z
        );
      }
      this.renderSceneDepthPass();
    }

    if (this.renderer.shadowMap.enabled && this.shadowMapDirty) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowMapDirty = false;
    }

    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      // ignore transient GPU glitch so the animation loop stays alive
    }
  };

  private buildWaterGeometry(segX: number, segZ: number): THREE.PlaneGeometry {
    const lakeCfg = getLakeConfig(this.lakeId);
    const pad = this.lakeId === 'lisi_lake' ? 24 : 48;
    const waterW = lakeCfg.maxX - lakeCfg.minX + pad * 2;
    const waterD = lakeCfg.maxZ - lakeCfg.minZ + pad * 2;
    const cx = (lakeCfg.minX + lakeCfg.maxX) * 0.5;
    const cz = (lakeCfg.minZ + lakeCfg.maxZ) * 0.5;
    const waterGeo = new THREE.PlaneGeometry(waterW, waterD, segX, segZ);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(cx, 0, cz);
    const wPos = waterGeo.attributes.position;
    const shoreDists = new Float32Array(wPos.count);
    const waterDepths = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wz = wPos.getZ(i);
      const sd = signedDistanceToLakeShore(this.lakeId, wx, wz);
      shoreDists[i] = sd;
      if (sd <= 0) {
        waterDepths[i] = 0;
      } else {
        const t = Math.min(1, sd / 2.2);
        const edgeSmooth = t * t * (3 - 2 * t);
        waterDepths[i] = Math.max(0, getLakeDepthFor(this.lakeId, wx, wz) * edgeSmooth);
      }
    }
    waterGeo.setAttribute('aShoreDist', new THREE.BufferAttribute(shoreDists, 1));
    waterGeo.setAttribute('aWaterDepth', new THREE.BufferAttribute(waterDepths, 1));
    waterGeo.setAttribute('aGeomDepth', new THREE.BufferAttribute(new Float32Array(waterDepths), 1));

    // Prune dry inland triangles where all 3 vertices are >12m from water (big mobile GPU win!)
    const origIdx = waterGeo.getIndex();
    if (origIdx) {
      const kept: number[] = [];
      const arr = origIdx.array;
      for (let i = 0; i < arr.length; i += 3) {
        const a = arr[i];
        const b = arr[i + 1];
        const c = arr[i + 2];
        if (shoreDists[a] >= -12.0 || shoreDists[b] >= -12.0 || shoreDists[c] >= -12.0) {
          kept.push(a, b, c);
        }
      }
      if (kept.length > 0 && kept.length < arr.length) {
        waterGeo.setIndex(kept);
      }
    }
    return waterGeo;
  }

  private getTargetPixelRatio(quality: GraphicsQuality): number {
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const maxDpr =
      quality === 'low'
        ? 1.0
        : quality === 'medium'
        ? isMobile
          ? 1.35
          : 1.5
        : isMobile
        ? 1.65
        : 2.0;
    return Math.min(window.devicePixelRatio || 1, maxDpr);
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    if (this.currentQuality === quality) return;
    this.currentQuality = quality;

    this.renderer.setPixelRatio(this.getTargetPixelRatio(quality));
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight)
    );

    const shadowsOn = quality !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    if (shadowsOn) {
      const targetSize = quality === 'high' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.width !== targetSize) {
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
      }
      const sBound = quality === 'high' ? 88 : 60;
      this.sunLight.shadow.camera.left = -sBound;
      this.sunLight.shadow.camera.right = sBound;
      this.sunLight.shadow.camera.top = sBound;
      this.sunLight.shadow.camera.bottom = -sBound;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    this.rebuildSkyEnvironmentMap(this.skyUniforms.uNightFactor.value);
    this.updateActiveLampLights(
      this.latestState?.spot.x ?? 0,
      this.latestState?.spot.z ?? 0,
      true
    );

    const [segX, segZ] = GFX_WATER_SEGS[quality];
    const nextWaterGeo = this.buildWaterGeometry(segX, segZ);
    const oldWaterGeo = this.waterMesh.geometry;
    this.waterMesh.geometry = nextWaterGeo;
    oldWaterGeo.dispose();
    if (!this.terrainGrid.isEmpty) {
      this.bakeWaterGeometryDepthFade();
      this.rebuildInstancedShorelineDetails();
    }
    const useNorm = quality !== 'low';
    for (let i = 0; i < this.terrainShaderHandles.length; i++) {
      this.terrainShaderHandles[i].normalStrength.value = useNorm ? 1.0 : 0.0;
    }
    for (let i = 0; i < this.propNormalEntries.length; i++) {
      const entry = this.propNormalEntries[i];
      entry.mat.normalMap = useNorm ? entry.normalTex : null;
      entry.mat.needsUpdate = true;
    }

    this.planarReflDirty = true;
    this.sceneDepthDirty = true;
    this.shadowMapDirty = true;
    if (quality === 'low') {
      this.ensurePlanarReflectionTarget();
      this.ensureSceneDepthTarget();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubTackleReady?.();
    this.unsubTackleReady = null;
    this.stopCatchShowcase();
    this.clearSurfaceStrike();
    for (const [, entry] of this.partyMeshes.entries()) {
      this.scene.remove(entry.group);
      this.disposeObject3D(entry.group);
    }
    this.partyMeshes.clear();
    this.animatedFish?.dispose();
    this.animatedFish = null;
    this.clearShorelineDetails();
    this.terrainShaderHandles.length = 0;
    this.propNormalEntries.length = 0;
    this.envTextures?.dispose();
    this.envTextures = null;
    this.planarReflRT?.dispose();
    this.planarReflRT = null;
    this.sceneDepthRT?.depthTexture?.dispose();
    this.sceneDepthRT?.dispose();
    this.sceneDepthRT = null;
    this.sceneDepthMaterial.dispose();
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.pmremGenerator?.dispose();
    this.pmremGenerator = null;
    this.sharedLampHaloMat?.dispose();
    this.sharedLampHaloMat = null;
    this.sharedMistMat?.dispose();
    this.sharedMistMat = null;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
