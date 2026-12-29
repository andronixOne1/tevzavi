import type {
  BraidSpec,
  LeaderSpec,
  LureSpec,
  ReelSpec,
  RigSpec,
  RodSpec,
  WeightSpec,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  GEAR_SETS,
  RARITY_META,
  findUpgradeOption,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getTerminalStatDef,
  type GearSetId,
  type ItemRarity,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
} from '../data/rpgItems';
import type { OwnedLureStack } from '../engine/economy';
import {
  formatLeaderBonuses,
  formatRigBonuses,
  translateLeaderCategory,
  translateLeaderDesc,
  translatePowerClass,
  translateRarity,
  translateRigDesc,
  translateRodAction,
  type AppLang,
} from '../i18n/translations';
import {
  formatUpgradePartBonus,
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedSetBonus,
  getLocalizedTerminalStat,
} from '../i18n/bonusTranslations';

export interface SearchMetaResult {
  text: string;
  matchedSetLabel?: string;
}

export function normalizeSearchTokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  return tokens.every((tok) => haystack.includes(tok));
}

export function textMatchesAnyToken(text: string, tokens: string[]): boolean {
  if (tokens.length === 0 || !text) return false;
  const low = text.toLowerCase();
  return tokens.some((tok) => low.includes(tok));
}

function collectSetSearchMeta(
  setId: GearSetId | undefined,
  lang: AppLang,
  tokens: string[]
): { text: string; matchedSetLabel?: string } {
  if (!setId) return { text: '' };
  const def = GEAR_SETS[setId];
  if (!def) return { text: '' };

  const parts: string[] = [
    'set',
    def.name,
    def.shortName,
    translateRarity('set', lang),
    def.bonusLabels.two,
    def.bonusLabels.three,
    def.bonusLabels.four,
  ];
  let matchedSetLabel: string | undefined;
  const tiers: Array<'two' | 'three' | 'four'> = ['two', 'three', 'four'];
  for (const tier of tiers) {
    const locBonus = getLocalizedSetBonus(setId, tier, lang);
    const enBonus = def.bonusLabels[tier];
    parts.push(locBonus);
    if (
      !matchedSetLabel &&
      (textMatchesAnyToken(locBonus, tokens) || textMatchesAnyToken(enBonus, tokens))
    ) {
      matchedSetLabel = `${def.shortName}: ${locBonus}`;
    }
  }
  return {
    text: parts.join(' '),
    matchedSetLabel,
  };
}

function collectGearUpgradesText(
  kind: 'rod' | 'reel',
  inst: OwnedGearInstance | undefined,
  lang: AppLang
): string {
  if (!inst?.upgrades) return '';
  const parts: string[] = [];
  for (const [slotId, optId] of Object.entries(inst.upgrades)) {
    const opt = findUpgradeOption(kind, slotId, optId);
    if (!opt) continue;
    parts.push(opt.label, opt.bonusLabel, formatUpgradePartBonus(opt.bonus, lang));
  }
  return parts.join(' ');
}

function collectGearStatsText(inst: OwnedGearInstance | undefined, lang: AppLang): string {
  if (!inst?.stats?.length) return '';
  const parts: string[] = [];
  for (const st of inst.stats) {
    const def = getGearStatDef(st.id);
    const loc = getLocalizedGearStat(st.id, lang);
    parts.push(
      formatStatLabel(st, lang),
      formatStatLabel(st, 'en'),
      loc.label,
      loc.short,
      loc.desc,
      def?.label ?? '',
      def?.shortLabel ?? '',
      def?.description ?? '',
      st.id.replace(/_/g, ' ')
    );
  }
  return parts.join(' ');
}

export function buildRodSearchMeta(
  spec: RodSpec,
  inst: OwnedGearInstance | undefined,
  lang: AppLang,
  tokens: string[]
): SearchMetaResult {
  const rar: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
  const setMeta = collectSetSearchMeta(inst?.setId, lang, tokens);
  const parts = [
    spec.brand,
    spec.name,
    spec.variantLabel ?? '',
    spec.powerLabel,
    translatePowerClass(spec.powerLabel, lang),
    spec.action,
    translateRodAction(spec.action, lang),
    ROD_ACTION_SHORT[spec.action],
    `${spec.minTestG}-${spec.maxTestG}g`,
    `${spec.minTestG}g`,
    `${spec.maxTestG}g`,
    `${spec.lengthM}m`,
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'rod удочка анკესი ანკესი',
    setMeta.text,
    collectGearStatsText(inst, lang),
    collectGearUpgradesText('rod', inst, lang),
  ];
  return {
    text: parts.join(' ').toLowerCase(),
    matchedSetLabel: setMeta.matchedSetLabel,
  };
}

export function buildReelSearchMeta(
  spec: ReelSpec,
  inst: OwnedGearInstance | undefined,
  lang: AppLang,
  tokens: string[]
): SearchMetaResult {
  const rar: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
  const setMeta = collectSetSearchMeta(inst?.setId, lang, tokens);
  const parts = [
    spec.brand,
    spec.name,
    String(spec.size),
    `${spec.maxDragKg}kg`,
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'reel катушка კოჭა',
    setMeta.text,
    collectGearStatsText(inst, lang),
    collectGearUpgradesText('reel', inst, lang),
  ];
  return {
    text: parts.join(' ').toLowerCase(),
    matchedSetLabel: setMeta.matchedSetLabel,
  };
}

