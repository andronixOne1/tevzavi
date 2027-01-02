import type { FishSpeciesId, FishingSpot } from './tackle';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';

/**
 * Real Lisi Lake (Tbilisi, Georgia · 41.74385°N 44.73454°E) geographic model
 * projected from OpenStreetMap shoreline & tbilisi-sea-scanner.onrender.com landmarks.
 *
 * World coordinate system:
 *   +X = East, -X = West
 *   +Z = South, -Z = North
 *   Center (0, 0) ≈ (44.73454°E, 41.74385°N)
 *   Lake span ≈ 220m East-West (-110..+110) × 150m North-South (-75..+75)
 */

export const LISI_XZ_SCALE = 2.8;
export const LISI_PIER_ANCHOR_X = 58.5;
export const LISI_PIER_ANCHOR_Z = 68.5;
export const LISI_PIER_DX = LISI_PIER_ANCHOR_X * (LISI_XZ_SCALE - 1);
export const LISI_PIER_DZ = LISI_PIER_ANCHOR_Z * (LISI_XZ_SCALE - 1);

const S = LISI_XZ_SCALE;

export const LISI_WORLD_HALF_X = Math.round(112 * S);
export const LISI_WORLD_HALF_Z = Math.round(78 * S);
export const LISI_MAX_DEPTH_M = 5.2;

// Real Lisi Lake OSM shoreline vertices projected into world (x, z) meters (clockwise), scaled horizontally by LISI_XZ_SCALE
const LISI_BASE_SHORELINE_PTS: Array<[number, number]> = [
  [10, -70],
  [24, -68],
  [36, -62],
  [48, -59],
  [60, -52],
  [73, -44],
  [84, -34],
  [95, -24],
  [102, -13],
  [106, -2],
  [107, 10],
  [102, 22],
  [92, 36],
  [83, 47],
  [72, 59],
  [60, 66],
  [44, 64],
  [32, 58],
  [14, 52],
  [-4, 49],
  [-22, 46],
  [-40, 41],
  [-58, 36],
  [-74, 29],
  [-89, 22],
  [-102, 13],
  [-106, 2],
  [-104, -10],
  [-100, -21],
  [-88, -24],
  [-72, -23],
  [-54, -27],
  [-40, -35],
  [-28, -45],
  [-16, -54],
  [-4, -62],
  [4, -68],
];

export const LISI_SHORELINE_PTS: Array<[number, number]> = LISI_BASE_SHORELINE_PTS.map(([x, z]) => [
  Number((x * S).toFixed(1)),
  Number((z * S).toFixed(1)),
]);

/**
 * Dense impassable Phragmites marsh on the top-left (NW) side of Lisi Lake.
 * Matches the thick northern/western reed polygons on OSM/NAPR — NOT fishable or walkable.
 */
export const LISI_UNFISHABLE_NW_REEDS: Array<{ x: number; z: number; rx: number; rz: number }> = [
  { x: -72 * S, z: -28 * S, rx: 32 * S, rz: 20 * S },
  { x: -42 * S, z: -42 * S, rx: 28 * S, rz: 18 * S },
  { x: -94 * S, z: -18 * S, rx: 22 * S, rz: 16 * S },
];

export function isInUnfishableReedZone(x: number, z: number): boolean {
  for (const zc of LISI_UNFISHABLE_NW_REEDS) {
    const dx = (x - zc.x) / zc.rx;
    const dz = (z - zc.z) / zc.rz;
    if (dx * dx + dz * dz <= 1.0) return true;
  }
  return false;
}

/**
 * Real reedbed pockets matching Lisi Lake NAPR/OSM reedPolygons
 * (dense NW Reedbelt marsh, West Creek Bay, SW Scalloped Bay, North Shore Fringe, East coves).
 */
