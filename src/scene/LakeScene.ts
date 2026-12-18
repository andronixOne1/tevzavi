import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getLureColorById } from '../data/lureColors';
import type {
  BaseSpeciesId,
  FishActivityLevel,
  FishingSpot,
  LureSpec,
  RigSpec,
  TackleLoadout,
} from '../data/tackle';
import {
  LISI_WORLD_HALF_X,
  LISI_WORLD_HALF_Z,
  signedDistanceToLisiShore,
} from '../data/lisiMap';
import type { LightPhase, WeatherCondition } from '../engine/lisiScanner';
import {
  createMistWispTexture,
  createSoftGlowSpriteTexture,
  createWoodPlankTexture,
} from './valheimTextures';
import {
  createAnimatedFishInstance,
  preloadFishModels,
  type AnimatedFishInstance,
} from './fishAssetLoader';

export interface SceneVisualState {
  spot: FishingSpot;
  aimYawOffsetRad: number;
  /** Gyroscope free-look camera offsets (rad) */
  lookYawOffsetRad: number;
  lookPitchOffsetRad: number;
  loadout: TackleLoadout;
  activity: FishActivityLevel;
  weather: {
    condition: WeatherCondition;
    cloudCoverPct: number;
    windSpeedKmh: number;
    lightPhase: LightPhase;
  };
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight' | 'snagged';
  isReeling: boolean;
  retrieveSpeed: 1 | 2 | 3;
  crosshairDistanceM: number;
  lureWorldPos: { x: number; y: number; z: number };
  lureVisible: boolean;
  rodBendLoad: number;
  rodLateralLoad: number;
  /** 0..1 erratic head-shake tremor on the rod tip */
  rodShakeAmplitude: number;
  tipBiteDip: number;
  rodPitchImpulse: number;
  rodRollImpulse: number;
  /** Relative horizontal gyro swing (rad) so rod moves left/right while camera is locked during reeling */
  rodYawGyro: number;
  /** 0.18 (heavy overloaded smoothing) .. 1.0 (optimal) .. 2.0 (sharp under-test) */
  rodTipResponsiveness: number;
  lineSlack: number;
  rodBroken: boolean;
  splashPulse: number;
  fishVisual: {
    speciesId: BaseSpeciesId;
    weightKg: number;
    headingYaw: number;
    isBursting: boolean;
  } | null;
}

const GUIDE_T_POSITIONS = [0.22, 0.36, 0.5, 0.63, 0.75, 0.87, 0.96];

const RATIO_ACCENT: Record<string, string> = {
  pg: '#eab308',
  std: '#cbd5e1',
  hg: '#ef4444',
  xg: '#38bdf8',
};

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uCloudCover;
  uniform float uTime;
  varying vec3 vWorldPosition;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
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
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(13.7, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = clamp(dir.y, 0.0, 1.0);
    // Valheim-like warm atmospheric horizon band blending into deep Nordic/Caucasus zenith
    vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.48));

    // Shining sun disk + painterly Valheim atmospheric bloom halo
    float sunVis = 1.0 - clamp(uCloudCover * 0.78, 0.0, 0.85);
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float wideScatter = pow(sunDot, 4.0) * 0.28 * sunVis;
    float halo = pow(sunDot, 14.0) * 0.46 * sunVis;
    float glow = pow(sunDot, 95.0) * 0.92 * sunVis;
    float core = smoothstep(0.9980, 0.9993, sunDot) * 2.4 * sunVis;
    sky += uSunColor * (wideScatter + halo + glow + core);

    // Stylized drifting Valheim clouds
    if (dir.y > 0.015 && uCloudCover > 0.04) {
      vec2 cloudUv = dir.xz / (dir.y + 0.20) * 1.35 + vec2(uTime * 0.012, uTime * 0.007);
      float n = fbm(cloudUv);
      float thresh = mix(0.74, 0.22, uCloudCover);
      float cMask = smoothstep(thresh, thresh + 0.25, n) * smoothstep(0.015, 0.22, dir.y);
      vec3 cloudBright = mix(vec3(0.98, 0.96, 0.92), vec3(0.58, 0.62, 0.67), uCloudCover * 0.72);
      vec3 cloudShade = mix(uHorizonColor * 0.78, vec3(0.30, 0.35, 0.42), uCloudCover * 0.78);
      vec3 cloudCol = mix(cloudShade, cloudBright, smoothstep(0.35, 0.82, n) + pow(sunDot, 4.0) * 0.35 * sunVis);
      sky = mix(sky, cloudCol, cMask * (0.48 + 0.48 * uCloudCover));
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWind;
  attribute float aShoreDist;
  varying vec3 vWorldPos;
  varying float vWaveH;
  varying float vShoreDist;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float chop = 0.42 + uWind * 1.25;
    float shoreCalm = clamp(aShoreDist / 10.0, 0.2, 1.0);
    float w1 = sin(wp.x * 0.24 + uTime * (1.5 + uWind * 1.15)) * 0.038;
    float w2 = cos(wp.z * 0.29 + uTime * (1.25 + uWind * 0.85)) * 0.032;
    float w3 = sin((wp.x * 0.16 + wp.z * 0.21) - uTime * (1.7 + uWind)) * 0.024;
    float wave = (w1 + w2 + w3) * chop * shoreCalm;
    wp.y += wave;
    vWaveH = wave;
    vShoreDist = aShoreDist;
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uWind;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uCloudCover;
  varying vec3 vWorldPos;
  varying float vWaveH;
  varying float vShoreDist;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float chop = 0.48 + uWind * 1.25;
    float t = uTime * (1.45 + uWind * 1.05);

    // Rich Valheim-style layered water ripples
    float nx = cos(vWorldPos.x * 0.52 + t) * 0.055
             + cos(vWorldPos.x * 1.45 - t * 1.35 + vWorldPos.z * 0.72) * 0.034
             + sin(vWorldPos.x * 2.8 + vWorldPos.z * 2.4 + t * 2.1) * 0.015;
    float nz = -sin(vWorldPos.z * 0.58 + t * 0.92) * 0.055
             + sin(vWorldPos.z * 1.5 + t * 1.2 - vWorldPos.x * 0.65) * 0.034
             + cos(vWorldPos.z * 2.6 - vWorldPos.x * 2.1 - t * 1.9) * 0.015;
    vec3 N = normalize(vec3(-nx * chop, 1.0, -nz * chop));

    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.07 + 0.93 * pow(1.0 - NdotV, 3.4);

    float shallowMix = 1.0 - smoothstep(1.0, 26.0, vShoreDist);
    vec3 waterBody = mix(uDeepColor, uShallowColor, shallowMix);

    // Stylized Valheim shoreline foam lapping gently against reeds & gravel banks
    float foamWave = sin(vShoreDist * 2.6 - uTime * 2.2 + vWorldPos.x * 0.35 + vWorldPos.z * 0.35);
    float shoreFoam = (1.0 - smoothstep(0.0, 3.2, vShoreDist)) * smoothstep(0.05, 0.75, foamWave) * 0.55;

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), mix(150.0, 46.0, clamp(uWind, 0.0, 1.0)));
    float sunVis = 1.0 - clamp(uCloudCover * 0.75, 0.0, 0.85);
    vec3 specular = uSunColor * spec * 1.55 * sunVis;

    float crest = smoothstep(0.052, 0.105, vWaveH) * clamp(uWind - 0.22, 0.0, 1.0) * 0.32;
    vec3 col = mix(waterBody, uSkyColor, clamp(fresnel * 0.78, 0.0, 0.82)) + specular + vec3(crest + shoreFoam * 0.72);

    // Match scene exponential atmospheric mist so distant lake blends seamlessly into Valheim hills
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

    float alpha = mix(0.52, 0.84, max(fresnel, shoreFoam));
    gl_FragColor = vec4(col, alpha);
  }
