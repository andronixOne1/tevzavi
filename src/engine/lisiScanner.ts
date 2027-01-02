import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebaseDb';
import type { FishActivityLevel, FishSpeciesId } from '../data/tackle';
import {
  ALL_LAKE_IDS,
  LAKE_XZ_SCALE,
  getLakeConfig,
  registerLiveLakeBathymetry,
  signedDistanceToLakeShore,
  type LakeId,
} from '../data/lakesRegistry';
import {
  computeSolarLightCondition,
  type SolarLightCondition,
} from './solarLight';

export type WeatherCondition = 'clear' | 'partly_cloudy' | 'overcast' | 'rain' | 'storm';
export type LightPhase = 'dawn' | 'bright' | 'overcast' | 'dusk' | 'night';
export type FrontalState = 'pre_frontal' | 'steady' | 'post_frontal';

export interface LisiScannerSnapshot {
  lakeId?: LakeId;
  lakeName: string;
  lat: number;
  lon: number;
  elevationM: number;
  source: 'scanner_live' | 'live' | 'fallback';
  fetchedAt: string;
  airTempC: number;
  waterTempC: number;
  pressureHpa: number;
  pressureDelta12h: number;
  windSpeedKmh: number;
  windDirDeg: number;
  cloudCoverPct: number;
  precipMmH: number;
  volatilityScore: number;
  frontalState: FrontalState;
  weatherCondition: WeatherCondition;
  weatherLabel: string;
  lightPhase: LightPhase;
  /** Real seasonal sunrise/sunset & light-driven nocturnal flags */
  solar?: SolarLightCondition;
  /** Real-time activity score 12..96 per species (NEVER 0!) */
  speciesActivity: Record<FishSpeciesId, number>;
  /** Overall Lisi Lake activity score 12..96 (NEVER 0!) */
  overallActivityScore: number;
  overallLevel: FishActivityLevel;
  activityLabel: string;
  /** Live weather/model source descriptor */
  weatherSourceLabel?: string;
  /** Official lake max depth in meters synced from scanner bathymetry */
  maxDepthM?: number;
  /** Species whose activity & hotspot cloud were produced directly by tbilisi-sea-scanner */
  scannerNativeSpecies?: FishSpeciesId[];
  /** Recommended lure categories & finesse tactics from scanner model */
  recommendedCategories: Array<'softbait' | 'hardbait' | 'spoon'>;
  tacticsSummary: string;
  rationale: string;
  /**
   * Samples the LIVE water depth in meters directly from tbilisi-sea-scanner's
   * bathymetry grid at Tevzavi world (lureX, lureZ).
   * Returns null if running on offline fallback.
   */
  sampleLiveDepth?: (lureX: number, lureZ: number) => number | null;
  /**
   * Samples the LIVE hidden fish concentration cloud (0..1) computed directly
   * by tbilisi-sea-scanner.onrender.com at Tevzavi world (lureX, lureZ).
   * Returns null if running on offline fallback.
   */
  sampleLiveConcentration?: (
    lureX: number,
    lureZ: number,
    speciesId: FishSpeciesId
  ) => number | null;
}

export const LISI_LAKE_COORDS = {
  name: 'Lisi Lake',
  lat: 41.74385,
  lon: 44.73454,
  elevationM: 624,
};

const SCANNER_BASE_URL = `${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/scanner`;
const SCANNER_SCRIPTS = [
  'tbilisi_data.js',
  'lakes_data.js',
  'bathymetry.js',
  'weather.js',
  'ecology.js',
];

const WORLD_TO_SCANNER_METER_SCALE: Record<LakeId, number> = {
  lisi_lake: 1.0, // uses worldToLisiLonLat -> bath.toMeters
  turtle_lake: 1.0 / LAKE_XZ_SCALE.turtle_lake,
  bazaleti_lake: 1.8 / LAKE_XZ_SCALE.bazaleti_lake,
  tbilisi_sea: 3.5 / LAKE_XZ_SCALE.tbilisi_sea,
  algeti_reservoir: 2.5 / LAKE_XZ_SCALE.algeti_reservoir,
};

interface ScannerBathGrid {
  cols: number;
  rows: number;
  x0?: number;
  y1?: number;
  cellW?: number;
  cellH?: number;
  maxDepthCap?: number;
  inside: Uint8Array;
  depth?: Float32Array;
  slope?: Float32Array;
  weedDensity?: Float32Array;
  weedEdgeScore?: Float32Array;
  reedDensity?: Float32Array;
  hardBottom?: Float32Array;
  pierProximity?: Float32Array;
  shoreDist?: Float32Array;
  inflowWeight?: Float32Array;
  sandyFloor?: Float32Array;
  toMeters: (lon: number, lat: number) => [number, number];
  metersToGrid: (mx: number, my: number) => [number, number];
}

interface ScannerWindFields {
  waveResuspension?: Float32Array;
  wx?: number;
  wy?: number;
  [k: string]: unknown;
}

interface ScannerWindow extends Window {
  LAKE_REGISTRY?: Record<string, Record<string, unknown>>;
  TbilisiBathymetry?: {
    createBathymetryGrid: (lakeCfg: Record<string, unknown>) => ScannerBathGrid;
  };
  TbilisiWeather?: {
    fetchLiveWeather: (lakeCfg: Record<string, unknown>) => Promise<{
      currentIndex?: number;
      current?: { precipitation?: number; [k: string]: unknown };
      hourly?: { time?: string[]; precipitation?: number[]; [k: string]: unknown };
      source?: string;
      [k: string]: unknown;
    }>;
    computeLimnologyModel: (
      weatherData: Record<string, unknown>,
      targetIdx: number,
      overrides: Record<string, unknown>,
      lakeCfg: Record<string, unknown>
    ) => {
      curAirTemp: number;
      estSurfTemp: number;
      livePressure: number;
      pressureDelta12h: number;
      liveWindSpeed: number;
      liveWindDir: number;
      liveCloud: number;
      rain24h: number;
      weatherVolatilityScore: number;
      frontalState: string;
      targetDate: Date;
      lunar?: { solunarScore?: number; [k: string]: unknown };
      [k: string]: unknown;
    };
  };
  TbilisiEcology?: {
    evaluateSpeciesCloudField: (
      bath: ScannerBathGrid,
      limno: Record<string, unknown>,
      speciesId: string,
      options?: Record<string, unknown>
    ) => {
      cloudField: Float32Array;
      turbidityField?: Float32Array;
      windFields?: ScannerWindFields;
      suggestions?: Array<{
        rank?: number;
        name?: string;
        score?: number;
        depthLabel?: string;
        [k: string]: unknown;
      }>;
      activity?: {
        activityScore?: number;
        score?: number;
        activityLabel?: string;
        weatherRationale?: string;
        cadenceAdvice?: string;
        [k: string]: unknown;
      };
      light?: { phase?: string; label?: string };
      keyDriverNote?: string;
    };
  };
}

let scannerScriptsPromise: Promise<boolean> | null = null;
const cachedBathByLake: Partial<Record<LakeId, ScannerBathGrid>> = {};

function loadExternalScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-scanner-src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.loaded === '1') {
        resolve();
        return;
      }
      const onLoad = () => {
        existing.dataset.loaded = '1';
        resolve();
      };
      const onError = () => {
        existing.remove();
        reject(new Error(`Failed to load ${src}`));
      };
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.dataset.scannerSrc = src;
    s.onload = () => {
      s.dataset.loaded = '1';
      resolve();
    };
    s.onerror = () => {
      s.remove();
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(s);
  });
}

async function ensureScannerEngineLoaded(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const sw = window as ScannerWindow;
  if (
    sw.LAKE_REGISTRY?.lisi_lake &&
    sw.LAKE_REGISTRY?.tbilisi_sea &&
    sw.TbilisiBathymetry &&
    sw.TbilisiWeather &&
    sw.TbilisiEcology
  ) {
    return true;
  }
  if (!scannerScriptsPromise) {
    scannerScriptsPromise = (async () => {
      try {
        for (const file of SCANNER_SCRIPTS) {
          await loadExternalScript(`${SCANNER_BASE_URL}/${file}`);
        }
        return Boolean(
          sw.LAKE_REGISTRY?.lisi_lake &&
            sw.LAKE_REGISTRY?.tbilisi_sea &&
            sw.TbilisiBathymetry &&
            sw.TbilisiWeather &&
            sw.TbilisiEcology
        );
      } catch (err) {
        console.warn('[Tevzavi Scanner] Could not load live scanner scripts, using fallback:', err);
        scannerScriptsPromise = null;
        return false;
      }
    })();
  }
  return scannerScriptsPromise;
}

/**
 * Projects Tevzavi world coordinates (x ∈ [-106, +107], z ∈ [-70, +66])
 * directly onto real Lisi Lake (lon, lat) coordinates used by tbilisi-sea-scanner.
 */
function worldToLisiLonLat(lureX: number, lureZ: number): [number, number] {
  const s = LAKE_XZ_SCALE.lisi_lake;
  const lon = 44.734655 + (lureX / (106.5 * s)) * 0.005453;
  const lat = 41.743766 - (lureZ / (68.0 * s)) * 0.003266;
  return [lon, lat];
}

function worldToScannerMeters(
  lakeId: LakeId,
  lureX: number,
  lureZ: number,
  bath: ScannerBathGrid
): [number, number] {
  if (lakeId === 'lisi_lake') {
    const [lon, lat] = worldToLisiLonLat(lureX, lureZ);
    return bath.toMeters(lon, lat);
  }
  const s = WORLD_TO_SCANNER_METER_SCALE[lakeId];
  return [lureX * s, -lureZ * s];
}

function gauss(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / Math.max(0.05, sigma);
  return Math.exp(-0.5 * z * z);
}

function normalizeInsideField(field: Float32Array, inside: Uint8Array): Float32Array {
  const vals: number[] = [];
  let maxV = 0;
  for (let i = 0; i < field.length; i++) {
    if (!inside[i]) {
      field[i] = 0;
      continue;
    }
    const v = field[i];
    if (v > maxV) maxV = v;
    if (v > 1e-4 && (i & 3) === 0) vals.push(v);
  }
  let denom = maxV;
  if (vals.length >= 25) {
    vals.sort((a, b) => a - b);
    const p98 = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.98))];
    if (p98 > 1e-4) denom = p98;
  }
  if (denom > 1e-4) {
    for (let i = 0; i < field.length; i++) {
      if (!inside[i]) continue;
      const n = field[i] / denom;
      field[i] = n < 0 ? 0 : n > 1 ? 1 : n;
    }
  }
  return field;
}

/**
 * Generates live spatial hotspot clouds on the scanner's own bathymetry grid
 * for game-exclusive species (carps, chub, roach, wels catfish) using live
 * scanner depth/cover/inflow/wave layers and native predator cloud fields.
 */