export const LISI_REED_CLUSTERS: Array<{ x: number; z: number; radius: number; density: number }> = [
  // Dense unfishable NW marsh wall
  { x: -92 * S, z: -18 * S, radius: 18 * S, density: 1.55 },
  { x: -72 * S, z: -26 * S, radius: 22 * S, density: 1.75 },
  { x: -46 * S, z: -38 * S, radius: 22 * S, density: 1.75 },
  { x: -24 * S, z: -52 * S, radius: 18 * S, density: 1.45 },
  // North & NE shoreline reed fringes
  { x: -4 * S, z: -62 * S, radius: 16 * S, density: 1.2 },
  { x: 24 * S, z: -64 * S, radius: 15 * S, density: 1.05 },
  { x: 52 * S, z: -52 * S, radius: 15 * S, density: 0.95 },
  { x: 76 * S, z: -36 * S, radius: 13 * S, density: 0.85 },
  // SW Scalloped Bay & West Cove reeds
  { x: -86 * S, z: 12 * S, radius: 15 * S, density: 1.25 },
  { x: -72 * S, z: 24 * S, radius: 17 * S, density: 1.3 },
  { x: -46 * S, z: 36 * S, radius: 16 * S, density: 1.15 },
  { x: -20 * S, z: 44 * S, radius: 13 * S, density: 0.9 },
  // East & SE sparse reeds
  { x: 92 * S, z: -16 * S, radius: 12 * S, density: 0.8 },
  { x: 96 * S, z: 18 * S, radius: 11 * S, density: 0.75 },
  { x: 42 * S, z: 58 * S, radius: 12 * S, density: 0.75 },
];

/**
 * Real Lisi Lake sonar depth control points projected from tbilisi-sea-scanner.onrender.com
 * (scaled gently from 0.9–4.0m up to 0.8–5.2m for rewarding vertical jigging cadence).
 */
const LISI_BASE_SONAR_POINTS: Array<[number, number, number]> = [
  [-94, 5, 1.0],
  [-74, -4, 1.4],
  [-66, 20, 1.7],
  [-46, -14, 1.4],
  [-40, 10, 2.7],
  [-38, 35, 2.1],
  [-15, -38, 1.1],
  [9, -46, 1.2],
  [37, -38, 1.5],
  [-10, -18, 2.6],
  [17, -23, 2.9],
  [45, -16, 2.5],
  [-15, 5, 4.0],
  [5, 7, 4.8],
  [19, 16, 5.2], // Central-South Deep Bowl
  [35, 12, 4.7],
  [-3, 33, 3.9],
  [19, 39, 4.4],
  [45, 35, 4.0],
  [41, 52, 2.8],
  [65, -20, 1.9],
  [69, 3, 3.3],
  [67, 30, 3.0],
  [85, 1, 2.1],
  [95, 12, 1.4],
  [61, 52, 2.2],
];

const LISI_SONAR_POINTS: Array<[number, number, number]> = LISI_BASE_SONAR_POINTS.map(([x, z, d]) => [
  x * S,
  z * S,
  d,
]);

/**
 * Hidden spatial fish activity zones from https://tbilisi-sea-scanner.onrender.com/js/lakes_data.js
 * IMPORTANT: Never rendered visually on the map or in 3D! Used purely by the simulation engine.
 */
interface HiddenHabitatZone {
  id: string;
  x: number;
  z: number;
  radiusM: number;
  type: 'reed_edge' | 'inflow' | 'trench' | 'bluff';
  speciesWeights: Partial<Record<FishSpeciesId, number>>;
}

