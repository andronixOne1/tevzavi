import type {
  BraidSpec,
  LeaderSpec,
  LureSpec,
  ReelSpec,
  RigSpec,
  RodSpec,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  getGearSetDef,
  resolveGearSetId,
  RARITY_META,
  findUpgradeOption,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getAnyMythicPerkId,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getTerminalStatDef,
  type GearSetId,
  type ItemRarity,
  type MythicBraidPerkId,
  type MythicGearPerkId,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
  type RolledBraidStat,
  type RolledLureStat,
  type RolledStat,
  type RolledTerminalStat,
} from '../data/rpgItems';
import type { OwnedLureStack } from '../engine/economy';
import {
  formatLeaderBonuses,
  formatRigBonuses,
  translateLeaderCategory,
  translatePowerClass,
  translateRarity,
  translateRodAction,
  type AppLang,
} from '../i18n/translations';
import {
  formatUpgradePartBonus,
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedMythicPerk,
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
  const def = getGearSetDef(setId);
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
  const parts: string[] = [];
  const mythicId = inst ? getAnyMythicPerkId(inst) : null;
  if (mythicId) {
    const loc = getLocalizedMythicPerk(mythicId, lang);
    const enLoc = getLocalizedMythicPerk(mythicId, 'en');
    parts.push('mythic', loc.label, loc.desc, enLoc.label, enLoc.desc, mythicId.replace(/_/g, ' '));
  }
  if (inst?.stats?.length) {
    for (const st of inst.stats) {
      const def = getGearStatDef(st.id);
      const loc = getLocalizedGearStat(st.id, lang);
      parts.push(
        formatStatLabel(st, lang),
        formatStatLabel(st, 'en'),
        loc.label,
        loc.short,
        def?.label ?? '',
        def?.shortLabel ?? '',
        st.id.replace(/_/g, ' ')
      );
    }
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
  const mythicId = inst ? getAnyMythicPerkId(inst) : null;
  if (mythicId) {
    const loc = getLocalizedMythicPerk(mythicId, lang);
    const enLoc = getLocalizedMythicPerk(mythicId, 'en');
    statParts.push('mythic', loc.label, loc.desc, enLoc.label, enLoc.desc, mythicId.replace(/_/g, ' '));
  }
  for (const bs of inst?.stats ?? []) {
    const def = getBraidStatDef(bs.id);
    const loc = getLocalizedBraidStat(bs.id, lang);
    statParts.push(
      formatBraidStatLabel(bs, lang),
      formatBraidStatLabel(bs, 'en'),
      loc.label,
      loc.short,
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
      def?.label ?? '',
      ts.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.name,
    spec.category.replace(/_/g, ' '),
    translateLeaderCategory(spec.category, lang),
    `${spec.breakKg}kg`,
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
      def?.label ?? '',
      def?.shortLabel ?? '',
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
      def?.label ?? '',
      ts.id.replace(/_/g, ' ')
    );
  }
  const parts = [
    spec.name,
    inst?.weightG && inst.weightG > 0 ? `${inst.weightG}g` : '',
    rar,
    RARITY_META[rar]?.label ?? '',
    translateRarity(rar, lang),
    'rig оснастка მონტაჟი',
    innate.join(' '),
    statParts.join(' '),
  ];
  return { text: parts.join(' ').toLowerCase() };
}

export function buildMarketplaceSearchText(params: {
  kind: 'rod' | 'reel' | 'braid' | 'leader' | 'rig' | 'lure';
  itemName: string;
  subtitle: string;
  sellerName?: string;
  rarity?: ItemRarity;
  setId?: GearSetId | string;
  mythicPerkId?: MythicGearPerkId | MythicBraidPerkId;
  stats?: ReadonlyArray<
    RolledStat | RolledBraidStat | RolledLureStat | RolledTerminalStat
  >;
  upgrades?: Record<string, string>;
  lang: AppLang;
}): string {
  const { kind, itemName, subtitle, sellerName, rarity, setId, mythicPerkId, stats, upgrades, lang } = params;
  const effRarity: ItemRarity = setId ? 'set' : rarity ?? 'basic';
  const parts: string[] = [
    itemName,
    subtitle,
    sellerName ?? '',
    kind,
    effRarity,
    RARITY_META[effRarity]?.label ?? '',
    translateRarity(effRarity, lang),
    translateRarity(effRarity, 'en'),
  ];
  if (mythicPerkId) {
    const mLoc = getLocalizedMythicPerk(mythicPerkId, lang);
    const mEn = getLocalizedMythicPerk(mythicPerkId, 'en');
    parts.push('mythic', mLoc.label, mLoc.desc, mEn.label, mEn.desc, mythicPerkId.replace(/_/g, ' '));
  }
  const resolvedSetId = resolveGearSetId(setId);
  if (resolvedSetId) {
    parts.push(collectSetSearchMeta(resolvedSetId, lang, []).text);
  }
  for (const st of stats ?? []) {
    if (kind === 'rod' || kind === 'reel') {
      const gs = st as RolledStat;
      const loc = getLocalizedGearStat(gs.id, lang);
      parts.push(
        formatStatLabel(gs, lang),
        formatStatLabel(gs, 'en'),
        loc.label,
        loc.short,
        getGearStatDef(gs.id)?.label ?? '',
        gs.id.replace(/_/g, ' ')
      );
    } else if (kind === 'braid') {
      const bs = st as RolledBraidStat;
      const loc = getLocalizedBraidStat(bs.id, lang);
      parts.push(
        formatBraidStatLabel(bs, lang),
        formatBraidStatLabel(bs, 'en'),
        loc.label,
        loc.short,
        getBraidStatDef(bs.id)?.label ?? '',
        bs.id.replace(/_/g, ' ')
      );
    } else if (kind === 'lure') {
      const ls = st as RolledLureStat;
      const loc = getLocalizedLureStat(ls.id, lang);
      parts.push(
        formatLureStatLabel(ls, lang),
        formatLureStatLabel(ls, 'en'),
        loc.label,
        loc.short,
        getLureStatDef(ls.id)?.label ?? '',
        ls.id.replace(/_/g, ' ')
      );
    } else {
      const ts = st as RolledTerminalStat;
      const loc = getLocalizedTerminalStat(ts.id, lang);
      parts.push(
        formatTerminalStatLabel(ts, lang),
        formatTerminalStatLabel(ts, 'en'),
        loc.label,
        loc.short,
        getTerminalStatDef(ts.id)?.label ?? '',
        ts.id.replace(/_/g, ' ')
      );
    }
  }
  if (upgrades && (kind === 'rod' || kind === 'reel')) {
    for (const [slotId, optId] of Object.entries(upgrades)) {
      const opt = findUpgradeOption(kind, slotId, optId);
      if (!opt) continue;
      parts.push(
        opt.label,
        formatUpgradePartBonus(opt.bonus, lang),
        formatUpgradePartBonus(opt.bonus, 'en')
      );
    }
  }
  return parts.filter(Boolean).join(' ').toLowerCase();
}
