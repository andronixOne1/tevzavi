import type { FishSpeciesId, FishingSpot } from './tackle';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import {
  LISI_MAX_DEPTH_M,
  LISI_PIER_DX,
  LISI_PIER_DZ,
  LISI_PIER_WALK_RECTS,
  LISI_PRESET_SPOTS,
  LISI_REED_CLUSTERS,
  LISI_SHORELINE_PTS,
  LISI_UNFISHABLE_NW_REEDS,
  LISI_WORLD_HALF_X,
  LISI_WORLD_HALF_Z,
  LISI_XZ_SCALE,
  getHiddenLisiHabitatMultiplier,
  getLisiLakeDepth,
  isInUnfishableReedZone,
  isInsideLisiLake,
  isInsideReedBed,
  isOnLisiPier,
  moveAlongLisiShore,
  signedDistanceToLisiShore,
  snapToLisiShore,
} from './lisiMap';
import { GENERATED_LAKES, type GeneratedLakeGeometry } from './lakesDataGenerated';

export type LakeId =
  | 'lisi_lake'
  | 'turtle_lake'
  | 'bazaleti_lake'
  | 'tbilisi_sea'
  | 'algeti_reservoir';

export const ALL_LAKE_IDS: LakeId[] = [
  'lisi_lake',
  'turtle_lake',
  'bazaleti_lake',
  'tbilisi_sea',
  'algeti_reservoir',
];

export type LeaderboardSpeciesBucket = 'perch' | 'pike' | 'zander' | 'catfish' | 'other';

export const MAX_SPOT_WALK_RADIUS_M = 30;
export const MAX_WALK_BACK_FROM_WATER_M = 5.0;

export interface WaterBorderSample {
  terrainY: number | null;
  pierY: number | null;
  distToBorderM: number;
  tangentX: number;
  tangentZ: number;
  slopeTan: number;
}

export interface WalkZoneBounds {
  anchorX: number;
  anchorZ: number;
  maxRadiusM: number;
  maxBackFromWaterM?: number;
  anchorTerrainY?: number | null;
}

export interface LakeConfig {
  id: LakeId;
  name: string;
  shortName: string;
  subtitle: string;
  modelFile: string;
  thumbnailUrl: string;
  coords: { lat: number; lon: number };
  elevationM: number;
  maxDepthM: number;
  worldHalfX: number;
  worldHalfZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  xzScale: number;
  fogScale: number;
  waterDeepHex: string;
  waterShallowHex: string;
  allowedSpecies: FishSpeciesId[];
  leaderboardBuckets: LeaderboardSpeciesBucket[];
  shorelinePts: Array<[number, number]>;
  reedZones: Array<{ x: number; z: number; radius: number; density: number }>;
  unfishableZones: Array<{ x: number; z: number; rx: number; rz: number }>;
  walkableRects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  presetSpots: FishingSpot[];
  landmarks: Array<{ name: string; type: string; x: number; z: number }>;
}

export const LAKE_XZ_SCALE: Record<LakeId, number> = {
  lisi_lake: LISI_XZ_SCALE,
  turtle_lake: 1.0,
  bazaleti_lake: 1.5,
  tbilisi_sea: 2.0,
  algeti_reservoir: 1.8,
};

function scaleGeneratedLake(g: GeneratedLakeGeometry, s: number): GeneratedLakeGeometry {
  if (s === 1) return g;
  return {
    ...g,
    minX: Number((g.minX * s).toFixed(1)),
    maxX: Number((g.maxX * s).toFixed(1)),
    minZ: Number((g.minZ * s).toFixed(1)),
    maxZ: Number((g.maxZ * s).toFixed(1)),
    shorelinePts: g.shorelinePts.map(([x, z]) => [Number((x * s).toFixed(1)), Number((z * s).toFixed(1))]),
    depthPoints: g.depthPoints.map(([x, z, d]) => [Number((x * s).toFixed(1)), Number((z * s).toFixed(1)), d]),
    reedZones: g.reedZones.map((r) => ({
      ...r,
      x: Number((r.x * s).toFixed(1)),
      z: Number((r.z * s).toFixed(1)),
      radius: Number((r.radius * s).toFixed(1)),
    })),
    walkableRects: g.walkableRects.map((r) => ({
      minX: Number((r.minX * s).toFixed(1)),
      maxX: Number((r.maxX * s).toFixed(1)),
      minZ: Number((r.minZ * s).toFixed(1)),
      maxZ: Number((r.maxZ * s).toFixed(1)),
    })),
    landmarks: g.landmarks.map((l) => ({
      ...l,
      x: Number((l.x * s).toFixed(1)),
      z: Number((l.z * s).toFixed(1)),
    })),
    presetSpots: g.presetSpots.map((p) => ({
      ...p,
      x: Number((p.x * s).toFixed(1)),
      z: Number((p.z * s).toFixed(1)),
    })),
  };
}

