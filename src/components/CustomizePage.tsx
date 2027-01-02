import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coins,
  Disc,
  GitMerge,
  Lock,
  RefreshCw,
  Repeat2,
  Sliders,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { BRAIDS, LEADERS, LURES, REELS, RIGS, RODS } from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import type { Item3DVisualSpec } from '../scene/itemModelBuilder';
import { ItemThumbnail } from './ItemThumbnail';
import { Workshop3DPreview } from './Workshop3DPreview';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity, translateRodAction } from '../i18n/translations';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  formatUpgradePartBonus,
  getLocalizedGearStat,
  getLocalizedMythicPerk,
  getLocalizedTerminalStat,
  getLocalizedUpgradeSlot,
} from '../i18n/bonusTranslations';
import {
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getAnyMythicPerkId,
  getBonusHighlightTier,
  getDuplicateFuseCostFc,
  getEffectiveGearRarity,
  getGearSetDef,
  getGearStatDef,
  getMythicStatId,
  getStatRerollCostFc,
  getTemperStatStep,
  getUpgradeCostFc,
  getUpgradeCount,
  getUpgradeSlotsForKind,
  MASTERWORK_STAT_BONUS_PCT,
  MAX_ITEM_UPGRADES,
  RARITY_META,
  resolveGearSetId,
  UPGRADE_RARITY_PROMOTE_CHANCE,
  type BonusHighlightTier,
  type GearSetId,
  type ItemRarity,
  type OwnedGearInstance,
  type RolledStat,
} from '../data/rpgItems';
import {
  getBlackMarketItemMaxSelect,
  getBlackMarketOdds,
  getEffectiveMaxTemperLevel,
  getGearFuseGroupKey,
  isItemLocked,
  isItemNew,
  type BlackMarketCategory,
  type BlackMarketResultItem,
  type NewItemKind,
  type PlayerProfile,
} from '../engine/economy';
import {
  playEquipSfx,
  playErrorSfx,
  playWorkshopInstallSfx,
  playWorkshopPromoteSfx,
} from '../engine/soundEffects';
import {
  compareReels,
  compareRods,
  loadReelSortState,
  loadRodSortState,
  saveReelSortState,
  saveRodSortState,
  type ReelSortState,
  type RodSortState,
} from '../data/lureSort';
import { ReelSortBar, RodSortBar } from './LureSortBar';

type WorkshopTab = 'rod' | 'reel' | 'black_market';

interface BlackMarketEntry {
  key: string;
  baseId: string;
  name: string;
  subtitle: string;
  rarity: ItemRarity;
  setId?: GearSetId;
  qty: number;
  maxSelect: number;
  isEquipped: boolean;
  isLocked: boolean;
  isMythic: boolean;
  isNew: boolean;
  statChips: Array<{ label: string; tier: BonusHighlightTier }>;
  visual: Item3DVisualSpec;
  accentColor: string;
}

const BM_CATEGORIES: { id: BlackMarketCategory; labelKey: string }[] = [
  { id: 'line', labelKey: 'ws.bmCatLine' },
  { id: 'rig', labelKey: 'ws.bmCatRig' },
  { id: 'wire', labelKey: 'ws.bmCatWire' },
  { id: 'fluoro', labelKey: 'ws.bmCatFluoro' },
  { id: 'spoon', labelKey: 'ws.bmCatSpoon' },
  { id: 'hardbait', labelKey: 'ws.bmCatHardbait' },
  { id: 'softbait', labelKey: 'ws.bmCatSoftbait' },
];

const BM_RARITY_SORT_RANK: Record<ItemRarity, number> = {
  basic: 0,
  uncommon: 1,
  rare: 2,
  set: 3,
  unique: 4,
  mythic: 5,
};

interface CustomizePageProps {
  profile: PlayerProfile;
  initialKind?: WorkshopTab;
  equippedRodInstanceId?: string;
  equippedReelInstanceId?: string;
  equippedBraidInstanceId?: string;
  equippedLeaderInstanceId?: string;
  equippedRigInstanceId?: string;
  equippedLureStackKey?: string;
  onUpgrade: (
    kind: 'rod' | 'reel',
    instanceId: string,
    slotId: string,
    optionId: string
  ) => {
    ok: boolean;
    promoted?: boolean;
    newRarity?: ItemRarity;
    newStat?: RolledStat;
    error?: string;
  };
  onRerollStat: (
    kind: 'rod' | 'reel',
    instanceId: string,
    statIndex: number
  ) => {
    ok: boolean;
    newStat?: RolledStat;
    costFc?: number;
    error?: string;
  };
  onFuseDuplicate: (
    kind: 'rod' | 'reel',
    targetInstanceId: string,
    donorInstanceId: string
  ) => {
    ok: boolean;
    newTemperLevel?: number;
    refundFc?: number;
    costFc?: number;
    error?: string;
  };
  onBlackMarketExchange?: (
    category: BlackMarketCategory,
    itemKeys: string[]
  ) => {
    ok: boolean;
    result?: BlackMarketResultItem;
    error?: string;
  };
  onEquipBlackMarketResult?: (result: BlackMarketResultItem) => void;
  onEquipInstance: (kind: 'rod' | 'reel', instanceId: string) => void;
  onMarkItemSeen?: (kind: NewItemKind, idOrKey: string) => void;
  onBack: () => void;
}

