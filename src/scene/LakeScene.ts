import * as THREE from 'three';
import { MAX_LAKE_DEPTH_M } from '../data/tackle';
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
  LISI_REED_CLUSTERS,
  LISI_SHORELINE_PTS,
  LISI_WORLD_HALF_X,
  LISI_WORLD_HALF_Z,
  getLisiLakeDepth,
  signedDistanceToLisiShore,
} from '../data/lisiMap';
import type { LightPhase, WeatherCondition } from '../engine/lisiScanner';
import {
  createBarkTexture,
  createGrassTerrainTexture,
  createMistWispTexture,
  createPineFoliageTexture,
  createPromenadeTexture,
  createSoftGlowSpriteTexture,
  createStoneTexture,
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

  private sampleLisiHillHeight(x: number, z: number, shoreDist: number): number {
    if (shoreDist >= 0) {
      return -getLisiLakeDepth(x, z);
    }
    const landDist = -shoreDist;
    // Gentle flat lakeside promenade shelf for the first 8m around the shore
    const promenadeFlat = Math.min(1, landDist / 4.0) * 0.95;
    const beyondPath = Math.max(0, landDist - 9.5);

    // Real Lisi Lake topography: steep Mukhattskaro / Lisi ridge on the North (-Z) & West (-X),
    // rolling pine slopes on South/East
    const northRidge = Math.max(0, -z / 150 + 0.35);
    const westRidge = Math.max(0, -x / 180 + 0.25);
    const ridgeBias = 0.55 + northRidge * 1.15 + westRidge * 0.72;

    const undulation =
      Math.sin(x * 0.024 + z * 0.017) * 4.2 +
      Math.cos(x * 0.048 - z * 0.036) * 2.4 +
      Math.sin(x * 0.09 + z * 0.08) * 0.9;

    const rise = Math.pow(beyondPath, 1.14) * 0.28 * ridgeBias;
    return promenadeFlat + rise + Math.min(1, beyondPath / 22) * undulation;
  }

  private buildLisiLakeValheimWorld(): void {
    const grassTex = createGrassTerrainTexture(34, 34);
    const stoneTex = createStoneTexture(3, 3);
    const woodTex = createWoodPlankTexture(2, 2);
    const barkTex = createBarkTexture();
    const foliageTex = createPineFoliageTexture();
    const pathTex = createPromenadeTexture(48, 1);
    const glowTex = createSoftGlowSpriteTexture();
    const mistTex = createMistWispTexture();

    // 1. CONTINUOUS SCULPTED VALHEIM TERRAIN (REAL LISI LAKE BASIN + SURROUNDING HILLS)
    const terrainW = 540;
    const terrainD = 460;
    const segX = 112;
    const segZ = 96;
    const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const deepBedCol = new THREE.Color('#0c2432');
    const midBedCol = new THREE.Color('#214a4c');
    const sandBankCol = new THREE.Color('#8e7f61');
    const meadowCol = new THREE.Color('#5a7542');
    const steppeCol = new THREE.Color('#7f7a4a'); // Georgian golden-olive Lisi hillside
    const rockSlopeCol = new THREE.Color('#5c5b56');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const sd = signedDistanceToLisiShore(vx, vz);
      const y = this.sampleLisiHillHeight(vx, vz, sd);
      pos.setY(i, y);

      if (sd >= 0) {
        const dFrac = Math.min(1, -y / MAX_LAKE_DEPTH_M);
        if (dFrac < 0.2) tmpCol.lerpColors(sandBankCol, midBedCol, dFrac / 0.2);
        else tmpCol.lerpColors(midBedCol, deepBedCol, (dFrac - 0.2) / 0.8);
      } else {
        const landDist = -sd;
        if (landDist < 5.5) {
          tmpCol.lerpColors(sandBankCol, meadowCol, landDist / 5.5);
        } else if (y > 22) {
          tmpCol.lerpColors(steppeCol, rockSlopeCol, Math.min(1, (y - 22) / 24));
        } else {
          const warmPatch = 0.5 + 0.5 * Math.sin(vx * 0.035 + vz * 0.028);
          tmpCol.lerpColors(meadowCol, steppeCol, warmPatch * 0.58 + Math.min(0.4, y / 30));
        }
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true, // Iconic Valheim crisp faceted stylized terrain!
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // 2. LISI LAKE GRAVEL/STONE PROMENADE TRACK AROUND THE SHORE
    const promenadePts: THREE.Vector3[] = [];
    for (let i = 0; i < LISI_SHORELINE_PTS.length; i++) {
      const [sx, sz] = LISI_SHORELINE_PTS[i];
      const len = Math.hypot(sx, sz) || 1;
      const px = sx + (sx / len) * 4.8;
      const pz = sz + (sz / len) * 4.8;
      const sd = signedDistanceToLisiShore(px, pz);
      const py = Math.max(0.85, this.sampleLisiHillHeight(px, pz, sd) + 0.08);
      promenadePts.push(new THREE.Vector3(px, py, pz));
    }
    const pathCurve = new THREE.CatmullRomCurve3(promenadePts, true);
    const pathSamples = 140;
    const pathHalfW = 2.0;
    const pathVerts: number[] = [];
    const pathUvs: number[] = [];
    const pathIndices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= pathSamples; i++) {
      const t = i / pathSamples;
      const pt = pathCurve.getPointAt(t);
      const tang = pathCurve.getTangentAt(t).normalize();
      const side = new THREE.Vector3().crossVectors(tang, up).normalize();
      const left = pt.clone().addScaledVector(side, -pathHalfW);
      const right = pt.clone().addScaledVector(side, pathHalfW);
      pathVerts.push(left.x, left.y, left.z, right.x, right.y, right.z);
      pathUvs.push(t * 48, 0, t * 48, 1);
      if (i < pathSamples) {
        const b = i * 2;
        pathIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const pathGeo = new THREE.BufferGeometry();
    pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathVerts, 3));
    pathGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pathUvs, 2));
    pathGeo.setIndex(pathIndices);
    pathGeo.computeVertexNormals();
    const pathMesh = new THREE.Mesh(
      pathGeo,
      new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.92, side: THREE.DoubleSide })
    );
    pathMesh.receiveShadow = true;
    this.scene.add(pathMesh);

    // 3. LAKESIDE LAMP POSTS AROUND LISI LAKE PROMENADE (28 WROUGHT-IRON LANTERNS!)
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#1f262e',
      metalness: 0.68,
      roughness: 0.42,
    });
    const lampCount = 28;
    for (let i = 0; i < lampCount; i++) {
      const t = i / lampCount;
      const pt = pathCurve.getPointAt(t);
      const tang = pathCurve.getTangentAt(t).normalize();
      const outward = new THREE.Vector3(pt.x, 0, pt.z).normalize();
      const lx = pt.x + outward.x * 2.4;
      const lz = pt.z + outward.z * 2.4;
      const ly = Math.max(0.85, this.sampleLisiHillHeight(lx, lz, signedDistanceToLisiShore(lx, lz)));

      const lampGroup = new THREE.Group();
      lampGroup.position.set(lx, ly, lz);
      // Point lantern arm gently toward the lake promenade
      lampGroup.rotation.y = Math.atan2(-outward.x, -outward.z);

      // Stone plinth base
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.45, 6), ironMat);
      plinth.position.y = 0.22;
      // Tall slender wrought-iron post
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.1, 7), ironMat);
      pole.position.y = 2.25;
      pole.castShadow = true;
      // Curved bracket arm overhanging path
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.72), ironMat);
      arm.position.set(0, 4.2, 0.3);
      // Stylized Valheim iron lantern cap
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), ironMat);
      cap.position.set(0, 4.02, 0.62);
      // Warm glowing lantern glass
      const glassMat = new THREE.MeshBasicMaterial({ color: '#ffd080' });
      this.lampGlassMats.push(glassMat);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.34, 6), glassMat);
      glass.position.set(0, 3.76, 0.62);

      // Warm lantern bloom sprite halo
      const haloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffb74d',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(0, 3.76, 0.62);
      halo.scale.set(2.4, 2.4, 1);
      this.lampHalos.push(halo);

      lampGroup.add(plinth, pole, arm, cap, glass, halo);

      // Add real warm PointLight pools on every 4th lamp post for rich Valheim night/dusk glow
      if (i % 4 === 0) {
        const ptLight = new THREE.PointLight('#ffaa44', 0.9, 28, 1.6);
        ptLight.position.set(0, 3.65, 0.62);
        lampGroup.add(ptLight);
        this.lampLights.push(ptLight);
      }

      // Add occasional wooden lakeside bench next to lamp posts
      if (i % 3 === 1) {
        const bench = this.createWoodenBench(woodTex, ironMat);
        bench.position.set(tang.x * 2.2, 0, tang.z * 2.2);
        bench.rotation.y = Math.atan2(-outward.x, -outward.z);
        lampGroup.add(bench);
      }

      this.scene.add(lampGroup);
    }

    // 4. ICONIC LISI LAKE LANDMARKS (SE WOODEN PIER, SOUTH SULFUR BATHHOUSE, WEST CREEK BRIDGE)
    this.buildSeWoodenPier(woodTex, ironMat, glowTex);
    this.buildSouthSulfurBathhouse(woodTex, stoneTex, glowTex);
    this.buildWestCreekBridge(woodTex, stoneTex);

    // 5. CAUCASIAN PINES, CYPRESSES & WILLOWS (VALHEIM LAYERED FOLIAGE)
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
    const pineMat1 = new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: '#325a3a',
      roughness: 0.88,
      flatShading: true,
    });
    const pineMat2 = new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: '#466e3d',
      roughness: 0.88,
      flatShading: true,
    });
    const cypressMat = new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: '#254731',
      roughness: 0.9,
      flatShading: true,
    });

    // Deterministic Valheim pine forest + lakeside groves around Lisi Lake
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 115; i++) {
      const angle = (i / 115) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const ringBand = i % 3 === 0 ? 15 + rand() * 20 : 38 + rand() * 82;
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      // Push outward from Lisi Lake ellipse
      const tx = dirX * (LISI_WORLD_HALF_X + ringBand);
      const tz = dirZ * (LISI_WORLD_HALF_Z + ringBand * 0.82);
      const sd = signedDistanceToLisiShore(tx, tz);
      if (sd > -10) continue; // Keep promenade & water clear

      const ty = this.sampleLisiHillHeight(tx, tz, sd);
      const sc = 0.85 + rand() * 0.9;
      const tree = new THREE.Group();
      tree.position.set(tx, ty - 0.3, tz);

      const isCypress = i % 5 === 0;
      if (isCypress) {
        // Tall slender Georgian cypress
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.3 * sc, 2.2 * sc, 6), barkMat);
        trunk.position.y = 1.1 * sc;
        const body = new THREE.Mesh(new THREE.ConeGeometry(1.15 * sc, 8.8 * sc, 7), cypressMat);
        body.position.y = 5.8 * sc;
        body.castShadow = i < 45;
        tree.add(trunk, body);
      } else {
        // Valheim-style 3-tier pine
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.46 * sc, 3.8 * sc, 6), barkMat);
        trunk.position.y = 1.9 * sc;
        trunk.castShadow = i < 45;
        const fMat = i % 2 === 0 ? pineMat1 : pineMat2;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.8 * sc, 4.6 * sc, 7), fMat);
        c1.position.y = 4.6 * sc;
        c1.rotation.y = rand() * Math.PI;
        c1.castShadow = i < 45;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.2 * sc, 4.1 * sc, 7), fMat);
        c2.position.y = 7.0 * sc;
        c2.rotation.y = rand() * Math.PI;
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * sc, 3.2 * sc, 7), fMat);
        c3.position.y = 9.1 * sc;
        tree.add(trunk, c1, c2, c3);
      }
      this.scene.add(tree);
    }

    // 6. DENSE LISI LAKE PHRAGMITES REEDBEDS, CATTAILS, LILY PADS, WEED MATS & DRIFTWOOD
    const reedMat = new THREE.MeshStandardMaterial({ color: '#5f7d3a', roughness: 0.88 });
    const reedDryMat = new THREE.MeshStandardMaterial({ color: '#8f8450', roughness: 0.92 });
    const reedPlumeMat = new THREE.MeshStandardMaterial({ color: '#c4ae78', roughness: 0.92 });
    const cattailMat = new THREE.MeshStandardMaterial({ color: '#4a2e1b', roughness: 0.95 });
    const lilyMat = new THREE.MeshStandardMaterial({ color: '#2b6637', roughness: 0.72 });
    const blossomMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 });
    const weedMat = new THREE.MeshStandardMaterial({
      color: '#2a4d2c',
      roughness: 0.9,
      transparent: true,
      opacity: 0.72,
    });

    for (const cluster of LISI_REED_CLUSTERS) {
      const stalkCount = Math.round(28 * cluster.density);
      for (let r = 0; r < stalkCount; r++) {
        const a = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * cluster.radius;
        const rx = cluster.x + Math.cos(a) * dist;
        const rz = cluster.z + Math.sin(a) * dist;
        if (signedDistanceToLisiShore(rx, rz) < -3.5) continue;

        const isHeavyMarsh = cluster.density >= 1.4;
        const h = (isHeavyMarsh ? 2.0 : 1.4) + rand() * (isHeavyMarsh ? 1.5 : 1.05);
        const sMat = r % 3 === 0 ? reedDryMat : reedMat;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.052, h, 5), sMat);
        stalk.position.set(rx, h * 0.38, rz);
        const baseRotZ = (rand() - 0.5) * 0.22;
        stalk.rotation.z = baseRotZ;
        stalk.rotation.x = (rand() - 0.5) * 0.16;

        if (r % 4 === 0) {
          const cattail = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 6), cattailMat);
          cattail.position.y = h * 0.44;
          stalk.add(cattail);
        } else {
          const plume = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 5), reedPlumeMat);
          plume.position.y = h * 0.52;
          stalk.add(plume);
        }
        this.scene.add(stalk);
        if (r % 2 === 0) {
          this.reedStalks.push({ mesh: stalk, baseRotZ, phase: rand() * Math.PI * 2 });
        }
      }

      const padCount = Math.round(11 * cluster.density);
      for (let l = 0; l < padCount; l++) {
        const lx = cluster.x + (rand() - 0.5) * cluster.radius * 1.55;
        const lz = cluster.z + (rand() - 0.5) * cluster.radius * 1.55;
        if (signedDistanceToLisiShore(lx, lz) < 1.2) continue;
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38 + rand() * 0.3, 0.38, 0.03, 9),
          lilyMat
        );
        pad.position.set(lx, 0.04, lz);
        if (l % 4 === 0) {
          const flower = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 6), blossomMat);
          flower.position.y = 0.06;
          pad.add(flower);
        }
        this.scene.add(pad);
      }

      for (let w = 0; w < 4; w++) {
        const wx = cluster.x + (rand() - 0.5) * cluster.radius * 1.8;
        const wz = cluster.z + (rand() - 0.5) * cluster.radius * 1.8;
        if (signedDistanceToLisiShore(wx, wz) < 2.2) continue;
        const matMesh = new THREE.Mesh(
          new THREE.CircleGeometry(1.6 + rand() * 2.2, 8),
          weedMat
        );
        matMesh.rotation.x = -Math.PI / 2;
        matMesh.position.set(wx, 0.02, wz);
        this.scene.add(matMesh);
      }
    }

    // Half-submerged weathered driftwood logs, snags & mooring pilings across coves
    const driftwoodMat = new THREE.MeshStandardMaterial({ map: barkTex, color: '#6b5340', roughness: 0.94 });
    const logSpecs: Array<[number, number, number, number]> = [
      [-62, 20, 0.45, 7.5],
      [-34, 34, -0.7, 6.2],
      [48, -44, 0.9, 6.8],
      [82, -20, -0.35, 5.8],
      [-86, 4, 0.22, 6.4],
      [34, 48, 1.15, 5.5],
    ];
    for (const [lx, lz, rot, len] of logSpecs) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, len, 7), driftwoodMat);
      log.rotation.z = Math.PI / 2 - 0.08;
      log.rotation.y = rot;
      log.position.set(lx, 0.06, lz);
      this.scene.add(log);
    }

    const pilingSpots: Array<[number, number]> = [
      [52, 54],
      [55, 53],
      [88, 22],
      [91, 20],
      [24, 49],
    ];
    for (const [px, pz] of pilingSpots) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.8, 7), driftwoodMat);
      piling.position.set(px, 0.35, pz);
      piling.rotation.z = (rand() - 0.5) * 0.12;
      this.scene.add(piling);
    }

    // Shoreline sedge grass tufts ringing the dry bank
    for (let i = 0; i < LISI_SHORELINE_PTS.length; i++) {
      const [sx, sz] = LISI_SHORELINE_PTS[i];
      const len = Math.hypot(sx, sz) || 1;
      for (let g = 0; g < 3; g++) {
        const gx = sx + (sx / len) * (1.4 + rand() * 2.4) + (rand() - 0.5) * 4.5;
        const gz = sz + (sz / len) * (1.4 + rand() * 2.4) + (rand() - 0.5) * 4.5;
        const gy = this.sampleLisiHillHeight(gx, gz, signedDistanceToLisiShore(gx, gz));
        const tuft = new THREE.Mesh(
          new THREE.ConeGeometry(0.45 + rand() * 0.35, 0.75 + rand() * 0.5, 5),
          g % 2 === 0 ? reedMat : reedDryMat
        );
        tuft.position.set(gx, gy + 0.25, gz);
        this.scene.add(tuft);
      }
    }

    // 7. MOSSY VALHEIM BOULDERS ALONG ROCKY SHORES & SHALLOWS
    const rockMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.92,
      flatShading: true,
    });
    for (let i = 0; i < 34; i++) {
      const idx = Math.floor(rand() * LISI_SHORELINE_PTS.length);
      const [sx, sz] = LISI_SHORELINE_PTS[idx];
      const rx = sx + (rand() - 0.5) * 14;
      const rz = sz + (rand() - 0.5) * 14;
      const sd = signedDistanceToLisiShore(rx, rz);
      const ry = this.sampleLisiHillHeight(rx, rz, sd);
      const sc = 0.7 + rand() * 1.65;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), rockMat);
      rock.scale.set(1.25, 0.62, 1.05);
      rock.rotation.set(rand() * 2, rand() * 3, rand() * 2);
      rock.position.set(rx, ry + sc * 0.18, rz);
      rock.receiveShadow = true;
      rock.castShadow = sc > 1.3;
      this.scene.add(rock);
    }

    // 8. DRIFTING VALHEIM LAKE MIST WISPS & FLOATING SUNLIT MOTES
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

    // Floating golden pollen / firefly dust motes in the air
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

  private createWoodenBench(woodTex: THREE.Texture, ironMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const plankMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.45), plankMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.07), plankMat);
    back.position.set(0, 0.78, -0.2);
    back.rotation.x = -0.18;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.42), ironMat);
    legL.position.set(-0.75, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.75;
    g.add(seat, back, legL, legR);
    return g;
  }

  private buildSeWoodenPier(
    woodTex: THREE.Texture,
    ironMat: THREE.Material,
    glowTex: THREE.Texture
  ): void {
    const pierGroup = new THREE.Group();
    pierGroup.position.set(66, 0.75, 58);
    pierGroup.rotation.y = 0.42;

    const deckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.84 });
    const pilingMat = new THREE.MeshStandardMaterial({ color: '#3b281a', roughness: 0.94 });

    // Main boardwalk deck extending into Lisi Lake
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.22, 4.4), deckMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    pierGroup.add(deck);

    // Side T-deck extension
    const tDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 8.5), deckMat);
    tDeck.position.set(-5.2, 0, -4.8);
    tDeck.receiveShadow = true;
    pierGroup.add(tDeck);

    // Timber pilings going down into the water
    for (const [px, pz] of [
      [-6.5, -1.9],
      [-2.2, -1.9],
      [2.2, -1.9],
      [6.5, -1.9],
      [-6.5, 1.9],
      [6.5, 1.9],
      [-7.0, -8.6],
      [-3.4, -8.6],
    ]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.8, 7), pilingMat);
      pile.position.set(px, -1.35, pz);
      pierGroup.add(pile);
    }

    // Pier lantern post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), ironMat);
    post.position.set(-6.6, 1.6, -8.2);
    const glassMat = new THREE.MeshBasicMaterial({ color: '#ffd080' });
    this.lampGlassMats.push(glassMat);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.34, 6), glassMat);
    lantern.position.set(-6.6, 3.25, -8.2);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffb74d',
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(-6.6, 3.25, -8.2);
    halo.scale.set(2.6, 2.6, 1);
    this.lampHalos.push(halo);
    pierGroup.add(post, lantern, halo);

    this.scene.add(pierGroup);
  }

  private buildSouthSulfurBathhouse(
    woodTex: THREE.Texture,
    stoneTex: THREE.Texture,
    glowTex: THREE.Texture
  ): void {
    // Iconic Lisi Lake wooden & stone sulfur bathhouse pavilion on the South shore
    const bath = new THREE.Group();
    const bx = 18;
    const bz = 62;
    const by = this.sampleLisiHillHeight(bx, bz, signedDistanceToLisiShore(bx, bz));
    bath.position.set(bx, by - 0.1, bz);
    bath.rotation.y = -0.18;

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, flatShading: true });
    const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#8f6b4b', roughness: 0.86 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#3b4248', roughness: 0.82, flatShading: true });
    const winMat = new THREE.MeshBasicMaterial({ color: '#ffca72' });
    this.lampGlassMats.push(winMat);

    // Stone foundation
    const base = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.4, 7.2), stoneMat);
    base.position.y = 0.7;
    base.castShadow = true;
    base.receiveShadow = true;

    // Dark timber walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.4, 6.4), timberMat);
    walls.position.y = 3.1;
    walls.castShadow = true;

    // Valheim-style pitched timber roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 3.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1.0, 0.78);
    roof.position.y = 6.45;
    roof.castShadow = true;

    // Warm glowing bathhouse windows facing Lisi Lake
    for (const wx of [-3.0, 0, 3.0]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), winMat);
      win.position.set(wx, 3.1, -3.22);
      win.rotation.y = Math.PI;
      bath.add(win);
    }

    const warmGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffaa44',
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    warmGlow.position.set(0, 3.2, -3.6);
    warmGlow.scale.set(6.5, 4.5, 1);
    this.lampHalos.push(warmGlow);

    bath.add(base, walls, roof, warmGlow);
    this.scene.add(bath);
  }

  private buildWestCreekBridge(woodTex: THREE.Texture, stoneTex: THREE.Texture): void {
    const bridge = new THREE.Group();
    const bx = -112;
    const bz = -6;
    const by = this.sampleLisiHillHeight(bx, bz, signedDistanceToLisiShore(bx, bz));
    bridge.position.set(bx, by + 0.15, bz);
    bridge.rotation.y = 0.15;

    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.94, flatShading: true });

    const span = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 8.2), woodMat);
    span.position.y = 0.6;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 8.2), woodMat);
    railL.position.set(-1.22, 1.05, 0);
    const railR = railL.clone();
    railR.position.x = 1.22;
    const bankRock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), stoneMat);
    bankRock1.position.set(2.2, 0.1, -3.8);
    const bankRock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), stoneMat);
    bankRock2.position.set(2.0, 0.1, 3.8);

    bridge.add(span, railL, railR, bankRock1, bankRock2);
    this.scene.add(bridge);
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