const turtle = scaleGeneratedLake(GENERATED_LAKES.turtle_lake, LAKE_XZ_SCALE.turtle_lake);
const bazaleti = scaleGeneratedLake(GENERATED_LAKES.bazaleti_lake, LAKE_XZ_SCALE.bazaleti_lake);
const tbilisi = scaleGeneratedLake(GENERATED_LAKES.tbilisi_sea, LAKE_XZ_SCALE.tbilisi_sea);
const algeti = scaleGeneratedLake(GENERATED_LAKES.algeti_reservoir, LAKE_XZ_SCALE.algeti_reservoir);

const SCALED_DEPTH_POINTS: Record<'turtle_lake' | 'bazaleti_lake' | 'tbilisi_sea' | 'algeti_reservoir', Array<[number, number, number]>> = {
  turtle_lake: turtle.depthPoints,
  bazaleti_lake: bazaleti.depthPoints,
  tbilisi_sea: tbilisi.depthPoints,
  algeti_reservoir: algeti.depthPoints,
};

// Re-order Turtle Lake so East Pier is the hero default spot #1!
const turtleSpotsSorted = [...turtle.presetSpots].sort((a, b) =>
  a.id === 'turtle_lake_east_pier' ? -1 : b.id === 'turtle_lake_east_pier' ? 1 : 0
);

