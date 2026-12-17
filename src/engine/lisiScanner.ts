import type { FishActivityLevel, FishSpeciesId } from '../data/tackle';

export type WeatherCondition = 'clear' | 'partly_cloudy' | 'overcast' | 'rain' | 'storm';
export type LightPhase = 'dawn' | 'bright' | 'overcast' | 'dusk' | 'night';
export type FrontalState = 'pre_frontal' | 'steady' | 'post_frontal';

export interface LisiScannerSnapshot {
  lakeName: string;
  lat: number;
  lon: number;
  elevationM: number;
  source: 'live' | 'fallback';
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
}

export const LISI_LAKE_COORDS = {
  name: 'Lisi Lake',
  lat: 41.74385,
  lon: 44.73454,
  elevationM: 624,
};

function clampActivity(score: number): number {
  // Crucial rule: NEVER allow activity to drop to 0 — minimum floor is 12%
  return Math.round(Math.max(12, Math.min(96, score)));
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

  // Altitude Boyle's Law amplification for closed-swim-bladder Percids at Lisi Lake (624m)
  const altBoyleScale = 1.09;

  const computeSpeciesScore = (sp: FishSpeciesId): number => {
    let score = 58;
    if (isWinter) score -= 12;
    else if (isTurnover) score += 9;

    const isPerch = sp === 'small_perch' || sp === 'big_perch';
    const isPhysoclist = isPerch;

    // Diurnal & optical light window (matching tbilisi-sea-scanner ecology.js)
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
      // Pike
      if (isTwilight) score += 13;
      else if (isNight) score -= 14;
      else if (lightPhase === 'overcast') score += 5;
    }

    // Multi-day weather volatility penalty
    if (volatilityScore >= 62) score -= 22;
    else if (volatilityScore >= 42) score -= 12;
    else if (volatilityScore <= 24) score += 10;

    // Barometric frontal state
    if (frontalState === 'pre_frontal') {
      score += Math.round((isPhysoclist ? 12 : 15) * (isPhysoclist ? altBoyleScale : 1));
    } else if (frontalState === 'post_frontal') {
      score -= Math.round((isPhysoclist ? 20 : 14) * (isPhysoclist ? altBoyleScale : 1));
    }

    // Wind chop oxygenation & glare diffusion
    if (windSpeedKmh >= 7 && windSpeedKmh <= 24) score += 6;
    else if (windSpeedKmh > 32) score -= 8;

    // Rain / mild stain bonus for Pike
    if (precipMmH >= 0.3 && precipMmH <= 2.5) {
      score += sp === 'small_pike' || sp === 'large_pike' ? 3 : 1;
    }

    return clampActivity(score);
  };

  const speciesActivity: Record<FishSpeciesId, number> = {
    small_perch: computeSpeciesScore('small_perch'),
    big_perch: computeSpeciesScore('big_perch'),
    small_pike: computeSpeciesScore('small_pike'),
    large_pike: computeSpeciesScore('large_pike'),
  };

  const overallActivityScore = clampActivity(
    speciesActivity.small_perch * 0.34 +
      speciesActivity.big_perch * 0.26 +
      speciesActivity.small_pike * 0.24 +
      speciesActivity.large_pike * 0.16
  );

  let overallLevel: FishActivityLevel = 'neutral';
  let activityLabel = 'Moderate / Opportunistic';
  let recommendedCategories: Array<'softbait' | 'hardbait' | 'spoon'> = ['softbait', 'hardbait'];
  let tacticsSummary =
    'Moderate cadence: stepped softbait jigs along weed edges or medium-paced suspending jerkbaits with brief pauses.';

  if (overallActivityScore <= 40) {
    overallLevel = 'passive';
    activityLabel = 'Passive / Finesse Lock';
    recommendedCategories = ['softbait', 'hardbait'];
    tacticsSummary =
      'Finesse required: slow jigging with tiny hops & 3–5s bottom pauses, or dead-slow hardbait walking with long suspending hangs.';
  } else if (overallActivityScore >= 68) {
    overallLevel = 'active';
    activityLabel = 'High / Active Feeding Window';
    recommendedCategories = ['hardbait', 'spoon', 'softbait'];
    tacticsSummary =
      'Active predators: cover water with flashing spoons, diving crankbaits, or briskly stepped paddle-tails along drop-offs.';
  }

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
    overallLevel,
    activityLabel,
    recommendedCategories,
    tacticsSummary,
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
 * Fetches live Lisi Lake weather & 48h barometric history via Open-Meteo
 * (the same live weather source powering https://tbilisi-sea-scanner.onrender.com/).
 */
export async function fetchLiveLisiScanner(): Promise<LisiScannerSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${LISI_LAKE_COORDS.lat}&longitude=${LISI_LAKE_COORDS.lon}` +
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

    // Find the hour index closest to current Tbilisi time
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
    // Estimate shallow Lisi Lake water temp from 48h mean air temp (thermal inertia)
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
    const volatilityScore = Math.max(10, Math.min(90, pressureSwing * 7.5 + Math.abs(pressureDelta12h) * 4));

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