const LISI_HIDDEN_HABITAT_ZONES: HiddenHabitatZone[] = [
  {
    id: 'lisi_reed_wall',
    x: -42 * S,
    z: -10 * S,
    radiusM: 38 * S,
    type: 'reed_edge',
    speciesWeights: {
      small_perch: 1.35,
      big_perch: 1.15,
      small_pike: 1.62,
      large_pike: 1.48,
      common_carp: 1.35,
      crucian_carp: 1.5,
      grass_carp: 1.55,
      european_chub: 1.15,
    },
  },
  {
    id: 'lisi_inflow',
    x: -96 * S,
    z: -6 * S,
    radiusM: 30 * S,
    type: 'inflow',
    speciesWeights: {
      small_perch: 1.42,
      big_perch: 1.18,
      small_pike: 1.35,
      large_pike: 1.12,
      common_carp: 1.4,
      crucian_carp: 1.3,
      grass_carp: 1.35,
      european_chub: 1.6,
    },
  },
  {
    id: 'lisi_bowl',
    x: 16 * S,
    z: 16 * S,
    radiusM: 44 * S,
    type: 'trench',
    speciesWeights: {
      small_perch: 0.92,
      big_perch: 1.55,
      small_pike: 0.85,
      large_pike: 1.42,
      common_carp: 1.35,
      crucian_carp: 0.75,
      grass_carp: 1.15,
      european_chub: 1.1,
    },
  },
  {
    id: 'lisi_pier',
    x: 67 * S,
    z: 20 * S,
    radiusM: 34 * S,
    type: 'bluff',
    speciesWeights: {
      small_perch: 1.55,
      big_perch: 1.45,
      small_pike: 1.18,
      large_pike: 1.08,
      common_carp: 1.25,
      crucian_carp: 1.2,
      grass_carp: 1.1,
      european_chub: 1.45,
    },
  },
  {
    id: 'lisi_ne_plateau',
    x: 53 * S,
    z: -12 * S,
    radiusM: 34 * S,
    type: 'reed_edge',
    speciesWeights: {
      small_perch: 1.25,
      big_perch: 1.38,
      small_pike: 1.45,
      large_pike: 1.32,
      common_carp: 1.35,
      crucian_carp: 1.25,
      grass_carp: 1.45,
      european_chub: 1.3,
    },
  },
  {
    id: 'lisi_sw_scallops',
    x: -58 * S,
    z: 26 * S,
    radiusM: 32 * S,
    type: 'reed_edge',
    speciesWeights: {
      small_perch: 1.3,
      big_perch: 1.1,
      small_pike: 1.58,
      large_pike: 1.35,
      common_carp: 1.4,
      crucian_carp: 1.6,
      grass_carp: 1.5,
      european_chub: 1.2,
    },
  },
];

/**
 * Standard ray-casting point-in-polygon check for Lisi Lake water area.
 */
export function isPointInLisiPolygon(x: number, z: number): boolean {
  let inside = false;
  const pts = LISI_SHORELINE_PTS;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Signed distance to the Lisi Lake shoreline (positive = inside water, negative = on land).
 */
export function signedDistanceToLisiShore(x: number, z: number): number {
  const pts = LISI_SHORELINE_PTS;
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
  const dist = Math.sqrt(minDistSq);
  return isPointInLisiPolygon(x, z) ? dist : -dist;
}

export const LISI_WALK_MIN_LAND_M = 0.18;
export const LISI_WALK_MAX_LAND_M = 5.0;

/**
 * Exact walkable SE wooden pier footprint matching `Lisi_Pier` in `lisi_lake_valheim.glb`,
 * inset by 0.35m from water edges so the player can walk right up close to the pier end
 * without stepping out over open water.
 */
export const LISI_PIER_WALK_RECTS: Array<{
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}> = [
  // Main walkway (1:1 human scale pier translated to scaled SE promenade edge)
  {
    minX: Number((56.85 + LISI_PIER_DX).toFixed(2)),
    maxX: Number((60.15 + LISI_PIER_DX).toFixed(2)),
    minZ: Number((52.6 + LISI_PIER_DZ).toFixed(2)),
    maxZ: Number((68.5 + LISI_PIER_DZ).toFixed(2)),
  },
  // Pier head L-deck (1:1 human scale pier translated to scaled SE promenade edge)
  {
    minX: Number((54.35 + LISI_PIER_DX).toFixed(2)),
    maxX: Number((64.65 + LISI_PIER_DX).toFixed(2)),
    minZ: Number((48.85 + LISI_PIER_DZ).toFixed(2)),
    maxZ: Number((53.65 + LISI_PIER_DZ).toFixed(2)),
  },
];

export function isOnLisiPier(x: number, z: number): boolean {
  for (const r of LISI_PIER_WALK_RECTS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return true;
    }
  }
  return false;
}

/**
 * Exact reedbed hit check matching the rendered `Lisi_Reeds_Stalks` placement.
 * Used both on cast splashdown and while retrieving/jigging lures through reeds.
 */