export const LAKE_REGISTRY_MAP: Record<LakeId, LakeConfig> = {
  lisi_lake: {
    id: 'lisi_lake',
    name: 'Lisi Lake',
    shortName: 'Lisi',
    subtitle: 'Urban promenade, heavy NW reeds & shallow weed bowl (0–5.2m)',
    modelFile: 'lisi_lake_valheim.glb',
    thumbnailUrl: `${import.meta.env.BASE_URL}images/lakes/lisi_lake.jpg`,
    coords: { lat: 41.74385, lon: 44.73454 },
    elevationM: 624,
    maxDepthM: LISI_MAX_DEPTH_M,
    worldHalfX: LISI_WORLD_HALF_X,
    worldHalfZ: LISI_WORLD_HALF_Z,
    minX: Number((-106 * LISI_XZ_SCALE).toFixed(1)),
    maxX: Number((107 * LISI_XZ_SCALE).toFixed(1)),
    minZ: Number((-70 * LISI_XZ_SCALE).toFixed(1)),
    maxZ: Number((66 * LISI_XZ_SCALE).toFixed(1)),
    xzScale: LAKE_XZ_SCALE.lisi_lake,
    fogScale: 0.48,
    waterDeepHex: '#0c3844',
    waterShallowHex: '#2b6f63',
    allowedSpecies: [
      'small_perch',
      'big_perch',
      'small_pike',
      'large_pike',
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'european_chub',
      'tench',
      'goldfish',
    ],
    leaderboardBuckets: ['perch', 'pike', 'other'],
    shorelinePts: LISI_SHORELINE_PTS,
    reedZones: LISI_REED_CLUSTERS,
    unfishableZones: LISI_UNFISHABLE_NW_REEDS,
    walkableRects: LISI_PIER_WALK_RECTS,
    presetSpots: LISI_PRESET_SPOTS,
    landmarks: [
      {
        name: 'SE Pier',
        type: 'pier',
        x: Number((60 + LISI_PIER_DX).toFixed(1)),
        z: Number((54 + LISI_PIER_DZ).toFixed(1)),
      },
      {
        name: 'Bathhouse',
        type: 'building',
        x: Number((14 * LISI_XZ_SCALE).toFixed(1)),
        z: Number((60 * LISI_XZ_SCALE).toFixed(1)),
      },
    ],
  },
  turtle_lake: {
    id: 'turtle_lake',
    name: 'Turtle Lake (Kus Tba)',
    shortName: 'Turtle',
    subtitle: 'Mtatsminda forest ridge, East Pier & wooden docks (0–3.6m)',
    modelFile: 'turtle_lake.glb',
    thumbnailUrl: `${import.meta.env.BASE_URL}images/lakes/turtle_lake.jpg`,
    coords: turtle.center,
    elevationM: turtle.elevationM,
    maxDepthM: turtle.maxDepthM,
    worldHalfX: Math.max(Math.abs(turtle.minX), Math.abs(turtle.maxX)) + 20,
    worldHalfZ: Math.max(Math.abs(turtle.minZ), Math.abs(turtle.maxZ)) + 20,
    minX: turtle.minX,
    maxX: turtle.maxX,
    minZ: turtle.minZ,
    maxZ: turtle.maxZ,
    xzScale: LAKE_XZ_SCALE.turtle_lake,
    fogScale: 0.72,
    waterDeepHex: '#0a3538',
    waterShallowHex: '#24665c',
    allowedSpecies: [
      'small_perch',
      'big_perch',
      'small_pike',
      'large_pike',
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'common_roach',
      'asp',
      'goldfish',
    ],
    leaderboardBuckets: ['perch', 'pike', 'other'],
    shorelinePts: turtle.shorelinePts,
    reedZones: turtle.reedZones,
    unfishableZones: [],
    walkableRects: turtle.walkableRects,
    presetSpots: turtleSpotsSorted,
    landmarks: [
      { name: 'East Pier', type: 'pier', x: 168, z: -16 },
      ...turtle.landmarks,
    ],
  },
  bazaleti_lake: {
    id: 'bazaleti_lake',
    name: 'Bazaleti Lake',
    shortName: 'Bazaleti',
    subtitle: 'Emerald plateau bowl, resort piers & lush reed bays (0–7m)',
    modelFile: 'bazaleti_lake.glb',
    thumbnailUrl: `${import.meta.env.BASE_URL}images/lakes/bazaleti_lake.jpg`,
    coords: bazaleti.center,
    elevationM: bazaleti.elevationM,
    maxDepthM: bazaleti.maxDepthM,
    worldHalfX: Math.max(Math.abs(bazaleti.minX), Math.abs(bazaleti.maxX)) + 40 * LAKE_XZ_SCALE.bazaleti_lake,
    worldHalfZ: Math.max(Math.abs(bazaleti.minZ), Math.abs(bazaleti.maxZ)) + 40 * LAKE_XZ_SCALE.bazaleti_lake,
    minX: bazaleti.minX,
    maxX: bazaleti.maxX,
    minZ: bazaleti.minZ,
    maxZ: bazaleti.maxZ,
    xzScale: LAKE_XZ_SCALE.bazaleti_lake,
    fogScale: 0.34,
    waterDeepHex: '#0b383d',
    waterShallowHex: '#286c60',
    allowedSpecies: [
      'small_perch',
      'big_perch',
      'small_pike',
      'large_pike',
      'zander',
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'wels_catfish',
      'tench',
      'goldfish',
    ],
    leaderboardBuckets: ['perch', 'pike', 'zander', 'catfish', 'other'],
    shorelinePts: bazaleti.shorelinePts,
    reedZones: bazaleti.reedZones,
    unfishableZones: [],
    walkableRects: bazaleti.walkableRects,
    presetSpots: bazaleti.presetSpots,
    landmarks: bazaleti.landmarks,
  },
  tbilisi_sea: {
    id: 'tbilisi_sea',
    name: 'Tbilisi Sea',
    shortName: 'Tbilisi Sea',
    subtitle: 'Vast deep reservoir, Chronicles bluff & Samgori Dam (0–45m)',
    modelFile: 'tbilisi_sea.glb',
    thumbnailUrl: `${import.meta.env.BASE_URL}images/lakes/tbilisi_sea.jpg`,
    coords: tbilisi.center,
    elevationM: tbilisi.elevationM,
    maxDepthM: tbilisi.maxDepthM,
    worldHalfX: Math.max(Math.abs(tbilisi.minX), Math.abs(tbilisi.maxX)) + 60 * LAKE_XZ_SCALE.tbilisi_sea,
    worldHalfZ: Math.max(Math.abs(tbilisi.minZ), Math.abs(tbilisi.maxZ)) + 60 * LAKE_XZ_SCALE.tbilisi_sea,
    minX: tbilisi.minX,
    maxX: tbilisi.maxX,
    minZ: tbilisi.minZ,
    maxZ: tbilisi.maxZ,
    xzScale: LAKE_XZ_SCALE.tbilisi_sea,
    fogScale: 0.16,
    waterDeepHex: '#062642',
    waterShallowHex: '#1f6e78',
    allowedSpecies: [
      'small_perch',
      'big_perch',
      'small_pike',
      'large_pike',
      'zander',
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'wels_catfish',
      'common_roach',
      'tench',
      'brown_trout',
      'asp',
      'goldfish',
    ],
    leaderboardBuckets: ['perch', 'pike', 'zander', 'catfish', 'other'],
    shorelinePts: tbilisi.shorelinePts,
    reedZones: tbilisi.reedZones,
    unfishableZones: [],
    walkableRects: tbilisi.walkableRects,
    presetSpots: tbilisi.presetSpots,
    landmarks: [
      {
        name: 'Chronicles of Georgia',
        type: 'monument',
        x: Number((-977.1 * LAKE_XZ_SCALE.tbilisi_sea).toFixed(1)),
        z: Number((-851.4 * LAKE_XZ_SCALE.tbilisi_sea).toFixed(1)),
      },
      ...tbilisi.landmarks,
    ],
  },
  algeti_reservoir: {
    id: 'algeti_reservoir',
    name: 'Algeti Reservoir',
    shortName: 'Algeti',
    subtitle: 'Trialeti pine gorge, concrete dam & 58m canyon depths (0–58m)',
    modelFile: 'algeti_reservoir.glb',
    thumbnailUrl: `${import.meta.env.BASE_URL}images/lakes/algeti_reservoir.jpg`,
    coords: algeti.center,
    elevationM: algeti.elevationM,
    maxDepthM: algeti.maxDepthM,
    worldHalfX: Math.max(Math.abs(algeti.minX), Math.abs(algeti.maxX)) + 50 * LAKE_XZ_SCALE.algeti_reservoir,
    worldHalfZ: Math.max(Math.abs(algeti.minZ), Math.abs(algeti.maxZ)) + 50 * LAKE_XZ_SCALE.algeti_reservoir,
    minX: algeti.minX,
    maxX: algeti.maxX,
    minZ: algeti.minZ,
    maxZ: algeti.maxZ,
    xzScale: LAKE_XZ_SCALE.algeti_reservoir,
    fogScale: 0.23,
    waterDeepHex: '#062336',
    waterShallowHex: '#1c5f60',
    allowedSpecies: [
      'small_perch',
      'big_perch',
      'zander',
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'wels_catfish',
      'european_chub',
      'tench',
      'brown_trout',
      'goldfish',
    ],
    leaderboardBuckets: ['perch', 'zander', 'catfish', 'other'],
    shorelinePts: algeti.shorelinePts,
    reedZones: algeti.reedZones,
    unfishableZones: [],
    walkableRects: algeti.walkableRects,
    presetSpots: algeti.presetSpots,
    landmarks: algeti.landmarks,
  },
};