export function CustomizePage({
  profile,
  initialKind = 'rod',
  equippedRodInstanceId,
  equippedReelInstanceId,
  equippedBraidInstanceId,
  equippedLeaderInstanceId,
  equippedRigInstanceId,
  equippedLureStackKey,
  onUpgrade,
  onRerollStat,
  onFuseDuplicate,
  onBlackMarketExchange,
  onEquipBlackMarketResult,
  onEquipInstance,
  onMarkItemSeen,
  onBack,
}: CustomizePageProps) {
  const { lang, t } = useI18n();
  const [kind, setKind] = useState<WorkshopTab>(initialKind);
  const [bmCategory, setBmCategory] = useState<BlackMarketCategory>('softbait');
  const [bmSelectedKeys, setBmSelectedKeys] = useState<string[]>([]);
  const [bmSort, setBmSort] = useState<'clutter' | 'best' | 'name'>('clutter');
  const [bmResult, setBmResult] = useState<BlackMarketResultItem | null>(null);
  const [bmFeedback, setBmFeedback] = useState<{ text: string; tone: 'ok' | 'promote' | 'err' } | null>(null);
  const gearKind: 'rod' | 'reel' = kind === 'reel' ? 'reel' : 'rod';
  const [rodSort, setRodSort] = useState<RodSortState>(() => loadRodSortState());
  const handleRodSortChange = (next: RodSortState) => {
    setRodSort(next);
    saveRodSortState(next);
  };
  const [reelSort, setReelSort] = useState<ReelSortState>(() => loadReelSortState());
  const handleReelSortChange = (next: ReelSortState) => {
    setReelSort(next);
    saveReelSortState(next);
  };
  const instances = useMemo<OwnedGearInstance[]>(() => {
    if (gearKind === 'rod') {
      return [...(profile.rodInstances ?? [])].sort((a, b) => {
        const ra = RODS.find((r) => r.id === a.baseId);
        const rb = RODS.find((r) => r.id === b.baseId);
        if (!ra || !rb) return 0;
        return compareRods(ra, rb, rodSort, a.instanceId, b.instanceId, a, b);
      });
    }
    return [...(profile.reelInstances ?? [])].sort((a, b) => {
      const ra = REELS.find((r) => r.id === a.baseId);
      const rb = REELS.find((r) => r.id === b.baseId);
      if (!ra || !rb) return 0;
      return compareReels(ra, rb, reelSort, a.instanceId, b.instanceId, a, b);
    });
  }, [gearKind, profile.rodInstances, profile.reelInstances, rodSort, reelSort]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (gearKind === 'rod' && equippedRodInstanceId) return equippedRodInstanceId;
    if (gearKind === 'reel' && equippedReelInstanceId) return equippedReelInstanceId;
    return instances[0]?.instanceId ?? '';
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() =>
    getUpgradeSlotsForKind(initialKind === 'reel' ? 'reel' : 'rod')[0].id
  );
  const [selectedStatIdx, setSelectedStatIdx] = useState<number | null>(null);
  const [selectedDonorId, setSelectedDonorId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);
  const [fusionFeedback, setFusionFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);

  const activeInst =
    instances.find((i) => i.instanceId === selectedId) ?? instances[0] ?? null;
  const slots = getUpgradeSlotsForKind(gearKind);
  const activeSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];
  const equippedId =
    gearKind === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;

  const baseRod =
    gearKind === 'rod' && activeInst ? RODS.find((r) => r.id === activeInst.baseId) : undefined;
  const baseReel =
    gearKind === 'reel' && activeInst ? REELS.find((r) => r.id === activeInst.baseId) : undefined;
  const basePriceFc = baseRod?.priceFc ?? baseReel?.priceFc ?? 200;
  const baseName = baseRod?.name ?? baseReel?.name ?? 'Gear';
  const baseSub = baseRod
    ? `${baseRod.brand} · ${baseRod.variantLabel} · ${baseRod.shopSource}`
    : baseReel
    ? `${baseReel.brand} · ${t('ws.size')} ${baseReel.size} · ${baseReel.shopSource}`
    : '';

  const curUpgrades = activeInst ? getUpgradeCount(activeInst) : 0;
  const isMasterwork = curUpgrades >= MAX_ITEM_UPGRADES;
  const nextCostFc = getUpgradeCostFc(basePriceFc, curUpgrades);
  const effRarity: ItemRarity = activeInst ? getEffectiveGearRarity(activeInst) : 'basic';
  const meta = RARITY_META[effRarity];
  const slotInstalledOptId = activeInst?.upgrades?.[activeSlot.id];
  const canUpgradeMore = curUpgrades < MAX_ITEM_UPGRADES && !slotInstalledOptId;

  const curTemper = Math.max(0, activeInst?.temperLevel ?? 0);
  const rerollCostFc = getStatRerollCostFc(effRarity);
  const fuseCostFc = getDuplicateFuseCostFc(effRarity, curTemper);

  const dupCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const inst of instances) {
      const key = getGearFuseGroupKey(gearKind, inst);
      if (!key) continue;
      if (inst.instanceId === equippedId) continue;
      if (isItemLocked(profile, gearKind, inst.instanceId)) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [equippedId, gearKind, instances, profile]);

  const eligibleDonors = useMemo(() => {
    const maxCap = getEffectiveMaxTemperLevel(profile);
    if (!activeInst || effRarity === 'basic' || curTemper >= maxCap) {
      return [];
    }
    const targetGroupKey = getGearFuseGroupKey(gearKind, activeInst);
    if (!targetGroupKey) return [];
    return instances.filter((inst) => {
      if (inst.instanceId === activeInst.instanceId) return false;
      if (inst.instanceId === equippedId) return false;
      if (isItemLocked(profile, gearKind, inst.instanceId)) return false;
      return getGearFuseGroupKey(gearKind, inst) === targetGroupKey;
    });
  }, [activeInst, curTemper, effRarity, equippedId, gearKind, instances, profile]);

  const activeDonor =
    eligibleDonors.find((d) => d.instanceId === selectedDonorId) ?? null;

  const bmEquipped = useMemo(
    () => ({
      braidInstanceId: equippedBraidInstanceId,
      leaderInstanceId: equippedLeaderInstanceId,
      rigInstanceId: equippedRigInstanceId,
      lureStackKey: equippedLureStackKey,
    }),
    [equippedBraidInstanceId, equippedLeaderInstanceId, equippedRigInstanceId, equippedLureStackKey]
  );

  const bmEntriesByCategory = useMemo<Record<BlackMarketCategory, BlackMarketEntry[]>>(() => {
    const map: Record<BlackMarketCategory, BlackMarketEntry[]> = {
      line: [],
      rig: [],
      wire: [],
      fluoro: [],
      spoon: [],
      hardbait: [],
      softbait: [],
    };

    for (const b of profile.braidInstances ?? []) {
      const spec = BRAIDS.find((x) => x.id === b.baseId);
      if (!spec) continue;
      const check = getBlackMarketItemMaxSelect(profile, 'line', b.instanceId, bmEquipped);
      const resolvedSetId = resolveGearSetId(b.setId);
      const rar: ItemRarity = resolvedSetId ? 'set' : (b.rarity ?? 'basic');
      map.line.push({
        key: b.instanceId,
        baseId: b.baseId,
        name: `${spec.brand} ${spec.label}`,
        subtitle: `PE #${spec.pe} · ${b.stats.some((s) => s.id === 'braid_infinite_spool') ? '∞ m' : `${Math.round(b.remainingLengthM)}/${b.maxLengthM}m`}`,
        rarity: rar,
        setId: resolvedSetId,
        qty: 1,
        maxSelect: check.max,
        isEquipped: b.instanceId === equippedBraidInstanceId,
        isLocked: isItemLocked(profile, 'braid', b.instanceId),
        isMythic: rar === 'mythic',
        isNew: isItemNew(profile, 'braid', b.instanceId),
        statChips: (b.stats ?? []).map((s) => ({
          label: formatBraidStatLabel(s, lang),
          tier: getBonusHighlightTier('braid', s.id),
        })),
        visual: { kind: 'braid', spec },
        accentColor: RARITY_META[rar]?.color ?? '#94a3b8',
      });
    }

    for (const rg of profile.rigInstances ?? []) {
      if (rg.qty <= 0 || rg.baseId === 'direct') continue;
      const spec = RIGS.find((x) => x.id === rg.baseId);
      if (!spec || !spec.requiresSoftbait) continue;
      const check = getBlackMarketItemMaxSelect(profile, 'rig', rg.instanceId, bmEquipped);
      const rar = rg.rarity ?? 'basic';
      map.rig.push({
        key: rg.instanceId,
        baseId: rg.baseId,
        name: spec.name,
        subtitle: `${rg.weightG ? `${rg.weightG}g · ` : ''}×${rg.qty}`,
        rarity: rar,
        qty: rg.qty,
        maxSelect: check.max,
        isEquipped: rg.instanceId === equippedRigInstanceId,
        isLocked: isItemLocked(profile, 'rig', rg.instanceId),
        isMythic: rar === 'mythic',
        isNew: isItemNew(profile, 'rig', rg.instanceId),
        statChips: (rg.stats ?? []).map((s) => ({
          label: formatTerminalStatLabel(s, lang),
          tier: getBonusHighlightTier('rig', s.id),
        })),
        visual: { kind: 'rig', spec },
        accentColor: RARITY_META[rar]?.color ?? '#94a3b8',
      });
    }

    for (const ld of profile.leaderInstances ?? []) {
      if (ld.qty <= 0 || ld.baseId === 'none') continue;
      const spec = LEADERS.find((x) => x.id === ld.baseId);
      if (!spec || spec.category === 'none') continue;
      const cat: BlackMarketCategory = spec.category === 'string_steel' ? 'wire' : 'fluoro';
      const check = getBlackMarketItemMaxSelect(profile, cat, ld.instanceId, bmEquipped);
      const rar = ld.rarity ?? 'basic';
      map[cat].push({
        key: ld.instanceId,
        baseId: ld.baseId,
        name: spec.name,
        subtitle: `${spec.diameterMm}mm · ${spec.breakKg}kg · ×${ld.qty}`,
        rarity: rar,
        qty: ld.qty,
        maxSelect: check.max,
        isEquipped: ld.instanceId === equippedLeaderInstanceId,
        isLocked: isItemLocked(profile, 'leader', ld.instanceId),
        isMythic: rar === 'mythic',
        isNew: isItemNew(profile, 'leader', ld.instanceId),
        statChips: (ld.stats ?? []).map((s) => ({
          label: formatTerminalStatLabel(s, lang),
          tier: getBonusHighlightTier('leader', s.id),
        })),
        visual: { kind: 'leader', spec },
        accentColor: RARITY_META[rar]?.color ?? '#94a3b8',
      });
    }

    for (const [key, stack] of Object.entries(profile.ownedLures ?? {})) {
      if (!stack || stack.qty <= 0) continue;
      const spec = LURES.find((x) => x.id === stack.lureId);
      if (!spec) continue;
      const cat: BlackMarketCategory = spec.category;
      const check = getBlackMarketItemMaxSelect(profile, cat, key, bmEquipped);
      const resolvedSetId = resolveGearSetId(stack.setId);
      const rar: ItemRarity = resolvedSetId ? 'set' : (stack.rarity ?? 'basic');
      const color = getLureColorById(stack.colorId);
      map[cat].push({
        key,
        baseId: spec.id,
        name: spec.name,
        subtitle: `${color.name} · ${cat === 'softbait' ? `×${stack.qty}` : stack.qty > 1 ? `×${stack.qty}` : `${spec.weightG}g`}`,
        rarity: rar,
        setId: resolvedSetId,
        qty: stack.qty,
        maxSelect: check.max,
        isEquipped: key === equippedLureStackKey,
        isLocked: isItemLocked(profile, 'lure', key),
        isMythic: rar === 'mythic',
        isNew: isItemNew(profile, 'lure', key),
        statChips: (stack.stats ?? []).map((s) => ({
          label: formatLureStatLabel(s, lang),
          tier: getBonusHighlightTier('lure', s.id),
        })),
        visual: { kind: 'lure', spec, colorId: stack.colorId },
        accentColor: color.primaryHex || (RARITY_META[rar]?.color ?? '#94a3b8'),
      });
    }

    return map;
  }, [bmEquipped, equippedBraidInstanceId, equippedLeaderInstanceId, equippedRigInstanceId, equippedLureStackKey, lang, profile]);

  const bmEligibleCounts = useMemo<Record<BlackMarketCategory, number>>(() => {
    const out: Record<BlackMarketCategory, number> = {
      line: 0, rig: 0, wire: 0, fluoro: 0, spoon: 0, hardbait: 0, softbait: 0,
    };
    for (const { id } of BM_CATEGORIES) {
      out[id] = bmEntriesByCategory[id].reduce((sum, e) => sum + e.maxSelect, 0);
    }
    return out;
  }, [bmEntriesByCategory]);

  const bmSortedEntries = useMemo(() => {
    const list = [...bmEntriesByCategory[bmCategory]];
    list.sort((a, b) => {
      if (a.maxSelect > 0 !== b.maxSelect > 0) return a.maxSelect > 0 ? -1 : 1;
      if (bmSort === 'name') return a.name.localeCompare(b.name);
      const ra = BM_RARITY_SORT_RANK[a.rarity] ?? 0;
      const rb = BM_RARITY_SORT_RANK[b.rarity] ?? 0;
      if (bmSort === 'best') {
        if (rb !== ra) return rb - ra;
        return a.name.localeCompare(b.name);
      }
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [bmCategory, bmEntriesByCategory, bmSort]);

  const bmEntryMap = useMemo(() => {
    const m = new Map<string, BlackMarketEntry>();
    for (const e of bmEntriesByCategory[bmCategory]) m.set(e.key, e);
    return m;
  }, [bmCategory, bmEntriesByCategory]);

  const bmSelectedCountMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of bmSelectedKeys) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  }, [bmSelectedKeys]);

  const bmSelectedRarities = useMemo<ItemRarity[]>(
    () => bmSelectedKeys.map((k) => bmEntryMap.get(k)?.rarity ?? 'basic'),
    [bmEntryMap, bmSelectedKeys]
  );

  const bmLockedRarity: ItemRarity | null =
    bmSelectedKeys.length > 0 ? (bmEntryMap.get(bmSelectedKeys[0])?.rarity ?? null) : null;

  const bmCountsByRarity = useMemo(() => {
    const m = new Map<ItemRarity, number>();
    for (const e of bmEntriesByCategory[bmCategory]) {
      if (e.maxSelect > 0) {
        m.set(e.rarity, (m.get(e.rarity) ?? 0) + e.maxSelect);
      }
    }
    return m;
  }, [bmCategory, bmEntriesByCategory]);

  const hasAnyFusableTriplet = useMemo(
    () => Array.from(bmCountsByRarity.values()).some((c) => c >= 3),
    [bmCountsByRarity]
  );

  const canAutoFill = bmLockedRarity !== null
    ? (bmCountsByRarity.get(bmLockedRarity) ?? 0) >= 3 && bmSelectedKeys.length < 3
    : hasAnyFusableTriplet;

  const bmActivePartialSetId = useMemo<GearSetId | undefined>(() => {
    if (bmCategory !== 'line' || bmSelectedKeys.length === 0) return undefined;
    const setIds = bmSelectedKeys.map((k) => {
      const e = bmEntryMap.get(k);
      return e?.rarity === 'set' ? e.setId : undefined;
    });
    if (setIds.some((id) => !id)) return undefined;
    const first = setIds[0]!;
    return setIds.every((id) => id === first) ? first : undefined;
  }, [bmCategory, bmEntryMap, bmSelectedKeys]);

  const bmSameSetId: GearSetId | undefined =
    bmSelectedKeys.length === 3 ? bmActivePartialSetId : undefined;

  const bmOdds = useMemo(
    () => getBlackMarketOdds(bmCategory, bmSelectedRarities, { sameSetId: bmSameSetId }),
    [bmCategory, bmSameSetId, bmSelectedRarities]
  );

  const switchKind = (next: WorkshopTab) => {
    setKind(next);
    if (next === 'rod' || next === 'reel') {
      const list = next === 'rod' ? profile.rodInstances ?? [] : profile.reelInstances ?? [];
      const pref = next === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;
      setSelectedId((pref && list.some((i) => i.instanceId === pref) ? pref : list[0]?.instanceId) ?? '');
      setSelectedSlotId(getUpgradeSlotsForKind(next)[0].id);
      setSelectedStatIdx(null);
      setSelectedDonorId(null);
      setFeedback(null);
      setFusionFeedback(null);
    } else {
      setBmFeedback(null);
    }
  };

  const handleSelectBmCategory = (cat: BlackMarketCategory) => {
    setBmCategory(cat);
    setBmSelectedKeys([]);
    setBmFeedback(null);
  };

  const handleBmAutoFill = () => {
    const eligible = bmEntriesByCategory[bmCategory].filter((e) => e.maxSelect > 0);
    if (bmLockedRarity !== null) {
      const next = [...bmSelectedKeys];
      const usedCount = new Map<string, number>();
      for (const k of next) usedCount.set(k, (usedCount.get(k) ?? 0) + 1);
      if (bmCategory === 'line' && bmLockedRarity === 'set' && bmActivePartialSetId) {
        for (const e of eligible) {
          if (next.length >= 3) break;
          if (e.rarity !== 'set' || e.setId !== bmActivePartialSetId) continue;
          const already = usedCount.get(e.key) ?? 0;
          const take = Math.min(e.maxSelect - already, 3 - next.length);
          for (let i = 0; i < take; i++) {
            next.push(e.key);
            usedCount.set(e.key, (usedCount.get(e.key) ?? 0) + 1);
          }
        }
      }
      for (const e of eligible) {
        if (next.length >= 3) break;
        if (e.rarity !== bmLockedRarity) continue;
        const already = usedCount.get(e.key) ?? 0;
        const take = Math.min(e.maxSelect - already, 3 - next.length);
        for (let i = 0; i < take; i++) {
          next.push(e.key);
          usedCount.set(e.key, (usedCount.get(e.key) ?? 0) + 1);
        }
      }
      setBmSelectedKeys(next);
      setBmFeedback(null);
      return;
    }
    const order: ItemRarity[] = ['basic', 'uncommon', 'rare', 'unique', 'set'];
    for (const r of order) {
      if ((bmCountsByRarity.get(r) ?? 0) < 3) continue;
      if (bmCategory === 'line' && r === 'set') {
        const bySet = new Map<GearSetId, BlackMarketEntry[]>();
        for (const e of eligible) {
          if (e.rarity !== 'set' || !e.setId) continue;
          const arr = bySet.get(e.setId) ?? [];
          arr.push(e);
          bySet.set(e.setId, arr);
        }
        for (const arr of bySet.values()) {
          const cap = arr.reduce((s, e) => s + e.maxSelect, 0);
          if (cap >= 3) {
            const picks: string[] = [];
            for (const e of arr) {
              if (picks.length >= 3) break;
              const take = Math.min(e.maxSelect, 3 - picks.length);
              for (let i = 0; i < take; i++) picks.push(e.key);
            }
            if (picks.length === 3) {
              setBmSelectedKeys(picks);
              setBmFeedback(null);
              return;
            }
          }
        }
      }
      const picks: string[] = [];
      for (const e of eligible) {
        if (picks.length >= 3) break;
        if (e.rarity !== r) continue;
        const take = Math.min(e.maxSelect, 3 - picks.length);
        for (let i = 0; i < take; i++) picks.push(e.key);
      }
      if (picks.length === 3) {
        setBmSelectedKeys(picks);
        setBmFeedback(null);
        return;
      }
    }
  };

  const handleBmToggleEntry = (entry: BlackMarketEntry) => {
    if (entry.maxSelect <= 0) return;
    if (bmLockedRarity !== null && entry.rarity !== bmLockedRarity) return;
    setBmFeedback(null);
    setBmSelectedKeys((prev) => {
      const count = prev.filter((k) => k === entry.key).length;
      if (count < entry.maxSelect && prev.length < 3) {
        return [...prev, entry.key];
      }
      if (count > 0) {
        const idx = prev.lastIndexOf(entry.key);
        const next = [...prev];
        next.splice(idx, 1);
        return next;
      }
      return prev;
    });
  };

  const handleBmRemoveSlot = (slotIdx: number) => {
    setBmSelectedKeys((prev) => prev.filter((_, i) => i !== slotIdx));
    setBmFeedback(null);
  };

  const handleBmExchange = () => {
    if (bmSelectedKeys.length !== 3 || !onBlackMarketExchange) return;
    const res = onBlackMarketExchange(bmCategory, bmSelectedKeys);
    if (!res.ok || !res.result) {
      playErrorSfx();
      setBmFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    if (res.result.upgraded) {
      playWorkshopPromoteSfx();
    } else {
      playWorkshopInstallSfx();
    }
    setBmResult(res.result);
    setBmSelectedKeys([]);
    setBmFeedback(null);
  };

  const bmResultVisual = useMemo<Item3DVisualSpec | null>(() => {
    if (!bmResult) return null;
    if (bmResult.kind === 'braid') {
      const spec = BRAIDS.find((b) => b.id === bmResult.baseId);
      return spec ? { kind: 'braid', spec } : null;
    }
    if (bmResult.kind === 'rig') {
      const spec = RIGS.find((r) => r.id === bmResult.baseId);
      return spec ? { kind: 'rig', spec } : null;
    }
    if (bmResult.kind === 'leader') {
      const spec = LEADERS.find((l) => l.id === bmResult.baseId);
      return spec ? { kind: 'leader', spec } : null;
    }
    const spec = LURES.find((l) => l.id === bmResult.baseId);
    return spec ? { kind: 'lure', spec, colorId: bmResult.lureColorId } : null;
  }, [bmResult]);

  const bmResultStatChips = useMemo<Array<{ label: string; tier: BonusHighlightTier }>>(() => {
    if (!bmResult) return [];
    if (bmResult.kind === 'braid' && bmResult.braidInstance) {
      return bmResult.braidInstance.stats.map((s) => ({
        label: formatBraidStatLabel(s, lang),
        tier: getBonusHighlightTier('braid', s.id),
      }));
    }
    if (bmResult.kind === 'rig' && bmResult.rigInstance) {
      return bmResult.rigInstance.stats.map((s) => ({
        label: formatTerminalStatLabel(s, lang),
        tier: getBonusHighlightTier('rig', s.id),
      }));
    }
    if (bmResult.kind === 'leader' && bmResult.leaderInstance) {
      return bmResult.leaderInstance.stats.map((s) => ({
        label: formatTerminalStatLabel(s, lang),
        tier: getBonusHighlightTier('leader', s.id),
      }));
    }
    if (bmResult.kind === 'lure' && bmResult.lureStats) {
      return bmResult.lureStats.map((s) => ({
        label: formatLureStatLabel(s, lang),
        tier: getBonusHighlightTier('lure', s.id),
      }));
    }
    return [];
  }, [bmResult, lang]);

  const handleInstall = (optionId: string) => {
    if (!activeInst) return;
    const res = onUpgrade(gearKind, activeInst.instanceId, activeSlot.id, optionId);
    if (!res.ok) {
      playErrorSfx();
      setFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    if (res.promoted && res.newRarity && res.newStat) {
      playWorkshopPromoteSfx();
      setFeedback({
        text: t('ws.promoted', {
          rarity: translateRarity(res.newRarity, lang).toUpperCase(),
          stat: formatStatLabel(res.newStat, lang),
        }),
        tone: 'promote',
      });
    } else {
      playWorkshopInstallSfx();
      setFeedback({
        text: t('ws.installedUpgrade', {
          slot: getLocalizedUpgradeSlot(gearKind, activeSlot.id, lang).label,
          count: curUpgrades + 1,
          max: MAX_ITEM_UPGRADES,
        }),
        tone: 'ok',
      });
    }
  };

  const handleReroll = () => {
    if (!activeInst || selectedStatIdx === null) return;
    const res = onRerollStat(gearKind, activeInst.instanceId, selectedStatIdx);
    if (!res.ok) {
      playErrorSfx();
      setFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    playWorkshopInstallSfx();
    if (res.newStat) {
      setFeedback({
        text: t('ws.rerolled', { stat: formatStatLabel(res.newStat, lang) }),
        tone: 'ok',
      });
    }
  };

  const handleFuse = () => {
    if (!activeInst || !activeDonor) return;
    const res = onFuseDuplicate(gearKind, activeInst.instanceId, activeDonor.instanceId);
    if (!res.ok) {
      playErrorSfx();
      setFusionFeedback({ text: res.error ?? t('ws.upgradeFailed'), tone: 'err' });
      return;
    }
    playWorkshopPromoteSfx();
    setSelectedDonorId(null);
    setFusionFeedback({
      text: t('ws.fuseSuccess', { rank: res.newTemperLevel ?? curTemper + 1 }),
      tone: 'promote',
    });
  };

  const isEquipped =
    activeInst &&
    ((gearKind === 'rod' && activeInst.instanceId === equippedRodInstanceId) ||
      (gearKind === 'reel' && activeInst.instanceId === equippedReelInstanceId));

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button type="button" className="rpg-back-btn" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} /> {t('common.back')}
        </button>
        <div className="rpg-header-title">
          <h2>{t('ws.title')}</h2>
          <span>{t('ws.sub')}</span>
        </div>
        <div className="rpg-header-currencies">
          <span className="coin-pill">
            <Coins size={12} strokeWidth={1.8} /> {profile.coins.toLocaleString()} FC
          </span>
        </div>
      </div>

      <div className="rpg-tab-row rpg-tab-row-3">
        <button
          type="button"
          className={`rpg-tab-btn ${kind === 'rod' ? 'active' : ''}`}
          onClick={() => switchKind('rod')}
        >
          <Sliders size={14} strokeWidth={1.7} />
          <span className="rpg-tab-label">{t('setup.rods')} ({profile.rodInstances?.length ?? 0})</span>
        </button>
        <button
          type="button"
          className={`rpg-tab-btn ${kind === 'reel' ? 'active' : ''}`}
          onClick={() => switchKind('reel')}
        >
          <Disc size={14} strokeWidth={1.7} />
          <span className="rpg-tab-label">{t('setup.reels')} ({profile.reelInstances?.length ?? 0})</span>
        </button>
        <button
          type="button"
          className={`rpg-tab-btn bm-tab-btn ${kind === 'black_market' ? 'active' : ''}`}
          onClick={() => switchKind('black_market')}
        >
          <Repeat2 size={14} strokeWidth={1.8} />
          <span className="rpg-tab-label">{t('ws.bmTab')}</span>
        </button>
      </div>

      <div className="rpg-page-scroll">
        {kind === 'black_market' ? (
          <div className="bm-panel">
            <div className="bm-banner">
              <div className="bm-banner-icon" aria-hidden="true">
                <Repeat2 size={18} strokeWidth={2} />
              </div>
              <div className="bm-banner-copy">
                <h3>{t('ws.bmTitle')}</h3>
                <p>{t('ws.bmSub')}</p>
              </div>
            </div>

            <div className="bm-cat-grid" role="tablist">
              {BM_CATEGORIES.map((cat) => {
                const active = bmCategory === cat.id;
                const count = bmEligibleCounts[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`bm-cat-pill ${active ? 'active' : ''}`}
                    onClick={() => handleSelectBmCategory(cat.id)}
                  >
                    <span className="bm-cat-label">{t(cat.labelKey)}</span>
                    <span className="bm-cat-count">{count}</span>
                  </button>
                );
              })}
            </div>

            {bmResult && bmResultVisual && (
              <div
                className={`bm-result-card rarity-${bmResult.rarity}`}
                style={
                  bmResult.rarity === 'set'
                    ? undefined
                    : {
                        borderColor: RARITY_META[bmResult.rarity].borderColor,
                        boxShadow: RARITY_META[bmResult.rarity].glow,
                      }
                }
              >
                <div className="bm-result-head">
                  <span className="bm-result-title">
                    <Sparkles size={13} /> {t('ws.bmResultTitle')}
                  </span>
                  {bmResult.upgraded && (
                    <span className="bm-upgraded-pill">{t('ws.bmUpgraded')}</span>
                  )}
                  <button
                    type="button"
                    className="bm-result-close"
                    aria-label={t('common.close')}
                    onClick={() => setBmResult(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="bm-result-body">
                  <ItemThumbnail
                    item={bmResultVisual}
                    accentColor={RARITY_META[bmResult.rarity].color}
                    size="md"
                  />
                  <div className="bm-result-info">
                    <div className="bm-result-badges">
                      <span
                        className={`rarity-pill rarity-${bmResult.rarity}`}
                        style={
                          bmResult.rarity === 'set'
                            ? undefined
                            : {
                                color: RARITY_META[bmResult.rarity].color,
                                borderColor: RARITY_META[bmResult.rarity].borderColor,
                                background: RARITY_META[bmResult.rarity].bgTint,
                              }
                        }
                      >
                        {translateRarity(bmResult.rarity, lang)}
                      </span>
                      {bmResult.setId && getGearSetDef(bmResult.setId) && (
                        <span className="set-name-pill iridescent">
                          {getGearSetDef(bmResult.setId)!.shortName}
                        </span>
                      )}
                    </div>
                    <div className="bm-result-name">{bmResult.name}</div>
                    <div className="bm-result-sub">{bmResult.subtitle}</div>
                    {bmResultStatChips.length > 0 && (
                      <div className="bm-result-stats">
                        {bmResultStatChips.map((chip, idx) => (
                          <span
                            key={idx}
                            className={`bm-stat-chip ${chip.tier === 'mythic' ? 'mythic-stat' : chip.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                          >
                            {chip.tier && <Sparkles size={9} strokeWidth={2} />}
                            {chip.label}
                          </span>
                        ))}
                      </div>
                    )}
                    {bmResult.rarity === 'mythic' &&
                      (() => {
                        const mythicPerk = getMythicStatId(
                          bmResult.leaderInstance?.stats ?? bmResult.rigInstance?.stats
                        );
                        return mythicPerk ? (
                          <p className="bm-mythic-desc">
                            {getLocalizedTerminalStat(mythicPerk, lang).desc}
                          </p>
                        ) : null;
                      })()}
                  </div>
                </div>
                {onEquipBlackMarketResult && (
                  <button
                    type="button"
                    className="bm-equip-result-btn"
                    onClick={() => {
                      playEquipSfx();
                      onEquipBlackMarketResult(bmResult);
                    }}
                  >
                    {t('lb.equipNow')}
                  </button>
                )}
              </div>
            )}

            <div className="bm-altar">
              <div className="bm-slots-row">
                <div className="bm-offer-slots">
                  {[0, 1, 2].map((idx) => {
                    const key = bmSelectedKeys[idx];
                    const entry = key ? bmEntryMap.get(key) : undefined;
                    if (!entry) {
                      return (
                        <div key={idx} className="bm-slot empty">
                          <span className="bm-slot-plus">+</span>
                          <span className="bm-slot-empty-lbl">{t('ws.bmSlotEmpty')}</span>
                        </div>
                      );
                    }
                    const rm = RARITY_META[entry.rarity];
                    return (
                      <button
                        key={`${key}-${idx}`}
                        type="button"
                        className={`bm-slot filled rarity-${entry.rarity}`}
                        style={entry.rarity === 'set' ? undefined : { borderColor: rm.borderColor }}
                        onClick={() => handleBmRemoveSlot(idx)}
                        title={entry.name}
                      >
                        <span className="bm-slot-remove" aria-hidden="true">
                          <X size={10} strokeWidth={2.5} />
                        </span>
                        <ItemThumbnail item={entry.visual} accentColor={entry.accentColor} size="sm" />
                        <span className="bm-slot-name">{entry.name}</span>
                      </button>
                    );
                  })}
                </div>
                <ArrowRight size={16} className="bm-arrow" aria-hidden="true" />
                <div className={`bm-slot-output ${bmSelectedKeys.length === 3 ? 'ready' : ''}`}>
                  <Sparkles size={18} />
                  <span>{t('ws.bmMystery')}</span>
                </div>
              </div>

              <div className="bm-odds-strip">
                <span className="bm-odds-label">{t('ws.bmOddsLabel')}:</span>
                <div className="bm-odds-pills">
                  {(['basic', 'uncommon', 'rare', 'unique', 'set', 'mythic'] as ItemRarity[])
                    .filter((r) => bmOdds[r] > 0)
                    .map((r) => {
                      const pct = bmOdds[r] * 100;
                      const pctLabel =
                        pct < 1
                          ? `${pct.toFixed(2).replace(/\.?0+$/, '')}%`
                          : Math.abs(pct - Math.round(pct)) < 0.005
                          ? `${Math.round(pct)}%`
                          : `${pct.toFixed(2).replace(/\.?0+$/, '')}%`;
                      return (
                        <span
                          key={r}
                          className={`bm-odds-pill rarity-${r}`}
                          style={
                            r === 'set'
                              ? undefined
                              : {
                                  color: RARITY_META[r].color,
                                  borderColor: RARITY_META[r].borderColor,
                                }
                          }
                        >
                          {translateRarity(r, lang)} {pctLabel}
                        </span>
                      );
                    })}
                  {bmSameSetId && getGearSetDef(bmSameSetId) && (
                    <span className="bm-reforge-pill set-name-pill iridescent">
                      {t('ws.bmSameSetReforgeBadge', {
                        set: getGearSetDef(bmSameSetId)!.shortName,
                      })}
                    </span>
                  )}
                </div>
              </div>
              <p className={`bm-bonus-note ${bmSameSetId ? 'reforge' : ''}`}>
                {bmSameSetId ? t('ws.bmSameSetBonusNote') : t('ws.bmRandomBonusNote')}
              </p>

              {bmFeedback && (
                <div className={`rpg-feedback ${bmFeedback.tone}`}>{bmFeedback.text}</div>
              )}

              <div className="bm-actions">
                <button
                  type="button"
                  className="bm-sec-btn"
                  disabled={!canAutoFill}
                  onClick={handleBmAutoFill}
                >
                  {t('ws.bmAutoFill')}
                </button>
                {bmSelectedKeys.length > 0 && (
                  <button
                    type="button"
                    className="bm-sec-btn"
                    onClick={() => {
                      setBmSelectedKeys([]);
                      setBmFeedback(null);
                    }}
                  >
                    {t('ws.bmClear')}
                  </button>
                )}
                <button
                  type="button"
                  className="bm-exchange-btn"
                  disabled={bmSelectedKeys.length !== 3}
                  onClick={handleBmExchange}
                >
                  <Repeat2 size={14} strokeWidth={2.2} />
                  {bmSelectedKeys.length === 3
                    ? t('ws.bmExchangeBtn', { count: 3 })
                    : t('ws.bmNeedThree')}
                </button>
              </div>
            </div>

            <div className="bm-inv-head">
              <span className={`bm-inv-hint ${bmLockedRarity !== null && bmSelectedKeys.length < 3 ? 'locked' : ''}`}>
                {bmCategory === 'line' &&
                bmActivePartialSetId &&
                bmSelectedKeys.length < 3 &&
                getGearSetDef(bmActivePartialSetId)
                  ? t('ws.bmSameSetHint', {
                      remaining: 3 - bmSelectedKeys.length,
                      set: getGearSetDef(bmActivePartialSetId)!.shortName,
                    })
                  : bmLockedRarity !== null && bmSelectedKeys.length < 3
                  ? t('ws.bmSameQualityHint', {
                      remaining: 3 - bmSelectedKeys.length,
                      rarity: translateRarity(bmLockedRarity, lang),
                    })
                  : !hasAnyFusableTriplet
                  ? t('ws.bmNoEligible')
                  : t('ws.bmSelectHint')}
              </span>
              <div className="bm-sort-row">
                {(
                  [
                    ['clutter', 'ws.bmSortClutter'],
                    ['best', 'ws.bmSortBest'],
                    ['name', 'ws.bmSortName'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    className={`bm-sort-pill ${bmSort === id ? 'active' : ''}`}
                    onClick={() => setBmSort(id)}
                  >
                    {t(lbl)}
                  </button>
                ))}
              </div>
            </div>

            {bmSortedEntries.length === 0 ? (
              <div className="rpg-empty-card">
                <p>{t('ws.bmEmpty')}</p>
              </div>
            ) : (
              <div className="bm-grid">
                {bmSortedEntries.map((entry) => {
                  const selCount = bmSelectedCountMap.get(entry.key) ?? 0;
                  const rm = RARITY_META[entry.rarity];
                  const qualityMismatch =
                    entry.maxSelect > 0 &&
                    bmLockedRarity !== null &&
                    entry.rarity !== bmLockedRarity;
                  const disabled = entry.maxSelect <= 0 || qualityMismatch;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      disabled={disabled}
                      aria-pressed={selCount > 0}
                      className={`bm-item-card rarity-${entry.rarity} ${selCount > 0 ? 'selected' : ''} ${disabled ? 'protected' : ''} ${qualityMismatch ? 'quality-mismatch' : ''}`}
                      style={
                        entry.rarity === 'set'
                          ? undefined
                          : { borderColor: selCount > 0 ? '#f472b6' : rm.borderColor }
                      }
                      onClick={() => handleBmToggleEntry(entry)}
                    >
                      {entry.isNew && <span className="new-item-badge">{t('common.new')}</span>}
                      <div className="bm-item-top">
                        <span
                          className={`rarity-pill rarity-${entry.rarity}`}
                          style={
                            entry.rarity === 'set'
                              ? undefined
                              : { color: rm.color, borderColor: rm.borderColor }
                          }
                        >
                          {translateRarity(entry.rarity, lang)}
                        </span>
                        {selCount > 0 ? (
                          <span className="bm-sel-badge">×{selCount}</span>
                        ) : entry.isEquipped ? (
                          <span className="rpg-eq-tag">{t('ws.eq')}</span>
                        ) : entry.isLocked ? (
                          <span className="bm-lock-tag" title={t('ws.bmLocked')}>
                            <Lock size={10} />
                          </span>
                        ) : entry.isMythic ? (
                          <span className="bm-lock-tag" title={t('ws.bmMythicProtected')}>
                            <Sparkles size={10} />
                          </span>
                        ) : entry.maxSelect > 1 ? (
                          <span className="bm-avail-tag">×{entry.maxSelect}</span>
                        ) : null}
                      </div>
                      <div className="bm-item-main">
                        <ItemThumbnail item={entry.visual} accentColor={entry.accentColor} size="sm" />
                        <div className="bm-item-copy">
                          <div className="bm-item-name">{entry.name}</div>
                          <div className="bm-item-sub">{entry.subtitle}</div>
                          {entry.setId && getGearSetDef(entry.setId) && (
                            <span className="rpg-set-mini">{getGearSetDef(entry.setId)!.shortName}</span>
                          )}
                        </div>
                      </div>
                      {entry.statChips.length > 0 && (
                        <div className="bm-item-stats">
                          {entry.statChips.slice(0, 4).map((chip, i) => (
                            <span
                              key={i}
                              className={`bm-stat-chip ${chip.tier === 'mythic' ? 'mythic-stat' : chip.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                            >
                              {chip.tier && <Sparkles size={9} strokeWidth={2} />}
                              {chip.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : instances.length === 0 ? (
          <div className="rpg-empty-card">
            <p>{t('ws.noGear', { kind: gearKind === 'rod' ? t('ws.rodWord') : t('ws.reelWord') })}</p>
          </div>
        ) : (
          <>
            {gearKind === 'rod' ? (
              <RodSortBar value={rodSort} onChange={handleRodSortChange} compact />
            ) : (
              <ReelSortBar value={reelSort} onChange={handleReelSortChange} compact />
            )}
            {/* Horizontal instance selector (flex-shrink: 0 so it never collapses!) */}
            <div className="rpg-instance-strip">
              {instances.map((inst) => {
                const rodSpec = gearKind === 'rod' ? RODS.find((r) => r.id === inst.baseId) : undefined;
                const reelSpec = gearKind === 'reel' ? REELS.find((r) => r.id === inst.baseId) : undefined;
                const spec = rodSpec ?? reelSpec;
                if (!spec) return null;
                const cardRarity = getEffectiveGearRarity(inst);
                const rm = RARITY_META[cardRarity];
                const upCount = getUpgradeCount(inst);
                const instTemper = Math.max(0, inst.temperLevel ?? 0);
                const eq = inst.instanceId === equippedId;
                const isNew = isItemNew(profile, gearKind, inst.instanceId);
                const isSel = activeInst?.instanceId === inst.instanceId;
                const groupKey = getGearFuseGroupKey(gearKind, inst);
                const totalFreeSame = groupKey ? dupCountMap.get(groupKey) ?? 0 : 0;
                const selfCountsAsFree = !eq && !isItemLocked(profile, gearKind, inst.instanceId);
                const hasFuseDup =
                  Boolean(groupKey) &&
                  instTemper < getEffectiveMaxTemperLevel(profile) &&
                  (selfCountsAsFree ? totalFreeSame >= 2 : totalFreeSame >= 1);
                const specSub = rodSpec
                  ? `${rodSpec.minTestG}–${rodSpec.maxTestG}g`
                  : reelSpec
                  ? `${reelSpec.size}`
                  : '';

                return (
                  <button
                    key={inst.instanceId}
                    type="button"
                    className={`rpg-inst-card ${isSel ? 'selected' : ''} rarity-${cardRarity}`}
                    style={
                      cardRarity === 'set'
                        ? undefined
                        : { borderColor: isSel ? rm.color : rm.borderColor }
                    }
                    onClick={() => {
                      setSelectedId(inst.instanceId);
                      setSelectedStatIdx(null);
                      setSelectedDonorId(null);
                      setFeedback(null);
                      setFusionFeedback(null);
                      if (isNew) onMarkItemSeen?.(gearKind, inst.instanceId);
                    }}
                  >
                    {isNew && <span className="new-item-badge">{t('common.new')}</span>}
                    <div className="rpg-inst-top">
                      <span
                        className={`rarity-pill rarity-${cardRarity}`}
                        style={cardRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                      >
                        {translateRarity(cardRarity, lang)}
                      </span>
                      {eq ? (
                        <span className="rpg-eq-tag">{t('ws.eq')}</span>
                      ) : hasFuseDup ? (
                        <span className="rpg-fuse-mini-tag">{t('ws.fuseBadge')}</span>
                      ) : null}
                    </div>
                    <div className="rpg-inst-name">{spec.name}</div>
                    <div className="rpg-inst-sub">
                      <span>{specSub}</span>
                      {instTemper > 0 && (
                        <span className="rpg-temper-mini">★{instTemper}</span>
                      )}
                      {(() => {
                        const sDef = getGearSetDef(inst.setId);
                        return sDef ? (
                          <span className="rpg-set-mini">{sDef.shortName}</span>
                        ) : null;
                      })()}
                    </div>
                    <div className="rpg-inst-pips">
                      {Array.from({ length: MAX_ITEM_UPGRADES }).map((_, idx) => (
                        <span key={idx} className={`upg-pip ${idx < upCount ? 'filled' : ''}`} />
                      ))}
                      <span className="upg-count">{upCount}/5</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeInst && (
              <div
                className={`rpg-blueprint-card rarity-${effRarity}`}
                style={effRarity === 'set' ? undefined : { borderColor: meta.borderColor, boxShadow: meta.glow }}
              >
                <div className="rpg-bp-head">
                  <div className="rpg-bp-head-copy">
                    <div className="rpg-bp-title-row">
                      <span
                        className={`rarity-pill rarity-${effRarity}`}
                        style={effRarity === 'set' ? undefined : { color: meta.color, borderColor: meta.borderColor, background: meta.bgTint }}
                      >
                        {translateRarity(effRarity, lang)}
                      </span>
                      {(() => {
                        const sDef = getGearSetDef(activeInst.setId);
                        return sDef ? (
                          <span className="set-name-pill iridescent">
                            {sDef.name}
                          </span>
                        ) : null;
                      })()}
                      {curTemper > 0 && (
                        <span className="rpg-temper-pill">
                          <Star size={10} fill="currentColor" /> {curTemper}/{getEffectiveMaxTemperLevel(profile)}
                        </span>
                      )}
                      {baseRod && (
                        <span className={`rod-action-pill action-${baseRod.action}`}>
                          <span className="rod-act-code">{ROD_ACTION_SHORT[baseRod.action]}</span>
                          <span className="rod-act-name">{translateRodAction(baseRod.action, lang)}</span>
                        </span>
                      )}
                      <h3>{baseName}</h3>
                    </div>
                    <p className="rpg-bp-sub">{baseSub}</p>
                  </div>
                  {!isEquipped && (
                    <button
                      type="button"
                      className="rpg-equip-btn"
                      onClick={() => {
                        playEquipSfx();
                        onEquipInstance(gearKind, activeInst.instanceId);
                      }}
                    >
                      {t('common.equip')}
                    </button>
                  )}
                </div>

                {/* Real 3D Rod / Reel preview with 5 clickable upgrade pins overlaid */}
                <div className="rpg-svg-stage workshop-3d-stage">
                  <Workshop3DPreview
                    kind={gearKind}
                    rodSpec={baseRod}
                    reelSpec={baseReel}
                    instance={activeInst}
                    rarityColor={meta.color}
                  />
                  <div className="workshop-pin-overlay">
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      const isSel = activeSlot.id === slot.id;
                      const slotLabel = getLocalizedUpgradeSlot(gearKind, slot.id, lang).label;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          className={`workshop-pin-btn ${isSel ? 'active' : ''} ${installed ? 'installed' : ''}`}
                          style={{
                            left: `${slot.svgPos.x}%`,
                            top: `${(slot.svgPos.y / 72) * 100}%`,
                          }}
                          title={slotLabel}
                          aria-label={slotLabel}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {installed ? <Check size={9} strokeWidth={3} /> : <span className="workshop-pin-dot" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="rpg-slot-pills">
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          className={`rpg-slot-pill ${activeSlot.id === slot.id ? 'active' : ''} ${installed ? 'installed' : ''}`}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {installed ? <Check size={11} strokeWidth={2.2} /> : null}
                          {getLocalizedUpgradeSlot(gearKind, slot.id, lang).label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rolled Stats + Masterwork 5/5 + Tap-to-Reroll */}
                <div className="rpg-stats-box">
                  <div className="rpg-section-label">
                    <span>
                      {t('ws.rolledStats')} ({activeInst.stats.length}/{meta.targetStats})
                    </span>
                    {isMasterwork ? (
                      <span className="rpg-mw-badge">
                        <Sparkles size={10} /> {t('ws.masterworkActive')}
                      </span>
                    ) : effRarity === 'basic' || effRarity === 'uncommon' ? (
                      <span className="rpg-promote-hint">
                        {t('ws.promoteHint', { pct: Math.round(UPGRADE_RARITY_PROMOTE_CHANCE * 100) })}
                      </span>
                    ) : activeInst.stats.length > 0 ? (
                      <span className="rpg-promote-hint">
                        {t('ws.masterworkHint')}
                      </span>
                    ) : null}
                  </div>
                  {activeInst && getAnyMythicPerkId(activeInst) && (() => {
                    const mLoc = getLocalizedMythicPerk(getAnyMythicPerkId(activeInst)!, lang);
                    return (
                      <div className="item-info-desc mythic-desc" style={{ marginBottom: 8 }}>
                        <Sparkles size={11} aria-hidden="true" />{' '}
                        <strong>{mLoc.label}:</strong> {mLoc.desc}
                        <span className="mythic-limit-note">{t('info.oneMythicRule')}</span>
                      </div>
                    );
                  })()}
                  {activeInst.stats.length === 0 ? (
                    <span className="rpg-muted">{t('ws.noStats')}</span>
                  ) : (
                    <>
                      <div className="rpg-stat-chips">
                        {activeInst.stats.map((st, idx) => {
                          const def = getGearStatDef(st.id);
                          const isSelected = selectedStatIdx === idx;
                          const canReroll = effRarity !== 'basic';
                          const mwBoosted = isMasterwork
                            ? Math.max(st.value + 1, Math.round(st.value * (1 + MASTERWORK_STAT_BONUS_PCT / 100)))
                            : st.value;
                          return (
                            <button
                              key={`${st.id}-${idx}`}
                              type="button"
                              disabled={!canReroll}
                              aria-pressed={isSelected}
                              className={`rpg-stat-chip is-btn ${def?.tier === 'extra_rare' ? 'extra-rare' : ''} ${isSelected ? 'selected' : ''}`}
                              title={getLocalizedGearStat(st.id, lang).desc}
                              onClick={() => {
                                setSelectedStatIdx(isSelected ? null : idx);
                                setFeedback(null);
                              }}
                            >
                              {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                              <span>
                                {formatStatLabel({ id: st.id, value: mwBoosted }, lang)}
                                {isMasterwork ? ' ★' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {effRarity !== 'basic' && (
                        <div className="rpg-reroll-bar">
                          {selectedStatIdx !== null && activeInst.stats[selectedStatIdx] ? (
                            <>
                              <span className="rpg-reroll-copy">
                                {getLocalizedGearStat(activeInst.stats[selectedStatIdx].id, lang).label}
                              </span>
                              <button
                                type="button"
                                className="rpg-reroll-btn"
                                disabled={(profile.freeRerollTokens ?? 0) <= 0 && profile.coins < rerollCostFc}
                                onClick={handleReroll}
                              >
                                <RefreshCw size={12} />{' '}
                                {(profile.freeRerollTokens ?? 0) > 0
                                  ? t('ws.freeRerollToken', { n: profile.freeRerollTokens ?? 0 })
                                  : t('ws.rerollBtn', { cost: rerollCostFc.toLocaleString() })}
                              </button>
                            </>
                          ) : (
                            <span className="rpg-muted">{t('ws.rerollHint')}</span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Duplicate Fusion / Tempering (same model + same rarity) */}
                {effRarity !== 'basic' && activeInst.stats.length > 0 && (
                  <div className="rpg-fusion-box">
                    <div className="rpg-fusion-head">
                      <div className="rpg-fusion-title">
                        <GitMerge size={14} className="text-amber-400" />
                        <span>{t('ws.fuseTitle')}</span>
                      </div>
                      <span className={`rpg-temper-rank-pill ${curTemper >= getEffectiveMaxTemperLevel(profile) ? 'maxed' : ''}`}>
                        {curTemper >= getEffectiveMaxTemperLevel(profile)
                          ? t('ws.fuseMaxed')
                          : `★${curTemper}/${getEffectiveMaxTemperLevel(profile)}`}
                      </span>
                    </div>
                    <p className="rpg-fusion-sub">
                      {t('ws.fuseSub')}
                      {getEffectiveMaxTemperLevel(profile) >= 5 ? ` · ${t('ws.temperCapAmp')}` : ''}
                    </p>

                    {fusionFeedback && (
                      <div className={`rpg-feedback ${fusionFeedback.tone}`}>
                        {fusionFeedback.text}
                      </div>
                    )}

                    {curTemper < getEffectiveMaxTemperLevel(profile) && (
                      <>
                        <div className="rpg-fusion-preview">
                          {activeInst.stats.map((st, idx) => {
                            const step = getTemperStatStep(st.id, st.value);
                            const loc = getLocalizedGearStat(st.id, lang);
                            return (
                              <div key={`${st.id}-prev-${idx}`} className="rpg-fusion-prev-row">
                                <span className="rpg-fusion-prev-name">{loc.short}</span>
                                <span className="rpg-fusion-prev-val">
                                  +{st.value}% <ArrowRight size={10} />{' '}
                                  <strong>+{step.nextValue}%</strong>
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {eligibleDonors.length === 0 ? (
                          <div className="rpg-muted">{t('ws.fuseNoDupes')}</div>
                        ) : (
                          <div className="rpg-donor-section">
                            <span className="rpg-donor-label">{t('ws.fuseSelectDonor')}</span>
                            <div className="rpg-donor-list">
                              {eligibleDonors.map((donor) => {
                                const isSel = activeDonor?.instanceId === donor.instanceId;
                                const refund = Math.round((donor.investedUpgradeFc ?? 0) * 0.5);
                                const dRod =
                                  gearKind === 'rod' ? RODS.find((r) => r.id === donor.baseId) : undefined;
                                const dReel =
                                  gearKind === 'reel' ? REELS.find((r) => r.id === donor.baseId) : undefined;
                                const dSpec = dRod ?? dReel;
                                const dVariant = dRod
                                  ? `${dRod.minTestG}–${dRod.maxTestG}g`
                                  : dReel
                                  ? `${t('info.size')} ${dReel.size}`
                                  : '';
                                return (
                                  <button
                                    key={donor.instanceId}
                                    type="button"
                                    aria-pressed={isSel}
                                    className={`rpg-donor-card ${isSel ? 'selected' : ''}`}
                                    onClick={() => {
                                      setSelectedDonorId(isSel ? null : donor.instanceId);
                                      setFusionFeedback(null);
                                    }}
                                  >
                                    <div className="rpg-donor-main">
                                      {dSpec && (
                                        <div className="rpg-donor-head">
                                          <span className="rpg-donor-name">{dSpec.name}</span>
                                          {dVariant && (
                                            <span className="rpg-donor-variant">{dVariant}</span>
                                          )}
                                        </div>
                                      )}
                                      <div className="rpg-donor-stats">
                                        {donor.stats.map((st, idx) => {
                                          const isExtra =
                                            getBonusHighlightTier(gearKind, st.id) === 'extra_rare';
                                          return (
                                            <span
                                              key={`${st.id}-d-${idx}`}
                                              className={`rpg-donor-chip ${isExtra ? 'extra-rare' : ''}`}
                                            >
                                              {isExtra && <Sparkles size={9} strokeWidth={2} />}
                                              {formatStatLabel(st, lang)}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    </div>
                                    <div className="rpg-donor-meta">
                                      <span>{getUpgradeCount(donor)}/5</span>
                                      {refund > 0 && (
                                        <span className="rpg-donor-refund">
                                          {t('ws.fuseRefund', { fc: refund.toLocaleString() })}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            {activeDonor && (
                              <button
                                type="button"
                                className="rpg-fuse-btn"
                                disabled={profile.coins < fuseCostFc}
                                onClick={handleFuse}
                              >
                                <GitMerge size={13} />{' '}
                                {t('ws.fuseConfirm', { cost: fuseCostFc.toLocaleString() })}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Active Slot Upgrade Choices (cheaper FC tuning) */}
                <div className="rpg-slot-panel">
                  <div className="rpg-slot-head">
                    <div className="rpg-slot-head-copy">
                      <h4>{getLocalizedUpgradeSlot(gearKind, activeSlot.id, lang).label}</h4>
                      <p>{getLocalizedUpgradeSlot(gearKind, activeSlot.id, lang).desc}</p>
                    </div>
                    <div className="rpg-cost-badge">
                      {slotInstalledOptId
                        ? t('ws.installed')
                        : curUpgrades >= MAX_ITEM_UPGRADES
                        ? t('ws.maxed')
                        : `${nextCostFc.toLocaleString()} FC`}
                    </div>
                  </div>

                  {feedback && (
                    <div className={`rpg-feedback ${feedback.tone}`}>{feedback.text}</div>
                  )}

                  <div className="rpg-part-grid">
                    {activeSlot.options.map((opt) => {
                      const isInstalled = slotInstalledOptId === opt.id;
                      const disabled = !canUpgradeMore || profile.coins < nextCostFc;
                      return (
                        <div
                          key={opt.id}
                          className={`rpg-part-card ${isInstalled ? 'installed' : ''}`}
                        >
                          <div className="rpg-part-info">
                            <span className="rpg-part-name">{opt.label}</span>
                            <span className="rpg-part-bonus">{formatUpgradePartBonus(opt.bonus, lang)}</span>
                          </div>
                          {isInstalled ? (
                            <span className="rpg-installed-tag">
                              {t('ws.fitted')} <Check size={12} strokeWidth={2.2} />
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="rpg-fit-btn"
                              disabled={disabled}
                              onClick={() => handleInstall(opt.id)}
                            >
                              {curUpgrades >= MAX_ITEM_UPGRADES
                                ? '5/5'
                                : slotInstalledOptId
                                ? t('ws.filled')
                                : t('ws.fitCost', { cost: nextCostFc.toLocaleString() })}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
