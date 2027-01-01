import type { BaseSpeciesId } from './tackle';
import { ALL_LAKE_IDS, getLakeConfig, type LakeId } from './lakesRegistry';
import { getLakeBaseSpecies } from './fishpedia';
import { computeSolarLightCondition } from '../engine/solarLight';
import { translateSpeciesName, type AppLang } from '../i18n/translations';

export const MIN_EVENT_ANGLERS = 0;
export const EVENT_WINDOW_MS = 30 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const EVENT_GOLDEN_RING_TARGET_CATCHES = 5;

export type TimedEventKind = 'competition' | 'bonus';
export type TimedEventCompetitionType =
  | 'biggest_species'
  | 'most_fish'
  | 'total_weight'
  | 'species_hunter';
export type TimedEventBonusType =
  | 'goldfish_2x'
  | 'golden_ring'
  | 'fc_plus_40'
  | 'keys_2x'
  | 'activity_plus_30'
  | 'trophy_surge';
export type TimedEventCategory =
  | 'whitefish_finesse'
  | 'twilight'
  | 'nocturnal'
  | 'predator'
  | 'open_cup';

export interface TimedEventDef {
  eventId: string;
  hourSlot: number;
  kind: TimedEventKind;
  lakeId: LakeId;
  competitionType?: TimedEventCompetitionType;
  targetSpecies?: BaseSpeciesId;
  bonusType?: TimedEventBonusType;
  eventCategory?: TimedEventCategory;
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
const DAYTIME_WHITEFISH_FINESSE = new Set<BaseSpeciesId>([
  'common_carp',
  'grass_carp',
  'crucian_carp',
  'common_roach',
  'tench',
  'european_chub',
  'asp',
  'brown_trout',
]);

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
    const compIdx = Math.floor(Math.abs(hourSlot) / 2);
    const compCycle = compIdx % 6;
    if (compCycle === 1) {
      return {
        eventId: `ev_${hourSlot}`,
        hourSlot,
        kind: 'competition',
        lakeId,
        competitionType: 'most_fish',
        eventCategory: 'open_cup',
        startAt,
        endAt,
        nextStartAt,
      };
    }
    if (compCycle === 3) {
      return {
        eventId: `ev_${hourSlot}`,
        hourSlot,
        kind: 'competition',
        lakeId,
        competitionType: 'total_weight',
        eventCategory: 'open_cup',
        startAt,
        endAt,
        nextStartAt,
      };
    }
    if (compCycle === 5) {
      return {
        eventId: `ev_${hourSlot}`,
        hourSlot,
        kind: 'competition',
        lakeId,
        competitionType: 'species_hunter',
        eventCategory: 'open_cup',
        startAt,
        endAt,
        nextStartAt,
      };
    }

    const allLakeSpecies: BaseSpeciesId[] = getLakeBaseSpecies(lakeId).filter(
      (sp) => sp !== 'goldfish'
    );
    let candidates: BaseSpeciesId[];
    let eventCategory: TimedEventCategory = 'predator';
    if (!solar.isSunUp) {
      // Night competitions strictly target active nocturnal predators (Zander & Wels Catfish)
      const nightWeighted: BaseSpeciesId[] = ['zander', 'zander', 'wels_catfish'];
      candidates = nightWeighted.filter((sp) => allLakeSpecies.includes(sp));
      eventCategory = 'nocturnal';
    } else if (solar.isTwilightWindow) {
      // Dawn & dusk highlight collector & finesse species alongside classics
      const twWeighted: BaseSpeciesId[] = [
        'brown_trout',
        'tench',
        'common_roach',
        'asp',
        'european_chub',
        'crucian_carp',
        'zander',
        'perch',
        'pike',
      ];
      candidates = twWeighted.filter((sp) => allLakeSpecies.includes(sp));
      eventCategory = 'twilight';
    } else {
      // Bright daytime prioritizes Whitefish & Finesse species so daytime anglers get real variety!
      const daytimeWf = allLakeSpecies.filter((sp) => DAYTIME_WHITEFISH_FINESSE.has(sp));
      const daytimeOther = allLakeSpecies.filter(
        (sp) => !NOCTURNAL_SPECIES.has(sp) && !DAYTIME_WHITEFISH_FINESSE.has(sp)
      );
      candidates =
        daytimeWf.length > 0 && compIdx % 3 !== 2
          ? daytimeWf
          : [...daytimeWf, ...daytimeOther];
      eventCategory = daytimeWf.length > 0 ? 'whitefish_finesse' : 'predator';
    }
    if (candidates.length === 0) candidates = allLakeSpecies;
    const targetSpecies = candidates[Math.abs(hourSlot * 5) % candidates.length] ?? 'perch';
    if (solar.isSunUp && !solar.isTwilightWindow) {
      eventCategory = DAYTIME_WHITEFISH_FINESSE.has(targetSpecies)
        ? 'whitefish_finesse'
        : 'predator';
    }
    return {
      eventId: `ev_${hourSlot}`,
      hourSlot,
      kind: 'competition',
      lakeId,
      competitionType: 'biggest_species',
      targetSpecies,
      eventCategory,
      startAt,
      endAt,
      nextStartAt,
    };
  }

  const bonusTypes: TimedEventBonusType[] = [
    'goldfish_2x',
    'golden_ring',
    'fc_plus_40',
    'keys_2x',
    'activity_plus_30',
    'trophy_surge',
  ];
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

export function formatTimedEventTitle(
  def: TimedEventDef,
  t: (key: string, vars?: Record<string, string | number>) => string,
  lang: AppLang
): string {
  if (def.kind === 'competition') {
    const compType = def.competitionType ?? 'biggest_species';
    if (compType === 'most_fish') return t('ev.compMostFish');
    if (compType === 'total_weight') return t('ev.compTotalWeight');
    if (compType === 'species_hunter') return t('ev.compSpeciesHunter');
    return `${t('ev.biggest')} ${translateSpeciesName(def.targetSpecies ?? 'perch', lang)}`;
  }
  switch (def.bonusType) {
    case 'goldfish_2x':
      return t('ev.bonusGoldfish');
    case 'golden_ring':
      return t('ev.bonusGoldenRing');
    case 'fc_plus_40':
      return t('ev.bonusFc');
    case 'keys_2x':
      return t('ev.bonusKeys');
    case 'trophy_surge':
      return t('ev.bonusTrophySurge');
    case 'activity_plus_30':
    default:
      return t('ev.bonusActivity');
  }
}

export function formatTimedEventDesc(
  def: TimedEventDef,
  t: (key: string, vars?: Record<string, string | number>) => string
): string {
  if (def.kind === 'competition') {
    const compType = def.competitionType ?? 'biggest_species';
    if (compType === 'most_fish') return t('ev.compMostFishDesc');
    if (compType === 'total_weight') return t('ev.compTotalWeightDesc');
    if (compType === 'species_hunter') return t('ev.compSpeciesDesc');
    return t('ev.compPrizeDesc');
  }
  switch (def.bonusType) {
    case 'golden_ring':
      return t('ev.bonusGoldenRingDesc', { n: EVENT_GOLDEN_RING_TARGET_CATCHES });
    case 'keys_2x':
      return t('ev.bonusKeysDesc');
    case 'trophy_surge':
      return t('ev.bonusTrophyDesc');
    default:
      return t('ev.bonusDesc');
  }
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