export function getLakeConfig(lakeId: LakeId): LakeConfig {
  return LAKE_REGISTRY_MAP[lakeId] ?? LAKE_REGISTRY_MAP.lisi_lake;
}

function pointInPoly(x: number, z: number, pts: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function signedDistPoly(x: number, z: number, pts: Array<[number, number]>): number {
  let minDistSq = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const abx = bx - ax;
    const abz = bz - az;
    const apx = x - ax;
    const apz = z - az;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (apx * abx + apz * abz) / lenSq)) : 0;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < minDistSq) minDistSq = dSq;
  }
  const d = Math.sqrt(minDistSq);
  return pointInPoly(x, z, pts) ? d : -d;
}

export function signedDistanceToLakeShore(lakeId: LakeId, x: number, z: number): number {
  if (lakeId === 'lisi_lake') return signedDistanceToLisiShore(x, z);
  return signedDistPoly(x, z, getLakeConfig(lakeId).shorelinePts);
}

export interface LiveLakeBathymetryProvider {
  maxDepthM: number;
  sampleDepthM?: (x: number, z: number) => number | null;
}

const liveBathymetryByLake: Partial<Record<LakeId, LiveLakeBathymetryProvider>> = {};

export function registerLiveLakeBathymetry(
  lakeId: LakeId,
  provider: LiveLakeBathymetryProvider
): void {
  const prev = liveBathymetryByLake[lakeId];
  liveBathymetryByLake[lakeId] = {
    maxDepthM: provider.maxDepthM,
    sampleDepthM: provider.sampleDepthM ?? prev?.sampleDepthM,
  };
}

