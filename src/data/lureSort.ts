import type { BraidSpec, LureSpec, ReelSpec, RigSpec, RodSpec } from './tackle';
import type { ItemRarity } from './rpgItems';

export const RARITY_RANK: Record<ItemRarity, number> = {
  basic: 0,
  uncommon: 1,
  rare: 2,
  unique: 3,
  set: 4,
  mythic: 5,
};

export interface RarityComparable {
  rarity?: ItemRarity;
  setId?: string | null;
}

export function getEffectiveRarityRank(item?: RarityComparable): number {
  if (!item) return 0;
  const eff: ItemRarity = item.setId ? 'set' : item.rarity ?? 'basic';
  return RARITY_RANK[eff] ?? 0;
}

export type LureSortBy = 'name' | 'size' | 'weight' | 'rarity';
export type LureSortDir = 'asc' | 'desc';

export interface LureSortState {
  by: LureSortBy;
  dir: LureSortDir;
}

const STORAGE_KEY = 'tevzavi_lure_sort';
const DEFAULT_SORT: LureSortState = { by: 'weight', dir: 'asc' };

export function loadLureSortState(): LureSortState {
  if (typeof window === 'undefined') return DEFAULT_SORT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SORT;
    const parsed = JSON.parse(raw) as Partial<LureSortState>;
    const by: LureSortBy =
      parsed.by === 'name' || parsed.by === 'size' || parsed.by === 'weight' || parsed.by === 'rarity'
        ? parsed.by
        : DEFAULT_SORT.by;
    const dir: LureSortDir =
      parsed.dir === 'asc' || parsed.dir === 'desc' ? parsed.dir : DEFAULT_SORT.dir;
    return { by, dir };
  } catch {
    return DEFAULT_SORT;
  }
}

