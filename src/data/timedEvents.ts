import type { BaseSpeciesId } from './tackle';
import { ALL_LAKE_IDS, getLakeConfig, type LakeId } from './lakesRegistry';
import { getLakeBaseSpecies } from './fishpedia';
import { computeSolarLightCondition } from '../engine/solarLight';

export const MIN_EVENT_ANGLERS = 0;
export const EVENT_WINDOW_MS = 30 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export type TimedEventKind = 'competition' | 'bonus';
export type TimedEventBonusType = 'goldfish_2x' | 'fc_plus_40' | 'activity_plus_30';

export interface TimedEventDef {
  eventId: string;
  hourSlot: number;
  kind: TimedEventKind;
  lakeId: LakeId;
  targetSpecies?: BaseSpeciesId;
  bonusType?: TimedEventBonusType;
  startAt: number;
  endAt: number;
  nextStartAt: number;
}

export const EVENT_COMP_PRIZES: Array<{ fc: number; keys: number }> = [
  { fc: 2500, keys: 2 },
  { fc: 1200, keys: 1 },
  { fc: 600, keys: 0 },
];

const NOCTURNAL_LAKES: LakeId[] = ['bazaleti_lake', 'tbilisi_sea', 'algeti_reservoir'];
const NOCTURNAL_SPECIES = new Set<BaseSpeciesId>(['zander', 'wels_catfish']);

export function getTimedEventForHourSlot(hourSlot: number): TimedEventDef {
  const startAt = hourSlot * HOUR_MS;
  const endAt = startAt + EVENT_WINDOW_MS;
  const nextStartAt = (hourSlot + 1) * HOUR_MS;
  const midDate = new Date(startAt + EVENT_WINDOW_MS / 2);
  const refCoords = getLakeConfig('lisi_lake').coords;
  const solar = computeSolarLightCondition(midDate, refCoords.lat, refCoords.lon, 40);

  const lakePool = solar.isSunUp ? ALL_LAKE_IDS : NOCTURNAL_LAKES;
  const lakeId = lakePool[Math.abs(hourSlot * 2 + 1) % lakePool.length];
  const isCompetition = Math.abs(hourSlot) % 2 === 0;

  if (isCompetition) {
    const allLakeSpecies: BaseSpeciesId[] = getLakeBaseSpecies(lakeId).filter(
      (sp) => sp !== 'goldfish'
    );
    let candidates: BaseSpeciesId[];
    if (!solar.isSunUp) {
      // Night competitions strictly target active nocturnal predators (Zander & Wels Catfish)
      const nightWeighted: BaseSpeciesId[] = ['zander', 'zander', 'wels_catfish'];
      candidates = nightWeighted.filter((sp) => allLakeSpecies.includes(sp));
    } else if (solar.isTwilightWindow) {
      // Dawn & dusk allow all active species on the lake
      candidates = allLakeSpecies;
    } else {
      // Bright daytime excludes nocturnal predators so midday competitions feature daytime fish
      candidates = allLakeSpecies.filter((sp) => !NOCTURNAL_SPECIES.has(sp));
    }
    if (candidates.length === 0) candidates = allLakeSpecies;
    const targetSpecies = candidates[Math.abs(hourSlot * 5) % candidates.length] ?? 'perch';
    return {
      eventId: `ev_${hourSlot}`,
      hourSlot,
      kind: 'competition',
      lakeId,
      targetSpecies,
      startAt,
      endAt,
      nextStartAt,
    };
  }

  const bonusTypes: TimedEventBonusType[] = ['goldfish_2x', 'fc_plus_40', 'activity_plus_30'];
  const bonusType = bonusTypes[Math.floor(Math.abs(hourSlot) / 2) % bonusTypes.length];
  return {
    eventId: `ev_${hourSlot}`,
    hourSlot,
    kind: 'bonus',
    lakeId,
    bonusType,
    startAt,
    endAt,
    nextStartAt,
  };
}

export function getTimedEventState(nowMs = Date.now()): {
  current: TimedEventDef;
  next: TimedEventDef;
  inWindow: boolean;
  remainingMs: number;
} {
  const hourSlot = Math.floor(nowMs / HOUR_MS);
  const current = getTimedEventForHourSlot(hourSlot);
  const next = getTimedEventForHourSlot(hourSlot + 1);
  const inWindow = nowMs >= current.startAt && nowMs < current.endAt;
  const remainingMs = inWindow
    ? Math.max(0, current.endAt - nowMs)
    : Math.max(0, next.startAt - nowMs);
  return { current, next, inWindow, remainingMs };
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return `${d}d ${remH}h`;
  }
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getCompletedCompetitionSlots(
  nowMs = Date.now(),
  lookbackHours = 48
): number[] {
  const curSlot = Math.floor(nowMs / HOUR_MS);
  const slots: number[] = [];
  if (
    nowMs >= curSlot * HOUR_MS + EVENT_WINDOW_MS &&
    getTimedEventForHourSlot(curSlot).kind === 'competition'
  ) {
    slots.push(curSlot);
  }
  for (let s = curSlot - 1; s >= curSlot - lookbackHours; s--) {
    if (getTimedEventForHourSlot(s).kind === 'competition') {
      slots.push(s);
    }
  }
  return slots;
}