export function getLakeMaxDepthM(lakeId: LakeId): number {
  return liveBathymetryByLake[lakeId]?.maxDepthM ?? getLakeConfig(lakeId).maxDepthM;
}

export function getLakeDepthFor(lakeId: LakeId, x: number, z: number): number {
  const live = liveBathymetryByLake[lakeId];
  if (live?.sampleDepthM) {
    const d = live.sampleDepthM(x, z);
    if (d !== null && Number.isFinite(d)) {
      return Math.max(0.25, Math.min(live.maxDepthM, d));
    }
  }
  if (lakeId === 'lisi_lake') return getLisiLakeDepth(x, z);
  const cfg = getLakeConfig(lakeId);
  const depthPoints = SCALED_DEPTH_POINTS[lakeId];
  const sd = signedDistPoly(x, z, cfg.shorelinePts);
  if (sd <= 0) return 0.25;
  const s = cfg.xzScale;
  const soft = (cfg.maxDepthM < 10 ? 1600 : 8000) * s * s;
  let wSum = 0;
  let dSum = 0;
  for (const [sx, sz, d] of depthPoints) {
    const dx = x - sx;
    const dz = z - sz;
    const w = 1 / (dx * dx + dz * dz + soft);
    wSum += w;
    dSum += w * d;
  }
  const interp = wSum > 0 ? dSum / wSum : cfg.maxDepthM * 0.45;
  const taperDist = Math.min(42, Math.max(18, Math.min(cfg.maxX - cfg.minX, cfg.maxZ - cfg.minZ) * 0.06));
  const t = Math.max(0, Math.min(1, sd / taperDist));
  const shoreFade = 0.30 * t + 0.70 * t * t * (3 - 2 * t);
  const depth = 0.25 + (interp - 0.25) * shoreFade;
  return Math.max(0.25, Math.min(cfg.maxDepthM, depth));
}

export function isInsideLakeFor(lakeId: LakeId, x: number, z: number, marginM = 1.5): boolean {
  if (lakeId === 'lisi_lake') return isInsideLisiLake(x, z, marginM);
  return signedDistanceToLakeShore(lakeId, x, z) >= marginM;
}

export function isInsideReedBedFor(
  lakeId: LakeId,
  x: number,
  z: number
): { inReeds: boolean; isHeavyMarsh: boolean } {
  if (lakeId === 'lisi_lake') return isInsideReedBed(x, z);
  const cfg = getLakeConfig(lakeId);
  if (isOnWalkableStructureFor(lakeId, x, z)) return { inReeds: false, isHeavyMarsh: false };
  const sd = signedDistPoly(x, z, cfg.shorelinePts);
  if (sd < -1.5 || sd > 14.0) return { inReeds: false, isHeavyMarsh: false };
  let maxD = 0;
  for (const rc of cfg.reedZones) {
    if (Math.hypot(x - rc.x, z - rc.z) <= rc.radius && rc.density > maxD) {
      maxD = rc.density;
    }
  }
  return { inReeds: maxD >= 0.35, isHeavyMarsh: maxD >= 0.85 };
}

export function isOnWalkableStructureFor(lakeId: LakeId, x: number, z: number): boolean {
  if (lakeId === 'lisi_lake') return isOnLisiPier(x, z);
  const cfg = getLakeConfig(lakeId);
  for (const r of cfg.walkableRects) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
  }
  return false;
}

export function isValidWalkPositionFor(
  lakeId: LakeId,
  x: number,
  z: number,
  getTerrainHeight?: (x: number, z: number) => number | null
): boolean {
  if (isOnWalkableStructureFor(lakeId, x, z)) return true;
  if (lakeId === 'lisi_lake' && isInUnfishableReedZone(x, z)) return false;
  const sd = signedDistanceToLakeShore(lakeId, x, z);
  if (sd > -0.25 || sd < -MAX_WALK_BACK_FROM_WATER_M) return false;
  if (getTerrainHeight) {
    const h = getTerrainHeight(x, z);
    if (h !== null && h > 5.5) return false;
  }
  return true;
}