`;

export class LakeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private dockLanternLight: THREE.PointLight;
  private dockLanternGlassMat: THREE.MeshBasicMaterial | null = null;
  private dockLanternHalo: THREE.Sprite | null = null;

  private lampGlassMats: THREE.MeshBasicMaterial[] = [];
  private glbEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
  private lampHalos: THREE.Sprite[] = [];
  private lampLights: THREE.PointLight[] = [];
  private mistSprites: Array<{ sprite: THREE.Sprite; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  private dustPoints: THREE.Points | null = null;
  private reedStalks: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];

  private skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uCloudCover: { value: number };
    uTime: { value: number };
  };
  private waterUniforms: {
    uTime: { value: number };
    uWind: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uCloudCover: { value: number };
  };
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly rainCount = 300;

  private waterMesh: THREE.Mesh;

  // Angler dock & rod rig
  private anglerGroup: THREE.Group;
  private rodPivot: THREE.Group;
  private rodButtAccent: THREE.Mesh;
  private rodBlankMesh: THREE.Mesh;
  private rodGuides: THREE.Mesh[] = [];
  private rodTipAnchor: THREE.Object3D;
  private reelGroup: THREE.Group;
  private reelHandlePivot: THREE.Group | null = null;
  private reelRotorPivot: THREE.Group | null = null;
  private animatedFish: AnimatedFishInstance | null = null;
  private fishLoadSeq = 0;

  // Fishing line
  private fishingLine: THREE.Line;
  private fishingLinePositions: Float32Array;
  private readonly lineSegments = 26;

  // Detailed Lure & 3D Hooked Fish
  private lureGroup: THREE.Group;
  private fishGroup: THREE.Group;
  private fishTailPivot: THREE.Group | null = null;
  private currentFishKey = '';

  private splashRing: THREE.Mesh;
  private crosshairGroup: THREE.Group;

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
  private camEaseBlend = 1.0;
  private smoothRodPitchX = 0.22;
  private smoothRodYawY = 0;
  private lastAnimTime = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#96b5c4', 0.0034);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(82, width / height, 0.08, 720);
    preloadFishModels();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // ==================== VALHEIM GOLDEN-HOUR SKY & SUN ====================
    const sunDirection = new THREE.Vector3(0.55, 0.28, -0.78).normalize();
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color('#245582') },
      uHorizonColor: { value: new THREE.Color('#d9c4a3') },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#ffe4a8') },
      uCloudCover: { value: 0.35 },
      uTime: { value: 0 },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(560, 32, 20),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.scene.add(skyDome);

    // Rich Valheim warm-sun vs cool-sky lighting with soft shadows
    this.hemiLight = new THREE.HemisphereLight('#cde4f5', '#344732', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffebb8', 2.35);
    this.sunLight.position.copy(sunDirection).multiplyScalar(190);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 360;
    const sBound = 95;
    this.sunLight.shadow.camera.left = -sBound;
    this.sunLight.shadow.camera.right = sBound;
    this.sunLight.shadow.camera.top = sBound;
    this.sunLight.shadow.camera.bottom = -sBound;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build real Lisi Lake Valheim-style sculpted terrain, promenade, lamp posts, pier, bathhouse & foliage
    this.buildLisiLakeValheimWorld();

    // ==================== VALHEIM STYLIZED GLSL WATER ====================
    const waterW = LISI_WORLD_HALF_X * 2 + 24;
    const waterD = LISI_WORLD_HALF_Z * 2 + 24;
    const waterGeo = new THREE.PlaneGeometry(waterW, waterD, 92, 72);
    waterGeo.rotateX(-Math.PI / 2);
    const wPos = waterGeo.attributes.position;
    const shoreDists = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) {
      const sd = signedDistanceToLisiShore(wPos.getX(i), wPos.getZ(i));
      shoreDists[i] = Math.max(0, sd);
    }
    waterGeo.setAttribute('aShoreDist', new THREE.BufferAttribute(shoreDists, 1));

    this.waterUniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.3 },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#ffebb8') },
      uSkyColor: { value: new THREE.Color('#a4c8d8') },
      uDeepColor: { value: new THREE.Color('#0c3b4f') },
      uShallowColor: { value: new THREE.Color('#2c786c') },
      uFogColor: { value: new THREE.Color('#96b5c4') },
      uFogDensity: { value: 0.0034 },
      uCloudCover: { value: 0.35 },
    };
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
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

    // ==================== ANGLER GROUP (VALHEIM DOCK + DETAILED ROD + REEL) ====================
    this.anglerGroup = new THREE.Group();
    this.scene.add(this.anglerGroup);

    this.dockLanternLight = new THREE.PointLight('#ffaa44', 1.4, 16, 1.7);
    this.buildAnglerDock();

    this.rodPivot = new THREE.Group();
    this.rodPivot.position.set(0.32, 1.38, -0.35);
    this.anglerGroup.add(this.rodPivot);

    const corkMat = new THREE.MeshStandardMaterial({ color: '#b5895a', roughness: 0.85 });
    const evaMat = new THREE.MeshStandardMaterial({ color: '#1a2433', roughness: 0.88 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.88, roughness: 0.18 });

    const rearGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.14, 10), evaMat);
    rearGrip.rotation.x = Math.PI / 2;
    rearGrip.position.set(0, 0, 0.24);
    this.rodPivot.add(rearGrip);

    const splitShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.0085, 0.14, 8), evaMat);
    splitShaft.rotation.x = Math.PI / 2;
    splitShaft.position.set(0, 0, 0.12);
    this.rodPivot.add(splitShaft);

    const foreGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.15, 10), corkMat);
    foreGrip.rotation.x = Math.PI / 2;
    foreGrip.position.set(0, 0, -0.02);
    this.rodPivot.add(foreGrip);

    const reelSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 10), chromeMat);
    reelSeat.rotation.x = Math.PI / 2;
    reelSeat.position.set(0, 0, 0.04);
    this.rodPivot.add(reelSeat);

    this.rodButtAccent = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0095, 0.011, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: '#34d399', roughness: 0.28, metalness: 0.45 })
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
      roughness: 0.26,
      metalness: 0.42,
    });
    this.rodBlankMesh = new THREE.Mesh(new THREE.BufferGeometry(), blankMat);
    this.rodPivot.add(this.rodBlankMesh);

    const guideMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });
    for (let i = 0; i < GUIDE_T_POSITIONS.length; i++) {
      const r = 0.017 - i * 0.0018;
      const gMesh = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.0045, r), 0.0016, 6, 12), guideMat);
      this.rodPivot.add(gMesh);
      this.rodGuides.push(gMesh);
    }

    // Invisible tip anchor (no sphere/ball on the rod tip!)
    this.rodTipAnchor = new THREE.Object3D();
    this.rodPivot.add(this.rodTipAnchor);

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
      new THREE.RingGeometry(0.28, 0.48, 28),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.splashRing.rotation.x = -Math.PI / 2;
    this.splashRing.position.y = 0.07;
    this.scene.add(this.splashRing);

    this.crosshairGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.26, 18),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    innerDot.rotation.x = -Math.PI / 2;
    innerDot.position.y = 0.02;
    this.crosshairGroup.add(outerRing, innerDot);
    this.crosshairGroup.position.y = 0.09;
    this.crosshairGroup.visible = false;
    this.scene.add(this.crosshairGroup);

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
    const modelUrl = `${import.meta.env.BASE_URL}models/lisi_lake_valheim.glb`;

    loader.load(
      modelUrl,
      (gltf) => {
        if (this.disposed) return;
        const root = gltf.scene;

        // Align 1:1 Blender Lisi Lake (899m x 697m, center X=-231.15, Z=-357.65)
        // cleanly onto lisiMap.ts gameplay coordinates (213m x 136m, center X=+0.5, Z=-2.0)
        // while keeping water level at Y = 0.0 right up to the pier!
        const scaleX = 0.237;
        const scaleY = 0.42;
        const scaleZ = 0.195;
        root.scale.set(scaleX, scaleY, scaleZ);
        root.position.set(55.27, 0.0, 67.8);
        root.updateMatrixWorld(true);

        const seenEmissive = new Set<THREE.MeshStandardMaterial>();
        let lightPostIdx = 0;

        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const name = child.name || '';
            const isGround =
              name.includes('Terrain') ||
              name.includes('Track') ||
              name.includes('Pier') ||
              name.includes('Pebbles') ||
              name.includes('Rocks') ||
              name.includes('RipRap');

            child.receiveShadow = true;
            child.castShadow = !isGround || name.includes('Pier');

            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (!m) continue;
              if (m instanceof THREE.MeshStandardMaterial) {
                if (m.map) {
                  // Enforce crisp Valheim nearest-neighbor pixel filtering
                  m.map.magFilter = THREE.NearestFilter;
                  m.map.minFilter = THREE.NearestMipmapLinearFilter;
                  m.map.needsUpdate = true;
                }
                const mName = m.name || '';
                if (mName.includes('Mat_Lamp_Glow') || mName.includes('Mat_Cafe_Window')) {
                  if (!seenEmissive.has(m)) {
                    seenEmissive.add(m);
                    this.glbEmissiveMats.push({
                      mat: m,
                      baseIntensity: mName.includes('Mat_Lamp_Glow') ? 3.2 : 1.6,
                    });
                  }
                }
              }
            }
          }

          // Hook up lakeside light posts to LakeScene dynamic dusk/night glow halos & PointLights
          if (child.name && child.name.startsWith('Lisi_LightPost_')) {
            const worldPos = new THREE.Vector3();
            child.getWorldPosition(worldPos);
            const bulbY = worldPos.y + 5.1 * scaleY;

            const haloMat = new THREE.SpriteMaterial({
              map: glowTex,
              color: '#ffb74d',
              transparent: true,
              opacity: 0.5,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            });
            const halo = new THREE.Sprite(haloMat);
            halo.position.set(worldPos.x, bulbY, worldPos.z);
            halo.scale.set(2.4, 2.4, 1);
            this.scene.add(halo);
            this.lampHalos.push(halo);

            // Real warm PointLight pools on every 3rd lakeside light post (mobile-friendly budget)
            if (lightPostIdx % 3 === 0) {
              const ptLight = new THREE.PointLight('#ffaa44', 0.9, 28, 1.6);
              ptLight.position.set(worldPos.x, bulbY - 0.15, worldPos.z);
              this.scene.add(ptLight);
              this.lampLights.push(ptLight);
            }
            lightPostIdx++;
          }
        });

        this.scene.add(root);

        // Immediately sync loaded lamps/windows with current weather & time-of-day
        if (this.latestState) {
          this.applyWeatherAtmosphere(this.latestState.weather);
        }
      },
      undefined,
      (err) => {
        console.error('[LakeScene] Failed to load lisi_lake_valheim.glb:', err);
      }
    );

    // Drifting Valheim lake mist wisps & floating golden pollen/firefly motes
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 16; i++) {
      const mx = (rand() - 0.5) * 170;
      const mz = (rand() - 0.5) * 110;
      const mistMat = new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mistMat);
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
      motePos[i * 3] = (rand() - 0.5) * 210;
      motePos[i * 3 + 1] = 1.0 + rand() * 11;
      motePos[i * 3 + 2] = (rand() - 0.5) * 150;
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

  private buildAnglerDock(): void {
    const woodTex = createWoodPlankTexture(2, 1);
    const glowTex = createSoftGlowSpriteTexture();
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#463120', roughness: 0.92 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1e262e', metalness: 0.7, roughness: 0.4 });
    const dockGroup = new THREE.Group();

    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.09, 0.34), woodMat);
      plank.position.set(0, 0.0, 0.85 - i * 0.37);
      plank.receiveShadow = true;
      dockGroup.add(plank);
    }
    for (const [px, pz] of [
      [-1.18, -0.95],
      [1.18, -0.95],
      [-1.18, 0.72],
      [1.18, 0.72],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 2.4, 7), postMat);
      post.position.set(px, -0.92, pz);
      dockGroup.add(post);
    }

    // Small warm Valheim dockside lantern on the left piling
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.35, 6), ironMat);
    lPost.position.set(-1.18, 0.72, -0.95);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 6), ironMat);
    lCap.position.set(-1.18, 1.48, -0.95);
    this.dockLanternGlassMat = new THREE.MeshBasicMaterial({ color: '#ffd080' });
    const lGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.065, 0.2, 6),
      this.dockLanternGlassMat
    );
    lGlass.position.set(-1.18, 1.34, -0.95);
    this.dockLanternHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffb74d',
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dockLanternHalo.position.set(-1.18, 1.34, -0.95);
    this.dockLanternHalo.scale.set(1.3, 1.3, 1);

    this.dockLanternLight.position.set(-1.18, 1.4, -0.95);
    dockGroup.add(lPost, lCap, lGlass, this.dockLanternHalo, this.dockLanternLight);

    this.anglerGroup.add(dockGroup);
  }

  private buildDetailedReel(size: number, ratioId: string): void {
    while (this.reelGroup.children.length > 0) {
      this.reelGroup.remove(this.reelGroup.children[0]);
    }
    const scale = 0.74 + ((size - 1000) / 7000) * 0.78;
    const accentHex = RATIO_ACCENT[ratioId] ?? '#cbd5e1';

    const bodyMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.68, roughness: 0.28 });
    const spoolMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.88, roughness: 0.2 });
    const braidSpoolMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.72, roughness: 0.24 });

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
      bodyMat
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
    const lenScale = Math.max(0.75, Math.min(2.2, lure.lengthMm / 65));
    const colHex = getLureColorById(lureColorId, lure.category).primaryHex || lure.colorHex;
    const lureMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: lure.category === 'spoon' ? 0.88 : 0.15,
    });
    const leadMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.35 });
    const hookMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 });

    if (lure.category === 'spoon') {
      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.11 * lenScale, 10, 8), lureMat);
      blade.scale.set(0.65, 0.22, 1.85);
      const treble = new THREE.Mesh(new THREE.ConeGeometry(0.06 * lenScale, 0.11 * lenScale, 3), hookMat);
      treble.rotation.x = Math.PI / 2;
      treble.position.set(0, 0, 0.21 * lenScale);
      this.lureGroup.add(blade, treble);
    } else if (lure.category === 'hardbait') {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08 * lenScale, 0.24 * lenScale, 6, 12), lureMat);
      body.rotation.x = Math.PI / 2;
      const belly = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055 * lenScale, 0.2 * lenScale, 6, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
      );
      belly.rotation.x = Math.PI / 2;
      belly.position.set(0, -0.035 * lenScale, 0);

      const lipDepth = (lure.targetRunDepthM ?? 1.5) > 2.5 ? 0.18 : 0.11;
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(0.11 * lenScale, 0.015, lipDepth * lenScale),
        new THREE.MeshPhongMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 })
      );
      lip.position.set(0, -0.04 * lenScale, -0.19 * lenScale);
      lip.rotation.x = 0.55;

      const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022 * lenScale, 6, 6), eyeMat);
      eyeL.position.set(0.068 * lenScale, 0.02 * lenScale, -0.11 * lenScale);
      const eyeR = eyeL.clone();
      eyeR.position.x = -0.068 * lenScale;

      this.lureGroup.add(body, belly, lip, eyeL, eyeR);
    } else {
      const softBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.065 * lenScale, 0.22 * lenScale, 6, 10), lureMat);
      softBody.rotation.x = Math.PI / 2;
      const paddleTail = new THREE.Mesh(new THREE.BoxGeometry(0.09 * lenScale, 0.12 * lenScale, 0.025), lureMat);
      paddleTail.position.set(0, -0.01, 0.19 * lenScale);
      paddleTail.rotation.x = 0.4;
      this.lureGroup.add(softBody, paddleTail);

      if (weightGrams > 0) {
        const wRadius = Math.max(0.045, Math.min(0.14, 0.042 + Math.pow(weightGrams, 0.34) * 0.026));
        if (rig.id === 'dropshot') {
          const dropLine = new THREE.Mesh(
            new THREE.CylinderGeometry(0.005, 0.005, 0.45, 5),
            new THREE.MeshBasicMaterial({ color: '#cbd5e1' })
          );
          dropLine.position.set(0, -0.24, 0);
          const dropSinker = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.1, 8), leadMat);
          dropSinker.position.set(0, -0.46, 0);
          this.lureGroup.add(dropLine, dropSinker);
        } else if (rig.id === 'texas' || rig.id === 'carolina') {
          const bullet = new THREE.Mesh(new THREE.ConeGeometry(wRadius * 0.85, wRadius * 2.0, 8), leadMat);
          bullet.rotation.x = -Math.PI / 2;
          bullet.position.set(0, 0, -(0.18 * lenScale + wRadius));
          this.lureGroup.add(bullet);
        } else {
          const head = new THREE.Mesh(new THREE.SphereGeometry(wRadius, 10, 10), leadMat);
          head.position.set(0, 0, -(0.15 * lenScale + wRadius * 0.6));
          this.lureGroup.add(head);
        }
      }
    }
  }

  private buildHookedFishMesh(speciesId: BaseSpeciesId, weightKg: number): void {
    const seq = ++this.fishLoadSeq;
    if (this.animatedFish) {
      this.animatedFish.dispose();
      this.animatedFish = null;
    }
    while (this.fishGroup.children.length > 0) {
      this.fishGroup.remove(this.fishGroup.children[0]);
    }
    this.fishTailPivot = null;

    // Realistic visual length scaled by weight
    const targetLen =
      speciesId === 'pike'
        ? Math.max(0.55, Math.min(2.2, 0.65 + Math.cbrt(weightKg) * 0.58))
        : Math.max(0.32, Math.min(1.1, 0.36 + Math.cbrt(weightKg) * 0.42));

    // Load the real PBR-textured, skeletally animated FBX fish model!
    createAnimatedFishInstance(speciesId, targetLen, false)
      .then((inst) => {
        if (seq !== this.fishLoadSeq) {
          inst.dispose();
          return;
        }
        while (this.fishGroup.children.length > 0) {
          this.fishGroup.remove(this.fishGroup.children[0]);
        }
        this.animatedFish = inst;
        inst.playMode('swim', 1.25);
        this.fishGroup.add(inst.root);
      })
      .catch(() => {
        // Fallback procedural mesh if FBX fails to load
        if (seq !== this.fishLoadSeq) return;
        const sc = Math.max(0.45, Math.min(2.1, 0.55 + Math.cbrt(weightKg) * 0.58));
        const bodyColor = speciesId === 'perch' ? '#5c8a28' : '#2e5c34';
        const finColor = speciesId === 'perch' ? '#dc2626' : '#6b705c';
        const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.2, flatShading: true });
        const finMat = new THREE.MeshStandardMaterial({ color: finColor, roughness: 0.5, flatShading: true });
        const stretchZ = speciesId === 'pike' ? 2.1 : 1.35;
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.18 * sc, 10, 8), bodyMat);
        body.scale.set(0.58, 0.88, stretchZ);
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

    let fogHex = '#96b5c4';
    let fogDensity = 0.0032;
    let lampGlow = 0.28; // Subtle daytime warmth, dramatic Valheim amber at dusk/night!

    if (weather.lightPhase === 'night') {
      this.skyUniforms.uTopColor.value.set('#071222');
      this.skyUniforms.uHorizonColor.value.set('#182a42');
      this.skyUniforms.uSunColor.value.set('#a8c4e0');
      fogHex = '#142336';
      fogDensity = 0.0052;
      this.sunLight.color.set('#93c5fd');
      this.sunLight.intensity = 0.52;
      this.hemiLight.intensity = 0.42;
      this.waterUniforms.uSkyColor.value.set('#1e3858');
      this.waterUniforms.uSunColor.value.set('#cbd5e1');
      lampGlow = 1.0;
    } else if (weather.lightPhase === 'dawn' || weather.lightPhase === 'dusk') {
      this.skyUniforms.uTopColor.value.set('#22456e');
      this.skyUniforms.uHorizonColor.value.set('#eda86e');
      this.skyUniforms.uSunColor.value.set('#ffd27a');
      fogHex = '#c79b78';
      fogDensity = 0.0038;
      this.sunLight.color.set('#ffcf86');
      this.sunLight.intensity = isRain ? 1.15 : 2.3;
      this.hemiLight.intensity = 0.82;
      this.waterUniforms.uSkyColor.value.set('#dfaa7e');
      this.waterUniforms.uSunColor.value.set('#ffe09e');
      lampGlow = 0.85;
    } else if (isRain || weather.condition === 'overcast') {
      this.skyUniforms.uTopColor.value.set(weather.condition === 'storm' ? '#2c3947' : '#4d606f');
      this.skyUniforms.uHorizonColor.value.set(weather.condition === 'storm' ? '#5c6b75' : '#8fa1ab');
      this.skyUniforms.uSunColor.value.set('#d5dee6');
      fogHex = weather.condition === 'storm' ? '#586670' : '#8598a3';
      fogDensity = isRain ? 0.0052 : 0.0039;
      this.sunLight.color.set('#d4dde6');
      this.sunLight.intensity = weather.condition === 'storm' ? 0.85 : 1.3;
      this.hemiLight.intensity = 0.84;
      this.waterUniforms.uSkyColor.value.set('#7a8e9c');
      this.waterUniforms.uSunColor.value.set('#e2e8f0');
      lampGlow = 0.62;
    } else {
      // Crisp Valheim golden-meadow daylight
      this.skyUniforms.uTopColor.value.set('#245a8f');
      this.skyUniforms.uHorizonColor.value.set('#d8c8aa');
      this.skyUniforms.uSunColor.value.set('#ffe6aa');
      fogHex = '#a6c0cc';
      fogDensity = 0.0029;
      this.sunLight.color.set('#ffebb8');
      this.sunLight.intensity = 2.35 - cloud01 * 0.55;
      this.hemiLight.intensity = 0.94;
      this.waterUniforms.uSkyColor.value.set('#a2c8de');
      this.waterUniforms.uSunColor.value.set('#ffebb8');
      lampGlow = 0.25;
    }

    this.scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    this.waterUniforms.uFogColor.value.set(fogHex);
    this.waterUniforms.uFogDensity.value = fogDensity;

    // Update all Lisi Lake lamp posts & dock lantern warmth dynamically
    const glassCol = new THREE.Color().lerpColors(
      new THREE.Color('#d4b78a'),
      new THREE.Color('#ffda7a'),
      lampGlow
    );
    for (const mat of this.lampGlassMats) {
      mat.color.copy(glassCol);
    }
    for (const item of this.glbEmissiveMats) {
      item.mat.emissiveIntensity = item.baseIntensity * (0.12 + lampGlow * 1.15);
    }
    for (const halo of this.lampHalos) {
      (halo.material as THREE.SpriteMaterial).opacity = 0.14 + lampGlow * 0.72;
    }
    for (const light of this.lampLights) {
      light.intensity = 0.1 + lampGlow * 2.2;
    }
    this.dockLanternLight.intensity = 0.15 + lampGlow * 1.9;
    if (this.dockLanternGlassMat) this.dockLanternGlassMat.color.copy(glassCol);
    if (this.dockLanternHalo) {
      (this.dockLanternHalo.material as THREE.SpriteMaterial).opacity = 0.15 + lampGlow * 0.7;
    }
  }

  public updateState(state: SceneVisualState): void {
    this.latestState = state;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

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
    elapsed: number
  ): THREE.Vector3 {
    const visualLen = Math.max(1.3, Math.min(2.75, lengthM)) * 0.92;
    const segLen = visualLen / this.rodSegments;
    const blankFlex = (1.38 - stiffness * 0.58) * Math.min(1.85, bendLoad);

    const baseDir = new THREE.Vector3(0, 0.04, -1).normalize();
    const targetDir = new THREE.Vector3();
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
    const segDir = new THREE.Vector3();
    for (let i = 1; i <= this.rodSegments; i++) {
      const t = i / this.rodSegments;
      const w = Math.min(1, Math.pow(t, curvePower) * tipAlign);
      segDir.lerpVectors(baseDir, targetDir, w);

      if (shakeDown > 0.001) {
        segDir.y -= Math.pow(t, 1.8) * shakeDown;
      }
      if (tipBiteDip > 0.001 && t > 0.62) {
        const tipT = (t - 0.62) / 0.38;
        segDir.y -= Math.pow(tipT, 1.5) * tipBiteDip * 0.45;
      }
      if (broken && t > 0.55) {
        segDir.set(0.25, -0.92, -0.22);
      }

      segDir.normalize();
      this.rodPoints[i]
        .copy(this.rodPoints[i - 1])
        .addScaledVector(segDir, segLen);
    }

    const curve = new THREE.CatmullRomCurve3(this.rodPoints);
    const tubularSegs = 22;
    const radialSegs = 7;
    const baseGeo = new THREE.TubeGeometry(curve, tubularSegs, 0.009, radialSegs, false);

    const posAttr = baseGeo.attributes.position;
    const center = new THREE.Vector3();
    const vtx = new THREE.Vector3();
    const ringVerts = radialSegs + 1;
    const colors = new Float32Array(posAttr.count * 3);
    const carbonCol = new THREE.Color('#192230');
    const wrapBandCol = new THREE.Color('#e2e8f0');
    const paintedTipCol = new THREE.Color(rodTipHex);
    if (isBiting) {
      paintedTipCol.lerp(new THREE.Color('#ffffff'), 0.45);
    }
    const ringCol = new THREE.Color();

    for (let ring = 0; ring <= tubularSegs; ring++) {
      const t = ring / tubularSegs;
      curve.getPointAt(t, center);
      const taper = 1.15 * (1 - t) + 0.28 * t;

      // Sleek carbon lower blank, crisp decorative silver thread wrap at ~79%, and painted colored tip section on top 20%
      if (t >= 0.81) {
        ringCol.copy(paintedTipCol);
      } else if (t >= 0.77) {
        ringCol.copy(wrapBandCol);
      } else {
        ringCol.copy(carbonCol);
      }

      for (let r = 0; r < ringVerts; r++) {
        const idx = ring * ringVerts + r;
        vtx.fromBufferAttribute(posAttr, idx);
        vtx.sub(center).multiplyScalar(taper).add(center);
        posAttr.setXYZ(idx, vtx.x, vtx.y, vtx.z);
        colors[idx * 3] = ringCol.r;
        colors[idx * 3 + 1] = ringCol.g;
        colors[idx * 3 + 2] = ringCol.b;
      }
    }
    baseGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    baseGeo.computeVertexNormals();
    this.rodBlankMesh.geometry.dispose();
    this.rodBlankMesh.geometry = baseGeo;

    const guidePos = new THREE.Vector3();
    for (let i = 0; i < this.rodGuides.length; i++) {
      const gt = GUIDE_T_POSITIONS[i];
      if (broken && gt > 0.55) {
        this.rodGuides[i].visible = false;
        continue;
      }
      this.rodGuides[i].visible = true;
      curve.getPointAt(gt, guidePos);
      const drop = 0.022 - i * 0.0022;
      this.rodGuides[i].position.set(guidePos.x, guidePos.y - drop, guidePos.z);
    }

    const tipLocal = this.rodPoints[this.rodSegments];
    this.rodTipAnchor.position.copy(tipLocal);
    return tipLocal;
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const elapsed = this.clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0.001, elapsed - this.lastAnimTime));
    this.lastAnimTime = elapsed;

    this.skyUniforms.uTime.value = elapsed;
    this.waterUniforms.uTime.value = elapsed;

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

    const st = this.latestState;
    if (st) {
      const wKey = `${st.weather.condition}_${st.weather.cloudCoverPct}_${st.weather.windSpeedKmh}_${st.weather.lightPhase}`;
      if (this.currentWeatherKey !== wKey) {
        this.applyWeatherAtmosphere(st.weather);
        this.currentWeatherKey = wKey;
      }

      // Keep sun shadow frustum centered near the angler for crisp local shadows
      this.sunLight.target.position.set(st.spot.x, 0, st.spot.z);
      this.sunLight.position
        .copy(this.skyUniforms.uSunDir.value)
        .multiplyScalar(170)
        .add(this.sunLight.target.position);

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

      // When pressing REEL: lock camera smoothly at its current angle (zero snap!)
      // When releasing REEL: gently ease the camera back to follow your gyro/rod angle
      if (st.isReeling && !this.wasReeling) {
        this.lockedCamYaw = this.smoothCamYaw ?? freeCamYaw;
        this.lockedCamPitchY = this.smoothCamPitchY;
        this.camEaseBlend = 0.0;
      } else if (!st.isReeling && this.wasReeling) {
        this.lockedCamYaw = null;
        this.lockedCamPitchY = null;
        this.camEaseBlend = 0.0; // Ramp smoothly back into following the rod/gyro
      }
      this.wasReeling = st.isReeling;
      this.camEaseBlend = Math.min(1.0, this.camEaseBlend + dt * 1.45);

      const targetCamYaw = st.isReeling && this.lockedCamYaw !== null ? this.lockedCamYaw : freeCamYaw;
      const targetPitchY =
        st.isReeling && this.lockedCamPitchY !== null ? this.lockedCamPitchY : freePitchY;

      if (this.smoothCamYaw === null) {
        this.smoothCamYaw = targetCamYaw;
        this.smoothCamPitchY = targetPitchY;
      } else {
        // Smooth S-curve ease during press/release transitions so it never feels snappy
        const easeScale = 0.35 + 0.65 * (this.camEaseBlend * this.camEaseBlend * (3 - 2 * this.camEaseBlend));
        let yawErr = targetCamYaw - this.smoothCamYaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        const yawRate = (Math.abs(yawErr) < 0.018 ? 1.4 : 4.0) * easeScale;
        this.smoothCamYaw += yawErr * (1 - Math.exp(-yawRate * dt));

        const pitchErr = targetPitchY - this.smoothCamPitchY;
        const pitchRate = (Math.abs(pitchErr) < 0.015 ? 1.4 : 4.0) * easeScale;
        this.smoothCamPitchY += pitchErr * (1 - Math.exp(-pitchRate * dt));
      }

      this.anglerGroup.position.set(st.spot.x, 1.0, st.spot.z);
      this.anglerGroup.rotation.y = castYaw + (this.smoothCamYaw - castYaw) * 0.25;

      const camOffset = new THREE.Vector3(0, 1.85, 0.45);
      camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.smoothCamYaw);
      this.camera.position.set(
        st.spot.x + camOffset.x,
        1.0 + camOffset.y,
        st.spot.z + camOffset.z
      );
      const lookDir = new THREE.Vector3(0, this.smoothCamPitchY, -1).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        this.smoothCamYaw
      );
      this.camera.lookAt(
        this.camera.position.x + lookDir.x * 25,
        this.camera.position.y + lookDir.y * 25,
        this.camera.position.z + lookDir.z * 25
      );

      if (this.currentRodColor !== st.loadout.rod.accentColor) {
        (this.rodButtAccent.material as THREE.MeshStandardMaterial).color.set(
          st.loadout.rod.accentColor
        );
        this.currentRodColor = st.loadout.rod.accentColor;
      }

      const reelKey = `${st.loadout.reel.size}_${st.loadout.gearRatio.id}`;
      if (this.currentReelKey !== reelKey) {
        this.buildDetailedReel(st.loadout.reel.size, st.loadout.gearRatio.id);
        this.currentReelKey = reelKey;
      }

      const lureKey = `${st.loadout.lure.id}_${st.loadout.lureColorId}_${st.loadout.rig.id}_${st.loadout.weight.grams}`;
      if (this.currentLureKey !== lureKey) {
        this.buildDetailedLure(
          st.loadout.lure,
          st.loadout.rig,
          st.loadout.weight.grams,
          st.loadout.lureColorId
        );
        this.currentLureKey = lureKey;
      }

      if (st.isReeling && this.reelHandlePivot && this.reelRotorPivot) {
        const spinRate = 0.16 * st.retrieveSpeed * st.loadout.gearRatio.retrieveMultiplier;
        this.reelHandlePivot.rotation.x -= spinRate;
        this.reelRotorPivot.rotation.z += spinRate * st.loadout.gearRatio.ratio * 0.35;
      }

      const idleBreath = Math.sin(elapsed * 2.1) * 0.015;
      const targetRodPitchX = 0.22 + idleBreath + st.rodPitchImpulse * 0.55;
      // Under-test = very sharp snappy tip; optimal = crisp; over-test = heavy sluggish smoothing
      const rodPitchSpeed =
        st.phase === 'fight'
          ? 3.8
          : Math.max(2.2, Math.min(26.0, 11.0 * st.rodTipResponsiveness));
      this.smoothRodPitchX += (targetRodPitchX - this.smoothRodPitchX) * (1 - Math.exp(-rodPitchSpeed * dt));
      this.rodPivot.rotation.x = this.smoothRodPitchX;
      this.rodPivot.rotation.z = -st.rodRollImpulse * 0.35;
      // While reeling (camera locked), gyroscope yaw directly swings the rod smoothly inside the view!
      const targetRodYawY =
        -st.rodRollImpulse * 0.25 + (st.isReeling ? Math.max(-0.65, Math.min(0.65, st.rodYawGyro * 0.72)) : 0);
      this.smoothRodYawY += (targetRodYawY - this.smoothRodYawY) * (1 - Math.exp(-9.0 * dt));
      this.rodPivot.rotation.y = this.smoothRodYawY;

      this.anglerGroup.updateMatrixWorld(true);
      let pullDirLocal: THREE.Vector3 | null = null;
      if (st.lureVisible && (st.phase === 'fight' || st.phase === 'bite' || st.rodBendLoad > 0.08)) {
        const targetLocal = new THREE.Vector3(
          st.lureWorldPos.x,
          st.lureWorldPos.y,
          st.lureWorldPos.z
        );
        this.rodPivot.worldToLocal(targetLocal);
        const visualLen = Math.max(1.3, Math.min(2.75, st.loadout.rod.lengthM)) * 0.92;
        const midBlank = new THREE.Vector3(0, 0.04, -visualLen * 0.55);
        pullDirLocal = targetLocal.sub(midBlank).normalize();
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
        elapsed
      );

      this.anglerGroup.updateMatrixWorld(true);
      const tipWorld = new THREE.Vector3();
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

      if (st.fishVisual) {
        const fKey = `${st.fishVisual.speciesId}_${st.fishVisual.weightKg.toFixed(1)}`;
        if (this.currentFishKey !== fKey) {
          this.buildHookedFishMesh(st.fishVisual.speciesId, st.fishVisual.weightKg);
          this.currentFishKey = fKey;
        }
        this.fishGroup.visible = true;
        this.fishGroup.position.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);
        this.fishGroup.rotation.y = st.fishVisual.headingYaw;
        if (this.animatedFish) {
          this.animatedFish.playMode('swim', st.fishVisual.isBursting ? 1.85 : 0.95);
          this.animatedFish.update(dt);
        } else if (this.fishTailPivot) {
          const tailFreq = st.fishVisual.isBursting ? 26 : 12;
          const tailAmp = st.fishVisual.isBursting ? 0.48 : 0.22;
          this.fishTailPivot.rotation.y = Math.sin(elapsed * tailFreq) * tailAmp;
        }
      } else {
        this.fishGroup.visible = false;
      }

      if (st.lureVisible) {
        this.lureGroup.visible = !st.fishVisual;
        this.lureGroup.position.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);
        this.lureGroup.rotation.y = castYaw + (st.isReeling ? Math.sin(elapsed * 22) * 0.28 : 0);

        this.fishingLine.visible = true;
        const lureVec = this.lureGroup.position;
        const dist = tipWorld.distanceTo(lureVec);
        const sag = st.lineSlack * Math.min(2.2, dist * 0.08);

        for (let i = 0; i <= this.lineSegments; i++) {
          const t = i / this.lineSegments;
          const lx = THREE.MathUtils.lerp(tipWorld.x, lureVec.x, t);
          const lz = THREE.MathUtils.lerp(tipWorld.z, lureVec.z, t);
          const parabola = 4 * t * (1 - t);
          const ly = THREE.MathUtils.lerp(tipWorld.y, lureVec.y, t) - parabola * sag;
          this.fishingLinePositions[i * 3] = lx;
          this.fishingLinePositions[i * 3 + 1] = ly;
          this.fishingLinePositions[i * 3 + 2] = lz;
        }
        this.fishingLine.geometry.attributes.position.needsUpdate = true;
      } else {
        this.lureGroup.visible = false;
        this.fishingLine.visible = false;
      }

      if (st.splashPulse > 0.01) {
        this.splashRing.position.set(st.lureWorldPos.x, 0.08, st.lureWorldPos.z);
        const s = 0.6 + (1 - st.splashPulse) * 4.5;
        this.splashRing.scale.setScalar(s);
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = st.splashPulse * 0.78;
      } else {
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
