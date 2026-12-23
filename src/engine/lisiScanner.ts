import type { FishActivityLevel, FishSpeciesId } from '../data/tackle';
import { getLakeConfig, type LakeId } from '../data/lakesRegistry';

export type WeatherCondition = 'clear' | 'partly_cloudy' | 'overcast' | 'rain' | 'storm';
export type LightPhase = 'dawn' | 'bright' | 'overcast' | 'dusk' | 'night';
export type FrontalState = 'pre_frontal' | 'steady' | 'post_frontal';

export interface LisiScannerSnapshot {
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
  /** Real-time activity score 12..96 per species (NEVER 0!) */
  speciesActivity: Record<FishSpeciesId, number>;
  /** Overall Lisi Lake activity score 12..96 (NEVER 0!) */
  overallActivityScore: number;
  overallLevel: FishActivityLevel;
  activityLabel: string;
  /** Recommended lure categories & finesse tactics from scanner model */
  recommendedCategories: Array<'softbait' | 'hardbait' | 'spoon'>;
  tacticsSummary: string;
  rationale: string;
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

const SCANNER_BASE_URL = 'https://tbilisi-sea-scanner.onrender.com/js';
const SCANNER_SCRIPTS = [
  'tbilisi_data.js?v=22',
  'lakes_data.js?v=22',
  'bathymetry.js?v=22',
  'weather.js?v=22',
  'ecology.js?v=22',
];

interface ScannerBathGrid {
  cols: number;
  rows: number;
  inside: Uint8Array;
  toMeters: (lon: number, lat: number) => [number, number];
  metersToGrid: (mx: number, my: number) => [number, number];
}

interface ScannerWindow extends Window {
  LAKE_REGISTRY?: Record<string, Record<string, unknown>>;
  TbilisiBathymetry?: {
    createBathymetryGrid: (lakeCfg: Record<string, unknown>) => ScannerBathGrid;
  };
  TbilisiWeather?: {
    fetchLiveWeather: (lakeCfg: Record<string, unknown>) => Promise<{
      hourly?: { time?: string[] };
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
    const existing = document.querySelector(`script[data-scanner-src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.dataset.scannerSrc = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

async function ensureScannerEngineLoaded(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const sw = window as ScannerWindow;
  if (sw.LAKE_REGISTRY?.lisi_lake && sw.TbilisiBathymetry && sw.TbilisiWeather && sw.TbilisiEcology) {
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
  const lon = 44.734655 + (lureX / 106.5) * 0.005453;
  const lat = 41.743766 - (lureZ / 68.0) * 0.003266;
  return [lon, lat];
}

function clampActivity(score: number): number {
  // Crucial rule: NEVER allow activity to drop to 0 — minimum floor is 12%
  return Math.round(Math.max(12, Math.min(96, score)));
}

function computeAdditionalSpeciesActivity(params: {
  waterTempC: number;
  lightPhase: LightPhase;
  frontalState: FrontalState;
  volatilityScore: number;
  windSpeedKmh: number;
  localHour?: number;
}): Pick<
  Record<FishSpeciesId, number>,
  'common_carp' | 'crucian_carp' | 'grass_carp' | 'european_chub' | 'zander' | 'common_roach' | 'wels_catfish'
> {
  const { waterTempC, lightPhase, frontalState, volatilityScore, windSpeedKmh } = params;
  const hour = params.localHour ?? new Date().getHours();
  const isNight = lightPhase === 'night';
  const isTwilight = lightPhase === 'dawn' || lightPhase === 'dusk';
  const isNightOrMorning = isNight || lightPhase === 'dawn' || hour < 10 || hour >= 20;
  const isRoachPeak = isTwilight || (hour >= 5 && hour < 10) || (hour >= 17 && hour < 21);

  const pressureAdj =
    frontalState === 'pre_frontal' ? 9 : frontalState === 'post_frontal' ? -13 : 3;
  const volAdj = volatilityScore >= 62 ? -18 : volatilityScore >= 42 ? -9 : volatilityScore <= 24 ? 8 : 0;
  const windAdj = windSpeedKmh >= 4 && windSpeedKmh <= 18 ? 6 : windSpeedKmh > 28 ? -10 : 0;
  const warmCarpAdj = waterTempC >= 18 ? 14 : waterTempC >= 15 ? 8 : waterTempC < 9 ? -14 : 0;

  // Common Carp & Grass Carp: strictly active only when the sun is up (0 at night!)
  const commonBase = 56 + warmCarpAdj + pressureAdj + volAdj + windAdj + (lightPhase === 'bright' ? 8 : lightPhase === 'overcast' ? 4 : isTwilight ? 2 : 0);
  const grassBase = 54 + warmCarpAdj + (waterTempC >= 19 ? 4 : 0) + pressureAdj + volAdj + (lightPhase === 'bright' ? 10 : lightPhase === 'overcast' ? 3 : isTwilight ? 1 : 0);

  // Crucian Carp: active all day & night (never 0)
  const crucianWindAdj = windSpeedKmh <= 14 ? 8 : windSpeedKmh > 24 ? -12 : 0;
  const crucianBase =
    54 +
    warmCarpAdj +
    pressureAdj +
    volAdj +
    crucianWindAdj +
    (isTwilight ? 10 : isNight ? -6 : lightPhase === 'overcast' ? 5 : 4);

  // European Chub: active all day (strongest bright/dawn/dusk/overcast, slightly lower at night, never 0)
  const chubBase =
    60 +
    (waterTempC >= 11 && waterTempC <= 21 ? 8 : waterTempC < 7 ? -10 : 0) +
    pressureAdj +
    volAdj +
    (windSpeedKmh >= 5 && windSpeedKmh <= 20 ? 5 : windSpeedKmh > 30 ? -9 : 0) +
    (isTwilight ? 12 : lightPhase === 'bright' ? 8 : lightPhase === 'overcast' ? 7 : -14);

  // Zander & Wels Catfish: ~80% active night (after sundown) up to 10:00 AM!
  const zanderBase = (isNightOrMorning ? 78 : 22) + Math.round(pressureAdj * 0.6) + Math.round(volAdj * 0.5);
  const catfishBase = (isNightOrMorning ? 76 : 20) + (waterTempC >= 16 ? 10 : waterTempC < 8 ? -12 : 0) + Math.round(pressureAdj * 0.5);

  // Common Roach: mostly active morning & evening
  const roachBase = (isRoachPeak ? 74 : 32) + Math.round(pressureAdj * 0.5) + Math.round(volAdj * 0.4);

  return {
    common_carp: isNight ? 0 : Math.round(Math.max(12, Math.min(94, commonBase))),
    grass_carp: isNight ? 0 : Math.round(Math.max(12, Math.min(94, grassBase))),
    crucian_carp: Math.round(Math.max(12, Math.min(92, crucianBase))),
    european_chub: Math.round(Math.max(12, Math.min(94, chubBase))),
    zander: Math.round(Math.max(12, Math.min(94, zanderBase))),
    common_roach: Math.round(Math.max(12, Math.min(94, roachBase))),
    wels_catfish: Math.round(Math.max(12, Math.min(94, catfishBase))),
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

function computeLightPhase(hour: number, cloudPct: number): LightPhase {
  if (hour < 6 || hour >= 20) return 'night';
  if (hour >= 6 && hour < 8) return 'dawn';
  if (hour >= 18 && hour < 20) return 'dusk';
  return cloudPct >= 65 ? 'overcast' : 'bright';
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
  localHour: number;
}): LisiScannerSnapshot {
  const {
    source,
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
    localHour,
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
  const lightPhase = computeLightPhase(localHour, cloudCoverPct);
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
    frontalState,
    volatilityScore,
    windSpeedKmh,
    localHour,
  });

  const speciesActivity: Record<FishSpeciesId, number> = {
    small_perch: computeSpeciesScore('small_perch'),
    big_perch: computeSpeciesScore('big_perch'),
    small_pike: computeSpeciesScore('small_pike'),
    large_pike: computeSpeciesScore('large_pike'),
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
      ? `Pre-frontal falling barometer (${pSign} hPa/12h), ${Math.round(cloudCoverPct)}% cloud & ${Math.round(windSpeedKmh)} km/h wind boost Lisi Lake feeding.`
      : frontalState === 'post_frontal'
      ? `Post-frontal rising pressure (${pSign} hPa/12h) induces cold-front passivity — downsize weights & slow down to finesse pauses.`
      : `Steady barometer (${pSign} hPa/12h) at ${waterTempC.toFixed(1)}°C water (${weatherLabel}, ${Math.round(windSpeedKmh)} km/h wind).`;

  return {
    lakeName: LISI_LAKE_COORDS.name,
    lat: LISI_LAKE_COORDS.lat,
    lon: LISI_LAKE_COORDS.lon,
    elevationM: LISI_LAKE_COORDS.elevationM,
    source,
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
    speciesActivity,
    overallActivityScore,
    ...tactics,
    rationale,
  };
}

export function getDefaultLisiSnapshot(): LisiScannerSnapshot {
  const hour = new Date().getHours();
  return buildSnapshotFromMetrics({
    source: 'fallback',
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
    localHour: hour,
  });
}

/**
 * Fetches live Lisi Lake activity scores AND live spatial fish concentration clouds
 * directly from https://tbilisi-sea-scanner.onrender.com/ (exact 3-model ECMWF/ICON-EU/UKMO
 * consensus + 30-day limnology + continuous ecology cloud fields).
 * Falls back cleanly to direct Open-Meteo if the scanner scripts cannot be reached.
 */
export async function fetchLiveLisiScanner(
  lakeId: LakeId = 'lisi_lake'
): Promise<LisiScannerSnapshot> {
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
      const lakeCfg = sw.LAKE_REGISTRY[lakeId];
      if (!cachedBathByLake[lakeId]) {
        cachedBathByLake[lakeId] = sw.TbilisiBathymetry.createBathymetryGrid(lakeCfg);
      }
      const bath = cachedBathByLake[lakeId]!;
      const weatherData = await sw.TbilisiWeather.fetchLiveWeather(lakeCfg);
      const times = weatherData.hourly?.time ?? [];
      if (times.length > 0) {
        const nowMs = Date.now();
        let targetIdx = times.length - 1;
        let bestDiff = Infinity;
        for (let i = 0; i < times.length; i++) {
          const diff = Math.abs(new Date(times[i]).getTime() - nowMs);
          if (diff < bestDiff) {
            bestDiff = diff;
            targetIdx = i;
          }
        }

        const limno = sw.TbilisiWeather.computeLimnologyModel(weatherData, targetIdx, {}, lakeCfg);
        const speciesIds: FishSpeciesId[] = [
          'small_perch',
          'big_perch',
          'small_pike',
          'large_pike',
        ];

        const cloudFields: Partial<Record<FishSpeciesId, Float32Array>> = {};
        const speciesActivity = {} as Record<FishSpeciesId, number>;
        let primaryDriverNote = '';
        let primaryCadenceAdvice = '';
        let scannerLightPhase: LightPhase = 'bright';

        for (const spId of speciesIds) {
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
            primaryDriverNote =
              res.activity?.weatherRationale || res.keyDriverNote || '';
            primaryCadenceAdvice = res.activity?.cadenceAdvice || '';
            const lp = res.light?.phase;
            if (lp === 'night') scannerLightPhase = 'night';
            else if (lp === 'lowlight') {
              const hr = limno.targetDate ? limno.targetDate.getHours() : new Date().getHours();
              scannerLightPhase = hr < 12 ? 'dawn' : 'dusk';
            } else if (lp === 'overcast') scannerLightPhase = 'overcast';
            else scannerLightPhase = 'bright';
          }
        }

        // Exact Lisi Lake headline activity matching tbilisi-sea-scanner (Big Perch is Lisi's primary species!)
        const overallActivityScore = speciesActivity.big_perch;
        const tactics = deriveTacticsFromScore(overallActivityScore);
        if (primaryCadenceAdvice) {
          tactics.tacticsSummary = primaryCadenceAdvice;
        }

        const precipMmH = Number((limno.rain24h / 24).toFixed(2));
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

        Object.assign(
          speciesActivity,
          computeAdditionalSpeciesActivity({
            waterTempC: limno.estSurfTemp,
            lightPhase: scannerLightPhase,
            frontalState,
            volatilityScore: limno.weatherVolatilityScore,
            windSpeedKmh: limno.liveWindSpeed,
            localHour: limno.targetDate ? limno.targetDate.getHours() : new Date().getHours(),
          })
        );

        // Hidden live concentration sampler backed directly by scanner's Float32Array cloudField!
        const sampleLiveConcentration = (
          lureX: number,
          lureZ: number,
          speciesId: FishSpeciesId
        ): number | null => {
          const field = cloudFields[speciesId];
          if (!field) return null;
          const [lon, lat] = worldToLisiLonLat(lureX, lureZ);
          const [mx, my] = bath.toMeters(lon, lat);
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

        return {
          lakeName: localLakeMeta.name,
          lat: localLakeMeta.coords.lat,
          lon: localLakeMeta.coords.lon,
          elevationM: localLakeMeta.elevationM,
          source: 'scanner_live',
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
          speciesActivity,
          overallActivityScore,
          ...tactics,
          rationale:
            primaryDriverNote ||
            `Live Tbilisi Sea Scanner sync (${pSign} hPa/12h, ${limno.estSurfTemp.toFixed(1)}°C water, ${weatherLabel}).`,
          sampleLiveConcentration,
        };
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

    const hourStr = h.time[curIdx]?.slice(11, 13);
    const localHour = hourStr ? Number(hourStr) : new Date().getHours();

    return buildSnapshotFromMetrics({
      source: 'live',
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
      localHour,
    });
  } catch {
    return getDefaultLisiSnapshot();
  }
}