function isWithinWalkBounds(
  x: number,
  z: number,
  curX: number,
  curZ: number,
  bounds?: WalkZoneBounds
): boolean {
  if (!bounds) return true;
  const nextD = Math.hypot(x - bounds.anchorX, z - bounds.anchorZ);
  if (nextD <= bounds.maxRadiusM) return true;
  const curD = Math.hypot(curX - bounds.anchorX, curZ - bounds.anchorZ);
  // If somehow already outside (e.g. legacy state), allow stepping strictly closer
  return nextD < curD - 1e-4;
}

function trySingleShoreStep(
  lakeId: LakeId,
  curX: number,
  curZ: number,
  dx: number,
  dz: number,
  getTerrainHeight?: (x: number, z: number) => number | null
): { x: number; z: number; moved: boolean } {
  if (lakeId === 'lisi_lake') {
    return moveAlongLisiShore(curX, curZ, dx, dz, getTerrainHeight);
  }
  const nx = curX + dx;
  const nz = curZ + dz;
  if (isValidWalkPositionFor(lakeId, nx, nz, getTerrainHeight)) {
    return { x: nx, z: nz, moved: true };
  }
  if (Math.abs(dx) > 1e-4 && isValidWalkPositionFor(lakeId, nx, curZ, getTerrainHeight)) {
    return { x: nx, z: curZ, moved: true };
  }
  if (Math.abs(dz) > 1e-4 && isValidWalkPositionFor(lakeId, curX, nz, getTerrainHeight)) {
    return { x: curX, z: nz, moved: true };
  }
  if (isOnWalkableStructureFor(lakeId, curX, curZ)) {
    return { x: curX, z: curZ, moved: false };
  }
  const curSd = signedDistanceToLakeShore(lakeId, curX, curZ);
  const nextSd = signedDistanceToLakeShore(lakeId, nx, nz);
  if (curSd > -0.25 && nextSd < curSd) return { x: nx, z: nz, moved: true };
  if (curSd < -MAX_WALK_BACK_FROM_WATER_M && nextSd > curSd) return { x: nx, z: nz, moved: true };
  return { x: curX, z: curZ, moved: false };
}

function trySingle3DBorderStep(
  lakeId: LakeId,
  curX: number,
  curZ: number,
  dx: number,
  dz: number,
  curSample: WaterBorderSample,
  sampleWaterBorder: (x: number, z: number) => WaterBorderSample | null,
  walkBounds?: WalkZoneBounds
): { x: number; z: number; moved: boolean } {
  const maxBackM = walkBounds?.maxBackFromWaterM ?? MAX_WALK_BACK_FROM_WATER_M;
  const curH =
    curSample.pierY !== null
      ? Math.max(curSample.pierY, curSample.terrainY ?? 0)
      : (curSample.terrainY ?? 0);
  const anchorH = walkBounds?.anchorTerrainY ?? curH;

  const isValid3D = (nx: number, nz: number): boolean => {
    if (lakeId === 'lisi_lake' && isInUnfishableReedZone(nx, nz)) return false;
    const s = sampleWaterBorder(nx, nz);
    if (!s) return false;
    if (s.pierY !== null) return true;
    // Invisible vertical water border: stay strictly on dry side of y = 0 intersection
    if (s.terrainY === null || s.terrainY < 0.04 || s.distToBorderM < 0.2) return false;
    // Max walking distance back from water border
    if (s.distToBorderM > maxBackM) return false;
    // Mountain / cliff collision check (always allow walking downhill!)
    const steppingUphill = s.terrainY > curH + 0.015;
    if (steppingUphill && (s.slopeTan > 0.65 || s.terrainY - curH > 0.42)) return false;
    if (s.terrainY > Math.max(3.2, anchorH + 2.2) && s.terrainY >= curH - 0.01) return false;
    return true;
  };

  const nx = curX + dx;
  const nz = curZ + dz;
  if (isValid3D(nx, nz)) {
    return { x: nx, z: nz, moved: true };
  }

  // Smoothly slide along the exact 3D water-border tangent when pressing against water/back wall
  const tDot = dx * curSample.tangentX + dz * curSample.tangentZ;
  if (Math.abs(tDot) > 1e-4) {
    const sx = curX + curSample.tangentX * tDot;
    const sz = curZ + curSample.tangentZ * tDot;
    if (isValid3D(sx, sz)) {
      return { x: sx, z: sz, moved: true };
    }
  }

  if (Math.abs(dx) > 1e-4 && isValid3D(nx, curZ)) {
    return { x: nx, z: curZ, moved: true };
  }
  if (Math.abs(dz) > 1e-4 && isValid3D(curX, nz)) {
    return { x: curX, z: nz, moved: true };
  }

  // Graceful escape if spawned slightly past the 5m back wall or slightly in water
  const nextSample = sampleWaterBorder(nx, nz);
  if (nextSample && !(lakeId === 'lisi_lake' && isInUnfishableReedZone(nx, nz))) {
    if (
      curSample.pierY === null &&
      curSample.terrainY !== null &&
      curSample.terrainY >= 0.04 &&
      curSample.distToBorderM > maxBackM
    ) {
      const nextUphill = (nextSample.terrainY ?? 0) > curH + 0.015;
      const notCliff = !nextUphill || (nextSample.slopeTan <= 0.65 && (nextSample.terrainY ?? 0) - curH <= 0.42);
      if (
        nextSample.pierY !== null ||
        (nextSample.terrainY !== null &&
          nextSample.terrainY >= 0.04 &&
          nextSample.distToBorderM < curSample.distToBorderM - 1e-4 &&
          notCliff)
      ) {
        return { x: nx, z: nz, moved: true };
      }
    }
    if (curSample.pierY === null && (curSample.terrainY ?? -1) < 0.04) {
      if (
        nextSample.pierY !== null ||
        (nextSample.terrainY ?? -99) > (curSample.terrainY ?? -99) + 1e-4
      ) {
        return { x: nx, z: nz, moved: true };
      }
    }
  }

  return { x: curX, z: curZ, moved: false };
}