export function buildBraidSearchMeta(
  spec: BraidSpec,
  inst: OwnedBraidInstance | undefined,
  lang: AppLang,
  tokens: string[]
): SearchMetaResult {
  const rar: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
  const setMeta = collectSetSearchMeta(inst?.setId, lang, tokens);
  const statParts: string[] = [];
  for (const bs of inst?.stats ?? []) {
    const def = getBraidStatDef(bs.id);
    const loc = getLocalizedBraidStat(bs.id, lang);
    statParts.push(
      formatBraidStatLabel(bs, lang),
      formatBraidStatLabel(bs, 'en'),
      loc.label,
      loc.short,
      loc.desc,
      def?.label ?? '',
      bs.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.brand,
    spec.series,
    spec.label,
    `#${spec.pe}`,
    `pe ${spec.pe}`,
    `pe${spec.pe}`,
    `${spec.breakKg}kg`,
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'braid line шнур ძუა წნული',
    setMeta.text,
    statParts.join(' '),
  ];
  return {
    text: parts.join(' ').toLowerCase(),
    matchedSetLabel: setMeta.matchedSetLabel,
  };
}

export function buildLeaderSearchMeta(
  spec: LeaderSpec,
  inst: OwnedTerminalInstance | undefined,
  lang: AppLang,
  t: (k: string, p?: Record<string, string | number>) => string
): SearchMetaResult {
  const rar: ItemRarity = inst?.rarity ?? 'basic';
  const innate = formatLeaderBonuses(spec, t);
  const statParts: string[] = [];
  for (const ts of inst?.stats ?? []) {
    const def = getTerminalStatDef(ts.id);
    const loc = getLocalizedTerminalStat(ts.id, lang);
    statParts.push(
      formatTerminalStatLabel(ts, lang),
      formatTerminalStatLabel(ts, 'en'),
      loc.label,
      loc.short,
      loc.desc,
      def?.label ?? '',
      ts.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.name,
    spec.category.replace(/_/g, ' '),
    translateLeaderCategory(spec.category, lang),
    `${spec.breakKg}kg`,
    spec.description,
    translateLeaderDesc(spec.id, spec.description, lang),
    spec.pikeBiteOffChance === 0 ? 'pike proof bite proof' : '',
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'leader поводок სადავე ლიდერი',
    innate.join(' '),
    statParts.join(' '),
  ];
  return { text: parts.join(' ').toLowerCase() };
}

export function buildLureSearchMeta(
  spec: LureSpec,
  stack: OwnedLureStack,
  lang: AppLang,
  tokens: string[]
): SearchMetaResult {
  const rar: ItemRarity = stack.setId ? 'set' : stack.rarity ?? 'basic';
  const col = getLureColorById(stack.colorId, spec.category);
  const setMeta = collectSetSearchMeta(stack.setId, lang, tokens);
  const statParts: string[] = [];
  for (const ls of stack.stats ?? []) {
    const def = getLureStatDef(ls.id);
    const loc = getLocalizedLureStat(ls.id, lang);
    statParts.push(
      formatLureStatLabel(ls, lang),
      formatLureStatLabel(ls, 'en'),
      loc.label,
      loc.short,
      loc.desc,
      def?.label ?? '',
      def?.shortLabel ?? '',
      def?.description ?? '',
      ls.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.brand,
    spec.name,
    spec.modelGroup,
    spec.category,
    spec.buoyancy.replace(/_/g, ' '),
    `${spec.weightG}g`,
    `${spec.lengthMm}mm`,
    col.name,
    col.shortName,
    spec.description,
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'lure bait приманка სატყუარა',
    setMeta.text,
    statParts.join(' '),
  ];
  return {
    text: parts.join(' ').toLowerCase(),
    matchedSetLabel: setMeta.matchedSetLabel,
  };
}

export function buildRigSearchMeta(
  spec: RigSpec,
  inst: OwnedTerminalInstance | undefined,
  lang: AppLang,
  t: (k: string, p?: Record<string, string | number>) => string
): SearchMetaResult {
  const rar: ItemRarity = inst?.rarity ?? 'basic';
  const innate = formatRigBonuses(spec, t);
  const statParts: string[] = [];
  for (const ts of inst?.stats ?? []) {
    const def = getTerminalStatDef(ts.id);
    const loc = getLocalizedTerminalStat(ts.id, lang);
    statParts.push(
      formatTerminalStatLabel(ts, lang),
      formatTerminalStatLabel(ts, 'en'),
      loc.label,
      loc.short,
      loc.desc,
      def?.label ?? '',
      ts.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.name,
    inst?.weightG && inst.weightG > 0 ? `${inst.weightG}g` : '',
    spec.description,
    translateRigDesc(spec.id, spec.description, lang),
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'rig оснастка მონტაჟი',
    innate.join(' '),
    statParts.join(' '),
  ];
  return { text: parts.join(' ').toLowerCase() };
}

export function buildWeightSearchText(spec: WeightSpec): string {
  return `${spec.label} ${spec.grams}g sinker weight груз грузило ტყვია`.toLowerCase();
}