function buildScannerDerivedCloudFields(
  bath: ScannerBathGrid,
  limno: { estSurfTemp: number; liveWindSpeed: number },
  nativeClouds: Partial<Record<FishSpeciesId, Float32Array>>,
  windFields?: ScannerWindFields
): Partial<Record<FishSpeciesId, Float32Array>> {
  const n = bath.cols * bath.rows;
  const inside = bath.inside;
  const depth = bath.depth;
  const slope = bath.slope;
  const weed = bath.weedDensity;
  const weedEdge = bath.weedEdgeScore;
  const reed = bath.reedDensity;
  const hard = bath.hardBottom;
  const pier = bath.pierProximity;
  const shoreDist = bath.shoreDist;
  const inflow = bath.inflowWeight;
  const waveResusp = windFields?.waveResuspension;
  const maxDepth = Math.max(2.5, bath.maxDepthCap ?? 8.0);
  const warmBias = limno.estSurfTemp >= 18 ? 1.15 : limno.estSurfTemp < 10 ? 0.85 : 1.0;

  const smallPerchCloud = nativeClouds.small_perch;
  const bigPerchCloud = nativeClouds.big_perch;
  const zanderCloud = nativeClouds.zander;

  const commonCarp = new Float32Array(n);
  const grassCarp = new Float32Array(n);
  const crucianCarp = new Float32Array(n);
  const europeanChub = new Float32Array(n);
  const commonRoach = new Float32Array(n);
  const welsCatfish = new Float32Array(n);
  const tench = new Float32Array(n);
  const brownTrout = new Float32Array(n);
  const asp = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    if (!inside[i]) continue;
    const d = depth ? depth[i] : 2.0;
    const sl = slope ? slope[i] : 0.0;
    const wd = weed ? weed[i] : 0.0;
    const we = weedEdge ? weedEdge[i] : 0.0;
    const rd = reed ? reed[i] : 0.0;
    const hb = hard ? hard[i] : 0.25;
    const pr = pier ? pier[i] : 0.0;
    const sd = shoreDist ? shoreDist[i] : 30.0;
    const inf = inflow ? inflow[i] : 0.0;
    const wave = waveResusp ? waveResusp[i] : 0.0;
    const spC = smallPerchCloud ? smallPerchCloud[i] : 0.35;
    const bpC = bigPerchCloud ? bigPerchCloud[i] : 0.35;
    const zanC = zanderCloud ? zanderCloud[i] : 0.25;

    const shoreWarm = sd <= 55 ? 1.0 : Math.max(0.25, Math.exp(-(sd - 55) / 140));
    const softBottom = 1.0 - Math.min(1, hb) * 0.45;
    const windwardDrift = Math.min(0.25, wave * 0.25 + (limno.liveWindSpeed > 12 ? 0.08 : 0));

    // Common Carp: shallow-to-mid warm flats, reed/weed edges, inflows & soft/sandy bottom
    commonCarp[i] =
      gauss(d, 2.4, 1.8) *
      (0.32 + rd * 0.38 + we * 0.32 + inf * 0.26 + windwardDrift) *
      softBottom *
      warmBias;

    // Grass Carp: warm shallow weed & reed belts near shoreline
    grassCarp[i] =
      gauss(d, 1.5, 1.3) *
      (0.25 + wd * 0.55 + rd * 0.48 + we * 0.15) *
      shoreWarm *
      warmBias;

    // Crucian Carp: sheltered shallow coves with dense reed/weed cover
    const shelter = Math.max(0.35, 1.0 - Math.min(1, wave) * 0.6);
    crucianCarp[i] =
      gauss(d, 1.3, 1.1) *
      (0.24 + rd * 0.52 + wd * 0.42 + pr * 0.16) *
      shelter;

    // European Chub: shoreline banks, hard/gravel points, piers & inflows blended with perch clouds
    const chubShore = sd <= 50 ? 1.0 : Math.max(0.18, Math.exp(-(sd - 50) / 95));
    const chubEco = chubShore * (0.28 + hb * 0.38 + pr * 0.3 + inf * 0.35);
    europeanChub[i] = chubEco * 0.65 + (spC * 0.5 + bpC * 0.5) * 0.35;

    // Common Roach: shallow-to-mid reed/weed edges & piers blended with live Small Perch cloud
    const roachEco = gauss(d, 2.2, 1.8) * (0.26 + we * 0.38 + rd * 0.34 + pr * 0.28);
    commonRoach[i] = roachEco * 0.55 + spC * 0.45;

    // Wels Catfish: deep channels, steep drop-off bases & inflows blended with live Zander cloud
    const deepFrac = d / maxDepth;
    const catDepth =
      d >= 3.0 || deepFrac >= 0.42
        ? Math.min(1, 0.52 + Math.max(0, deepFrac - 0.35) * 1.1)
        : 0.15;
    const catEco = catDepth * (0.35 + Math.min(0.45, sl * 2.2) + inf * 0.35);
    welsCatfish[i] = catEco * 0.5 + zanC * 0.5;

    // Tench: sheltered shallow reed/weed coves over soft bottom
    tench[i] =
      gauss(d, 1.8, 1.3) *
      (0.24 + rd * 0.54 + wd * 0.48 + we * 0.24) *
      softBottom *
      shelter;

    // Brown Trout: cool rocky drop-offs, inflows & clear mid-to-deep water
    const coolBias = limno.estSurfTemp <= 15 ? 1.18 : limno.estSurfTemp >= 22 ? 0.72 : 1.0;
    brownTrout[i] =
      gauss(d, Math.min(maxDepth * 0.48, 4.2), 2.8) *
      (0.28 + hb * 0.46 + inf * 0.52 + Math.min(0.35, sl * 1.8)) *
      coolBias;

    // Asp: open upper-water zones, windward points & baitfish corridors
    const openCorridor = sd >= 12 ? 1.0 : 0.55;
    asp[i] =
      openCorridor *
      (0.28 + wave * 0.36 + hb * 0.28 + spC * 0.48 + inf * 0.26) *
      Math.max(0.3, gauss(d, Math.min(maxDepth * 0.35, 3.0), 2.5));
  }

  return {
    common_carp: normalizeInsideField(commonCarp, inside),
    grass_carp: normalizeInsideField(grassCarp, inside),
    crucian_carp: normalizeInsideField(crucianCarp, inside),
    european_chub: normalizeInsideField(europeanChub, inside),
    common_roach: normalizeInsideField(commonRoach, inside),
    wels_catfish: normalizeInsideField(welsCatfish, inside),
    tench: normalizeInsideField(tench, inside),
    brown_trout: normalizeInsideField(brownTrout, inside),
    asp: normalizeInsideField(asp, inside),
  };
}

function clampActivity(score: number): number {
  // Crucial rule: NEVER allow activity to drop to 0 — minimum floor is 12%
  return Math.round(Math.max(12, Math.min(96, score)));
}

function computeNocturnalZanderActivity(params: {
  solar: SolarLightCondition;
  cloudCoverPct: number;
  weatherCondition: WeatherCondition;
  frontalState: FrontalState;
  volatilityScore: number;
  solunarScore?: number;
  scannerRawScore?: number;
}): number {
  const {
    solar,
    cloudCoverPct,
    weatherCondition,
    frontalState,
    volatilityScore,
    solunarScore,
    scannerRawScore,
  } = params;
  const frontalAdj =
    frontalState === 'pre_frontal' ? 6 : frontalState === 'post_frontal' ? -8 : 2;
  const volAdj = volatilityScore >= 62 ? -10 : volatilityScore <= 24 ? 5 : 0;
  const solunarAdj =
    typeof solunarScore === 'number' ? Math.round((solunarScore - 0.5) * 10) : 0;
  const scannerDelta =
    typeof scannerRawScore === 'number' ? Math.round((scannerRawScore - 50) * 0.25) : 0;

  if (solar.isNocturnalActive) {
    return Math.round(
      Math.max(12, Math.min(94, 76 + frontalAdj + volAdj + solunarAdj + scannerDelta))
    );
  }
  const dimBoost =
    weatherCondition === 'storm' || weatherCondition === 'rain'
      ? 8
      : cloudCoverPct >= 80
      ? 5
      : 0;
  return Math.round(
    Math.max(12, Math.min(38, 20 + dimBoost + Math.round((frontalAdj + volAdj) * 0.5)))
  );
}

function computeAdditionalSpeciesActivity(params: {
  waterTempC: number;
  lightPhase: LightPhase;
  solar: SolarLightCondition;
  cloudCoverPct: number;
  weatherCondition: WeatherCondition;
  frontalState: FrontalState;
  volatilityScore: number;
  windSpeedKmh: number;
  solunarScore?: number;
}): Pick<
  Record<FishSpeciesId, number>,
  | 'common_carp'
  | 'crucian_carp'
  | 'grass_carp'
  | 'european_chub'
  | 'common_roach'
  | 'wels_catfish'
  | 'tench'
  | 'brown_trout'
  | 'asp'
  | 'goldfish'