export function moveAlongLakeShore(
  lakeId: LakeId,
  curX: number,
  curZ: number,
  dx: number,
  dz: number,
  getTerrainHeight?: (x: number, z: number) => number | null,
  walkBounds?: WalkZoneBounds,
  sampleWaterBorder?: (x: number, z: number) => WaterBorderSample | null
): { x: number; z: number; moved: boolean; hitZoneLimit?: boolean } {
  const curSample = sampleWaterBorder ? sampleWaterBorder(curX, curZ) : null;
  const doStep = (sdx: number, sdz: number) =>
    curSample && sampleWaterBorder
      ? trySingle3DBorderStep(lakeId, curX, curZ, sdx, sdz, curSample, sampleWaterBorder, walkBounds)
      : trySingleShoreStep(lakeId, curX, curZ, sdx, sdz, getTerrainHeight);

  const candidate = doStep(dx, dz);
  if (!walkBounds) return candidate;
  if (candidate.moved && isWithinWalkBounds(candidate.x, candidate.z, curX, curZ, walkBounds)) {
    return candidate;
  }

  // Only attempt tangential boundary slide if the raw step was pushing past the zone circle
  const curRx = curX - walkBounds.anchorX;
  const curRz = curZ - walkBounds.anchorZ;
  const curR = Math.hypot(curRx, curRz);
  const rawNextR = Math.hypot(curX + dx - walkBounds.anchorX, curZ + dz - walkBounds.anchorZ);
  if (rawNextR > walkBounds.maxRadiusM && curR > 1e-4) {
    // Unit tangent perpendicular to radial vector
    const tx = -curRz / curR;
    const tz = curRx / curR;
    const tDot = dx * tx + dz * tz;
    if (Math.abs(tDot) > 1e-4) {
      const sdx = tx * tDot;
      const sdz = tz * tDot;
      // Gently pull onto the radius so floating-point drift doesn't creep outward
      const clampPull = curR > walkBounds.maxRadiusM ? -Math.min(0.05, curR - walkBounds.maxRadiusM) : 0;
      const pdx = sdx + (curRx / curR) * clampPull;
      const pdz = sdz + (curRz / curR) * clampPull;
      const slid = doStep(pdx, pdz);
      if (slid.moved && isWithinWalkBounds(slid.x, slid.z, curX, curZ, walkBounds)) {
        return { ...slid, hitZoneLimit: true };
      }
    }
    return { x: curX, z: curZ, moved: false, hitZoneLimit: true };
  }

  return candidate;
}

