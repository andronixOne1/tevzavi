import * as THREE from 'three';
import {
  LAKE_HALF_M,
  LAKE_SIZE_M,
  MAX_LAKE_DEPTH_M,
} from '../data/tackle';
import type {
  BaseSpeciesId,
  FishActivityLevel,
  FishingSpot,
  LureSpec,
  RigSpec,
  TackleLoadout,
} from '../data/tackle';
import type { LightPhase, WeatherCondition } from '../engine/lisiScanner';
import { getLakeDepth } from '../engine/physics';

export interface SceneVisualState {
  spot: FishingSpot;
  aimYawOffsetRad: number;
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
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight';
  isReeling: boolean;
  retrieveSpeed: 1 | 2 | 3;
  crosshairDistanceM: number;
  lureWorldPos: { x: number; y: number; z: number };
  lureVisible: boolean;
  rodBendLoad: number;
  rodLateralLoad: number;
  rodShakeAmplitude: number;
  tipBiteDip: number;
  rodPitchImpulse: number;
  rodRollImpulse: number;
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
    vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.52));

    float sunVis = 1.0 - clamp(uCloudCover * 0.82, 0.0, 0.88);
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.42 * sunVis;
    float glow = pow(sunDot, 90.0) * 0.85 * sunVis;
    float core = smoothstep(0.9982, 0.9994, sunDot) * 2.2 * sunVis;
    sky += uSunColor * (halo + glow + core);

    if (dir.y > 0.02 && uCloudCover > 0.05) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.014, uTime * 0.008);
      float n = fbm(cloudUv);
      float thresh = mix(0.76, 0.24, uCloudCover);
      float cMask = smoothstep(thresh, thresh + 0.28, n) * smoothstep(0.02, 0.24, dir.y);
      vec3 cloudBright = mix(vec3(0.95, 0.97, 1.0), vec3(0.55, 0.60, 0.66), uCloudCover * 0.72);
      vec3 cloudShade = mix(uHorizonColor * 0.82, vec3(0.32, 0.37, 0.43), uCloudCover * 0.78);
      vec3 cloudCol = mix(cloudShade, cloudBright, smoothstep(0.35, 0.8, n) + pow(sunDot, 4.0) * 0.28 * sunVis);
      sky = mix(sky, cloudCol, cMask * (0.45 + 0.5 * uCloudCover));
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWind;
  varying vec3 vWorldPos;
  varying float vWaveH;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float chop = 0.45 + uWind * 1.35;
    float w1 = sin(wp.x * 0.26 + uTime * (1.6 + uWind * 1.2)) * 0.036;
    float w2 = cos(wp.z * 0.31 + uTime * (1.3 + uWind * 0.9)) * 0.032;
    float w3 = sin((wp.x * 0.18 + wp.z * 0.22) - uTime * (1.8 + uWind)) * 0.022;
    float wave = (w1 + w2 + w3) * chop;
    wp.y += wave;
    vWaveH = wave;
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
  uniform float uCloudCover;
  varying vec3 vWorldPos;
  varying float vWaveH;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float chop = 0.5 + uWind * 1.3;
    float t = uTime * (1.5 + uWind * 1.1);

    float nx = cos(vWorldPos.x * 0.55 + t) * 0.055 + cos(vWorldPos.x * 1.35 - t * 1.3 + vWorldPos.z * 0.6) * 0.032;
    float nz = -sin(vWorldPos.z * 0.62 + t * 0.9) * 0.055 + sin(vWorldPos.z * 1.4 + t * 1.15 - vWorldPos.x * 0.5) * 0.032;
    vec3 N = normalize(vec3(-nx * chop, 1.0, -nz * chop));

    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - NdotV, 3.6);

    float distEdge = max(abs(vWorldPos.x), abs(vWorldPos.z)) / 80.0;
    vec3 waterBody = mix(uDeepColor, uShallowColor, clamp(pow(distEdge, 1.5), 0.0, 1.0));

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), mix(180.0, 52.0, clamp(uWind, 0.0, 1.0)));
    float sunVis = 1.0 - clamp(uCloudCover * 0.78, 0.0, 0.85);
    vec3 specular = uSunColor * spec * 1.45 * sunVis;

    float crest = smoothstep(0.055, 0.11, vWaveH) * clamp(uWind - 0.3, 0.0, 1.0) * 0.35;
    vec3 col = mix(waterBody, uSkyColor, clamp(fresnel * 0.78, 0.0, 0.82)) + specular + vec3(crest);

    float alpha = mix(0.46, 0.76, fresnel);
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
    uCloudCover: { value: number };
  };
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly rainCount = 260;

  private waterMesh: THREE.Mesh;
  private waterGeo: THREE.PlaneGeometry;

  private anglerGroup: THREE.Group;
  private rodPivot: THREE.Group;
  private rodButtAccent: THREE.Mesh;
  private rodBlankMesh: THREE.Mesh;
  private rodGuides: THREE.Mesh[] = [];
  private rodTipSphere: THREE.Mesh;
  private reelGroup: THREE.Group;
  private reelHandlePivot: THREE.Group | null = null;
  private reelRotorPivot: THREE.Group | null = null;

  private fishingLine: THREE.Line;
  private fishingLinePositions: Float32Array;
  private readonly lineSegments = 26;

  private lureGroup: THREE.Group;
  private fishGroup: THREE.Group;
  private fishTailPivot: THREE.Group | null = null;
  private currentFishKey = '';

  private splashRing: THREE.Mesh;
  private crosshairGroup: THREE.Group;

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

  private smoothCamYaw: number | null = null;
  private smoothCamPitchY = -0.18;
  private smoothRodPitchX = 0.22;
  private lastAnimTime = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#89b4d4', 0.0026);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.08, 650);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    const sunDirection = new THREE.Vector3(0.45, 0.34, -0.82).normalize();
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color('#1d5fa8') },
      uHorizonColor: { value: new THREE.Color('#b6d9f2') },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#fff1c1') },
      uCloudCover: { value: 0.35 },
      uTime: { value: 0 },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(480, 32, 20),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.scene.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight('#d6eeff', '#2c4a3e', 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5db', 2.2);
    this.sunLight.position.copy(sunDirection).multiplyScalar(180);
    this.scene.add(this.sunLight);

    const bedSegs = 68;
    const bedGeo = new THREE.PlaneGeometry(LAKE_SIZE_M, LAKE_SIZE_M, bedSegs, bedSegs);
    bedGeo.rotateX(-Math.PI / 2);
    const pos = bedGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const sandColor = new THREE.Color('#8c8266');
    const shallowColor = new THREE.Color('#3b736c');
    const midColor = new THREE.Color('#174561');
    const deepColor = new THREE.Color('#071a2f');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const depth = getLakeDepth(vx, vz);
      pos.setY(i, -depth);

      const t = Math.min(1, depth / MAX_LAKE_DEPTH_M);
      if (t < 0.14) {
        tmpColor.lerpColors(sandColor, shallowColor, t / 0.14);
      } else if (t < 0.48) {
        tmpColor.lerpColors(shallowColor, midColor, (t - 0.14) / 0.34);
      } else {
        tmpColor.lerpColors(midColor, deepColor, (t - 0.48) / 0.52);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    bedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    bedGeo.computeVertexNormals();

    const bedMesh = new THREE.Mesh(
      bedGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.04 })
    );
    this.scene.add(bedMesh);

    this.buildEnvironmentDetails();

    this.waterGeo = new THREE.PlaneGeometry(LAKE_SIZE_M, LAKE_SIZE_M, 76, 76);
    this.waterGeo.rotateX(-Math.PI / 2);
    this.waterUniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.3 },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color('#fff5db') },
      uSkyColor: { value: new THREE.Color('#9ed0f0') },
      uDeepColor: { value: new THREE.Color('#0c4a6e') },
      uShallowColor: { value: new THREE.Color('#2d8c8a') },
      uCloudCover: { value: 0.35 },
    };
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.scene.add(this.waterMesh);

    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 38;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 38;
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
      new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.52 })
    );
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    const ringMat = new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.16 });
    for (const radius of [20, 40, 60]) {
      const pts: THREE.Vector3[] = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0.05, Math.sin(a) * radius));
      }
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
    }

    this.anglerGroup = new THREE.Group();
    this.scene.add(this.anglerGroup);

    this.buildAnglerDock();

    this.rodPivot = new THREE.Group();
    this.rodPivot.position.set(0.32, 1.38, -0.35);
    this.anglerGroup.add(this.rodPivot);

    const corkMat = new THREE.MeshStandardMaterial({ color: '#b5895a', roughness: 0.85 });
    const evaMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 });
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
    const blankMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.28,
      metalness: 0.5,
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

    this.rodTipSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    this.rodPivot.add(this.rodTipSphere);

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

  private buildEnvironmentDetails(): void {
    const shoreMat = new THREE.MeshStandardMaterial({ color: '#8f856b', roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#356343', roughness: 0.92 });
    const wallThick = 3.5;
    const span = LAKE_SIZE_M + wallThick * 2;
    const borders: Array<[number, number, number, number]> = [
      [0, -LAKE_HALF_M - wallThick / 2, span, wallThick],
      [0, LAKE_HALF_M + wallThick / 2, span, wallThick],
      [-LAKE_HALF_M - wallThick / 2, 0, wallThick, LAKE_SIZE_M],
      [LAKE_HALF_M + wallThick / 2, 0, wallThick, LAKE_SIZE_M],
    ];
    for (const [bx, bz, bw, bd] of borders) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.3, bd), shoreMat);
      m.position.set(bx, 0.15, bz);
      this.scene.add(m);
    }

    const apronWidth = 105;
    const outerSpan = LAKE_SIZE_M + apronWidth * 2;
    const grassBands: Array<[number, number, number, number]> = [
      [0, -LAKE_HALF_M - wallThick - apronWidth / 2, outerSpan, apronWidth],
      [0, LAKE_HALF_M + wallThick + apronWidth / 2, outerSpan, apronWidth],
      [-LAKE_HALF_M - wallThick - apronWidth / 2, 0, apronWidth, LAKE_SIZE_M + wallThick * 2],
      [LAKE_HALF_M + wallThick + apronWidth / 2, 0, apronWidth, LAKE_SIZE_M + wallThick * 2],
    ];
    for (const [gx, gz, gw, gd] of grassBands) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.8, gd), grassMat);
      g.position.set(gx, 0.15, gz);
      this.scene.add(g);
    }

    const hillMat = new THREE.MeshStandardMaterial({ color: '#274d3a', roughness: 0.95, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#245c3e', roughness: 0.88, flatShading: true });
    const foliageLightMat = new THREE.MeshStandardMaterial({ color: '#2f6e49', roughness: 0.88, flatShading: true });

    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const dist = LAKE_HALF_M + 16 + (i % 4) * 14;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      const sc = 0.85 + (i % 5) * 0.24;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.5 * sc, 3.2 * sc, 6), trunkMat);
      trunk.position.y = 1.6 * sc;
      const fMat = i % 2 === 0 ? foliageMat : foliageLightMat;
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(2.6 * sc, 6.2 * sc, 7), fMat);
      cone1.position.y = 5.4 * sc;
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(2.0 * sc, 4.8 * sc, 7), fMat);
      cone2.position.y = 8.4 * sc;
      tree.add(trunk, cone1, cone2);
      tree.position.set(tx, 0.5, tz);
      this.scene.add(tree);
    }

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.15;
      const dist = LAKE_HALF_M + 85 + (i % 3) * 20;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(38 + (i % 4) * 12, 22 + (i % 3) * 10, 7),
        hillMat
      );
      hill.position.set(Math.cos(a) * dist, 9, Math.sin(a) * dist);
      this.scene.add(hill);
    }

    const reedMat = new THREE.MeshStandardMaterial({ color: '#588c46', roughness: 0.88 });
    const lilyMat = new THREE.MeshStandardMaterial({ color: '#347d45', roughness: 0.72 });
    const cornerClusters: Array<[number, number]> = [
      [-LAKE_HALF_M + 8, -LAKE_HALF_M + 8],
      [LAKE_HALF_M - 8, -LAKE_HALF_M + 8],
      [-LAKE_HALF_M + 8, LAKE_HALF_M - 8],
      [LAKE_HALF_M - 8, LAKE_HALF_M - 8],
      [-LAKE_HALF_M + 6, 26],
      [LAKE_HALF_M - 6, -24],
    ];
    for (const [cx, cz] of cornerClusters) {
      for (let r = 0; r < 10; r++) {
        const ox = Math.cos(r * 1.9) * (1.8 + (r % 3) * 1.4);
        const oz = Math.sin(r * 2.3) * (1.8 + (r % 3) * 1.4);
        const h = 1.15 + (r % 3) * 0.45;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, h, 5), reedMat);
        stalk.position.set(cx + ox, h * 0.35, cz + oz);
        stalk.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.08;
        this.scene.add(stalk);
      }
      for (let l = 0; l < 6; l++) {
        const lx = cx + Math.cos(l * 1.2) * (3.5 + l * 0.7);
        const lz = cz + Math.sin(l * 1.4) * (3.5 + l * 0.7);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45 + (l % 2) * 0.2, 0.45, 0.03, 10), lilyMat);
        pad.position.set(lx, 0.05, lz);
        this.scene.add(pad);
      }
    }

    const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9, flatShading: true });
    const logMat = new THREE.MeshStandardMaterial({ color: '#523b2a', roughness: 0.95 });
    const rockSpots: Array<[number, number, number]> = [
      [-26, 22, 2.2],
      [30, -18, 2.8],
      [-14, -34, 1.9],
      [18, 32, 2.4],
      [8, -10, 2.6],
      [-10, 12, 2.0],
    ];
    for (const [rx, rz, rScale] of rockSpots) {
      const d = getLakeDepth(rx, rz);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rScale, 0), rockMat);
      rock.scale.set(1.2, 0.65, 1.0);
      rock.position.set(rx, -d + rScale * 0.3, rz);
      this.scene.add(rock);
    }
    const logSpots: Array<[number, number, number]> = [
      [-22, -16, 0.5],
      [24, 15, -0.8],
    ];
    for (const [lx, lz, rot] of logSpots) {
      const d = getLakeDepth(lx, lz);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 7.5, 8), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = rot;
      log.position.set(lx, -d + 0.35, lz);
      this.scene.add(log);
    }

    const buoyBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 })
    );
    buoyBody.position.set(0, 0.25, 0);
    const buoyStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.255, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    buoyStripe.position.set(0, 0.36, 0);
    this.scene.add(buoyBody, buoyStripe);
  }

  private buildAnglerDock(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7d593c', roughness: 0.85 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#543c29', roughness: 0.9 });
    const dockGroup = new THREE.Group();

    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.32), woodMat);
      plank.position.set(0, 0.0, 0.8 - i * 0.36);
      dockGroup.add(plank);
    }
    for (const [px, pz] of [
      [-1.15, -0.9],
      [1.15, -0.9],
      [-1.15, 0.7],
      [1.15, 0.7],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.2, 8), postMat);
      post.position.set(px, -0.9, pz);
      dockGroup.add(post);
    }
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
    spoolLip.position.set(0, -0.01, -0.043 * scale);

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

  private buildDetailedLure(lure: LureSpec, rig: RigSpec, weightGrams: number): void {
    while (this.lureGroup.children.length > 0) {
      this.lureGroup.remove(this.lureGroup.children[0]);
    }
    const lenScale = Math.max(0.75, Math.min(2.2, lure.lengthMm / 65));
    const lureMat = new THREE.MeshStandardMaterial({
      color: lure.colorHex,
      emissive: lure.colorHex,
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
    while (this.fishGroup.children.length > 0) {
      this.fishGroup.remove(this.fishGroup.children[0]);
    }
    const sc = Math.max(0.45, Math.min(2.1, 0.55 + Math.cbrt(weightKg) * 0.58));
    const bodyColor =
      speciesId === 'perch' ? '#5c8a28' : speciesId === 'pike' ? '#2e5c34' : '#7b8c99';
    const finColor =
      speciesId === 'perch' ? '#dc2626' : speciesId === 'pike' ? '#6b705c' : '#94a3b8';

    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.2 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 });
    const finMat = new THREE.MeshStandardMaterial({ color: finColor, roughness: 0.5 });

    const stretchZ = speciesId === 'pike' ? 2.1 : speciesId === 'zander' ? 1.7 : 1.35;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18 * sc, 12, 10), bodyMat);
    body.scale.set(0.58, 0.88, stretchZ);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.15 * sc, 10, 8), bellyMat);
    belly.scale.set(0.5, 0.65, stretchZ * 0.88);
    belly.position.y = -0.05 * sc;

    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.025 * sc, 0.14 * sc, 0.28 * sc), finMat);
    dorsal.position.set(0, 0.16 * sc, 0.04 * sc);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, 0.18 * sc * stretchZ);
    const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.16 * sc, 0.24 * sc, 4), finMat);
    tailFin.scale.set(0.25, 1.0, 1.0);
    tailFin.rotation.x = -Math.PI / 2;
    tailFin.position.set(0, 0, 0.1 * sc);
    tailPivot.add(tailFin);
    this.fishTailPivot = tailPivot;

    this.fishGroup.add(body, belly, dorsal, tailPivot);
  }

  private applyWeatherAtmosphere(weather: SceneVisualState['weather']): void {
    const cloud01 = Math.max(0, Math.min(1, weather.cloudCoverPct / 100));
    const wind01 = Math.max(0, Math.min(1.2, weather.windSpeedKmh / 35));
    this.skyUniforms.uCloudCover.value = cloud01;
    this.waterUniforms.uCloudCover.value = cloud01;
    this.waterUniforms.uWind.value = wind01;

    const isRain = weather.condition === 'rain' || weather.condition === 'storm';
    this.rainLines.visible = isRain;

    if (weather.lightPhase === 'night') {
      this.skyUniforms.uTopColor.value.set('#071226');
      this.skyUniforms.uHorizonColor.value.set('#162944');
      this.skyUniforms.uSunColor.value.set('#94a3b8');
      this.scene.fog = new THREE.FogExp2('#14253d', 0.0042);
      this.sunLight.color.set('#93c5fd');
      this.sunLight.intensity = 0.65;
      this.hemiLight.intensity = 0.48;
      this.waterUniforms.uSkyColor.value.set('#1e3a5f');
      this.waterUniforms.uSunColor.value.set('#cbd5e1');
    } else if (weather.lightPhase === 'dawn' || weather.lightPhase === 'dusk') {
      this.skyUniforms.uTopColor.value.set('#1e4578');
      this.skyUniforms.uHorizonColor.value.set('#f4b47c');
      this.skyUniforms.uSunColor.value.set('#ffd782');
      this.scene.fog = new THREE.FogExp2('#c9a68b', 0.0028);
      this.sunLight.color.set('#ffd79a');
      this.sunLight.intensity = isRain ? 1.15 : 2.2;
      this.hemiLight.intensity = 0.85;
      this.waterUniforms.uSkyColor.value.set('#e5b48a');
      this.waterUniforms.uSunColor.value.set('#ffe09e');
    } else if (isRain || weather.condition === 'overcast') {
      this.skyUniforms.uTopColor.value.set(weather.condition === 'storm' ? '#2c394b' : '#4a5c70');
      this.skyUniforms.uHorizonColor.value.set(weather.condition === 'storm' ? '#5c6b7a' : '#8ea0b2');
      this.skyUniforms.uSunColor.value.set('#cbd5e1');
      this.scene.fog = new THREE.FogExp2(weather.condition === 'storm' ? '#586675' : '#8497aa', isRain ? 0.0045 : 0.0033);
      this.sunLight.color.set('#cbd5e1');
      this.sunLight.intensity = weather.condition === 'storm' ? 0.85 : 1.25;
      this.hemiLight.intensity = 0.82;
      this.waterUniforms.uSkyColor.value.set('#7a8ea3');
      this.waterUniforms.uSunColor.value.set('#e2e8f0');
    } else {
      this.skyUniforms.uTopColor.value.set('#1d5fa8');
      this.skyUniforms.uHorizonColor.value.set('#b6d9f2');
      this.skyUniforms.uSunColor.value.set('#fff1c1');
      this.scene.fog = new THREE.FogExp2('#97c1e0', 0.0023);
      this.sunLight.color.set('#fff5db');
      this.sunLight.intensity = 2.25 - cloud01 * 0.55;
      this.hemiLight.intensity = 0.95;
      this.waterUniforms.uSkyColor.value.set('#9fd2f2');
      this.waterUniforms.uSunColor.value.set('#fff5db');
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
    const tubularSegs = 20;
    const radialSegs = 7;
    const baseGeo = new THREE.TubeGeometry(curve, tubularSegs, 0.009, radialSegs, false);

    const posAttr = baseGeo.attributes.position;
    const center = new THREE.Vector3();
    const vtx = new THREE.Vector3();
    const ringVerts = radialSegs + 1;
    for (let ring = 0; ring <= tubularSegs; ring++) {
      const t = ring / tubularSegs;
      curve.getPointAt(t, center);
      const taper = 1.15 * (1 - t) + 0.28 * t;
      for (let r = 0; r < ringVerts; r++) {
        const idx = ring * ringVerts + r;
        vtx.fromBufferAttribute(posAttr, idx);
        vtx.sub(center).multiplyScalar(taper).add(center);
        posAttr.setXYZ(idx, vtx.x, vtx.y, vtx.z);
      }
    }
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
    this.rodTipSphere.position.copy(tipLocal);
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

    const st = this.latestState;
    if (st) {
      const wKey = `${st.weather.condition}_${st.weather.cloudCoverPct}_${st.weather.windSpeedKmh}_${st.weather.lightPhase}`;
      if (this.currentWeatherKey !== wKey) {
        this.applyWeatherAtmosphere(st.weather);
        this.currentWeatherKey = wKey;
      }

      if (this.rainLines.visible) {
        const dropSpeed = st.weather.condition === 'storm' ? 24 : 17;
        const windDrift = (st.weather.windSpeedKmh / 20) * 1.4;
        this.rainLines.position.set(st.spot.x, 0, st.spot.z);
        for (let i = 0; i < this.rainCount; i++) {
          let y = this.rainPositions[i * 6 + 1] - dropSpeed * dt;
          let x = this.rainPositions[i * 6] - windDrift * dt;
          if (y < 0.1) {
            y = 14 + Math.random() * 5;
            x = (Math.random() - 0.5) * 38;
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
      const targetCamYaw = castYaw + st.lookYawOffsetRad;
      const targetPitchY = Math.max(-0.62, Math.min(0.45, -0.18 + st.lookPitchOffsetRad * 0.55));

      if (this.smoothCamYaw === null) {
        this.smoothCamYaw = targetCamYaw;
        this.smoothCamPitchY = targetPitchY;
      } else {
        let yawErr = targetCamYaw - this.smoothCamYaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        const yawRate = Math.abs(yawErr) < 0.018 ? 1.4 : 4.2;
        this.smoothCamYaw += yawErr * (1 - Math.exp(-yawRate * dt));

        const pitchErr = targetPitchY - this.smoothCamPitchY;
        const pitchRate = Math.abs(pitchErr) < 0.015 ? 1.4 : 4.2;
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

      const lureKey = `${st.loadout.lure.id}_${st.loadout.rig.id}_${st.loadout.weight.grams}`;
      if (this.currentLureKey !== lureKey) {
        this.buildDetailedLure(st.loadout.lure, st.loadout.rig, st.loadout.weight.grams);
        this.currentLureKey = lureKey;
      }

      if (st.isReeling && this.reelHandlePivot && this.reelRotorPivot) {
        const spinRate = 0.16 * st.retrieveSpeed * st.loadout.gearRatio.retrieveMultiplier;
        this.reelHandlePivot.rotation.x -= spinRate;
        this.reelRotorPivot.rotation.z += spinRate * st.loadout.gearRatio.ratio * 0.35;
      }

      const idleBreath = Math.sin(elapsed * 2.1) * 0.015;
      const targetRodPitchX = 0.22 + idleBreath + st.rodPitchImpulse * 0.55;
      const rodPitchSpeed = st.phase === 'fight' ? 3.8 : 11.0;
      this.smoothRodPitchX += (targetRodPitchX - this.smoothRodPitchX) * (1 - Math.exp(-rodPitchSpeed * dt));
      this.rodPivot.rotation.x = this.smoothRodPitchX;
      this.rodPivot.rotation.z = -st.rodRollImpulse * 0.35;
      this.rodPivot.rotation.y = -st.rodRollImpulse * 0.25;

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
        elapsed
      );

      const tipMat = this.rodTipSphere.material as THREE.MeshBasicMaterial;
      if (st.phase === 'bite' || st.tipBiteDip > 0.15) {
        tipMat.color.set('#ef4444');
        this.rodTipSphere.scale.setScalar(1.45);
      } else {
        tipMat.color.set('#f97316');
        this.rodTipSphere.scale.setScalar(1.0);
      }

      this.anglerGroup.updateMatrixWorld(true);
      const tipWorld = new THREE.Vector3();
      this.rodTipSphere.getWorldPosition(tipWorld);

      if (st.phase === 'aiming') {
        this.crosshairGroup.visible = true;
        const forwardX = -Math.sin(castYaw);
        const forwardZ = -Math.cos(castYaw);
        const cx = Math.max(-LAKE_HALF_M + 2, Math.min(LAKE_HALF_M - 2, st.spot.x + forwardX * st.crosshairDistanceM));
        const cz = Math.max(-LAKE_HALF_M + 2, Math.min(LAKE_HALF_M - 2, st.spot.z + forwardZ * st.crosshairDistanceM));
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
        if (this.fishTailPivot) {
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