> {
  const {
    waterTempC,
    lightPhase,
    solar,
    cloudCoverPct,
    weatherCondition,
    frontalState,
    volatilityScore,
    windSpeedKmh,
  } = params;
  const isNight = lightPhase === 'night';
  const isTwilight = lightPhase === 'dawn' || lightPhase === 'dusk';

  const pressureAdj =
    frontalState === 'pre_frontal' ? 9 : frontalState === 'post_frontal' ? -13 : 3;
  const volAdj = volatilityScore >= 62 ? -18 : volatilityScore >= 42 ? -9 : volatilityScore <= 24 ? 8 : 0;
  const windAdj = windSpeedKmh >= 4 && windSpeedKmh <= 18 ? 6 : windSpeedKmh > 28 ? -10 : 0;
  const warmCarpAdj = waterTempC >= 18 ? 14 : waterTempC >= 15 ? 8 : waterTempC < 9 ? -14 : 0;
  const solunarAdj =
    typeof params.solunarScore === 'number'
      ? Math.round((params.solunarScore - 0.5) * 14)
      : 0;

  // Common Carp & Grass Carp: strictly active only when the sun is up (0 after sunset / before sunrise!)
  const commonBase =
    56 + warmCarpAdj + pressureAdj + volAdj + windAdj + solunarAdj +
    (lightPhase === 'bright' ? 8 : lightPhase === 'overcast' ? 4 : isTwilight ? 2 : 0);
  const grassBase =
    54 + warmCarpAdj + (waterTempC >= 19 ? 4 : 0) + pressureAdj + volAdj + solunarAdj +
    (lightPhase === 'bright' ? 10 : lightPhase === 'overcast' ? 3 : isTwilight ? 1 : 0);

  // Crucian Carp: active all day & night (never 0)
  const crucianWindAdj = windSpeedKmh <= 14 ? 8 : windSpeedKmh > 24 ? -12 : 0;
  const crucianBase =
    54 + warmCarpAdj + pressureAdj + volAdj + crucianWindAdj + solunarAdj +
    (isTwilight ? 10 : isNight ? -6 : lightPhase === 'overcast' ? 5 : 4);

  // European Chub: active all day (strongest bright/dawn/dusk/overcast, slightly lower at night, never 0)
  const chubBase =
    60 +
    (waterTempC >= 11 && waterTempC <= 21 ? 8 : waterTempC < 7 ? -10 : 0) +
    pressureAdj + volAdj + solunarAdj +
    (windSpeedKmh >= 5 && windSpeedKmh <= 20 ? 5 : windSpeedKmh > 30 ? -9 : 0) +
    (isTwilight ? 12 : lightPhase === 'bright' ? 8 : lightPhase === 'overcast' ? 7 : -14);

  // Wels Catfish: active from sunset through 1h after sunrise; passive in daylight!
  const tempCatAdj = waterTempC >= 16 ? 10 : waterTempC < 8 ? -12 : 0;
  const catfishScore = solar.isNocturnalActive
    ? Math.round(
        Math.max(12, Math.min(94, 76 + tempCatAdj + Math.round(pressureAdj * 0.5) + solunarAdj))
      )
    : (() => {
        const dimBoost =
          weatherCondition === 'storm' || weatherCondition === 'rain'
            ? 7
            : cloudCoverPct >= 80
            ? 5
            : 0;
        return Math.round(
          Math.max(
            12,
            Math.min(
              36,
              18 + dimBoost + Math.round(tempCatAdj * 0.4 + pressureAdj * 0.3 + solunarAdj * 0.4)
            )
          )
        );
      })();

  // Common Roach: peaks during seasonal dawn/dusk twilight windows
  const roachBase =
    (solar.isTwilightWindow ? 74 : 32) +
    Math.round(pressureAdj * 0.5) +
    Math.round(volAdj * 0.4) +
    solunarAdj;

  // Tench: dawn/dusk & warm calm reed specialist
  const tenchBase =
    50 +
    warmCarpAdj +
    crucianWindAdj +
    pressureAdj +
    volAdj +
    solunarAdj +
    (isTwilight ? 18 : isNight ? -18 : lightPhase === 'overcast' ? 8 : 4);

  // Brown Trout: cool-water dawn/dusk & bright/overcast acrobatic feeder
  const coolTroutAdj = waterTempC <= 15 ? 14 : waterTempC >= 22 ? -14 : 4;
  const troutBase =
    56 +
    coolTroutAdj +
    pressureAdj +
    volAdj +
    solunarAdj +
    (isTwilight ? 18 : isNight ? -22 : lightPhase === 'overcast' ? 10 : 6);

  // Asp: bright daytime & twilight surface speed hunter
  const aspWindAdj = windSpeedKmh >= 4 && windSpeedKmh <= 22 ? 8 : -8;
  const aspBase =
    58 +
    aspWindAdj +
    pressureAdj +
    volAdj +
    solunarAdj +
    (isNight ? -28 : isTwilight ? 16 : lightPhase === 'bright' ? 12 : 6);

  return {
    common_carp: !solar.isSunUp ? 0 : Math.round(Math.max(12, Math.min(94, commonBase))),
    grass_carp: !solar.isSunUp ? 0 : Math.round(Math.max(12, Math.min(94, grassBase))),
    crucian_carp: Math.round(Math.max(12, Math.min(92, crucianBase))),
    european_chub: Math.round(Math.max(12, Math.min(94, chubBase))),
    common_roach: Math.round(Math.max(12, Math.min(94, roachBase))),
    wels_catfish: catfishScore,
    tench: Math.round(Math.max(12, Math.min(94, tenchBase))),
    brown_trout: Math.round(Math.max(12, Math.min(94, troutBase))),
    asp: Math.round(Math.max(12, Math.min(94, aspBase))),
    goldfish: 50,
  };
}

function classifyWeather(
  cloudPct: number,
  precipMmH: number,
  windKmh: number,
  weatherCode: number
): { condition: WeatherCondition; label: string } {
  if (weatherCode >= 95 || (precipMmH >= 3.5 && windKmh >= 28)) {
    return { condition: 'storm', label: 'Rain Storm' };
  }
  if (precipMmH >= 0.25 || (weatherCode >= 51 && weatherCode <= 82)) {
    return { condition: 'rain', label: precipMmH >= 1.5 ? 'Steady Rain' : 'Light Rain' };
  }
  if (cloudPct >= 75) {
    return { condition: 'overcast', label: 'Overcast' };
  }
  if (cloudPct >= 30) {
    return { condition: 'partly_cloudy', label: 'Partly Cloudy' };
  }
  return { condition: 'clear', label: 'Clear Sky' };
}

function deriveTacticsFromScore(overallActivityScore: number): {
  overallLevel: FishActivityLevel;
  activityLabel: string;
  recommendedCategories: Array<'softbait' | 'hardbait' | 'spoon'>;
  tacticsSummary: string;
} {
  if (overallActivityScore <= 40) {
    return {
      overallLevel: 'passive',
      activityLabel: 'Passive / Finesse Lock',
      recommendedCategories: ['softbait', 'hardbait'],
      tacticsSummary:
        'Finesse required: slow jigging with tiny hops & 3–5s bottom pauses, or dead-slow hardbait walking with long suspending hangs.',
    };
  }
  if (overallActivityScore >= 68) {
    return {
      overallLevel: 'active',
      activityLabel: 'High / Active Feeding Window',
      recommendedCategories: ['hardbait', 'spoon', 'softbait'],
      tacticsSummary:
        'Active predators: cover water with flashing spoons, diving crankbaits, or briskly stepped paddle-tails along drop-offs.',
    };
  }
  return {
    overallLevel: 'neutral',
    activityLabel: 'Moderate / Opportunistic',
    recommendedCategories: ['softbait', 'hardbait'],
    tacticsSummary:
      'Moderate cadence: stepped softbait jigs along weed edges or medium-paced suspending jerkbaits with brief pauses.',
  };
}