export function snapToLakeShore(
  lakeId: LakeId,
  x: number,
  z: number,
  label?: string
): FishingSpot | null {
  if (lakeId === 'lisi_lake') return snapToLisiShore(x, z, label);
  const cfg = getLakeConfig(lakeId);
  const centerX = (cfg.minX + cfg.maxX) * 0.5;
  const centerZ = (cfg.minZ + cfg.maxZ) * 0.5;

  // Snap directly onto any walkable pier/platform when tapped inside or within 4.5m
  let bestPierRect: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
  let bestPierDistSq = 4.5 * 4.5;
  for (const r of cfg.walkableRects) {
    const cx = Math.max(r.minX, Math.min(r.maxX, x));
    const cz = Math.max(r.minZ, Math.min(r.maxZ, z));
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq <= bestPierDistSq) {
      bestPierDistSq = dSq;
      bestPierRect = r;
    }
  }
  if (bestPierRect) {
    const padX = bestPierRect.maxX - bestPierRect.minX > 3.0 ? 1.0 : 0;
    const padZ = bestPierRect.maxZ - bestPierRect.minZ > 3.0 ? 1.0 : 0;
    const sx = Number(
      Math.max(bestPierRect.minX + padX, Math.min(bestPierRect.maxX - padX, x)).toFixed(1)
    );
    const sz = Number(
      Math.max(bestPierRect.minZ + padZ, Math.min(bestPierRect.maxZ - padZ, z)).toFixed(1)
    );
    const facingYaw = Math.atan2(sx - centerX, sz - centerZ);
    return {
      id: `${lakeId}_pier_${Math.round(sx)}_${Math.round(sz)}`,
      label: label ?? `${cfg.shortName} Pier`,
      x: sx,
      z: sz,
      facingYaw,
    };
  }

  const pts = cfg.shorelinePts;
  let bestX = pts[0][0];
  let bestZ = pts[0][1];
  let bestDistSq = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const abx = bx - ax;
    const abz = bz - az;
    const apx = x - ax;
    const apz = z - az;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (apx * abx + apz * abz) / lenSq)) : 0;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }
  const toCx = centerX - bestX;
  const toCz = centerZ - bestZ;
  const len = Math.hypot(toCx, toCz) || 1;
  const sx = Number((bestX - (toCx / len) * 2.5).toFixed(1));
  const sz = Number((bestZ - (toCz / len) * 2.5).toFixed(1));
  const facingYaw = Math.atan2(sx - centerX, sz - centerZ);
  return {
    id: `${lakeId}_custom_${Math.round(sx)}_${Math.round(sz)}`,
    label: label ?? `${cfg.shortName} Shore (${Math.round(sx)}m, ${Math.round(sz)}m)`,
    x: sx,
    z: sz,
    facingYaw,
  };
}

export function getHiddenHabitatMultiplierFor(
  lakeId: LakeId,
  lureX: number,
  lureZ: number,
  speciesId: FishSpeciesId,
  scanner: LisiScannerSnapshot | null
): number {
  if (lakeId === 'lisi_lake') {
    return getHiddenLisiHabitatMultiplier(lureX, lureZ, speciesId, scanner);
  }
  if (scanner?.sampleLiveConcentration) {
    const live = scanner.sampleLiveConcentration(lureX, lureZ, speciesId);
    if (live !== null && Number.isFinite(live)) {
      return Number(Math.max(0.35, Math.min(2.15, 0.35 + Math.pow(live, 0.85) * 1.8)).toFixed(2));
    }
  }
  // Depth/cover ecological fallback for deep/reed habitats
  const maxDepth = getLakeMaxDepthM(lakeId);
  const depth = getLakeDepthFor(lakeId, lureX, lureZ);
  if (speciesId === 'wels_catfish') {
    return depth >= 3.0 || depth >= maxDepth * 0.42 ? 1.45 : depth >= 2.2 ? 0.95 : 0.62;
  }
  if (speciesId === 'zander') {
    return depth >= maxDepth * 0.55 ? 1.45 : depth >= maxDepth * 0.35 ? 1.1 : 0.72;
  }
  if (speciesId === 'common_carp' || speciesId === 'crucian_carp' || speciesId === 'grass_carp') {
    const reed = isInsideReedBedFor(lakeId, lureX, lureZ);
    return reed.inReeds ? 1.38 : 1.0;
  }
  return 1.0;
}
