export type SolarLightPhase = 'dawn' | 'bright' | 'overcast' | 'dusk' | 'night';

export interface SolarLightCondition {
  sunriseMs: number;
  sunsetMs: number;
  sunrisePlus1hMs: number;
  solarElevationDeg: number;
  /** True from sunrise until sunset (sun above horizon) */
  isSunUp: boolean;
  /** True from sunset through 1h after sunrise (nocturnal predators active) */
  isNocturnalActive: boolean;
  /** True around sunrise ([sunrise-45m .. sunrise+90m]) or sunset ([sunset-60m .. sunset+45m]) */
  isTwilightWindow: boolean;
  /** Seasonal light phase derived from real sunrise/sunset + cloud cover */
  lightPhase: SolarLightPhase;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

function normDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Computes seasonal solar sunrise/sunset, instantaneous solar elevation, and
 * light-driven activity windows for the given date and geographic coordinates
 * using the NOAA solar declination + equation-of-time approximation.
 *
 * Nocturnal rule:
 * - Active from sunset through the night and sunrise.
 * - Passive starting 1 hour after sunrise until sunset.
 */
export function computeSolarLightCondition(
  date: Date,
  latDeg: number,
  lonDeg: number,
  cloudCoverPct = 40
): SolarLightCondition {
  const nowMs = date.getTime();
  const utcDayStartMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );

  // Days since J2000.0 evaluated near local solar noon
  const approxNoonMs = utcDayStartMs + (12 - lonDeg / 15) * HOUR_MS;
  const n = approxNoonMs / 86_400_000 + 2440587.5 - 2451545.0;

  const L = normDeg(280.46 + 0.9856474 * n);
  const g = normDeg(357.528 + 0.9856003 * n) * DEG2RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG2RAD;
  const eps = (23.439 - 0.0000004 * n) * DEG2RAD;

  const decl = Math.asin(clamp(Math.sin(eps) * Math.sin(lambda), -1, 1));
  const raDeg = normDeg(
    Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) * RAD2DEG
  );

  // Wrapped difference in [-180, +180] prevents ±720 min jumps across 0°/360°
  const deltaDeg = (((L - raDeg) % 360) + 540) % 360 - 180;
  const eqTimeMin = 4 * deltaDeg;

  const solarNoonMin = 720 - 4 * lonDeg - eqTimeMin;
  const latRad = latDeg * DEG2RAD;
  const cosH0 =
    (Math.sin(-0.833 * DEG2RAD) - Math.sin(latRad) * Math.sin(decl)) /
    Math.max(1e-6, Math.cos(latRad) * Math.cos(decl));
  const halfDayMin = Math.acos(clamp(cosH0, -1, 1)) * RAD2DEG * 4;

  const sunriseMs = utcDayStartMs + (solarNoonMin - halfDayMin) * MINUTE_MS;
  const sunsetMs = utcDayStartMs + (solarNoonMin + halfDayMin) * MINUTE_MS;
  const sunrisePlus1hMs = sunriseMs + HOUR_MS;

  const utcMinOfDay = (nowMs - utcDayStartMs) / MINUTE_MS;
  const hourAngleRad = ((utcMinOfDay - solarNoonMin) / 4) * DEG2RAD;
  const sinElev =
    Math.sin(latRad) * Math.sin(decl) +
    Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngleRad);
  const solarElevationDeg = Math.asin(clamp(sinElev, -1, 1)) * RAD2DEG;

  const isSunUp = nowMs >= sunriseMs && nowMs < sunsetMs;
  const isNocturnalActive = nowMs >= sunsetMs || nowMs < sunrisePlus1hMs;
  const isTwilightWindow =
    (nowMs >= sunriseMs - 45 * MINUTE_MS && nowMs <= sunriseMs + 90 * MINUTE_MS) ||
    (nowMs >= sunsetMs - 60 * MINUTE_MS && nowMs <= sunsetMs + 45 * MINUTE_MS);

  let lightPhase: SolarLightPhase;
  if (nowMs < sunriseMs - 30 * MINUTE_MS || nowMs >= sunsetMs + 30 * MINUTE_MS) {
    lightPhase = 'night';
  } else if (nowMs < sunrisePlus1hMs) {
    lightPhase = 'dawn';
  } else if (nowMs >= sunsetMs - 45 * MINUTE_MS) {
    lightPhase = 'dusk';
  } else {
    lightPhase = cloudCoverPct >= 65 ? 'overcast' : 'bright';
  }

  return {
    sunriseMs,
    sunsetMs,
    sunrisePlus1hMs,
    solarElevationDeg: Number(solarElevationDeg.toFixed(1)),
    isSunUp,
    isNocturnalActive,
    isTwilightWindow,
    lightPhase,
  };
}