export function isInsideReedBed(x: number, z: number): {
  inReeds: boolean;
  isHeavyMarsh: boolean;
} {
  if (isInUnfishableReedZone(x, z)) {
    return { inReeds: true, isHeavyMarsh: true };
  }
  // SE pier clearance (no reeds grow directly on/under the 1:1 relocated pier)
  if (
    x >= 52.0 + LISI_PIER_DX &&
    x <= 67.0 + LISI_PIER_DX &&
    z >= 46.5 + LISI_PIER_DZ &&
    z <= 70.0 + LISI_PIER_DZ
  ) {
    return { inReeds: false, isHeavyMarsh: false };
  }
  const sd = signedDistanceToLisiShore(x, z);
  if (sd < -1.2 || sd > 13.0) {
    return { inReeds: false, isHeavyMarsh: false };
  }
  let maxDensity = 0;
  for (const rc of LISI_REED_CLUSTERS) {
    if (Math.hypot(x - rc.x, z - rc.z) <= rc.radius) {
      if (rc.density > maxDensity) maxDensity = rc.density;
    }
  }
  return {
    inReeds: maxDensity > 0,
    isHeavyMarsh: maxDensity >= 1.45,
  };
}

export function isInsideLisiLake(x: number, z: number, marginM = 1.5): boolean {
  if (isInUnfishableReedZone(x, z)) return false;
  return signedDistanceToLisiShore(x, z) >= marginM;
}

/**
 * Valid walkable shore zone outside the water border, OR on top of the SE wooden pier:
 * - On the SE wooden pier (`isOnLisiPier`) up close to the pier end
 * - On dry bank at least 0.18m outside water and within 10.0m promenade border
 * - Outside the impassable NW heavy reed marsh
 * - Below max ground elevation (prevents clipping into surrounding hills)
 */
export function isValidWalkPosition(
  x: number,
  z: number,
  getTerrainHeight?: (x: number, z: number) => number | null
): boolean {
  if (isOnLisiPier(x, z)) return true;
  if (isInUnfishableReedZone(x, z)) return false;
  const sd = signedDistanceToLisiShore(x, z);
  if (sd > -LISI_WALK_MIN_LAND_M || sd < -LISI_WALK_MAX_LAND_M) return false;
  if (getTerrainHeight) {
    const h = getTerrainHeight(x, z);
    if (h !== null && h > 2.2) return false;
  }
  return true;
}

/**
 * Moves the angler smoothly within the walkable Lisi shore corridor & SE wooden pier
 * with wall-sliding along the water's edge, pier edges, promenade border, and hills.
 */
export function moveAlongLisiShore(
  curX: number,
  curZ: number,
  dx: number,
  dz: number,
  getTerrainHeight?: (x: number, z: number) => number | null
): { x: number; z: number; moved: boolean } {
  const nx = curX + dx;
  const nz = curZ + dz;
  if (isValidWalkPosition(nx, nz, getTerrainHeight)) {
    return { x: nx, z: nz, moved: true };
  }
  if (Math.abs(dx) > 1e-4 && isValidWalkPosition(nx, curZ, getTerrainHeight)) {
    return { x: nx, z: curZ, moved: true };
  }
  if (Math.abs(dz) > 1e-4 && isValidWalkPosition(curX, nz, getTerrainHeight)) {
    return { x: curX, z: nz, moved: true };
  }
  // Never run shoreline escape fallback while on the pier (prevents stepping off into water!)
  if (isOnLisiPier(curX, curZ)) {
    return { x: curX, z: curZ, moved: false };
  }
  const curSd = signedDistanceToLisiShore(curX, curZ);
  const nextSd = signedDistanceToLisiShore(nx, nz);
  if (!isInUnfishableReedZone(nx, nz)) {
    const nextH = getTerrainHeight ? getTerrainHeight(nx, nz) : null;
    const heightOk = nextH === null || nextH <= 2.2;
    if (curSd > -LISI_WALK_MIN_LAND_M && nextSd < curSd && heightOk) {
      return { x: nx, z: nz, moved: true };
    }
    if (curSd < -LISI_WALK_MAX_LAND_M && nextSd > curSd && heightOk) {
      return { x: nx, z: nz, moved: true };
    }
  }
  return { x: curX, z: curZ, moved: false };
}