export function saveLureSortState(state: LureSortState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function toggleLureSort(current: LureSortState, by: LureSortBy): LureSortState {
  if (current.by === by) {
    return { by, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { by, dir: by === 'rarity' ? 'desc' : 'asc' };
}

export function compareLures(
  a: LureSpec,
  b: LureSpec,
  state: LureSortState,
  tieA = '',
  tieB = '',
  rarA?: RarityComparable,
  rarB?: RarityComparable
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  if (state.by === 'rarity') {
    const rDiff = getEffectiveRarityRank(rarA) - getEffectiveRarityRank(rarB);
    if (rDiff !== 0) return rDiff * dirMul;
    return a.weightG - b.weightG || a.lengthMm - b.lengthMm || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'name') {
    const n = cmpName();
    if (n !== 0) return n * dirMul;
    return a.lengthMm - b.lengthMm || a.weightG - b.weightG || tieA.localeCompare(tieB);
  }
  if (state.by === 'size') {
    const s = a.lengthMm - b.lengthMm;
    if (s !== 0) return s * dirMul;
    return a.weightG - b.weightG || cmpName() || tieA.localeCompare(tieB);
  }
  const w = a.weightG - b.weightG;
  if (w !== 0) return w * dirMul;
  return a.lengthMm - b.lengthMm || cmpName() || tieA.localeCompare(tieB);
}

export type BraidSortBy = 'pe' | 'rarity' | 'name' | 'price';

export interface BraidSortState {
  by: BraidSortBy;
  dir: LureSortDir;
}

const BRAID_STORAGE_KEY = 'tevzavi_braid_sort';
const DEFAULT_BRAID_SORT: BraidSortState = { by: 'pe', dir: 'asc' };

export function loadBraidSortState(): BraidSortState {
  if (typeof window === 'undefined') return DEFAULT_BRAID_SORT;
  try {
    const raw = window.localStorage.getItem(BRAID_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAID_SORT;
    const parsed = JSON.parse(raw) as Partial<BraidSortState>;
    const by: BraidSortBy =
      parsed.by === 'pe' || parsed.by === 'rarity' || parsed.by === 'name' || parsed.by === 'price'
        ? parsed.by
        : DEFAULT_BRAID_SORT.by;
    const dir: LureSortDir =
      parsed.dir === 'asc' || parsed.dir === 'desc' ? parsed.dir : DEFAULT_BRAID_SORT.dir;
    return { by, dir };
  } catch {
    return DEFAULT_BRAID_SORT;
  }
}

export function saveBraidSortState(state: BraidSortState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRAID_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function toggleBraidSort(current: BraidSortState, by: BraidSortBy): BraidSortState {
  if (current.by === by) {
    return { by, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { by, dir: by === 'rarity' ? 'desc' : 'asc' };
}

export function compareBraids(
  a: BraidSpec,
  b: BraidSpec,
  state: BraidSortState,
  tieA = '',
  tieB = '',
  rarA?: RarityComparable,
  rarB?: RarityComparable
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () =>
    `${a.brand} ${a.series} ${a.label}`.localeCompare(
      `${b.brand} ${b.series} ${b.label}`,
      undefined,
      { numeric: true, sensitivity: 'base' }
    );
  if (state.by === 'rarity') {
    const rDiff = getEffectiveRarityRank(rarA) - getEffectiveRarityRank(rarB);
    if (rDiff !== 0) return rDiff * dirMul;
    return a.pe - b.pe || a.breakKg - b.breakKg || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'pe') {
    const peDiff = a.pe - b.pe;
    if (peDiff !== 0) return peDiff * dirMul;
    return a.breakKg - b.breakKg || a.priceFc - b.priceFc || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'name') {
    const n = cmpName();
    if (n !== 0) return n * dirMul;
    return a.pe - b.pe || a.priceFc - b.priceFc || tieA.localeCompare(tieB);
  }
  const p = a.priceFc - b.priceFc;
  if (p !== 0) return p * dirMul;
  return a.pe - b.pe || cmpName() || tieA.localeCompare(tieB);
}

export type ReelSortBy = 'size' | 'rarity' | 'name' | 'price';

export interface ReelSortState {
  by: ReelSortBy;
  dir: LureSortDir;
}

const REEL_STORAGE_KEY = 'tevzavi_reel_sort';
const DEFAULT_REEL_SORT: ReelSortState = { by: 'size', dir: 'asc' };

export function loadReelSortState(): ReelSortState {
  if (typeof window === 'undefined') return DEFAULT_REEL_SORT;
  try {
    const raw = window.localStorage.getItem(REEL_STORAGE_KEY);
    if (!raw) return DEFAULT_REEL_SORT;
    const parsed = JSON.parse(raw) as Partial<ReelSortState>;
    const by: ReelSortBy =
      parsed.by === 'size' || parsed.by === 'rarity' || parsed.by === 'name' || parsed.by === 'price'
        ? parsed.by
        : DEFAULT_REEL_SORT.by;
    const dir: LureSortDir =
      parsed.dir === 'asc' || parsed.dir === 'desc' ? parsed.dir : DEFAULT_REEL_SORT.dir;
    return { by, dir };
  } catch {
    return DEFAULT_REEL_SORT;
  }
}

export function saveReelSortState(state: ReelSortState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REEL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function toggleReelSort(current: ReelSortState, by: ReelSortBy): ReelSortState {
  if (current.by === by) {
    return { by, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { by, dir: by === 'rarity' ? 'desc' : 'asc' };
}

export function compareReels(
  a: ReelSpec,
  b: ReelSpec,
  state: ReelSortState,
  tieA = '',
  tieB = '',
  rarA?: RarityComparable,
  rarB?: RarityComparable
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () =>
    `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  if (state.by === 'rarity') {
    const rDiff = getEffectiveRarityRank(rarA) - getEffectiveRarityRank(rarB);
    if (rDiff !== 0) return rDiff * dirMul;
    return a.size - b.size || a.priceFc - b.priceFc || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'size') {
    const sDiff = a.size - b.size;
    if (sDiff !== 0) return sDiff * dirMul;
    return a.priceFc - b.priceFc || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'name') {
    const n = cmpName();
    if (n !== 0) return n * dirMul;
    return a.size - b.size || a.priceFc - b.priceFc || tieA.localeCompare(tieB);
  }
  const p = a.priceFc - b.priceFc;
  if (p !== 0) return p * dirMul;
  return a.size - b.size || cmpName() || tieA.localeCompare(tieB);
}

export type RodSortBy = 'rarity' | 'test' | 'name' | 'price';

export interface RodSortState {
  by: RodSortBy;
  dir: LureSortDir;
}

const ROD_STORAGE_KEY = 'tevzavi_rod_sort';
const DEFAULT_ROD_SORT: RodSortState = { by: 'rarity', dir: 'desc' };

export function loadRodSortState(): RodSortState {
  if (typeof window === 'undefined') return DEFAULT_ROD_SORT;
  try {
    const raw = window.localStorage.getItem(ROD_STORAGE_KEY);
    if (!raw) return DEFAULT_ROD_SORT;
    const parsed = JSON.parse(raw) as Partial<RodSortState>;
    const by: RodSortBy =
      parsed.by === 'rarity' || parsed.by === 'test' || parsed.by === 'name' || parsed.by === 'price'
        ? parsed.by
        : DEFAULT_ROD_SORT.by;
    const dir: LureSortDir =
      parsed.dir === 'asc' || parsed.dir === 'desc' ? parsed.dir : DEFAULT_ROD_SORT.dir;
    return { by, dir };
  } catch {
    return DEFAULT_ROD_SORT;
  }
}

export function saveRodSortState(state: RodSortState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function toggleRodSort(current: RodSortState, by: RodSortBy): RodSortState {
  if (current.by === by) {
    return { by, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { by, dir: by === 'rarity' ? 'desc' : 'asc' };
}

export function compareRods(
  a: RodSpec,
  b: RodSpec,
  state: RodSortState,
  tieA = '',
  tieB = '',
  rarA?: RarityComparable,
  rarB?: RarityComparable
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () =>
    `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  if (state.by === 'rarity') {
    const rDiff = getEffectiveRarityRank(rarA) - getEffectiveRarityRank(rarB);
    if (rDiff !== 0) return rDiff * dirMul;
    return a.maxTestG - b.maxTestG || a.priceFc - b.priceFc || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'test') {
    const tDiff = a.maxTestG - b.maxTestG || a.minTestG - b.minTestG;
    if (tDiff !== 0) return tDiff * dirMul;
    return a.lengthM - b.lengthM || cmpName() || tieA.localeCompare(tieB);
  }
  if (state.by === 'name') {
    const n = cmpName();
    if (n !== 0) return n * dirMul;
    return a.maxTestG - b.maxTestG || a.priceFc - b.priceFc || tieA.localeCompare(tieB);
  }
  const p = a.priceFc - b.priceFc;
  if (p !== 0) return p * dirMul;
  return a.maxTestG - b.maxTestG || cmpName() || tieA.localeCompare(tieB);
}

export type RigSortBy = 'weight' | 'rarity' | 'name';

export interface RigSortState {
  by: RigSortBy;
  dir: LureSortDir;
}

const RIG_STORAGE_KEY = 'tevzavi_rig_sort';
const DEFAULT_RIG_SORT: RigSortState = { by: 'weight', dir: 'asc' };

export function loadRigSortState(): RigSortState {
  if (typeof window === 'undefined') return DEFAULT_RIG_SORT;
  try {
    const raw = window.localStorage.getItem(RIG_STORAGE_KEY);
    if (!raw) return DEFAULT_RIG_SORT;
    const parsed = JSON.parse(raw) as Partial<RigSortState>;
    const by: RigSortBy =
      parsed.by === 'weight' || parsed.by === 'rarity' || parsed.by === 'name'
        ? parsed.by
        : DEFAULT_RIG_SORT.by;
    const dir: LureSortDir =
      parsed.dir === 'asc' || parsed.dir === 'desc' ? parsed.dir : DEFAULT_RIG_SORT.dir;
    return { by, dir };
  } catch {
    return DEFAULT_RIG_SORT;
  }
}

export function saveRigSortState(state: RigSortState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RIG_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function toggleRigSort(current: RigSortState, by: RigSortBy): RigSortState {
  if (current.by === by) {
    return { by, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  }
  return { by, dir: by === 'rarity' ? 'desc' : 'asc' };
}

export function compareRigInstances(
  a: { spec: RigSpec; weightG?: number; rarity?: ItemRarity; id: string },
  b: { spec: RigSpec; weightG?: number; rarity?: ItemRarity; id: string },
  state: RigSortState
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () =>
    a.spec.name.localeCompare(b.spec.name, undefined, { numeric: true, sensitivity: 'base' });
  const wA = a.weightG && a.weightG > 0 ? a.weightG : Infinity;
  const wB = b.weightG && b.weightG > 0 ? b.weightG : Infinity;
  const rarA = RARITY_RANK[a.rarity ?? 'basic'] ?? 0;
  const rarB = RARITY_RANK[b.rarity ?? 'basic'] ?? 0;

  if (state.by === 'weight') {
    if (wA !== wB) return (wA < wB ? -1 : 1) * dirMul;
    return rarB - rarA || cmpName() || a.id.localeCompare(b.id);
  }
  if (state.by === 'rarity') {
    if (rarA !== rarB) return (rarA - rarB) * dirMul;
    if (wA !== wB) return wA < wB ? -1 : 1;
    return cmpName() || a.id.localeCompare(b.id);
  }
  const n = cmpName();
  if (n !== 0) return n * dirMul;
  if (wA !== wB) return wA < wB ? -1 : 1;
  return rarB - rarA || a.id.localeCompare(b.id);
}