function buildSnapshotFromMetrics(params: {
  source: 'live' | 'fallback';
  lakeMeta?: { name: string; lat: number; lon: number; elevationM: number };
  airTempC: number;
  waterTempC: number;
  pressureHpa: number;
  pressureDelta12h: number;
  windSpeedKmh: number;
  windDirDeg: number;
  cloudCoverPct: number;
  precipMmH: number;
  volatilityScore: number;
  weatherCode: number;
  targetDate?: Date;
}): LisiScannerSnapshot {
  const {
    source,
    lakeMeta = LISI_LAKE_COORDS,
    airTempC,
    waterTempC,
    pressureHpa,
    pressureDelta12h,
    windSpeedKmh,
    windDirDeg,
    cloudCoverPct,
    precipMmH,
    volatilityScore,
    weatherCode,
    targetDate,
  } = params;

  const frontalState: FrontalState =
    pressureDelta12h <= -1.4
      ? 'pre_frontal'
      : pressureDelta12h >= 1.4
      ? 'post_frontal'
      : 'steady';

  const { condition: weatherCondition, label: weatherLabel } = classifyWeather(
    cloudCoverPct,
    precipMmH,
    windSpeedKmh,
    weatherCode
  );
  const solar = computeSolarLightCondition(
    targetDate ?? new Date(),
    lakeMeta.lat,
    lakeMeta.lon,
    cloudCoverPct
  );
  const lightPhase = solar.lightPhase;
  const isTwilight = lightPhase === 'dawn' || lightPhase === 'dusk';
  const isNight = lightPhase === 'night';
  const isWinter = waterTempC < 9.5;
  const isTurnover = waterTempC >= 10 && waterTempC <= 16.5;
  const altBoyleScale = 1.09;

  const computeSpeciesScore = (sp: FishSpeciesId): number => {
    let score = 58;
    if (isWinter) score -= 12;
    else if (isTurnover) score += 9;

    const isPerch = sp === 'small_perch' || sp === 'big_perch';

    if (sp === 'big_perch') {
      if (isTwilight) score += 16;
      else if (isNight) score -= 18;
      else if (lightPhase === 'overcast') score += 8;
    } else if (sp === 'small_perch') {
      if (isTwilight) score += 13;
      else if (isNight) score -= 20;
      else if (lightPhase === 'overcast') score += 6;
      else score += 3;
    } else {
      if (isTwilight) score += 13;
      else if (isNight) score -= 14;
      else if (lightPhase === 'overcast') score += 5;
    }

    if (volatilityScore >= 62) score -= 22;
    else if (volatilityScore >= 42) score -= 12;
    else if (volatilityScore <= 24) score += 10;

    if (frontalState === 'pre_frontal') {
      score += Math.round((isPerch ? 12 : 15) * (isPerch ? altBoyleScale : 1));
    } else if (frontalState === 'post_frontal') {
      score -= Math.round((isPerch ? 20 : 14) * (isPerch ? altBoyleScale : 1));
    }

    if (windSpeedKmh >= 7 && windSpeedKmh <= 24) score += 6;
    else if (windSpeedKmh > 32) score -= 8;

    if (precipMmH >= 0.3 && precipMmH <= 2.5) {
      score += sp === 'small_pike' || sp === 'large_pike' ? 3 : 1;
    }

    return clampActivity(score);
  };

  const additionalActivity = computeAdditionalSpeciesActivity({
    waterTempC,
    lightPhase,
    solar,
    cloudCoverPct,
    weatherCondition,
    frontalState,
    volatilityScore,
    windSpeedKmh,
  });

  const zanderFallback = clampActivity(
    computeNocturnalZanderActivity({
      solar,
      cloudCoverPct,
      weatherCondition,
      frontalState,
      volatilityScore,
    })
  );

  const speciesActivity: Record<FishSpeciesId, number> = {
    small_perch: computeSpeciesScore('small_perch'),
    big_perch: computeSpeciesScore('big_perch'),
    small_pike: computeSpeciesScore('small_pike'),
    large_pike: computeSpeciesScore('large_pike'),
    zander: zanderFallback,
    santa_carpussy: 0,
    ...additionalActivity,
  };

  const overallActivityScore = clampActivity(
    speciesActivity.small_perch * 0.34 +
      speciesActivity.big_perch * 0.26 +
      speciesActivity.small_pike * 0.24 +
      speciesActivity.large_pike * 0.16
  );

  const tactics = deriveTacticsFromScore(overallActivityScore);
  const pSign = pressureDelta12h >= 0 ? `+${pressureDelta12h.toFixed(1)}` : pressureDelta12h.toFixed(1);
  const rationale =
    frontalState === 'pre_frontal'
      ? `Pre-frontal falling barometer (${pSign} hPa/12h), ${Math.round(cloudCoverPct)}% cloud & ${Math.round(windSpeedKmh)} km/h wind boost ${lakeMeta.name} feeding.`
      : frontalState === 'post_frontal'
      ? `Post-frontal rising pressure (${pSign} hPa/12h) induces cold-front passivity — downsize weights & slow down to finesse pauses.`
      : `Steady barometer (${pSign} hPa/12h) at ${waterTempC.toFixed(1)}°C water (${weatherLabel}, ${Math.round(windSpeedKmh)} km/h wind).`;

  const resolvedLakeId: LakeId =
    ALL_LAKE_IDS.find((id) => getLakeConfig(id).name === lakeMeta.name) ?? 'lisi_lake';
  return {
    lakeId: resolvedLakeId,
    lakeName: lakeMeta.name,
    lat: lakeMeta.lat,
    lon: lakeMeta.lon,
    elevationM: lakeMeta.elevationM,
    maxDepthM: getLakeConfig(resolvedLakeId).maxDepthM,
    source,
    weatherSourceLabel: source === 'live' ? 'Open-Meteo Fallback' : 'Offline Baseline',
    fetchedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    airTempC: Number(airTempC.toFixed(1)),
    waterTempC: Number(waterTempC.toFixed(1)),
    pressureHpa: Math.round(pressureHpa),
    pressureDelta12h: Number(pressureDelta12h.toFixed(1)),
    windSpeedKmh: Math.round(windSpeedKmh),
    windDirDeg: Math.round(windDirDeg),
    cloudCoverPct: Math.round(cloudCoverPct),
    precipMmH: Number(precipMmH.toFixed(1)),
    volatilityScore: Math.round(volatilityScore),
    frontalState,
    weatherCondition,
    weatherLabel,
    lightPhase,
    solar,
    speciesActivity,
    overallActivityScore,
    ...tactics,
    rationale,
  };
}

export function getDefaultLisiSnapshot(lakeId: LakeId = 'lisi_lake'): LisiScannerSnapshot {
  const cfg = getLakeConfig(lakeId);
  return buildSnapshotFromMetrics({
    source: 'fallback',
    lakeMeta: {
      name: cfg.name,
      lat: cfg.coords.lat,
      lon: cfg.coords.lon,
      elevationM: cfg.elevationM,
    },
    airTempC: 11.5,
    waterTempC: 9.8,
    pressureHpa: 1015,
    pressureDelta12h: -0.6,
    windSpeedKmh: 11,
    windDirDeg: 310,
    cloudCoverPct: 42,
    precipMmH: 0,
    volatilityScore: 28,
    weatherCode: 2,
    targetDate: new Date(),
  });
}