/**
 * Smooth IDW interpolation of real Lisi Lake bathymetry from scanner sonarPoints,
 * tapering naturally to 0.45m right at the shoreline.
 */
export function getLisiLakeDepth(x: number, z: number): number {
  const shoreDist = signedDistanceToLisiShore(x, z);
  if (shoreDist <= 0) return 0.2;

  const soft = 160 * S * S;
  let wSum = 0;
  let dSum = 0;
  for (let i = 0; i < LISI_SONAR_POINTS.length; i++) {
    const [sx, sz, sd] = LISI_SONAR_POINTS[i];
    const dx = x - sx;
    const dz = z - sz;
    const dSq = dx * dx + dz * dz;
    const w = 1 / (dSq + soft);
    wSum += w;
    dSum += w * sd;
  }
  const interpDepth = wSum > 0 ? dSum / wSum : 2.2;
  const t = Math.max(0, Math.min(1, shoreDist / (16 * Math.sqrt(S))));
  const shoreFade = 0.30 * t + 0.70 * t * t * (3 - 2 * t);
  const depth = 0.25 + (interpDepth - 0.25) * shoreFade;
  return Math.max(0.25, Math.min(LISI_MAX_DEPTH_M, depth));
}

/**
 * Computes the inward-facing yaw (pointing toward Lisi Lake open water) from any shoreline point.
 */
export function computeFacingYawToLake(x: number, z: number): number {
  // Aim toward the central-south deep basin (10, 6) blended with center (0, 0)
  const targetX = x * 0.2 + 8 * S;
  const targetZ = z * 0.2 + 4 * S;
  return Math.atan2(x - targetX, z - targetZ);
}

/**
 * Snaps any map click (x, z) onto the nearest valid fishable Lisi Lake shoreline position.
 * Returns null if the user tapped inside the unfishable heavy NW reed marsh.
 */
export function snapToLisiShore(x: number, z: number, label?: string): FishingSpot | null {
  if (isInUnfishableReedZone(x, z)) return null;

  const pts = LISI_SHORELINE_PTS;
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
    if (isInUnfishableReedZone(cx, cz)) continue;
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }

  // Pull ~1.0m onto the dry shore edge so the dock overhangs the water cleanly
  const dirToCenterX = -bestX;
  const dirToCenterZ = -bestZ;
  const len = Math.hypot(dirToCenterX, dirToCenterZ) || 1;
  const sx = Number((bestX - (dirToCenterX / len) * 1.0).toFixed(1));
  const sz = Number((bestZ - (dirToCenterZ / len) * 1.0).toFixed(1));
  const facingYaw = computeFacingYawToLake(sx, sz);

  return {
    id: `custom_${Math.round(sx)}_${Math.round(sz)}`,
    label: label ?? `Lisi Shore (${Math.round(sx)}m, ${Math.round(sz)}m)`,
    x: sx,
    z: sz,
    facingYaw,
  };
}

/**
 * Hidden spatial fish concentration multiplier from https://tbilisi-sea-scanner.onrender.com/
 * Uses the LIVE continuous concentration cloudField when synced with the scanner engine,
 * falling back to landmark zones if offline. Never rendered visually in the game!
 */
