import type { BraidSpec, LureSpec } from './tackle';

export type LureSortBy = 'name' | 'size' | 'weight';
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
      parsed.by === 'name' || parsed.by === 'size' || parsed.by === 'weight'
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
  return { by, dir: 'asc' };
}

export function compareLures(
  a: LureSpec,
  b: LureSpec,
  state: LureSortState,
  tieA = '',
  tieB = ''
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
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

export type BraidSortBy = 'pe' | 'name' | 'price';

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
      parsed.by === 'pe' || parsed.by === 'name' || parsed.by === 'price'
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
  return { by, dir: 'asc' };
}

export function compareBraids(
  a: BraidSpec,
  b: BraidSpec,
  state: BraidSortState,
  tieA = '',
  tieB = ''
): number {
  const dirMul = state.dir === 'asc' ? 1 : -1;
  const cmpName = () =>
    `${a.brand} ${a.series} ${a.label}`.localeCompare(
      `${b.brand} ${b.series} ${b.label}`,
      undefined,
      { numeric: true, sensitivity: 'base' }
    );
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