/**
 * Fetches live lake activity scores AND live spatial fish concentration clouds
 * using the locally bundled scanner engine under `/scanner/` (exact 3-model ECMWF/ICON-EU/UKMO
 * consensus + 30-day limnology + continuous ecology cloud fields).
 * Falls back cleanly to direct Open-Meteo if the scanner engine cannot be initialized.
 */
const WEATHER_CACHE_COLLECTION = 'lake_weather_cache';
const WEATHER_CACHE_TTL_MS = 10 * 60_000;
const WEATHER_CACHE_MAX_BYTES = 400_000;

interface CachedWeatherDoc {
  updatedAt?: number;
  weatherData?: {
    hourly?: { time?: string[]; precipitation?: number[]; [k: string]: unknown };
    current?: { precipitation?: number; [k: string]: unknown };
    currentIndex?: number;
    source?: string;
    [k: string]: unknown;
  };
}

const snapshotMemCache = new Map<LakeId, { fetchedAt: number; snapshot: LisiScannerSnapshot }>();
const weatherMemCache = new Map<
  LakeId,
  { fetchedAt: number; weatherData: NonNullable<CachedWeatherDoc['weatherData']> }
>();

async function loadSharedWeatherCache(
  lakeId: LakeId,
  fetcher: () => Promise<NonNullable<CachedWeatherDoc['weatherData']>>
): Promise<NonNullable<CachedWeatherDoc['weatherData']>> {
  const now = Date.now();
  const mem = weatherMemCache.get(lakeId);
  if (mem && now - mem.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return mem.weatherData;
  }

  try {
    const snap = await getDoc(doc(db, WEATHER_CACHE_COLLECTION, lakeId));
    if (snap.exists()) {
      const data = snap.data() as CachedWeatherDoc;
      if (
        typeof data.updatedAt === 'number' &&
        now - data.updatedAt < WEATHER_CACHE_TTL_MS &&
        data.weatherData &&
        Array.isArray(data.weatherData.hourly?.time) &&
        data.weatherData.hourly.time.length > 0
      ) {
        weatherMemCache.set(lakeId, { fetchedAt: data.updatedAt, weatherData: data.weatherData });
        return data.weatherData;
      }
    }
  } catch {
    // Cache read failed (offline / rules) — fall through to live fetch
  }

  const fresh = await fetcher();
  weatherMemCache.set(lakeId, { fetchedAt: now, weatherData: fresh });

  // Fire-and-forget update to shared Firestore cache so 1,000 players share 1 fetch per 10 min
  try {
    const json = JSON.stringify(fresh);
    if (json.length <= WEATHER_CACHE_MAX_BYTES) {
      const sanitized = JSON.parse(json) as NonNullable<CachedWeatherDoc['weatherData']>;
      if (Array.isArray(sanitized.hourly?.time) && sanitized.hourly.time.length > 0) {
        setDoc(doc(db, WEATHER_CACHE_COLLECTION, lakeId), {
          updatedAt: now,
          weatherData: sanitized,
        }).catch(() => {});
      }
    }
  } catch {
    // Skip caching if non-serializable
  }

  return fresh;
}