export function getHiddenLisiHabitatMultiplier(
  lureX: number,
  lureZ: number,
  speciesId: FishSpeciesId,
  scanner: LisiScannerSnapshot | null
): number {
  if (scanner?.sampleLiveConcentration) {
    const liveDensity = scanner.sampleLiveConcentration(lureX, lureZ, speciesId);
    if (liveDensity !== null && Number.isFinite(liveDensity)) {
      // Map live scanner concentration cloud (0.0 = dead water .. 1.0 = red hotspot core)
      // to a strong, realistic bite-zone multiplier (0.35x .. 2.15x) — never 0!
      return Number(Math.max(0.35, Math.min(2.15, 0.35 + Math.pow(liveDensity, 0.85) * 1.8)).toFixed(2));
    }
  }

  let maxInfluence = 0;
  let weightedMult = 1.0;
  let weightTotal = 0.35; // baseline open-water presence

  const isWarmWater = (scanner?.waterTempC ?? 12) >= 19;
  const isLowLight =
    scanner?.lightPhase === 'dawn' ||
    scanner?.lightPhase === 'dusk' ||
    scanner?.lightPhase === 'night' ||
    scanner?.lightPhase === 'overcast';

  for (const zone of LISI_HIDDEN_HABITAT_ZONES) {
    const dist = Math.hypot(lureX - zone.x, lureZ - zone.z);
    if (dist > zone.radiusM * 1.6) continue;
    const sigma = zone.radiusM * 0.65;
    const g = Math.exp(-0.5 * (dist / sigma) * (dist / sigma));
    if (g < 0.04) continue;

    let zMult = zone.speciesWeights[speciesId] ?? 1.0;
    // Real ecological shifts from tbilisi-sea-scanner:
    // Warm water pushes fish toward oxygenated West Creek Inflow & Deep Bowl
    if (isWarmWater && (zone.type === 'inflow' || zone.type === 'trench')) {
      zMult *= 1.18;
    }
    // Low light / overcast brings Big Perch onto gravel pier drops & bowl edges
    if (isLowLight && speciesId === 'big_perch' && zone.type === 'bluff') {
      zMult *= 1.16;
    }

    weightedMult += g * zMult;
    weightTotal += g;
    if (g > maxInfluence) maxInfluence = g;
  }

  const raw = weightedMult / weightTotal;
  return Math.max(0.45, Math.min(1.75, raw));
}

export interface LisiLandmarkPreset extends FishingSpot {
  shortName: string;
  environmentNote: string;
}

const LISI_PIER_SPOT_X = Number((58.5 + LISI_PIER_DX).toFixed(1));
const LISI_PIER_SPOT_Z = Number((54.0 + LISI_PIER_DZ).toFixed(1));

export const LISI_PRESET_SPOTS: LisiLandmarkPreset[] = [
  {
    id: 'lisi_se_pier',
    label: 'SE Wooden Pier & Promenade',
    shortName: 'SE Pier',
    x: LISI_PIER_SPOT_X,
    z: LISI_PIER_SPOT_Z,
    facingYaw: computeFacingYawToLake(LISI_PIER_SPOT_X, LISI_PIER_SPOT_Z),
    environmentNote: 'Wooden boardwalk pier & lamp-lit promenade',
  },
  {
    id: 'lisi_east_gravel',
    label: 'East Gravel Bank',
    shortName: 'East Bank',
    x: Number((103 * S).toFixed(1)),
    z: Number((12 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(103 * S, 12 * S),
    environmentNote: 'Gravel drop-off with sparse reeds & lakeside lamps',
  },
  {
    id: 'lisi_ne_crescent',
    label: 'NE Promenade Bend',
    shortName: 'NE Bend',
    x: Number((68 * S).toFixed(1)),
    z: Number((-48 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(68 * S, -48 * S),
    environmentNote: 'Curved promenade overlooking submerged weed flats',
  },
  {
    id: 'lisi_north_reeds',
    label: 'North Reed Clearing',
    shortName: 'North Clearing',
    x: Number((16 * S).toFixed(1)),
    z: Number((-70 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(16 * S, -70 * S),
    environmentNote: 'Clear bank east of the dense NW reed marsh',
  },
  {
    id: 'lisi_west_clearing',
    label: 'West South-Cove Bank',
    shortName: 'West Bank',
    x: Number((-104 * S).toFixed(1)),
    z: Number((6 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(-104 * S, 6 * S),
    environmentNote: 'Open bank just south of the heavy NW reed wall',
  },
  {
    id: 'lisi_sw_scallops',
    label: 'SW Scalloped Bay',
    shortName: 'SW Bay',
    x: Number((-66 * S).toFixed(1)),
    z: Number((34 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(-66 * S, 34 * S),
    environmentNote: 'Scalloped shallow reed & lily cove',
  },
  {
    id: 'lisi_south_bathhouse',
    label: 'South Bathhouse Shore',
    shortName: 'Bathhouse',
    x: Number((14 * S).toFixed(1)),
    z: Number((53 * S).toFixed(1)),
    facingYaw: computeFacingYawToLake(14 * S, 53 * S),
    environmentNote: 'Timber sulfur bathhouse shore facing the deep central bowl',
  },
];