export async function fetchLiveLisiScanner(
  lakeId: LakeId = 'lisi_lake'
): Promise<LisiScannerSnapshot> {
  const cachedSnap = snapshotMemCache.get(lakeId);
  if (cachedSnap && Date.now() - cachedSnap.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return cachedSnap.snapshot;
  }
  const localLakeMeta = getLakeConfig(lakeId);
  try {
    const loaded = await ensureScannerEngineLoaded();
    const sw = window as ScannerWindow;

    if (
      loaded &&
      sw.LAKE_REGISTRY?.[lakeId] &&
      sw.TbilisiBathymetry &&
      sw.TbilisiWeather &&
      sw.TbilisiEcology
    ) {
      // Sync official maxDepthCap from scanner registry for every available lake
      for (const id of ALL_LAKE_IDS) {
        const reg = sw.LAKE_REGISTRY[id];
        if (reg && typeof reg.maxDepthCap === 'number' && reg.maxDepthCap > 0) {
          registerLiveLakeBathymetry(id, {
            maxDepthM: Number(reg.maxDepthCap.toFixed(1)),
          });
        }
      }

      const lakeCfg = sw.LAKE_REGISTRY[lakeId];
      if (!cachedBathByLake[lakeId]) {
        cachedBathByLake[lakeId] = sw.TbilisiBathymetry.createBathymetryGrid(lakeCfg);
      }
      const bath = cachedBathByLake[lakeId]!;
      const liveMaxDepthM =
        typeof bath.maxDepthCap === 'number' && bath.maxDepthCap > 0
          ? Number(bath.maxDepthCap.toFixed(1))
          : localLakeMeta.maxDepthM;

      // Live scanner bathymetry depth sampler (continuous bilinear interpolation + smooth near-shore ease)
      const littoralRampM =
        lakeId === 'turtle_lake'
          ? 11
          : lakeId === 'lisi_lake' || lakeId === 'bazaleti_lake'
          ? 14
          : 20;
      const sampleLiveDepth = (lureX: number, lureZ: number): number | null => {
        const dArr = bath.depth;
        if (!dArr) return null;
        const [mx, my] = worldToScannerMeters(lakeId, lureX, lureZ, bath);
        let rawDepth: number | null = null;
        if (
          typeof bath.x0 === 'number' &&
          typeof bath.y1 === 'number' &&
          typeof bath.cellW === 'number' &&
          typeof bath.cellH === 'number' &&
          bath.cellW > 0 &&
          bath.cellH > 0
        ) {
          const cf = (mx - bath.x0) / bath.cellW - 0.5;
          const rf = (bath.y1 - my) / bath.cellH - 0.5;
          const c0 = Math.floor(cf);
          const r0 = Math.floor(rf);
          const tx = Math.max(0, Math.min(1, cf - c0));
          const ty = Math.max(0, Math.min(1, rf - r0));
          const sampleCorner = (c: number, r: number): { val: number; inside: boolean } => {
            if (c < 0 || c >= bath.cols || r < 0 || r >= bath.rows) {
              return { val: 0.25, inside: false };
            }
            const idx = r * bath.cols + c;
            if (!bath.inside[idx]) return { val: 0.25, inside: false };
            const dVal = dArr[idx];
            if (!Number.isFinite(dVal)) return { val: 0.25, inside: false };
            return { val: dVal, inside: true };
          };
          const s00 = sampleCorner(c0, r0);
          const s10 = sampleCorner(c0 + 1, r0);
          const s01 = sampleCorner(c0, r0 + 1);
          const s11 = sampleCorner(c0 + 1, r0 + 1);
          if (s00.inside || s10.inside || s01.inside || s11.inside) {
            const top = s00.val + (s10.val - s00.val) * tx;
            const bot = s01.val + (s11.val - s01.val) * tx;
            rawDepth = top + (bot - top) * ty;
          }
        }
        if (rawDepth === null) {
          const [c0, r0] = bath.metersToGrid(mx, my);
          let dSum = 0;
          let wSum = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const c = c0 + dc;
              const r = r0 + dr;
              if (c < 0 || c >= bath.cols || r < 0 || r >= bath.rows) continue;
              const idx = r * bath.cols + c;
              if (!bath.inside[idx]) continue;
              const dVal = dArr[idx];
              if (!Number.isFinite(dVal)) continue;
              const w = dr === 0 && dc === 0 ? 4 : dr === 0 || dc === 0 ? 2 : 1;
              dSum += dVal * w;
              wSum += w;
            }
          }
          if (wSum > 0) {
            rawDepth = dSum / wSum;
          } else {
            // Edge-of-bank fallback: nearest inside cell within radius 3
            let bestDistSq = Infinity;
            let nearestDepth: number | null = null;
            for (let dr = -3; dr <= 3; dr++) {
              for (let dc = -3; dc <= 3; dc++) {
                const c = c0 + dc;
                const r = r0 + dr;
                if (c < 0 || c >= bath.cols || r < 0 || r >= bath.rows) continue;
                const idx = r * bath.cols + c;
                if (!bath.inside[idx]) continue;
                const dVal = dArr[idx];
                if (!Number.isFinite(dVal)) continue;
                const distSq = dr * dr + dc * dc;
                if (distSq < bestDistSq) {
                  bestDistSq = distSq;
                  nearestDepth = dVal;
                }
              }
            }
            if (nearestDepth !== null) {
              rawDepth = nearestDepth * 0.55;
            }
          }
        }
        if (rawDepth === null) return null;
        let smoothed = rawDepth;
        const sd = signedDistanceToLakeShore(lakeId, lureX, lureZ);
        if (sd >= 0 && sd < littoralRampM) {
          const t = sd / littoralRampM;
          const ease = 0.30 * t + 0.70 * t * t * (3 - 2 * t);
          smoothed = 0.25 + (rawDepth - 0.25) * ease;
        }
        return Number(Math.max(0.25, Math.min(liveMaxDepthM, smoothed)).toFixed(2));
      };

      registerLiveLakeBathymetry(lakeId, {
        maxDepthM: liveMaxDepthM,
        sampleDepthM: sampleLiveDepth,
      });

      const tbilisiWeather = sw.TbilisiWeather;
      const weatherData = await loadSharedWeatherCache(lakeId, () =>
        tbilisiWeather.fetchLiveWeather(lakeCfg)
      );
      const times = weatherData.hourly?.time ?? [];
      if (times.length > 0) {
        const nowMs = Date.now();
        let fallbackIdx = times.length - 1;
        let bestDiff = Infinity;
        for (let i = 0; i < times.length; i++) {
          const diff = Math.abs(new Date(times[i]).getTime() - nowMs);
          if (diff < bestDiff) {
            bestDiff = diff;
            fallbackIdx = i;
          }
        }
        const targetIdx =
          typeof weatherData.currentIndex === 'number' &&
          weatherData.currentIndex >= 0 &&
          weatherData.currentIndex < times.length
            ? weatherData.currentIndex
            : fallbackIdx;

        const limno = sw.TbilisiWeather.computeLimnologyModel(weatherData, targetIdx, {}, lakeCfg);
        const nativeScannerSpecies: FishSpeciesId[] = [
          'small_perch',
          'big_perch',
          'small_pike',
          'large_pike',
          'zander',
        ];

        const cloudFields: Partial<Record<FishSpeciesId, Float32Array>> = {};
        const speciesActivity = {} as Record<FishSpeciesId, number>;
        let primaryDriverNote = '';
        let primaryCadenceAdvice = '';
        const targetDate = limno.targetDate ? new Date(limno.targetDate) : new Date();
        const solar = computeSolarLightCondition(
          targetDate,
          localLakeMeta.coords.lat,
          localLakeMeta.coords.lon,
          limno.liveCloud
        );
        const scannerLightPhase: LightPhase = solar.lightPhase;
        let capturedWindFields: ScannerWindFields | undefined;

        for (const spId of nativeScannerSpecies) {
          const res = sw.TbilisiEcology.evaluateSpeciesCloudField(bath, limno, spId, {
            lightOverride: 'auto',
            fieldLogs: [],
          });
          cloudFields[spId] = res.cloudField;
          const rawScore =
            typeof res.activity?.activityScore === 'number'
              ? res.activity.activityScore
              : typeof res.activity?.score === 'number'
              ? res.activity.score
              : 25;
          speciesActivity[spId] = clampActivity(rawScore);
          if (spId === 'big_perch') {
            capturedWindFields = res.windFields;
            primaryDriverNote =
              res.activity?.weatherRationale || res.keyDriverNote || '';
            primaryCadenceAdvice = res.activity?.cadenceAdvice || '';
          }
        }

        // Exact lake headline activity matching tbilisi-sea-scanner (Big Perch is the scanner's primary species!)
        const overallActivityScore = speciesActivity.big_perch;
        const tactics = deriveTacticsFromScore(overallActivityScore);
        if (primaryCadenceAdvice) {
          tactics.tacticsSummary = primaryCadenceAdvice;
        }

        const hourlyPrecip = weatherData.hourly?.precipitation?.[targetIdx];
        const currentPrecip = weatherData.current?.precipitation;
        const rawPrecip =
          typeof hourlyPrecip === 'number' && Number.isFinite(hourlyPrecip)
            ? hourlyPrecip
            : typeof currentPrecip === 'number' && Number.isFinite(currentPrecip)
            ? currentPrecip
            : limno.rain24h / 24;
        const precipMmH = Number(Math.max(0, rawPrecip).toFixed(2));
        const { condition: weatherCondition, label: weatherLabel } = classifyWeather(
          limno.liveCloud,
          precipMmH,
          limno.liveWindSpeed,
          precipMmH >= 0.25 ? 61 : limno.liveCloud >= 75 ? 3 : limno.liveCloud >= 30 ? 2 : 0
        );

        const frontalState: FrontalState =
          limno.frontalState === 'pre_frontal' || limno.pressureDelta12h <= -1.4
            ? 'pre_frontal'
            : limno.frontalState === 'post_frontal' || limno.pressureDelta12h >= 1.4
            ? 'post_frontal'
            : 'steady';

        // Sync nocturnal Zander activity strictly to real seasonal sunset -> sunrise+1h
        // while still blending the live scanner's weather/pressure delta!
        speciesActivity.zander = clampActivity(
          computeNocturnalZanderActivity({
            solar,
            cloudCoverPct: limno.liveCloud,
            weatherCondition,
            frontalState,
            volatilityScore: limno.weatherVolatilityScore,
            solunarScore: limno.lunar?.solunarScore,
            scannerRawScore: speciesActivity.zander,
          })
        );

        // Derive live activity & spatial hotspot clouds for game-exclusive species
        // without ever overwriting the 4 diurnal scanner-native species (perch/pike).
        Object.assign(
          speciesActivity,
          computeAdditionalSpeciesActivity({
            waterTempC: limno.estSurfTemp,
            lightPhase: scannerLightPhase,
            solar,
            cloudCoverPct: limno.liveCloud,
            weatherCondition,
            frontalState,
            volatilityScore: limno.weatherVolatilityScore,
            windSpeedKmh: limno.liveWindSpeed,
            solunarScore: limno.lunar?.solunarScore,
          })
        );
        Object.assign(
          cloudFields,
          buildScannerDerivedCloudFields(bath, limno, cloudFields, capturedWindFields)
        );

        // Hidden live concentration sampler backed directly by scanner's Float32Array cloudFields
        // across ALL 5 lakes & ALL 11 fish species!
        const sampleLiveConcentration = (
          lureX: number,
          lureZ: number,
          speciesId: FishSpeciesId
        ): number | null => {
          const field = cloudFields[speciesId];
          if (!field) return null;
          const [mx, my] = worldToScannerMeters(lakeId, lureX, lureZ, bath);
          const [c0, r0] = bath.metersToGrid(mx, my);
          let sum = 0;
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const c = c0 + dc;
              const r = r0 + dr;
              if (c < 0 || c >= bath.cols || r < 0 || r >= bath.rows) continue;
              const idx = r * bath.cols + c;
              if (!bath.inside[idx]) continue;
              sum += field[idx];
              count++;
            }
          }
          if (count === 0) return null;
          return sum / count;
        };

        const pSign =
          limno.pressureDelta12h >= 0
            ? `+${limno.pressureDelta12h.toFixed(1)}`
            : limno.pressureDelta12h.toFixed(1);

        const liveSnapshot: LisiScannerSnapshot = {
          lakeId,
          lakeName: localLakeMeta.name,
          lat: localLakeMeta.coords.lat,
          lon: localLakeMeta.coords.lon,
          elevationM: localLakeMeta.elevationM,
          maxDepthM: liveMaxDepthM,
          source: 'scanner_live',
          weatherSourceLabel:
            typeof weatherData.source === 'string' && weatherData.source
              ? weatherData.source
              : 'Tbilisi Sea Scanner (ECMWF/ICON-EU/UKMO)',
          scannerNativeSpecies: nativeScannerSpecies,
          fetchedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          airTempC: Number(limno.curAirTemp.toFixed(1)),
          waterTempC: Number(limno.estSurfTemp.toFixed(1)),
          pressureHpa: Math.round(limno.livePressure),
          pressureDelta12h: Number(limno.pressureDelta12h.toFixed(1)),
          windSpeedKmh: Math.round(limno.liveWindSpeed),
          windDirDeg: Math.round(limno.liveWindDir),
          cloudCoverPct: Math.round(limno.liveCloud),
          precipMmH,
          volatilityScore: Math.round(limno.weatherVolatilityScore),
          frontalState,
          weatherCondition,
          weatherLabel,
          lightPhase: scannerLightPhase,
          solar,
          speciesActivity,
          overallActivityScore,
          ...tactics,
          rationale:
            primaryDriverNote ||
            `Live Tbilisi Sea Scanner sync (${pSign} hPa/12h, ${limno.estSurfTemp.toFixed(1)}°C water, ${weatherLabel}).`,
          sampleLiveDepth,
          sampleLiveConcentration,
        };
        snapshotMemCache.set(lakeId, { fetchedAt: Date.now(), snapshot: liveSnapshot });
        return liveSnapshot;
      }
    }
  } catch (err) {
    console.warn('[Tevzavi Scanner] Live scanner engine failed, falling back to Open-Meteo:', err);
  }

  // Fallback: direct Open-Meteo forecast if scanner site is unavailable
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${localLakeMeta.coords.lat}&longitude=${localLakeMeta.coords.lon}` +
    `&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,cloud_cover,surface_pressure,precipitation,weather_code` +
    `&past_days=2&forecast_days=1&timezone=Asia%2FTbilisi`;

  try {
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        wind_speed_10m?: number[];
        wind_direction_10m?: number[];
        cloud_cover?: number[];
        surface_pressure?: number[];
        precipitation?: number[];
        weather_code?: number[];
      };
    };

    const h = data.hourly;
    if (!h?.time?.length) throw new Error('Empty hourly data');

    const nowMs = Date.now();
    let curIdx = h.time.length - 1;
    let bestDiff = Infinity;
    for (let i = 0; i < h.time.length; i++) {
      const tMs = new Date(h.time[i]).getTime();
      const diff = Math.abs(tMs - nowMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        curIdx = i;
      }
    }

    const airTempC = h.temperature_2m?.[curIdx] ?? 12;
    const startIdx = Math.max(0, curIdx - 48);
    let tempSum = 0;
    let tempCount = 0;
    let minP = Infinity;
    let maxP = -Infinity;
    for (let i = startIdx; i <= curIdx; i++) {
      const t = h.temperature_2m?.[i];
      if (typeof t === 'number') {
        tempSum += t;
        tempCount++;
      }
      const p = h.surface_pressure?.[i];
      if (typeof p === 'number') {
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
      }
    }
    const avgAir48 = tempCount > 0 ? tempSum / tempCount : airTempC;
    const waterTempC = Math.max(3.2, Math.min(26.5, avgAir48 * 0.85 + 2.1));

    const pressureHpa = h.surface_pressure?.[curIdx] ?? 1014;
    const prev12Idx = Math.max(0, curIdx - 12);
    const pressureDelta12h = pressureHpa - (h.surface_pressure?.[prev12Idx] ?? pressureHpa);

    const pressureSwing = isFinite(maxP - minP) ? maxP - minP : 2;
    const volatilityScore = Math.max(
      10,
      Math.min(90, pressureSwing * 7.5 + Math.abs(pressureDelta12h) * 4)
    );

    const windSpeedKmh = h.wind_speed_10m?.[curIdx] ?? 10;
    const windDirDeg = h.wind_direction_10m?.[curIdx] ?? 315;
    const cloudCoverPct = h.cloud_cover?.[curIdx] ?? 40;
    const precipMmH = h.precipitation?.[curIdx] ?? 0;
    const weatherCode = h.weather_code?.[curIdx] ?? 1;

    const parsedTarget = h.time[curIdx] ? new Date(h.time[curIdx]) : new Date();
    const targetDate = Number.isFinite(parsedTarget.getTime()) ? parsedTarget : new Date();

    const openMeteoSnapshot = buildSnapshotFromMetrics({
      source: 'live',
      lakeMeta: {
        name: localLakeMeta.name,
        lat: localLakeMeta.coords.lat,
        lon: localLakeMeta.coords.lon,
        elevationM: localLakeMeta.elevationM,
      },
      airTempC,
      waterTempC,
      pressureHpa,
      pressureDelta12h,
      windSpeedKmh,
      windDirDeg,
      cloudCoverPct,
      precipMmH,
      volatilityScore,
      weatherCode,
      targetDate,
    });
    snapshotMemCache.set(lakeId, { fetchedAt: Date.now(), snapshot: openMeteoSnapshot });
    return openMeteoSnapshot;
  } catch {
    return getDefaultLisiSnapshot();
  }
}
