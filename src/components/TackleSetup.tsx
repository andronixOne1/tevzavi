import React, { useEffect, useMemo, useState } from 'react';
import { LiveCountdown } from './LiveCountdown';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowLeftRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudRain,
  Coins,
  Compass,
  Download,
  Gauge,
  Info,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  Music,
  Package,
  Play,
  Radio,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Store,
  Sun,
  Timer,
  Trophy,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import {
  TackleBraidIcon,
  TackleLeaderIcon,
  TackleLureIcon,
  TackleReelIcon,
  TackleRodIcon,
  TackleSinkerIcon,
} from './TackleTabIcons';
import {
  BRAIDS,
  FISH_SPECIES,
  LEADERS,
  LURES,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
} from '../data/tackle';
import {
  ALL_LAKE_IDS,
  getLakeConfig,
  getLakeMaxDepthM,
  snapToLakeShore,
  type LakeId,
} from '../data/lakesRegistry';
import {
  evaluateLureColorMultiplier,
  getLureColorById,
} from '../data/lureColors';
import type {
  BaseSpeciesId,
  FishActivityLevel,
  FishingSpot,
  LureCategory,
  TackleLoadout,
} from '../data/tackle';
import { evaluateSetup } from '../engine/physics';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import type { GraphicsQuality } from '../scene/LakeScene';
import type { PartyDoc } from '../services/partyService';
import { ANDROID_APK_DOWNLOAD_URL, getAppInstallPlatform } from '../engine/appInstall';
import {
  STARTER_BUNDLES,
  computeBundleRemainingCost,
  countNewItemsByKind,
  getBraidInstanceSellRefundFc,
  getFallbackMarketPriceFc,
  getGearInstanceSellRefundFc,
  getLeaderDurability,
  getLeaderStockQty,
  getLureStackSellRefundFc,
  getMarketplaceListingFeeFc,
  getOwnedLureStacks,
  getPresetUsedKeys,
  getRigDurability,
  getRigStockQty,
  getSellRefundFc,
  hasPlayableLoadout,
  isItemLocked,
  isItemNew,
  isLoadoutRiggedToFish,
  makeItemLockKey,
  makeLureStackKey,
  type MarketplaceItemKind,
  type NewItemKind,
  type PlayerProfile,
  type SellableGearKind,
  type StarterBundleId,
} from '../engine/economy';
import {
  getGearSetDef,
  MAX_ITEM_UPGRADES,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getAnyMythicPerkId,
  getMythicStatId,
  getTerminalInstanceSellRefundFc,
  getTerminalStatDef,
  getUpgradeCount,
  hasLureStat,
  hasTerminalStat,
  isMythicTerminalInstance,
  type AggregatedRpgBonuses,
  type GearSetId,
  type ItemRarity,
  type OwnedTerminalInstance,
} from '../data/rpgItems';
import { useI18n } from '../i18n/I18nContext';
import {
  LANG_OPTIONS,
  formatLeaderBonuses,
  formatRigBonuses,
  translateActivityLevel,
  translateLakeName,
  translateLeaderDesc,
  translatePowerClass,
  translateRarity,
  translateRigDesc,
  translateRodAction,
  translateSpeciesName,
  translateWeatherCondition,
} from '../i18n/translations';
import { ROD_ACTION_SHORT } from '../data/rodAction';
import {
  formatSetPieceLabel,
  getLocalizedMythicPerk,
  getLocalizedSetBonus,
  getLocalizedTerminalStat,
} from '../i18n/bonusTranslations';
import {
  ItemInfoModal,
  type InspectableInventoryItem,
} from './ItemInfoModal';
import { ItemThumbnail } from './ItemThumbnail';
import { preloadTackleModels } from '../scene/tackleAssetLoader';
import { PresetsPanel } from './PresetsPanel';
import {
  findMatchingPreset,
  type TacklePreset,
} from '../data/presets';
import {
  compareBraids,
  compareLures,
  compareReels,
  compareRigInstances,
  compareRods,
  loadBraidSortState,
  loadLureSortState,
  loadReelSortState,
  loadRigSortState,
  loadRodSortState,
  saveBraidSortState,
  saveLureSortState,
  saveReelSortState,
  saveRigSortState,
  saveRodSortState,
  type BraidSortState,
  type LureSortState,
  type ReelSortState,
  type RigSortState,
  type RodSortState,
} from '../data/lureSort';
import { BraidSortBar, LureSortBar, ReelSortBar, RigSortBar, RodSortBar } from './LureSortBar';
import {
  buildBraidSearchMeta,
  buildLeaderSearchMeta,
  buildLureSearchMeta,
  buildReelSearchMeta,
  buildRigSearchMeta,
  buildRodSearchMeta,
  matchesAllTokens,
  normalizeSearchTokens,
  textMatchesAnyToken,
} from '../utils/inventorySearch';

type InventoryFolder = 'rods' | 'reels' | 'lines' | 'leaders' | 'lures' | 'sinkers' | 'presets' | 'lake';

interface TackleSetupProps {
  lakeId?: LakeId;
  onChangeLake?: (lakeId: LakeId) => void;
  onOpenLakePicker?: () => void;
  profile: PlayerProfile;
  loadout: TackleLoadout;
  spot: FishingSpot;
  activity: FishActivityLevel;
  scanner: LisiScannerSnapshot;
  scannerLoading: boolean;
  rodBroken: boolean;
  reelDurability: Record<string, number>;
  leaderInstanceId?: string;
  rigInstanceId?: string;
  onChangeLoadout: (
    next: TackleLoadout,
    meta?: {
      rodInstanceId?: string;
      reelInstanceId?: string;
      braidInstanceId?: string;
      leaderInstanceId?: string;
      rigInstanceId?: string;
      lureStackKey?: string;
    }
  ) => void;
  onChangeSpot: (spot: FishingSpot) => void;
  onSavePreset?: (preset: TacklePreset) => { ok: boolean; error?: string };
  onDeletePreset?: (presetId: string) => void;
  onApplyPreset?: (preset: TacklePreset) => void;
  onRefreshScanner: () => void;
  onRepairGear: () => void;
  onOpenShop: () => void;
  onOpenMarketplace?: () => void;
  unclaimedSalesCount?: number;
  onListOnMarketplace?: (params: {
    kind: MarketplaceItemKind;
    baseId: string;
    instanceOrStackKey?: string;
    colorId?: string;
    priceFc: number;
    tradeOnly?: boolean;
  }) => Promise<boolean>;
  marketplaceBusy?: boolean;
  onOpenCustomize: (initialKind?: 'rod' | 'reel') => void;
  onOpenLootbox: () => void;
  onOpenFishpedia?: () => void;
  fishpediaBadge?: string;
  fishpediaClaimable?: number;
  onOpenContracts?: () => void;
  contractsBadge?: string;
  contractsClaimable?: number;
  onOpenTimedEvents?: () => void;
  timedEventBanner?: {
    title: string;
    lakeName: string;
    inWindow: boolean;
    activated: boolean;
    participantCount: number;
    remainingLabel: string;
    targetMs?: number;
  } | null;
  onToggleItemLock?: (kind: MarketplaceItemKind, idOrKey: string) => void;
  onMarkItemSeen?: (kind: NewItemKind, idOrKey: string) => void;
  onOpenLeaderboard: () => void;
  activeParty?: PartyDoc | null;
  onOpenPartyLobby?: () => void;
  onEditName: () => void;
  onBuyStarterBundle: (bundleId: StarterBundleId) => void;
  onSellItem: (
    kind: SellableGearKind,
    id: string,
    colorId?: string,
    instanceOrStackKey?: string,
    sellAll?: boolean
  ) => void;
  rodInstanceId?: string;
  reelInstanceId?: string;
  braidInstanceId?: string;
  lureStackKey?: string;
  rpgBonuses?: AggregatedRpgBonuses;
  remainingLineM?: number;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  musicEnabled?: boolean;
  sfxEnabled?: boolean;
  onToggleMusic?: () => void;
  onToggleSfx?: () => void;
  canReturnToGame?: boolean;
  onReturnToGame?: () => void;
  initialFolder?: InventoryFolder;
  onStartFishing: () => void;
}

const BUOYANCY_BADGE: Record<string, { short: string; cls: string }> = {
  floating: { short: 'F', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  slow_floating: { short: 'SF', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  suspending: { short: 'SP', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  slow_sinking: { short: 'SS', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  sinking: { short: 'S', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  fast_sinking: { short: 'FS', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

let hasShownMarketplaceLoginHint = false;

export const TackleSetup: React.FC<TackleSetupProps> = ({
  lakeId = 'lisi_lake',
  onChangeLake,
  onOpenLakePicker,
  profile,
  loadout,
  spot,
  activity,
  scanner,
  scannerLoading,
  rodBroken,
  reelDurability,
  onChangeLoadout,
  onChangeSpot,
  onSavePreset,
  onDeletePreset,
  onApplyPreset,
  onRefreshScanner,
  onRepairGear,
  onOpenShop,
  onOpenMarketplace,
  unclaimedSalesCount = 0,
  onListOnMarketplace,
  marketplaceBusy = false,
  onOpenCustomize,
  onOpenLootbox,
  onOpenFishpedia,
  fishpediaBadge,
  fishpediaClaimable = 0,
  onOpenContracts,
  contractsBadge,
  contractsClaimable = 0,
  onOpenTimedEvents,
  timedEventBanner = null,
  onToggleItemLock,
  onMarkItemSeen,
  onOpenLeaderboard,
  activeParty,
  onOpenPartyLobby,
  onEditName,
  onBuyStarterBundle,
  onSellItem,
  rodInstanceId,
  reelInstanceId,
  braidInstanceId,
  leaderInstanceId,
  rigInstanceId,
  lureStackKey,
  rpgBonuses,
  remainingLineM,
  graphicsQuality,
  onChangeGraphicsQuality,
  musicEnabled = true,
  sfxEnabled = true,
  onToggleMusic,
  onToggleSfx,
  canReturnToGame,
  onReturnToGame,
  initialFolder,
  onStartFishing,
}) => {
  const { lang, setLang, t } = useI18n();
  const installPlatform = useMemo(() => getAppInstallPlatform(), []);
  const [activeFolder, setActiveFolder] = useState<InventoryFolder>(initialFolder ?? 'rods');
  React.useEffect(() => {
    if (initialFolder) setActiveFolder(initialFolder);
  }, [initialFolder]);
  const [lureTab, setLureTab] = useState<LureCategory>(loadout.lure.category);
  const [lureSort, setLureSort] = useState<LureSortState>(() => loadLureSortState());
  const handleLureSortChange = (next: LureSortState) => {
    setLureSort(next);
    saveLureSortState(next);
  };
  const [braidSort, setBraidSort] = useState<BraidSortState>(() => loadBraidSortState());
  const handleBraidSortChange = (next: BraidSortState) => {
    setBraidSort(next);
    saveBraidSortState(next);
  };
  const [reelSort, setReelSort] = useState<ReelSortState>(() => loadReelSortState());
  const handleReelSortChange = (next: ReelSortState) => {
    setReelSort(next);
    saveReelSortState(next);
  };
  const [rodSort, setRodSort] = useState<RodSortState>(() => loadRodSortState());
  const handleRodSortChange = (next: RodSortState) => {
    setRodSort(next);
    saveRodSortState(next);
  };
  const [rigSort, setRigSort] = useState<RigSortState>(() => loadRigSortState());
  const handleRigSortChange = (next: RigSortState) => {
    setRigSort(next);
    saveRigSortState(next);
  };
  const [rigTypeFilter, setRigTypeFilter] = useState<string>('all');
  const [invQuery, setInvQuery] = useState<string>('');
  const [filterNewOnly, setFilterNewOnly] = useState<boolean>(false);
  const searchTokens = useMemo(() => normalizeSearchTokens(invQuery), [invQuery]);
  const hasTextQuery = searchTokens.length > 0;
  const isSearching =
    (hasTextQuery || filterNewOnly) && activeFolder !== 'presets' && activeFolder !== 'lake';
  const [showScannerDetails, setShowScannerDetails] = useState(false);
  const [showSetupSettings, setShowSetupSettings] = useState(false);
  const [showMarketHint, setShowMarketHint] = useState(() =>
    Boolean(onOpenMarketplace && !hasShownMarketplaceLoginHint)
  );

  useEffect(() => {
    preloadTackleModels();
  }, []);

  const newCounts = useMemo(() => countNewItemsByKind(profile), [profile]);
  const totalNewCount =
    newCounts.rod +
    newCounts.reel +
    newCounts.braid +
    newCounts.leader +
    newCounts.lure +
    newCounts.rig;

  useEffect(() => {
    if (!showMarketHint) return;
    hasShownMarketplaceLoginHint = true;
    const timer = window.setTimeout(() => setShowMarketHint(false), 3000);
    return () => window.clearTimeout(timer);
  }, [showMarketHint]);
  const [pendingSell, setPendingSell] = useState<{
    kind: SellableGearKind;
    id: string;
    label: string;
    refundFc: number;
    unitRefundFc?: number;
    qty?: number;
    colorId?: string;
    instanceOrStackKey?: string;
    rarity?: ItemRarity;
    setId?: GearSetId;
    basePriceFc?: number;
    investedUpgradeFc?: number;
    canListOnMarket?: boolean;
  } | null>(null);
  const [sellMode, setSellMode] = useState<'choice' | 'market'>('choice');
  const [marketPriceInput, setMarketPriceInput] = useState<string>('');
  const [marketTradeOnly, setMarketTradeOnly] = useState(false);
  const [marketSuggestedFc, setMarketSuggestedFc] = useState<number | null>(null);
  const heroSwipeStartXRef = React.useRef<number | null>(null);
  const heroSwipeStartYRef = React.useRef<number | null>(null);
  const [inspectedItem, setInspectedItem] = useState<InspectableInventoryItem | null>(null);
  const longPressTimerRef = React.useRef<number | null>(null);
  const longPressStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = React.useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  useEffect(() => () => clearLongPress(), []);

  const makeLongPressProps = (
    item: InspectableInventoryItem,
    onShortTap: () => void
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      clearLongPress();
      longPressFiredRef.current = false;
      longPressStartRef.current = { x: e.clientX, y: e.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressFiredRef.current = true;
        try {
          navigator.vibrate?.(18);
        } catch {
          // ignore if unsupported
        }
        setInspectedItem(item);
        const seenId =
          item.kind === 'rod' ||
          item.kind === 'reel' ||
          item.kind === 'braid' ||
          item.kind === 'leader' ||
          item.kind === 'rig'
            ? item.instance?.instanceId ?? (item.kind === 'leader' || item.kind === 'rig' ? item.spec.id : undefined)
            : item.kind === 'lure'
            ? item.stack?.stackKey
            : item.spec.id;
        if (seenId) onMarkItemSeen?.(item.kind, seenId);
      }, 1000);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const start = longPressStartRef.current;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
        clearLongPress();
      }
    },
    onPointerUp: () => clearLongPress(),
    onPointerCancel: () => clearLongPress(),
    onPointerLeave: () => clearLongPress(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      onShortTap();
    },
  });

  const cycleLake = (dir: -1 | 1) => {
    if (!onChangeLake || activeParty) return;
    const idx = ALL_LAKE_IDS.indexOf(lakeId);
    const nextIdx = (idx + dir + ALL_LAKE_IDS.length) % ALL_LAKE_IDS.length;
    onChangeLake(ALL_LAKE_IDS[nextIdx]);
  };

  const requestSellItem = (
    kind: SellableGearKind,
    id: string,
    label: string,
    refundFc: number,
    colorId?: string,
    instanceOrStackKey?: string,
    extra?: {
      rarity?: ItemRarity;
      setId?: GearSetId;
      basePriceFc?: number;
      investedUpgradeFc?: number;
      qty?: number;
      unitRefundFc?: number;
    }
  ) => {
    if (
      (kind === 'rod' || kind === 'reel' || kind === 'braid' || kind === 'lure' || kind === 'leader' || kind === 'rig') &&
      isItemLocked(profile, kind, instanceOrStackKey ?? id)
    ) {
      return;
    }
    const canList =
      kind === 'rod' || kind === 'reel' || kind === 'braid' || kind === 'lure' || kind === 'leader' || kind === 'rig';
    if (refundFc <= 0 && !canList) return;
    setSellMode('choice');
    setMarketSuggestedFc(null);
    setMarketPriceInput('');
    setMarketTradeOnly(false);
    setPendingSell({
      kind,
      id,
      label,
      refundFc,
      unitRefundFc: extra?.unitRefundFc,
      qty: extra?.qty,
      colorId,
      instanceOrStackKey,
      rarity: extra?.rarity ?? 'basic',
      setId: extra?.setId,
      basePriceFc: extra?.basePriceFc,
      investedUpgradeFc: extra?.investedUpgradeFc,
      canListOnMarket: canList && Boolean(onListOnMarketplace),
    });
  };

  const openMarketplaceSellForm = () => {
    if (!pendingSell || !pendingSell.canListOnMarket) return;
    setSellMode('market');
    const kind = pendingSell.kind as MarketplaceItemKind;
    const rawBasePrice =
      pendingSell.basePriceFc ??
      (kind === 'rod'
        ? RODS.find((x) => x.id === pendingSell.id)?.priceFc ?? 200
        : kind === 'reel'
        ? REELS.find((x) => x.id === pendingSell.id)?.priceFc ?? 200
        : kind === 'braid'
        ? BRAIDS.find((x) => x.id === pendingSell.id)?.priceFc ?? 150
        : kind === 'leader'
        ? (() => {
            const ld = LEADERS.find((x) => x.id === pendingSell.id);
            return Math.max(10, Math.round(((ld?.priceFc ?? 50) / Math.max(1, ld?.packSize ?? 1)) * (pendingSell.qty ?? 1)));
          })()
        : kind === 'rig'
        ? (() => {
            const rg = RIGS.find((x) => x.id === pendingSell.id);
            return Math.max(10, Math.round(((rg?.priceFc ?? 50) / Math.max(1, rg?.packSize ?? 1)) * (pendingSell.qty ?? 1)));
          })()
        : LURES.find((x) => x.id === pendingSell.id)?.priceFc ?? 120);
    const suggested = getFallbackMarketPriceFc(
      rawBasePrice,
      pendingSell.rarity ?? 'basic',
      pendingSell.investedUpgradeFc ?? 0,
      pendingSell.setId
    );
    setMarketSuggestedFc(suggested);
    setMarketPriceInput(String(suggested));
    setMarketTradeOnly(false);
  };

  const playable = useMemo(() => hasPlayableLoadout(profile), [profile]);
  const rigCheck = useMemo(() => isLoadoutRiggedToFish(loadout), [loadout]);
  const report = useMemo(
    () => evaluateSetup(loadout, activity, rpgBonuses, remainingLineM),
    [loadout, activity, rpgBonuses, remainingLineM, lang]
  );
  const currentReelHp = reelDurability[loadout.reel.id] ?? 100;
  const isReelBroken = currentReelHp <= 0;
  const canStartFishing = playable.ready && rigCheck.ok && !rodBroken && !isReelBroken;

  const ownedRods = useMemo(
    () => RODS.filter((r) => profile.ownedRods.includes(r.id)),
    [profile.ownedRods]
  );
  const ownedReels = useMemo(
    () => REELS.filter((r) => profile.ownedReels.includes(r.id)),
    [profile.ownedReels]
  );
  const ownedBraids = useMemo(
    () => BRAIDS.filter((b) => profile.ownedBraids.includes(b.id)),
    [profile.ownedBraids]
  );
  const ownedLeaders = useMemo(
    () => LEADERS.filter((l) => l.id === 'none' || getLeaderStockQty(profile, l.id) > 0),
    [profile]
  );
  const ownedStacks = useMemo(() => getOwnedLureStacks(profile), [profile]);
  const newLureCountsByCat = useMemo(() => {
    const counts: Record<LureCategory, number> = { softbait: 0, hardbait: 0, spoon: 0 };
    for (const st of ownedStacks) {
      const lure = LURES.find((l) => l.id === st.lureId);
      if (!lure) continue;
      const sKey = st.stackKey || makeLureStackKey(lure.id, st.colorId);
      if (isItemNew(profile, 'lure', sKey)) {
        counts[lure.category] = (counts[lure.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [ownedStacks, profile]);
  const ownedRigs = useMemo(
    () => RIGS.filter((r) => r.id === 'direct' || getRigStockQty(profile, r.id) > 0),
    [profile]
  );
  const ownedRigRows = useMemo(() => {
    const instRows = (profile.rigInstances ?? [])
      .filter((i) => i.qty > 0)
      .map((inst) => ({
        key: inst.instanceId,
        inst,
        rg: RIGS.find((r) => r.id === inst.baseId && r.requiresSoftbait),
      }))
      .filter((x): x is { key: string; inst: OwnedTerminalInstance; rg: (typeof RIGS)[number] } =>
        Boolean(x.rg)
      );
    const rows: Array<{ key: string; rg: (typeof RIGS)[number]; inst?: OwnedTerminalInstance }> =
      instRows.length > 0
        ? instRows
        : ownedRigs.filter((r) => r.requiresSoftbait).map((rg) => ({ key: rg.id, rg }));
    return rows;
  }, [profile.rigInstances, ownedRigs]);
  const ownedRigTypes = useMemo(() => {
    const map = new Map<string, { id: string; shortName: string; hasNew: boolean }>();
    for (const row of ownedRigRows) {
      const id = row.rg.id;
      const newKey = row.inst?.instanceId ?? row.rg.id;
      const isNew = isItemNew(profile, 'rig', newKey);
      const existing = map.get(id);
      if (existing) {
        if (isNew) existing.hasNew = true;
      } else {
        const shortName = row.rg.name
          .replace(/\s*\(.*\)\s*$/, '')
          .replace(/\s+Rig$/i, '')
          .replace(/^Classic\s+/i, '')
          .replace(/^Tungsten\s+/i, '')
          .replace(/^Shallow\s+/i, '')
          .trim();
        map.set(id, { id, shortName, hasNew: isNew });
      }
    }
    return Array.from(map.values());
  }, [ownedRigRows, profile]);
  const effectiveRigTypeFilter =
    rigTypeFilter === 'all' || ownedRigTypes.some((rt) => rt.id === rigTypeFilter)
      ? rigTypeFilter
      : 'all';
  const sortedFilteredRigRows = useMemo(() => {
    const filtered =
      effectiveRigTypeFilter === 'all'
        ? ownedRigRows
        : ownedRigRows.filter((row) => row.rg.id === effectiveRigTypeFilter);
    return [...filtered].sort((a, b) =>
      compareRigInstances(
        {
          spec: a.rg,
          weightG: a.inst?.weightG,
          rarity: a.inst?.rarity ?? 'basic',
          id: a.key,
        },
        {
          spec: b.rg,
          weightG: b.inst?.weightG,
          rarity: b.inst?.rarity ?? 'basic',
          id: b.key,
        },
        rigSort
      )
    );
  }, [ownedRigRows, effectiveRigTypeFilter, rigSort]);
  const searchResults = useMemo(() => {
    if (!isSearching) {
      return {
        rods: [] as Array<{ key: string; spec: (typeof RODS)[number]; inst?: NonNullable<PlayerProfile['rodInstances']>[number]; matchedSetLabel?: string }>,
        reels: [] as Array<{ key: string; spec: (typeof REELS)[number]; inst?: NonNullable<PlayerProfile['reelInstances']>[number]; matchedSetLabel?: string }>,
        braids: [] as Array<{ key: string; spec: (typeof BRAIDS)[number]; inst?: NonNullable<PlayerProfile['braidInstances']>[number]; matchedSetLabel?: string }>,
        leaders: [] as Array<{ key: string; spec: (typeof LEADERS)[number]; inst?: OwnedTerminalInstance }>,
        lures: [] as Array<{ key: string; spec: (typeof LURES)[number]; stack: ReturnType<typeof getOwnedLureStacks>[number]; matchedSetLabel?: string }>,
        rigs: [] as Array<{ key: string; spec: (typeof RIGS)[number]; inst?: OwnedTerminalInstance }>,
      };
    }
    const matchesQuery = (text: string) =>
      searchTokens.length === 0 || matchesAllTokens(text, searchTokens);

    const rodRows = (profile.rodInstances && profile.rodInstances.length > 0
      ? profile.rodInstances
          .map((inst) => ({ key: inst.instanceId, inst, spec: RODS.find((x) => x.id === inst.baseId) }))
          .filter((x): x is { key: string; inst: NonNullable<PlayerProfile['rodInstances']>[number]; spec: (typeof RODS)[number] } => Boolean(x.spec))
      : ownedRods.map((spec) => ({ key: spec.id, inst: undefined, spec })))
      .filter((row) => !filterNewOnly || Boolean(row.inst && isItemNew(profile, 'rod', row.inst.instanceId)))
      .map((row) => ({ ...row, meta: buildRodSearchMeta(row.spec, row.inst, lang, searchTokens) }))
      .filter((row) => matchesQuery(row.meta.text))
      .map(({ key, spec, inst, meta }) => ({ key, spec, inst, matchedSetLabel: meta.matchedSetLabel }));

    const reelRows = (profile.reelInstances && profile.reelInstances.length > 0
      ? profile.reelInstances
          .map((inst) => ({ key: inst.instanceId, inst, spec: REELS.find((x) => x.id === inst.baseId) }))
          .filter((x): x is { key: string; inst: NonNullable<PlayerProfile['reelInstances']>[number]; spec: (typeof REELS)[number] } => Boolean(x.spec))
      : ownedReels.map((spec) => ({ key: spec.id, inst: undefined, spec })))
      .filter((row) => !filterNewOnly || Boolean(row.inst && isItemNew(profile, 'reel', row.inst.instanceId)))
      .map((row) => ({ ...row, meta: buildReelSearchMeta(row.spec, row.inst, lang, searchTokens) }))
      .filter((row) => matchesQuery(row.meta.text))
      .map(({ key, spec, inst, meta }) => ({ key, spec, inst, matchedSetLabel: meta.matchedSetLabel }));

    const braidRows = (profile.braidInstances && profile.braidInstances.length > 0
      ? profile.braidInstances
          .map((inst) => ({ key: inst.instanceId, inst, spec: BRAIDS.find((x) => x.id === inst.baseId) }))
          .filter((x): x is { key: string; inst: NonNullable<PlayerProfile['braidInstances']>[number]; spec: (typeof BRAIDS)[number] } => Boolean(x.spec))
      : ownedBraids.map((spec) => ({ key: spec.id, inst: undefined, spec })))
      .filter((row) => !filterNewOnly || Boolean(row.inst && isItemNew(profile, 'braid', row.inst.instanceId)))
      .map((row) => ({ ...row, meta: buildBraidSearchMeta(row.spec, row.inst, lang, searchTokens) }))
      .filter((row) => matchesQuery(row.meta.text))
      .map(({ key, spec, inst, meta }) => ({ key, spec, inst, matchedSetLabel: meta.matchedSetLabel }));

    const directLeader = LEADERS.find((l) => l.id === 'none')!;
    const leaderInstRows = (profile.leaderInstances ?? [])
      .filter((i) => i.qty > 0)
      .map((inst) => ({ key: inst.instanceId, inst, spec: LEADERS.find((l) => l.id === inst.baseId) }))
      .filter((x): x is { key: string; inst: OwnedTerminalInstance; spec: (typeof LEADERS)[number] } => Boolean(x.spec));
    const allLeaderRows: Array<{ key: string; spec: (typeof LEADERS)[number]; inst?: OwnedTerminalInstance }> = [
      { key: 'none', spec: directLeader },
      ...(leaderInstRows.length > 0
        ? leaderInstRows
        : ownedLeaders.filter((l) => l.id !== 'none').map((spec) => ({ key: spec.id, spec }))),
    ];
    const leaderRows = allLeaderRows.filter((row) => {
      if (filterNewOnly && (row.spec.id === 'none' || !isItemNew(profile, 'leader', row.inst?.instanceId ?? row.spec.id))) {
        return false;
      }
      return matchesQuery(buildLeaderSearchMeta(row.spec, row.inst, lang, t).text);
    });

    const lureRows = ownedStacks
      .map((stack) => ({
        key: stack.stackKey || makeLureStackKey(stack.lureId, stack.colorId),
        stack,
        spec: LURES.find((l) => l.id === stack.lureId),
      }))
      .filter((x): x is { key: string; stack: ReturnType<typeof getOwnedLureStacks>[number]; spec: (typeof LURES)[number] } => Boolean(x.spec))
      .filter((row) => !filterNewOnly || isItemNew(profile, 'lure', row.key))
      .map((row) => ({ ...row, meta: buildLureSearchMeta(row.spec, row.stack, lang, searchTokens) }))
      .filter((row) => matchesQuery(row.meta.text))
      .map(({ key, spec, stack, meta }) => ({ key, spec, stack, matchedSetLabel: meta.matchedSetLabel }));

    const rigRows = ownedRigRows
      .filter((row) => !filterNewOnly || (row.rg.id !== 'direct' && isItemNew(profile, 'rig', row.inst?.instanceId ?? row.rg.id)))
      .map((row) => ({
        key: row.key,
        spec: row.rg,
        inst: row.inst,
        meta: buildRigSearchMeta(row.rg, row.inst, lang, t),
      }))
      .filter((row) => matchesQuery(row.meta.text))
      .map(({ key, spec, inst }) => ({ key, spec, inst }));

    return {
      rods: rodRows,
      reels: reelRows,
      braids: braidRows,
      leaders: leaderRows,
      lures: lureRows,
      rigs: rigRows,
    };
  }, [
    isSearching,
    filterNewOnly,
    profile,
    searchTokens,
    profile.rodInstances,
    profile.reelInstances,
    profile.braidInstances,
    profile.leaderInstances,
    ownedRods,
    ownedReels,
    ownedBraids,
    ownedLeaders,
    ownedStacks,
    ownedRigRows,
    lang,
    t,
  ]);

  const totalSearchHits =
    searchResults.rods.length +
    searchResults.reels.length +
    searchResults.braids.length +
    searchResults.leaders.length +
    searchResults.lures.length +
    searchResults.rigs.length;

  const filteredOwnedStacks = useMemo(
    () =>
      ownedStacks
        .map((st) => ({ stack: st, lure: LURES.find((l) => l.id === st.lureId) }))
        .filter(
          (x): x is { stack: (typeof ownedStacks)[number]; lure: (typeof LURES)[number] } =>
            Boolean(x.lure && x.lure.category === lureTab)
        )
        .sort((a, b) =>
          compareLures(
            a.lure,
            b.lure,
            lureSort,
            a.stack.colorId,
            b.stack.colorId,
            a.stack,
            b.stack
          )
        ),
    [ownedStacks, lureTab, lureSort]
  );

  const activeColor = useMemo(
    () => getLureColorById(loadout.lureColorId, loadout.lure.category),
    [loadout.lureColorId, loadout.lure.category]
  );
  const { colorFitPredator, colorFitWhitefish } = useMemo(() => {
    const PREDATORS: BaseSpeciesId[] = [
      'perch',
      'pike',
      'zander',
      'wels_catfish',
      'brown_trout',
      'asp',
    ];
    const WHITEFISH: BaseSpeciesId[] = [
      'common_carp',
      'crucian_carp',
      'grass_carp',
      'european_chub',
      'common_roach',
      'tench',
    ];
    const lakeBaseSet = new Set<BaseSpeciesId>(
      getLakeConfig(lakeId).allowedSpecies.map((id) => FISH_SPECIES[id].baseSpecies)
    );
    const predGroup = PREDATORS.filter((b) => lakeBaseSet.has(b));
    const whiteGroup = WHITEFISH.filter((b) => lakeBaseSet.has(b));
    const opts = {
      chameleon: rpgBonuses?.lureChameleon,
      allWeatherEdgePct: rpgBonuses?.allWeatherEdgePct,
    };
    const avgFor = (group: BaseSpeciesId[], fallback: BaseSpeciesId[]) => {
      const list = group.length > 0 ? group : fallback;
      const sum = list.reduce(
        (acc, baseSp) =>
          acc +
          evaluateLureColorMultiplier(loadout.lureColorId, scanner, activity, baseSp, opts),
        0
      );
      return sum / list.length;
    };
    return {
      colorFitPredator: avgFor(predGroup, PREDATORS),
      colorFitWhitefish: avgFor(whiteGroup, WHITEFISH),
    };
  }, [
    lakeId,
    loadout.lureColorId,
    scanner,
    activity,
    rpgBonuses?.lureChameleon,
    rpgBonuses?.allWeatherEdgePct,
  ]);

  const activeStack =
    (lureStackKey ? profile.ownedLures[lureStackKey] : undefined) ??
    profile.ownedLures[makeLureStackKey(loadout.lure.id, loadout.lureColorId)] ??
    ownedStacks.find(
      (s) => s.lureId === loadout.lure.id && s.colorId === loadout.lureColorId
    );

  const handleSelectOwnedLure = (lureId: string, colorId: string, stackKey?: string) => {
    const lure = LURES.find((l) => l.id === lureId);
    if (!lure) return;
    const meta = stackKey ? { lureStackKey: stackKey } : undefined;
    if (!lure.supportsRig) {
      const directRig = RIGS.find((r) => r.id === 'direct')!;
      const zeroW = WEIGHTS.find((w) => w.grams === 0)!;
      onChangeLoadout(
        { ...loadout, lure, lureColorId: colorId, rig: directRig, weight: zeroW },
        meta
      );
    } else {
      const activeLeaderIsMythic = Boolean(
        leaderInstanceId &&
          profile.leaderInstances?.some(
            (i) => i.instanceId === leaderInstanceId && isMythicTerminalInstance(i)
          )
      );
      const ownedInstRow =
        (rigInstanceId ? ownedRigRows.find((r) => r.inst?.instanceId === rigInstanceId && (!activeLeaderIsMythic || !isMythicTerminalInstance(r.inst))) : undefined) ??
        ownedRigRows.find((r) => r.rg.id === loadout.rig.id && (!activeLeaderIsMythic || !isMythicTerminalInstance(r.inst))) ??
        (activeLeaderIsMythic ? ownedRigRows.find((r) => !isMythicTerminalInstance(r.inst)) : undefined) ??
        ownedRigRows[0];
      const nextRig = ownedInstRow?.rg ?? RIGS[0];
      const nextWeight =
        (ownedInstRow?.inst?.weightId
          ? WEIGHTS.find((w) => w.id === ownedInstRow.inst?.weightId && w.grams > 0)
          : undefined) ??
        (loadout.weight.grams > 0 ? loadout.weight : WEIGHTS[0]);
      onChangeLoadout(
        {
          ...loadout,
          lure,
          lureColorId: colorId,
          rig: nextRig,
          weight: nextWeight,
        },
        { ...meta, rigInstanceId: ownedInstRow?.inst?.instanceId }
      );
    }
  };

  const activePreset = useMemo(
    () =>
      findMatchingPreset(profile.presets ?? [], loadout, {
        rodInstanceId,
        reelInstanceId,
        braidInstanceId,
        leaderInstanceId,
        rigInstanceId,
        lureStackKey,
      }),
    [profile.presets, loadout, rodInstanceId, reelInstanceId, braidInstanceId, leaderInstanceId, rigInstanceId, lureStackKey]
  );

  const lakeCfg = getLakeConfig(lakeId);

  const lakeProj = useMemo(() => {
    const padX = (lakeCfg.maxX - lakeCfg.minX) * 0.14;
    const padZ = (lakeCfg.maxZ - lakeCfg.minZ) * 0.16;
    const wSpan = lakeCfg.maxX - lakeCfg.minX + padX * 2;
    const zSpan = lakeCfg.maxZ - lakeCfg.minZ + padZ * 2;
    const scale = Math.min(264 / Math.max(1, wSpan), 188 / Math.max(1, zSpan));
    const cx = (lakeCfg.minX + lakeCfg.maxX) * 0.5;
    const cz = (lakeCfg.minZ + lakeCfg.maxZ) * 0.5;
    return {
      scale,
      toX: (x: number) => 132 + (x - cx) * scale,
      toY: (z: number) => 94 + (z - cz) * scale,
      fromX: (sx: number) => cx + (sx - 132) / scale,
      fromZ: (sy: number) => cz + (sy - 94) / scale,
    };
  }, [lakeCfg]);

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 264;
    const sy = ((e.clientY - rect.top) / rect.height) * 188;
    const snapped = snapToLakeShore(lakeId, lakeProj.fromX(sx), lakeProj.fromZ(sy));
    if (snapped) onChangeSpot(snapped);
  };

  const scrollShellRef = React.useRef<HTMLDivElement | null>(null);
  const stickyTopRef = React.useRef<HTMLDivElement | null>(null);
  const tackleDockRef = React.useRef<HTMLDivElement | null>(null);
  const dockSentinelRef = React.useRef<HTMLDivElement | null>(null);
  const [expandedTopH, setExpandedTopH] = useState(172);
  const [liveTopH, setLiveTopH] = useState(172);
  const [expandedDockH, setExpandedDockH] = useState(0);
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [isDockStuck, setIsDockStuck] = useState(false);
  const [setsExpandedInDock, setSetsExpandedInDock] = useState(false);
  const isHeaderCompactRef = React.useRef(false);
  const isDockStuckRef = React.useRef(false);
  isHeaderCompactRef.current = isHeaderCompact;
  isDockStuckRef.current = isDockStuck;

  useEffect(() => {
    const el = stickyTopRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      setLiveTopH(h);
      if (!isHeaderCompactRef.current) setExpandedTopH(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canReturnToGame, Boolean(onOpenPartyLobby), Boolean(activeParty), rodBroken, isReelBroken]);

  useEffect(() => {
    const el = tackleDockRef.current;
    if (!el) return;
    const measure = () => {
      if (!isDockStuckRef.current) {
        setExpandedDockH(Math.round(el.getBoundingClientRect().height));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rpgBonuses?.activeSets.length]);

  useEffect(() => {
    const scroller = scrollShellRef.current;
    if (!scroller) return;
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const st = scroller.scrollTop;
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      setIsHeaderCompact((prev) => (prev ? st >= 10 : st > 48 && maxScroll > 120));
      const topEl = stickyTopRef.current;
      const sentEl = dockSentinelRef.current;
      if (topEl && sentEl) {
        const topBottom = topEl.getBoundingClientRect().bottom;
        const sentTop = sentEl.getBoundingClientRect().top;
        setIsDockStuck((prev) => {
          const next = prev ? sentTop <= topBottom + 14 : sentTop <= topBottom + 2;
          if (prev && !next) setSetsExpandedInDock(false);
          return next;
        });
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(sync);
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    sync();
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <div ref={scrollShellRef} className="setup-scroll-shell">
        <div
          className="setup-screen"
          style={{ '--setup-sticky-top-h': `${liveTopH}px` } as React.CSSProperties}
        >
          {/* Constant in-flow spacer keeps document layout motionless during Tier 1 compaction */}
          <div className="setup-top-spacer" style={{ height: expandedTopH }} aria-hidden="true" />

          {/* TIER 1: FIXED UPPER HEADER */}
          <div
            ref={stickyTopRef}
            className={`setup-sticky-top ${isHeaderCompact ? 'is-scrolled' : ''} ${
              showSetupSettings || showMarketHint ? 'has-open-popover' : ''
            }`}
          >
            <div className="setup-sticky-top-inner">
            <header className="setup-header">
            <button
              type="button"
              className="setup-profile-trigger"
              onClick={onEditName}
              title="Edit angler name"
            >
              <span className="player-avatar-badge" aria-hidden="true">
                {(profile.name.trim()[0] || 'A').toUpperCase()}
              </span>
              <span className="player-greeting">
                <span className={`v15-collapse-row ${isHeaderCompact ? 'collapsed' : ''}`}>
                  <span>{t('setup.welcomeBack')}</span>
                </span>
                <strong>{profile.name}</strong>
              </span>
            </button>
            <div className="header-actions">
              {(rodBroken || isReelBroken) && (
                <button className="btn-repair" onClick={onRepairGear}>
                  <Wrench size={13} strokeWidth={1.8} /> {t('common.repair')}
                </button>
              )}
              <button
                type="button"
                className="fc-balance-pill"
                onClick={onOpenShop}
                title="Open Tackle Shop"
              >
                <Coins size={13} strokeWidth={1.9} className="text-gold" />{' '}
                {profile.coins.toLocaleString()}
              </button>
              {onOpenMarketplace && (
                <div className="market-btn-wrap">
                  <button
                    type="button"
                    className={`btn-icon-sm market-btn ${unclaimedSalesCount > 0 ? 'market-shine' : ''} ${showMarketHint ? 'market-hint-focus' : ''}`}
                    onClick={() => {
                      setShowMarketHint(false);
                      onOpenMarketplace();
                    }}
                    aria-label={t('mkt.title')}
                    title={t('mkt.title')}
                  >
                    <Store size={15} strokeWidth={1.8} />
                    {unclaimedSalesCount > 0 && <span className="market-dot" aria-hidden="true" />}
                  </button>
                  {showMarketHint && (
                    <button
                      type="button"
                      className="market-login-hint"
                      onClick={() => {
                        setShowMarketHint(false);
                        onOpenMarketplace();
                      }}
                    >
                      <Sparkles size={12} strokeWidth={2} className="market-login-hint-icon" />
                      <span>{t('mkt.loginHint')}</span>
                    </button>
                  )}
                </div>
              )}
              <button
                type="button"
                className={`btn-icon-sm ${showSetupSettings ? 'active' : ''}`}
                onClick={() => setShowSetupSettings((v) => !v)}
                aria-label="Settings"
                title="Graphics, Haptics & App"
              >
                <Settings size={15} strokeWidth={1.8} />
              </button>
              <button
                className="btn-white-pill desktop-only-cta"
                disabled={!canStartFishing}
                onClick={onStartFishing}
              >
                <Play size={13} strokeWidth={2.2} fill="currentColor" /> {t('setup.play')} {translateLakeName(lakeId, lang, true)}
              </button>
            </div>

            {showSetupSettings && (
              <div className="setup-settings-popover" onClick={(e) => e.stopPropagation()}>
                <div className="setup-settings-head">
                  <span>{t('common.settings')}</span>
                  <button
                    type="button"
                    className="btn-icon-sm"
                    style={{ width: 24, height: 24 }}
                    onClick={() => setShowSetupSettings(false)}
                    aria-label={t('common.close')}
                  >
                    <X size={13} strokeWidth={1.8} />
                  </button>
                </div>
                <div className="gfx-toggle-row" style={{ borderTop: 'none', paddingTop: 0 }}>
                  <span className="gfx-toggle-label">
                    <Sliders size={11} strokeWidth={1.7} /> {t('common.graphics')}
                  </span>
                  <div className="gfx-toggle-pills">
                    {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        className={`gfx-pill-btn ${graphicsQuality === q ? 'active' : ''}`}
                        onClick={() => onChangeGraphicsQuality(q)}
                      >
                        {q === 'medium' ? t('common.med') : q === 'low' ? t('common.low') : t('common.high')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lang-toggle-row">
                  <span className="gfx-toggle-label">{t('common.language')}</span>
                  <div className="gfx-toggle-pills">
                    {LANG_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        className={`lang-pill-btn ${lang === opt.code ? 'active' : ''}`}
                        onClick={() => setLang(opt.code)}
                      >
                        {opt.short}
                      </button>
                    ))}
                  </div>
                </div>
                {(onToggleMusic || onToggleSfx) && (
                  <div className="audio-toggle-row">
                    <button
                      type="button"
                      className={`hud-audio-btn music ${musicEnabled ? 'active' : ''}`}
                      onClick={onToggleMusic}
                    >
                      <Music size={13} strokeWidth={1.9} />
                      <span>{t('audio.music')}: {musicEnabled ? t('audio.on') : t('audio.off')}</span>
                    </button>
                    <button
                      type="button"
                      className={`hud-audio-btn ${sfxEnabled ? 'active' : ''}`}
                      onClick={onToggleSfx}
                    >
                      {sfxEnabled ? <Volume2 size={13} strokeWidth={1.9} /> : <VolumeX size={13} strokeWidth={1.9} />}
                      <span>{t('audio.sfx')}: {sfxEnabled ? t('audio.on') : t('audio.off')}</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="setup-settings-link"
                  onClick={() => {
                    window.location.href = '/haptics-test';
                  }}
                >
                  <span className="setup-settings-link-left">
                    <Vibrate size={13} strokeWidth={1.7} className="text-gold" />
                    {t('setup.hapticsDiag')}
                  </span>
                  <ChevronRight size={13} />
                </button>
                {!installPlatform.isNativeApp && !installPlatform.isIos && (
                  <a
                    href={ANDROID_APK_DOWNLOAD_URL}
                    download="Tevzavi-Android.apk"
                    className="setup-settings-link"
                  >
                    <span className="setup-settings-link-left">
                      <Download size={13} strokeWidth={1.7} className="text-gold" />
                      Android App (.apk)
                    </span>
                    <ChevronRight size={13} />
                  </a>
                )}
              </div>
            )}
          </header>

          {(canReturnToGame || onOpenPartyLobby) && (
            <div className="setup-sticky-quick-row">
              {canReturnToGame && onReturnToGame && (
                <button
                  type="button"
                  className="resume-game-bar"
                  disabled={!canStartFishing}
                  onClick={onReturnToGame}
                >
                  <span className="resume-game-left">
                    <Play size={14} strokeWidth={2.2} fill="currentColor" />
                    <strong>{t('setup.backToGame')}</strong>
                  </span>
                  <span className="resume-game-meta">
                    {canStartFishing
                      ? `${translateLakeName(lakeId, lang, true)} · ${spot.label}`
                      : t('setup.fixTackle')}
                  </span>
                </button>
              )}

              {onOpenPartyLobby && (
                <button
                  type="button"
                  className={`party-hub-card ${activeParty ? 'in-party' : ''}`}
                  onClick={onOpenPartyLobby}
                >
                  <div className="quick-hub-left">
                    <span className="quick-hub-icon cyan">
                      <Users size={15} strokeWidth={1.9} />
                    </span>
                    <div className="quick-hub-text">
                      <strong>{activeParty ? activeParty.name : t('setup.partyLobby')}</strong>
                      <span className={`v15-collapse-row ${isHeaderCompact ? 'collapsed' : ''}`}>
                        <span>
                          {activeParty
                            ? `${activeParty.memberIds.length}/4 ${t('setup.anglers')} · ${translateLakeName(activeParty.lakeId, lang, true)} · ${t('party.code')} ${activeParty.code}`
                            : t('setup.partySub')}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="quick-hub-right">
                    {activeParty ? (
                      <span className="quick-hub-badge cyan">
                        {activeParty.status === 'in_game' ? t('setup.live') : t('setup.lobby')} · {activeParty.memberIds.length}/4
                      </span>
                    ) : (
                      <span className="quick-hub-badge">{t('setup.joinHost')}</span>
                    )}
                    <ChevronRight size={14} />
                  </div>
                </button>
              )}
            </div>
          )}
            </div>
          </div>

          {!playable.ready && (
            <div className="empty-kit-banner stacked">
              <div className="empty-kit-head-row">
                <div>
                  <strong>One-Click Starter Setup</strong>
                  <p>
                    You have <strong>{profile.coins.toLocaleString()} FC</strong>. Missing:{' '}
                    <strong>{playable.missing.join(', ')}</strong>. Pick a starter kit or browse the shop:
                  </p>
                </div>
                <button className="btn-shop" onClick={onOpenShop}>
                  <ShoppingBag size={15} /> Open Shop
                </button>
              </div>
              <div className="starter-bundle-row">
                {STARTER_BUNDLES.map((b) => {
                  const cost = computeBundleRemainingCost(profile, b);
                  const canAfford = profile.coins >= cost;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`starter-bundle-btn ${canAfford ? '' : 'disabled'}`}
                      style={{ borderColor: b.accent }}
                      disabled={!canAfford}
                      onClick={() => onBuyStarterBundle(b.id)}
                    >
                      <strong style={{ color: b.accent }}>{b.title}</strong>
                      <span>{b.subtitle}</span>
                      <span className="starter-bundle-price">
                        <Coins size={12} /> {cost.toLocaleString()} FC
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {playable.ready && !rigCheck.ok && (
            <div className="empty-kit-banner">
              <div>
                <strong>{t('setup.sinkerRequired')}</strong>
                <p>{rigCheck.reason}</p>
              </div>
              <button className="btn-shop" onClick={onOpenShop}>
                <ShoppingBag size={15} /> {t('setup.buySinker')}
              </button>
            </div>
          )}

          {/* CINEMATIC FULL-BLEED HERO LAKE CARD (Swipeable across all 5 lakes) */}
          <section
            className="hero-lake-card"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              heroSwipeStartXRef.current = e.clientX;
              heroSwipeStartYRef.current = e.clientY;
            }}
            onPointerUp={(e) => {
              const startX = heroSwipeStartXRef.current;
              const startY = heroSwipeStartYRef.current;
              heroSwipeStartXRef.current = null;
              heroSwipeStartYRef.current = null;
              if (startX === null || startY === null) return;
              const dx = e.clientX - startX;
              const dy = e.clientY - startY;
              if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                cycleLake(dx < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => {
              heroSwipeStartXRef.current = null;
              heroSwipeStartYRef.current = null;
            }}
          >
            <img
              src={lakeCfg.thumbnailUrl}
              alt={lakeCfg.name}
              className="hero-lake-bg"
              loading="eager"
            />
            <div className="hero-lake-scrim" aria-hidden="true" />

            <div className="hero-lake-top">
              <div className="hero-status-group">
                <span className={`hero-live-pill ${scanner.source}`}>
                  <span className="scanner-live-dot" />
                  {scanner.weatherCondition === 'rain' || scanner.weatherCondition === 'storm' ? (
                    <CloudRain size={11} strokeWidth={2} />
                  ) : scanner.weatherCondition === 'clear' ? (
                    <Sun size={11} strokeWidth={2} />
                  ) : (
                    <Cloud size={11} strokeWidth={2} />
                  )}
                  {translateWeatherCondition(scanner.weatherCondition, lang)} · {scanner.waterTempC}°C
                </span>
                <button
                  type="button"
                  className="hero-refresh-btn"
                  onClick={onRefreshScanner}
                  disabled={scannerLoading}
                  title={`Refresh live ${lakeCfg.name} activity`}
                >
                  <RefreshCw size={12} strokeWidth={2} className={scannerLoading ? 'spin' : ''} />
                </button>
              </div>

              <div className="hero-ring-chip">
                <svg viewBox="0 0 100 100" className="hero-ring-svg">
                  <defs>
                    <linearGradient id="tevzaviRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#7c5cfc" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="7.5"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="url(#tevzaviRingGrad)"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.round(
                      (Math.max(0, Math.min(100, scanner.overallActivityScore)) / 100) * 263.89
                    )} 263.89`}
                    transform="rotate(-90 50 50)"
                  />
                </svg>
                <div className="hero-ring-val">
                  <strong>{scanner.overallActivityScore}%</strong>
                  <span>{translateActivityLevel(scanner.overallLevel, lang)}</span>
                </div>
              </div>
            </div>

            <div className="hero-lake-bottom">
              <div>
                <h2 className="hero-lake-title">{translateLakeName(lakeId, lang)}</h2>
                <p className="hero-lake-meta">
                  <button
                    type="button"
                    className="hero-spot-btn"
                    onClick={() => setActiveFolder('lake')}
                    title={t('setup.navSpot')}
                  >
                    <MapPin size={11} /> {spot.label}
                  </button>
                  <span>0–{getLakeMaxDepthM(lakeId)}m</span>
                  <span className="inline-icon">
                    <Wind size={11} /> {scanner.windSpeedKmh} km/h
                  </span>
                </p>
              </div>

              <div className="hero-cta-row">
                <button
                  type="button"
                  className="btn-white-pill"
                  disabled={!canStartFishing}
                  onClick={playable.ready && rigCheck.ok ? onStartFishing : onOpenShop}
                >
                  <Play size={13} strokeWidth={2.2} fill="currentColor" /> {t('setup.castNow')}
                </button>
                {onOpenLakePicker && (
                  <button
                    type="button"
                    className="btn-glass-pill"
                    onClick={onOpenLakePicker}
                  >
                    <Compass size={13} strokeWidth={2} /> {t('setup.changeLake')}
                  </button>
                )}
              </div>
            </div>

            {onChangeLake && !activeParty && ALL_LAKE_IDS.length > 1 && (
              <div className="hero-lake-pager" aria-label="Switch lake">
                <button
                  type="button"
                  className="hero-swipe-arrow"
                  onClick={() => cycleLake(-1)}
                  aria-label="Previous lake"
                >
                  <ChevronLeft size={13} strokeWidth={2.2} />
                </button>
                <div className="hero-pager-dots">
                  {ALL_LAKE_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`hero-pager-dot ${id === lakeId ? 'active' : ''}`}
                      onClick={() => onChangeLake(id)}
                      aria-label={`Select ${getLakeConfig(id).name}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="hero-swipe-arrow"
                  onClick={() => cycleLake(1)}
                  aria-label="Next lake"
                >
                  <ChevronRight size={13} strokeWidth={2.2} />
                </button>
              </div>
            )}
          </section>

          {/* 3-COLUMN BENTO STAT CARDS */}
          <div className="bento-stats-row">
            <div className="bento-stat-card cyan">
              <span className="bento-icon cyan">
                <Waves size={14} strokeWidth={2} />
              </span>
              <strong className="bento-val">
                {playable.ready ? `${report.maxCastDistanceM}m · ${report.totalWeightG}g` : '—'}
              </strong>
              <span className="bento-label">{t('setup.castRig')}</span>
            </div>
            <div className="bento-stat-card violet">
              <span className="bento-icon violet">
                <Activity size={14} strokeWidth={2} />
              </span>
              <strong className="bento-val">
                {playable.ready ? `${Math.round(report.tackleSensitivity * 100)}%` : '—'}
              </strong>
              <span className="bento-label">
                {playable.ready && !report.canFeelBottomTap ? t('setup.feelMuted') : t('setup.hapticFeel')}
              </span>
            </div>
            <div
              className={`bento-stat-card ${
                report.pikeBiteOffRiskLabel === 'Safe' ? 'ok' : 'danger'
              }`}
            >
              <span
                className={`bento-icon ${
                  report.pikeBiteOffRiskLabel === 'Safe' ? 'ok' : 'danger'
                }`}
              >
                {report.pikeBiteOffRiskLabel === 'Safe' ? (
                  <ShieldCheck size={14} strokeWidth={2} />
                ) : (
                  <ShieldAlert size={14} strokeWidth={2} />
                )}
              </span>
              <strong className="bento-val">
                {report.pikeBiteOffRiskLabel === 'Safe' ? t('common.safe') : t('common.extreme')}
              </strong>
              <span className="bento-label">{t('setup.pikeSafety')}</span>
            </div>
          </div>

          {/* COLLAPSIBLE SPECIES & TACTICS BAR */}
          <div className="intel-bar-wrap">
            <button
              type="button"
              className="intel-toggle-row"
              onClick={() => setShowScannerDetails((v) => !v)}
            >
              <span className="intel-toggle-left">
                <Sparkles size={12} className="text-cyan" />
                {scanner.source === 'scanner_live'
                  ? t('scanner.live')
                  : scanner.source === 'live'
                  ? t('scanner.weatherLive')
                  : t('scanner.baseline')}{' '}
                · {scanner.pressureHpa} hPa · {t('setup.speciesTactics')}
                {playable.ready && report.warnings.length > 0 && (
                  <span className="warn-count-pill">{report.warnings.length}</span>
                )}
              </span>
              {showScannerDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showScannerDetails && (
              <div className="intel-drawer">
                <div className="species-activity-strip" aria-label="Live species activity">
                  {lakeCfg.allowedSpecies.filter((spId) => spId !== 'goldfish').map((spId) => {
                    const score = scanner.speciesActivity[spId] ?? 0;
                    const shortLabel = translateSpeciesName(spId, lang);
                    const tone =
                      score === 0 ? 'off' : score >= 65 ? 'high' : score <= 38 ? 'low' : 'mid';
                    const isNative = Boolean(scanner.scannerNativeSpecies?.includes(spId));
                    return (
                      <span
                        key={spId}
                        className={`species-act-pill ${tone}`}
                        title={
                          isNative
                            ? 'Live from tbilisi-sea-scanner ecology model'
                            : 'Derived from live scanner bathymetry & weather'
                        }
                      >
                        <span className="species-act-name">{shortLabel}</span>
                        <strong className="species-act-pct">{score}%</strong>
                      </span>
                    );
                  })}
                </div>

                <p className="card-desc">
                  <strong>{t('setup.tactic')}:</strong>{' '}
                  {t(`tactic.${scanner.overallLevel}`)}
                </p>

                {playable.ready && report.warnings.length > 0 && (
                  <ul className="warning-list">
                    {report.warnings.map((w, idx) => (
                      <li key={idx}>
                        <AlertTriangle size={13} /> {w}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* QUICK ACCESS BENTO STRIP (WORKSHOP & LOOTBOXES) */}
          <div className="quick-hub-strip">
            <button
              type="button"
              className="quick-hub-card workshop"
              onClick={() => onOpenCustomize('rod')}
            >
              <div className="quick-hub-left">
                <span className="quick-hub-icon violet">
                  <Wrench size={15} strokeWidth={1.9} />
                </span>
                <div className="quick-hub-text">
                  <strong>{t('setup.workshop')}</strong>
                  <span>{t('setup.workshopSub')}</span>
                </div>
              </div>
              <div className="quick-hub-right">
                <ChevronRight size={14} />
              </div>
            </button>
            <button
              type="button"
              className="quick-hub-card lootbox"
              onClick={onOpenLootbox}
            >
              <div className="quick-hub-left">
                <span className="quick-hub-icon">
                  <Package size={15} strokeWidth={1.9} />
                </span>
                <div className="quick-hub-text">
                  <strong>{t('setup.lootboxes')}</strong>
                  <span>{t('setup.lootboxesSub')}</span>
                </div>
              </div>
              <div className="quick-hub-right">
                <span className="quick-hub-badge">
                  <KeyRound size={10} strokeWidth={2.2} /> {profile.lootboxKeys ?? 0}
                </span>
                <ChevronRight size={14} />
              </div>
            </button>
          </div>

          {/* v1.5 PROGRESSION BENTO STRIP (FISHPEDIA & CONTRACTS) */}
          {(onOpenFishpedia || onOpenContracts) && (
            <div className="v15-hub-strip">
              {onOpenFishpedia && (
                <button
                  type="button"
                  className="quick-hub-card fishpedia"
                  onClick={onOpenFishpedia}
                >
                  <div className="quick-hub-left">
                    <span className="quick-hub-icon cyan">
                      <BookOpen size={15} strokeWidth={1.9} />
                    </span>
                    <div className="quick-hub-text">
                      <strong>{t('fp.title')}</strong>
                      <span>{fishpediaBadge ?? t('fp.sub')}</span>
                    </div>
                  </div>
                  <div className="quick-hub-right">
                    {fishpediaClaimable > 0 && (
                      <span className="v15-claim-badge">+{fishpediaClaimable}</span>
                    )}
                    <ChevronRight size={14} />
                  </div>
                </button>
              )}
              {onOpenContracts && (
                <button
                  type="button"
                  className={`quick-hub-card contracts ${contractsClaimable > 0 ? 'has-claim' : ''}`}
                  onClick={onOpenContracts}
                >
                  <div className="quick-hub-left">
                    <span className="quick-hub-icon emerald">
                      <ScrollText size={15} strokeWidth={1.9} />
                    </span>
                    <div className="quick-hub-text">
                      <strong>{t('ct.title')}</strong>
                      <span>{contractsBadge ?? t('ct.sub')}</span>
                    </div>
                  </div>
                  <div className="quick-hub-right">
                    {contractsClaimable > 0 && (
                      <span className="v15-claim-badge">+{contractsClaimable}</span>
                    )}
                    <ChevronRight size={14} />
                  </div>
                </button>
              )}
            </div>
          )}

          {/* v1.5 LIVE TIMED EVENT BANNER (3-ANGLER THRESHOLD) */}
          {onOpenTimedEvents && timedEventBanner && (
            <button
              type="button"
              className={`v15-event-banner ${
                timedEventBanner.inWindow && timedEventBanner.activated
                  ? 'is-live'
                  : !timedEventBanner.inWindow
                  ? 'is-cooldown'
                  : ''
              }`}
              onClick={onOpenTimedEvents}
            >
              <div className="v15-ev-left">
                <span className="v15-ev-eyebrow">
                  {timedEventBanner.inWindow ? (
                    <>
                      <Radio size={11} />
                      {timedEventBanner.activated ? t('ev.liveNow') : t('ev.waiting')} ·{' '}
                      {timedEventBanner.targetMs != null ? (
                        <LiveCountdown targetMs={timedEventBanner.targetMs} />
                      ) : (
                        timedEventBanner.remainingLabel
                      )}
                    </>
                  ) : (
                    <>
                      <Timer size={11} /> {t('ev.nextIn')}{' '}
                      {timedEventBanner.targetMs != null ? (
                        <LiveCountdown targetMs={timedEventBanner.targetMs} />
                      ) : (
                        timedEventBanner.remainingLabel
                      )}
                    </>
                  )}
                </span>
                <strong className="v15-ev-title">
                  {timedEventBanner.title} · {timedEventBanner.lakeName}
                </strong>
              </div>
              <div className="v15-ev-right">
                {timedEventBanner.inWindow && (
                  <span className="v15-angler-pips">
                    <Users size={11} /> {timedEventBanner.participantCount}
                  </span>
                )}
                <ChevronRight size={14} />
              </div>
            </button>
          )}

          {/* TIER 2 SENTINEL & ZERO-JUMP FIXED TACKLE DOCK (ACTIVE SETS + 6-COL TACKLE TABS) */}
          <div ref={dockSentinelRef} className="setup-dock-sentinel" aria-hidden="true" />
          <div
            className="setup-dock-spacer"
            style={{ height: isDockStuck ? expandedDockH : 0 }}
            aria-hidden="true"
          />
          <div
            ref={tackleDockRef}
            className={`setup-sticky-tackle-dock ${isDockStuck ? 'is-stuck' : ''}`}
          >
            <div className="setup-sticky-dock-inner">
          {/* ACTIVE SET BONUSES SUMMARY */}
          {rpgBonuses && rpgBonuses.activeSets.length > 0 && (() => {
            const compactSets = isDockStuck && !setsExpandedInDock;
            return (
            <div className={`active-sets-card ${compactSets ? 'dock-compact' : ''}`}>
              {isDockStuck ? (
                <button
                  type="button"
                  className="active-sets-toggle-btn"
                  aria-expanded={setsExpandedInDock}
                  onClick={() => setSetsExpandedInDock((v) => !v)}
                >
                  <span className="active-sets-head" style={{ marginBottom: 0 }}>
                    <Sparkles size={compactSets ? 12 : 13} strokeWidth={2} />
                    {!compactSets && <span>{t('set.activeBonuses')}</span>}
                  </span>
                  {compactSets && (
                    <div className="active-sets-compact-pills">
                      {rpgBonuses.activeSets.map(({ setId, count }) => {
                        const def = getGearSetDef(setId);
                        if (!def) return null;
                        return (
                          <span
                            key={setId}
                            className="active-set-mini-pill"
                            style={{ borderColor: `${def.accentColor}88`, color: def.accentColor }}
                          >
                            <span>{def.shortName}</span>
                            <strong>{count}/4</strong>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <span
                    className={`active-sets-chevron ${setsExpandedInDock ? 'expanded' : ''}`}
                    aria-hidden="true"
                  >
                    <ChevronDown size={13} />
                  </span>
                </button>
              ) : (
                <div className="active-sets-head">
                  <Sparkles size={13} strokeWidth={2} />
                  <span>{t('set.activeBonuses')}</span>
                </div>
              )}
              <div className={`v15-collapse-row ${compactSets ? 'collapsed' : ''}`}>
                <div>
                  <div className="active-sets-list">
                    {rpgBonuses.activeSets.map(({ setId, count }) => {
                      const def = getGearSetDef(setId);
                      if (!def) return null;
                      return (
                        <div key={setId} className="active-set-row" style={{ borderColor: `${def.accentColor}66` }}>
                          <div className="active-set-title">
                            <strong style={{ color: def.accentColor }}>{def.name}</strong>
                            <span className="active-set-count">{count}/4</span>
                          </div>
                          <div className="active-set-tiers">
                            <span className={count >= 2 ? 'unlocked' : 'locked'}>
                              {formatSetPieceLabel(2, lang)}: {getLocalizedSetBonus(setId, 'two', lang)}
                            </span>
                            <span className={count >= 3 ? 'unlocked' : 'locked'}>
                              {formatSetPieceLabel(3, lang)}: {getLocalizedSetBonus(setId, 'three', lang)}
                            </span>
                            <span className={count >= 4 ? 'unlocked' : 'locked'}>
                              {formatSetPieceLabel(4, lang)}: {getLocalizedSetBonus(setId, 'four', lang)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            );
          })()}

          {/* COMPACT 6-COLUMN TACKLE FOLDER BAR (ZERO HORIZONTAL SCROLL) */}
          <div className="folder-bar sleek grid-6" role="tablist" aria-label="Fishing Inventory Folders">
            {(
              [
                {
                  id: 'rods',
                  icon: TackleRodIcon,
                  label: t('setup.tabRods'),
                  newCount: newCounts.rod,
                },
                {
                  id: 'reels',
                  icon: TackleReelIcon,
                  label: t('setup.tabReels'),
                  newCount: newCounts.reel,
                },
                {
                  id: 'lines',
                  icon: TackleBraidIcon,
                  label: t('setup.tabLines'),
                  newCount: newCounts.braid,
                },
                {
                  id: 'leaders',
                  icon: TackleLeaderIcon,
                  label: t('setup.tabLeaders'),
                  newCount: newCounts.leader,
                },
                {
                  id: 'lures',
                  icon: TackleLureIcon,
                  label: t('setup.tabLures'),
                  newCount: newCounts.lure,
                },
                {
                  id: 'sinkers',
                  icon: TackleSinkerIcon,
                  label: t('setup.tabSinkers'),
                  newCount: newCounts.rig,
                },
              ] as Array<{
                id: InventoryFolder;
                icon: React.ComponentType<{ size?: number; className?: string }>;
                label: string;
                newCount: number;
              }>
            ).map((f) => {
              const Icon = f.icon;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={activeFolder === f.id}
                  className={`folder-tab ${activeFolder === f.id ? 'active' : ''}`}
                  onClick={() => {
                    setInvQuery('');
                    setActiveFolder(f.id);
                  }}
                >
                  <span className="folder-tab-icon">
                    <Icon size={20} />
                  </span>
                  <span className="folder-tab-label">{f.label}</span>
                  {f.newCount > 0 && <span className="folder-tab-new-dot">{f.newCount}</span>}
                </button>
              );
            })}
          </div>
            </div>
          </div>

          {/* GENERAL INVENTORY SEARCH + NEW FILTER */}
          {activeFolder !== 'lake' && activeFolder !== 'presets' && (
            <div className="inv-search-bar-row">
              <div className={`inv-search-wrap ${invQuery.trim() ? 'has-query' : ''}`}>
                <Search size={14} strokeWidth={2} className="inv-search-ico" aria-hidden="true" />
                <input
                  type="search"
                  className="inv-search-input"
                  value={invQuery}
                  onChange={(e) => setInvQuery(e.target.value)}
                  placeholder={t('setup.searchPlaceholder')}
                  aria-label={t('setup.searchLabel')}
                  enterKeyHint="search"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
                {invQuery.trim().length > 0 && (
                  <div className="inv-search-right">
                    <span className="inv-search-count">{totalSearchHits}</span>
                    <button
                      type="button"
                      className="inv-search-clear"
                      onClick={() => setInvQuery('')}
                      aria-label={t('setup.clearSearch')}
                    >
                      <X size={13} strokeWidth={2.3} />
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`inv-new-filter-btn ${filterNewOnly ? 'active' : ''} ${totalNewCount > 0 ? 'has-new' : ''}`}
                aria-pressed={filterNewOnly}
                onClick={() => setFilterNewOnly((v) => !v)}
              >
                <span className="inv-new-dot" aria-hidden="true" />
                <span>{t('setup.filterNew')}</span>
                {totalNewCount > 0 && <span className="inv-new-count">{totalNewCount}</span>}
              </button>
            </div>
          )}

          {/* LONG PRESS HINT STRIP */}
          {activeFolder !== 'lake' && activeFolder !== 'presets' && (
            <div className="inventory-longpress-hint">
              <Info size={12} strokeWidth={2} />
              <span>{t('setup.longPressHint')}</span>
            </div>
          )}

          {/* UNIFIED CROSS-CATEGORY SEARCH / NEW FILTER RESULTS */}
          {isSearching && (
            <section className="card inv-search-results-card">
              <div className="card-head inv-search-head">
                <h2>
                  {filterNewOnly && !hasTextQuery ? (
                    <>
                      <Sparkles size={14} className="inline-mr" />
                      {t('setup.newItemsTitle')}
                      <span className="inv-search-count">{totalSearchHits}</span>
                    </>
                  ) : (
                    <>
                      <Search size={14} className="inline-mr" />
                      {t('setup.searchResults')}
                      {filterNewOnly && (
                        <span className="inv-new-active-tag">{t('setup.filterNew')}</span>
                      )}
                      <span className="inv-search-query-tag">“{invQuery.trim()}”</span>
                    </>
                  )}
                </h2>
                <button
                  type="button"
                  className="btn-ghost inv-search-reset-btn"
                  onClick={() => {
                    setInvQuery('');
                    setFilterNewOnly(false);
                  }}
                >
                  {t('mkt.clear')}
                </button>
              </div>

              {totalSearchHits === 0 ? (
                <div className="empty-folder-box">
                  {filterNewOnly && !hasTextQuery ? (
                    <>
                      <Sparkles size={22} strokeWidth={1.8} />
                      <p>{t('setup.newEmpty')}</p>
                      <button type="button" className="btn-shop" onClick={() => setFilterNewOnly(false)}>
                        {t('setup.showAll')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Search size={22} strokeWidth={1.8} />
                      <p>{t('setup.searchEmpty', { q: invQuery.trim() })}</p>
                      <button
                        type="button"
                        className="btn-shop"
                        onClick={() => {
                          setInvQuery('');
                          setFilterNewOnly(false);
                        }}
                      >
                        {t('setup.clearSearch')}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {searchResults.rods.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleRodIcon size={14} /> {t('setup.tabRods')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.rods.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.rods.map(({ key, spec: r, inst, matchedSetLabel }) => {
                          const active = inst && rodInstanceId ? inst.instanceId === rodInstanceId : r.id === loadout.rod.id;
                          const effRarity: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                          const rm = RARITY_META[effRarity];
                          const refund = inst ? getGearInstanceSellRefundFc(inst, r.priceFc) : getSellRefundFc('rod', r.id);
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                                style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : effRarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  {
                                    kind: 'rod',
                                    spec: r,
                                    instance: inst,
                                    active,
                                    refundFc: refund,
                                    onEquip: () => onChangeLoadout({ ...loadout, rod: r }, inst ? { rodInstanceId: inst.instanceId } : undefined),
                                  },
                                  () => onChangeLoadout({ ...loadout, rod: r }, inst ? { rodInstanceId: inst.instanceId } : undefined)
                                )}
                              >
                                {inst && isItemNew(profile, 'rod', inst.instanceId) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'rod', spec: r }} accentColor={getGearSetDef(inst?.setId)?.accentColor ?? rm.color} />
                                  <div className="gear-card-badge-col">
                                    <span
                                      className={`rarity-mini-tag ${effRarity === 'set' ? 'rarity-set' : ''}`}
                                      style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                    >
                                      {getGearSetDef(inst?.setId)
                                        ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                        : translateRarity(effRarity, lang)}
                                    </span>
                                  </div>
                                </div>
                                <div className="chip-title">{r.brand} {r.name}</div>
                                <div className="chip-sub">{r.minTestG}–{r.maxTestG}g · {ROD_ACTION_SHORT[r.action]}</div>
                                {((inst?.stats?.length ?? 0) > 0 || matchedSetLabel || (inst && getAnyMythicPerkId(inst))) && (() => {
                                  const rodMythic = inst ? getAnyMythicPerkId(inst) : null;
                                  const rodMythicLoc = rodMythic ? getLocalizedMythicPerk(rodMythic, lang) : null;
                                  return (
                                    <>
                                      <div className="chip-rpg-stats">
                                        {rodMythicLoc && (
                                          <span className={`mini-stat-chip mythic-stat ${textMatchesAnyToken(rodMythicLoc.label, searchTokens) ? 'search-hit' : ''}`}>
                                            <Sparkles size={9} strokeWidth={2.2} /> {rodMythicLoc.label}
                                          </span>
                                        )}
                                        {matchedSetLabel && (
                                          <span className="mini-stat-chip search-hit">✦ {matchedSetLabel}</span>
                                        )}
                                        {(inst?.stats ?? []).map((st) => {
                                          const lbl = formatStatLabel(st, lang);
                                          const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatStatLabel(st, 'en'), searchTokens);
                                          const isRare = getGearStatDef(st.id)?.tier === 'extra_rare';
                                          return (
                                            <span key={st.id} className={`mini-stat-chip ${isRare ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                              {lbl}
                                            </span>
                                          );
                                        })}
                                      </div>
                                      {rodMythicLoc && (
                                        <div className="mythic-card-desc">{rodMythicLoc.desc}</div>
                                      )}
                                    </>
                                  );
                                })()}
                              </button>
                              {refund > 0 && !isItemLocked(profile, 'rod', inst?.instanceId ?? r.id) && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem('rod', r.id, `${r.brand} ${r.name}`, refund, undefined, inst?.instanceId, {
                                      rarity: effRarity,
                                      setId: inst?.setId,
                                      basePriceFc: r.priceFc,
                                      investedUpgradeFc: inst?.investedUpgradeFc ?? 0,
                                    })
                                  }
                                >
                                  {t('setup.sellShort', { price: refund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchResults.reels.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleReelIcon size={14} /> {t('setup.tabReels')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.reels.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.reels.map(({ key, spec: r, inst, matchedSetLabel }) => {
                          const active = inst && reelInstanceId ? inst.instanceId === reelInstanceId : r.id === loadout.reel.id;
                          const effRarity: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                          const rm = RARITY_META[effRarity];
                          const hpPct = Math.round(reelDurability[r.id] ?? 100);
                          const refund = inst ? getGearInstanceSellRefundFc(inst, r.priceFc) : getSellRefundFc('reel', r.id);
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                                style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : effRarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  {
                                    kind: 'reel',
                                    spec: r,
                                    instance: inst,
                                    hpPct,
                                    active,
                                    refundFc: refund,
                                    onEquip: () => onChangeLoadout({ ...loadout, reel: r }, inst ? { reelInstanceId: inst.instanceId } : undefined),
                                  },
                                  () => onChangeLoadout({ ...loadout, reel: r }, inst ? { reelInstanceId: inst.instanceId } : undefined)
                                )}
                              >
                                {inst && isItemNew(profile, 'reel', inst.instanceId) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'reel', spec: r }} accentColor={getGearSetDef(inst?.setId)?.accentColor ?? rm.color} />
                                  <div className="gear-card-badge-col">
                                    <span
                                      className={`rarity-mini-tag ${effRarity === 'set' ? 'rarity-set' : ''}`}
                                      style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                    >
                                      {getGearSetDef(inst?.setId)
                                        ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                        : translateRarity(effRarity, lang)}
                                    </span>
                                  </div>
                                </div>
                                <div className="chip-title">{r.brand} {r.name}</div>
                                <div className="chip-sub">{r.size} · {r.maxDragKg} kg</div>
                                {((inst?.stats?.length ?? 0) > 0 || matchedSetLabel || (inst && getAnyMythicPerkId(inst))) && (() => {
                                  const reelMythic = inst ? getAnyMythicPerkId(inst) : null;
                                  const reelMythicLoc = reelMythic ? getLocalizedMythicPerk(reelMythic, lang) : null;
                                  return (
                                    <>
                                      <div className="chip-rpg-stats">
                                        {reelMythicLoc && (
                                          <span className={`mini-stat-chip mythic-stat ${textMatchesAnyToken(reelMythicLoc.label, searchTokens) ? 'search-hit' : ''}`}>
                                            <Sparkles size={9} strokeWidth={2.2} /> {reelMythicLoc.label}
                                          </span>
                                        )}
                                        {matchedSetLabel && (
                                          <span className="mini-stat-chip search-hit">✦ {matchedSetLabel}</span>
                                        )}
                                        {(inst?.stats ?? []).map((st) => {
                                          const lbl = formatStatLabel(st, lang);
                                          const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatStatLabel(st, 'en'), searchTokens);
                                          const isRare = getGearStatDef(st.id)?.tier === 'extra_rare';
                                          return (
                                            <span key={st.id} className={`mini-stat-chip ${isRare ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                              {lbl}
                                            </span>
                                          );
                                        })}
                                      </div>
                                      {reelMythicLoc && (
                                        <div className="mythic-card-desc">{reelMythicLoc.desc}</div>
                                      )}
                                    </>
                                  );
                                })()}
                              </button>
                              {refund > 0 && !isItemLocked(profile, 'reel', inst?.instanceId ?? r.id) && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem('reel', r.id, `${r.brand} ${r.name}`, refund, undefined, inst?.instanceId, {
                                      rarity: effRarity,
                                      setId: inst?.setId,
                                      basePriceFc: r.priceFc,
                                      investedUpgradeFc: inst?.investedUpgradeFc ?? 0,
                                    })
                                  }
                                >
                                  {t('setup.sellShort', { price: refund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchResults.braids.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleBraidIcon size={14} /> {t('setup.tabLines')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.braids.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.braids.map(({ key, spec: b, inst, matchedSetLabel }) => {
                          const active = inst && braidInstanceId ? inst.instanceId === braidInstanceId : b.id === loadout.braid.id;
                          const effRarity: ItemRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                          const rm = RARITY_META[effRarity];
                          const refund = inst ? getBraidInstanceSellRefundFc(inst, b.priceFc) : getSellRefundFc('braid', b.id);
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                                style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : effRarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  {
                                    kind: 'braid',
                                    spec: b,
                                    instance: inst,
                                    active,
                                    refundFc: refund,
                                    onEquip: () => onChangeLoadout({ ...loadout, braid: b }, inst ? { braidInstanceId: inst.instanceId } : undefined),
                                  },
                                  () => onChangeLoadout({ ...loadout, braid: b }, inst ? { braidInstanceId: inst.instanceId } : undefined)
                                )}
                              >
                                {inst && isItemNew(profile, 'braid', inst.instanceId) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'braid', spec: b }} accentColor={getGearSetDef(inst?.setId)?.accentColor ?? rm.color} />
                                  <div className="gear-card-badge-col">
                                    <span
                                      className={`rarity-mini-tag ${effRarity === 'set' ? 'rarity-set' : ''}`}
                                      style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                    >
                                      {getGearSetDef(inst?.setId)
                                        ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                        : translateRarity(effRarity, lang)}
                                    </span>
                                  </div>
                                </div>
                                <div className="chip-title">{b.brand} {b.label}</div>
                                <div className="chip-sub">PE #{b.pe} · {b.breakKg} kg</div>
                                {((inst?.stats?.length ?? 0) > 0 || matchedSetLabel || (inst && getAnyMythicPerkId(inst))) && (() => {
                                  const brMythic = inst ? getAnyMythicPerkId(inst) : null;
                                  const brMythicLoc = brMythic ? getLocalizedMythicPerk(brMythic, lang) : null;
                                  return (
                                    <>
                                      <div className="chip-rpg-stats">
                                        {brMythicLoc && (
                                          <span className={`mini-stat-chip mythic-stat ${textMatchesAnyToken(brMythicLoc.label, searchTokens) ? 'search-hit' : ''}`}>
                                            <Sparkles size={9} strokeWidth={2.2} /> {brMythicLoc.label}
                                          </span>
                                        )}
                                        {matchedSetLabel && (
                                          <span className="mini-stat-chip search-hit">✦ {matchedSetLabel}</span>
                                        )}
                                        {(inst?.stats ?? []).map((st) => {
                                          const lbl = formatBraidStatLabel(st, lang);
                                          const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatBraidStatLabel(st, 'en'), searchTokens);
                                          const def = getBraidStatDef(st.id);
                                          const isRare = def?.tier === 'chase' || def?.tier === 'rare';
                                          return (
                                            <span key={st.id} className={`mini-stat-chip ${isRare ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                              {lbl}
                                            </span>
                                          );
                                        })}
                                      </div>
                                      {brMythicLoc && (
                                        <div className="mythic-card-desc">{brMythicLoc.desc}</div>
                                      )}
                                    </>
                                  );
                                })()}
                              </button>
                              {refund > 0 && !isItemLocked(profile, 'braid', inst?.instanceId ?? b.id) && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem('braid', b.id, `${b.brand} ${b.label}`, refund, undefined, inst?.instanceId, {
                                      rarity: effRarity,
                                      setId: inst?.setId,
                                      basePriceFc: b.priceFc,
                                    })
                                  }
                                >
                                  {t('setup.sellShort', { price: refund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchResults.leaders.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleLeaderIcon size={14} /> {t('setup.tabLeaders')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.leaders.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.leaders.map(({ key, spec: ld, inst }) => {
                          const isInf = ld.id === 'none';
                          const active = inst && leaderInstanceId ? inst.instanceId === leaderInstanceId : ld.id === loadout.leader.id && (!inst || !leaderInstanceId);
                          const rarity: ItemRarity = inst?.rarity ?? 'basic';
                          const rm = RARITY_META[rarity] ?? RARITY_META.basic;
                          const isIndest =
                            rarity === 'mythic' ||
                            hasTerminalStat(inst?.stats, 'term_indestructible');
                          const mythicStatId =
                            rarity === 'mythic' ? getMythicStatId(inst?.stats) : null;
                          const mythicLoc = mythicStatId
                            ? getLocalizedTerminalStat(mythicStatId, lang)
                            : null;
                          const qty = inst ? inst.qty : getLeaderStockQty(profile, ld.id);
                          const durPct = isIndest ? 100 : Math.round(inst ? inst.durability : getLeaderDurability(profile, ld.id));
                          const innate = formatLeaderBonuses(ld, t);
                          const isLocked = Boolean(!isInf && inst?.instanceId && isItemLocked(profile, 'leader', inst.instanceId));
                          const unitRefund = isInf
                            ? 0
                            : inst
                            ? getTerminalInstanceSellRefundFc(inst, ld.priceFc, ld.packSize)
                            : getSellRefundFc('leader', ld.id);
                          const batchRefund = unitRefund * Math.max(1, qty);
                          const stackBasePriceFc = Math.max(1, Math.round((ld.priceFc / Math.max(1, ld.packSize)) * Math.max(1, qty)));
                          const newKey = inst?.instanceId ?? ld.id;
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${rarity}`}
                                style={active ? { borderColor: rm.color } : rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  {
                                    kind: 'leader',
                                    spec: ld,
                                    instance: inst,
                                    qty: isInf ? undefined : qty,
                                    durability: isInf ? 100 : durPct,
                                    active,
                                    refundFc: batchRefund,
                                    onEquip: () => onChangeLoadout({ ...loadout, leader: ld }, { leaderInstanceId: inst?.instanceId }),
                                  },
                                  () => onChangeLoadout({ ...loadout, leader: ld }, { leaderInstanceId: inst?.instanceId })
                                )}
                              >
                                {!isInf && isItemNew(profile, 'leader', newKey) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'leader', spec: ld }} accentColor={rm.color} />
                                  <div className="gear-card-badge-col">
                                    {!isInf && (
                                      <span className="rarity-mini-tag" style={{ color: rm.color, borderColor: rm.borderColor }}>
                                        {translateRarity(rarity, lang)}
                                      </span>
                                    )}
                                    <span className={`term-stock-pill ${isInf ? 'inf' : ''}`}>{isInf ? '∞' : `×${qty}`}</span>
                                  </div>
                                </div>
                                <div className="chip-title">{ld.name}</div>
                                <div className="chip-sub">{!isInf ? `${ld.breakKg} kg · ` : ''}{t('setup.pikeCut', { pct: Math.round(ld.pikeBiteOffChance * 100) })}</div>
                                {mythicLoc && (
                                  <div className="chip-sub mythic-card-desc">{mythicLoc.desc}</div>
                                )}
                                {(innate.length > 0 || (inst?.stats?.length ?? 0) > 0) && (
                                  <div className="chip-rpg-stats term-bonuses">
                                    {innate.map((lbl, i) => (
                                      <span key={`in_${i}`} className={`mini-stat-chip innate ${textMatchesAnyToken(lbl, searchTokens) ? 'search-hit' : ''}`}>{lbl}</span>
                                    ))}
                                    {(inst?.stats ?? []).map((st) => {
                                      const lbl = formatTerminalStatLabel(st, lang);
                                      const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatTerminalStatLabel(st, 'en'), searchTokens);
                                      const def = getTerminalStatDef(st.id);
                                      const isMythic = def?.tier === 'mythic';
                                      const isRare = def?.tier === 'chase' || def?.tier === 'rare';
                                      return (
                                        <span key={st.id} className={`mini-stat-chip ${isMythic ? 'mythic-stat' : isRare ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                          {(isMythic || isRare) && <Sparkles size={9} />}
                                          {lbl}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </button>
                              {batchRefund > 0 && !isLocked && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem(
                                      'leader',
                                      ld.id,
                                      qty > 1 ? `×${qty} ${ld.name}` : `1× ${ld.name}`,
                                      batchRefund,
                                      undefined,
                                      inst?.instanceId,
                                      { rarity, basePriceFc: stackBasePriceFc, qty, unitRefundFc: unitRefund }
                                    )
                                  }
                                >
                                  {t('setup.sellShort', { price: batchRefund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchResults.lures.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleLureIcon size={14} /> {t('setup.tabLures')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.lures.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.lures.map(({ key, spec: lure, stack, matchedSetLabel }) => {
                          const active = lureStackKey ? key === lureStackKey : lure.id === loadout.lure.id && stack.colorId === loadout.lureColorId;
                          const col = getLureColorById(stack.colorId, lure.category);
                          const effRarity: ItemRarity = stack.setId ? 'set' : stack.rarity ?? 'basic';
                          const rm = RARITY_META[effRarity];
                          const refund = getLureStackSellRefundFc(stack, lure);
                          const equipLure = () => {
                            if (!lure.supportsRig) {
                              setLureTab(lure.category);
                              onChangeLoadout(
                                { ...loadout, lure, lureColorId: stack.colorId, rig: RIGS[0], weight: WEIGHTS[0] },
                                { lureStackKey: key }
                              );
                              return;
                            }
                            const activeLeaderIsMythic = Boolean(
                              leaderInstanceId &&
                                profile.leaderInstances?.some(
                                  (i) => i.instanceId === leaderInstanceId && isMythicTerminalInstance(i)
                                )
                            );
                            const ownedInstRow =
                              (rigInstanceId ? ownedRigRows.find((r) => r.inst?.instanceId === rigInstanceId && (!activeLeaderIsMythic || !isMythicTerminalInstance(r.inst))) : undefined) ??
                              ownedRigRows.find((r) => r.rg.id === loadout.rig.id && (!activeLeaderIsMythic || !isMythicTerminalInstance(r.inst))) ??
                              (activeLeaderIsMythic ? ownedRigRows.find((r) => !isMythicTerminalInstance(r.inst)) : undefined) ??
                              ownedRigRows[0];
                            const nextRig = ownedInstRow?.rg ?? RIGS[0];
                            const nextWeight =
                              (ownedInstRow?.inst?.weightId
                                ? WEIGHTS.find((w) => w.id === ownedInstRow.inst?.weightId && w.grams > 0)
                                : undefined) ??
                              (loadout.weight.grams > 0 ? loadout.weight : WEIGHTS[0]);
                            setLureTab(lure.category);
                            onChangeLoadout(
                              { ...loadout, lure, lureColorId: stack.colorId, rig: nextRig, weight: nextWeight },
                              { lureStackKey: key, rigInstanceId: ownedInstRow?.inst?.instanceId }
                            );
                          };
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                                style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : effRarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  { kind: 'lure', spec: lure, stack, active, refundFc: refund, onEquip: equipLure },
                                  equipLure
                                )}
                              >
                                {isItemNew(profile, 'lure', key) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'lure', spec: lure, colorId: stack.colorId }} accentColor={getGearSetDef(stack.setId)?.accentColor ?? rm.color} />
                                  <div className="gear-card-badge-col">
                                    <span
                                      className={`rarity-mini-tag ${effRarity === 'set' ? 'rarity-set' : ''}`}
                                      style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                    >
                                      {getGearSetDef(stack.setId)
                                        ? `${translateRarity('set', lang)} · ${getGearSetDef(stack.setId)?.shortName}`
                                        : translateRarity(effRarity, lang)}
                                    </span>
                                    <span className="term-stock-pill">×{stack.qty}</span>
                                  </div>
                                </div>
                                <div className="chip-title">{lure.name}</div>
                                <div className="chip-sub">{col.shortName} · {lure.weightG}g · {lure.lengthMm}mm</div>
                                {((stack.stats?.length ?? 0) > 0 || matchedSetLabel) && (
                                  <div className="chip-rpg-stats">
                                    {matchedSetLabel && (
                                      <span className="mini-stat-chip search-hit">✦ {matchedSetLabel}</span>
                                    )}
                                    {(stack.stats ?? []).map((ls) => {
                                      const lbl = formatLureStatLabel(ls, lang);
                                      const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatLureStatLabel(ls, 'en'), searchTokens);
                                      const isChase = Boolean(getLureStatDef(ls.id)?.isChase);
                                      return (
                                        <span key={ls.id} className={`mini-stat-chip ${isChase ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                          {isChase && <Sparkles size={9} />}
                                          {lbl}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </button>
                              {refund > 0 && !isItemLocked(profile, 'lure', key) && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem('lure', lure.id, `${lure.name} (${col.shortName})`, refund, stack.colorId, key, {
                                      rarity: effRarity,
                                      setId: stack.setId,
                                      basePriceFc: lure.priceFc,
                                    })
                                  }
                                >
                                  {t('setup.sellShort', { price: refund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchResults.rigs.length > 0 && (
                    <div className="inv-search-group">
                      <div className="inv-search-group-head">
                        <span className="inv-search-group-title">
                          <TackleSinkerIcon size={14} /> {t('setup.sinkerRigType')}
                        </span>
                        <span className="inv-search-group-count">{searchResults.rigs.length}</span>
                      </div>
                      <div className="chip-grid-2">
                        {searchResults.rigs.map(({ key, spec: rg, inst }) => {
                          const active = inst && rigInstanceId ? inst.instanceId === rigInstanceId : rg.id === loadout.rig.id && (!inst || !rigInstanceId);
                          const rarity: ItemRarity = inst?.rarity ?? 'basic';
                          const rm = RARITY_META[rarity] ?? RARITY_META.basic;
                          const isIndest =
                            rarity === 'mythic' ||
                            hasTerminalStat(inst?.stats, 'term_indestructible');
                          const mythicStatId =
                            rarity === 'mythic' ? getMythicStatId(inst?.stats) : null;
                          const mythicLoc = mythicStatId
                            ? getLocalizedTerminalStat(mythicStatId, lang)
                            : null;
                          const qty = inst ? inst.qty : getRigStockQty(profile, rg.id);
                          const durPct = isIndest ? 100 : Math.round(inst ? inst.durability : getRigDurability(profile, rg.id));
                          const innate = formatRigBonuses(rg, t);
                          const isLocked = Boolean(inst?.instanceId && isItemLocked(profile, 'rig', inst.instanceId));
                          const unitRefund = inst
                            ? getTerminalInstanceSellRefundFc(inst, rg.priceFc, rg.packSize)
                            : getSellRefundFc('rig', rg.id);
                          const batchRefund = unitRefund * Math.max(1, qty);
                          const stackBasePriceFc = Math.max(1, Math.round((rg.priceFc / Math.max(1, rg.packSize)) * Math.max(1, qty)));
                          const newKey = inst?.instanceId ?? rg.id;
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                type="button"
                                className={`select-chip ${active ? 'active' : ''} rarity-${rarity}`}
                                style={active ? { borderColor: rm.color } : rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                {...makeLongPressProps(
                                  {
                                    kind: 'rig',
                                    spec: rg,
                                    instance: inst,
                                    qty,
                                    durability: durPct,
                                    active,
                                    refundFc: batchRefund,
                                    onEquip: () => {
                                      if (!loadout.lure.supportsRig) return;
                                      onChangeLoadout({ ...loadout, rig: rg }, { rigInstanceId: inst?.instanceId });
                                    },
                                  },
                                  () => {
                                    if (!loadout.lure.supportsRig) return;
                                    onChangeLoadout({ ...loadout, rig: rg }, { rigInstanceId: inst?.instanceId });
                                  }
                                )}
                              >
                                {isItemNew(profile, 'rig', newKey) && (
                                  <span className="new-item-badge">{t('common.new')}</span>
                                )}
                                <div className="gear-card-visual-row">
                                  <ItemThumbnail item={{ kind: 'rig', spec: rg }} accentColor={rarity !== 'basic' ? rm.color : '#a78bfa'} size="sm" />
                                  <div className="gear-card-badge-col">
                                    <span className="rarity-mini-tag" style={{ color: rm.color, borderColor: rm.borderColor }}>
                                      {translateRarity(rarity, lang)}
                                    </span>
                                    <span className="term-stock-pill">×{qty}</span>
                                  </div>
                                </div>
                                <div className="chip-title">
                                  {inst?.weightG && inst.weightG > 0 && <span className="rig-wt-tag">{inst.weightG}g</span>}
                                  {rg.name}
                                </div>
                                {mythicLoc && (
                                  <div className="chip-sub mythic-card-desc">{mythicLoc.desc}</div>
                                )}
                                {(innate.length > 0 || (inst?.stats?.length ?? 0) > 0) && (
                                  <div className="chip-rpg-stats term-bonuses">
                                    {innate.map((lbl, i) => (
                                      <span key={`in_${i}`} className={`mini-stat-chip innate ${textMatchesAnyToken(lbl, searchTokens) ? 'search-hit' : ''}`}>{lbl}</span>
                                    ))}
                                    {(inst?.stats ?? []).map((st) => {
                                      const lbl = formatTerminalStatLabel(st, lang);
                                      const hit = textMatchesAnyToken(lbl, searchTokens) || textMatchesAnyToken(formatTerminalStatLabel(st, 'en'), searchTokens);
                                      const def = getTerminalStatDef(st.id);
                                      const isMythic = def?.tier === 'mythic';
                                      const isRare = def?.tier === 'chase' || def?.tier === 'rare';
                                      return (
                                        <span key={st.id} className={`mini-stat-chip ${isMythic ? 'mythic-stat' : isRare ? 'extra-rare' : ''} ${hit ? 'search-hit' : ''}`}>
                                          {(isMythic || isRare) && <Sparkles size={9} />}
                                          {lbl}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </button>
                              {batchRefund > 0 && !isLocked && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem(
                                      'rig',
                                      rg.id,
                                      qty > 1 ? `×${qty} ${rg.name}` : `1× ${rg.name}`,
                                      batchRefund,
                                      undefined,
                                      inst?.instanceId,
                                      { rarity, basePriceFc: stackBasePriceFc, qty, unitRefundFc: unitRefund }
                                    )
                                  }
                                >
                                  {t('setup.sellShort', { price: batchRefund })}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {!isSearching && (
            <>
          {/* TACKLE PRESETS */}
          {activeFolder === 'presets' && onSavePreset && onDeletePreset && onApplyPreset && (
            <PresetsPanel
              profile={profile}
              loadout={loadout}
              rodInstanceId={rodInstanceId}
              reelInstanceId={reelInstanceId}
              braidInstanceId={braidInstanceId}
              leaderInstanceId={leaderInstanceId}
              rigInstanceId={rigInstanceId}
              lureStackKey={lureStackKey}
              activePresetId={activePreset?.id ?? null}
              onSavePreset={onSavePreset}
              onDeletePreset={onDeletePreset}
              onApplyPreset={onApplyPreset}
            />
          )}

          {/* OWNED RODS */}
          {activeFolder === 'rods' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.spinningRods')}</h2>
                {ownedRods.length > 0 && (
                  <span
                    className={`status-pill ${
                      report.rodStatus === 'optimal'
                        ? 'ok'
                        : report.rodStatus === 'under'
                        ? 'warn'
                        : 'danger'
                    }`}
                  >
                    {report.rodStatus === 'optimal' ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <AlertTriangle size={14} />
                    )}
                    {loadout.rod.brand} {loadout.rod.name} ·{' '}
                    {rpgBonuses?.mythicOmniTest
                      ? '0.1–100g'
                      : `${loadout.rod.minTestG}–${loadout.rod.maxTestG}g`}
                  </span>
                )}
              </div>

              {ownedRods.length === 0 ? (
                <div className="empty-folder-box">
                  <p>{t('setup.noRods')}</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> {t('setup.buyRods')}
                  </button>
                </div>
              ) : (
                <>
                  <RodSortBar value={rodSort} onChange={handleRodSortChange} />
                  <div className="chip-grid-2">
                    {(profile.rodInstances && profile.rodInstances.length > 0
                      ? profile.rodInstances
                          .map((inst) => ({
                            inst,
                            r: RODS.find((x) => x.id === inst.baseId),
                          }))
                          .filter((x) => Boolean(x.r))
                      : ownedRods.map((r) => ({ inst: undefined, r }))
                    )
                      .sort((a, b) =>
                        compareRods(
                          a.r!,
                          b.r!,
                          rodSort,
                          a.inst?.instanceId ?? a.r!.id,
                          b.inst?.instanceId ?? b.r!.id,
                          a.inst,
                          b.inst
                        )
                      )
                      .map(({ inst, r }) => {
                            if (!r) return null;
                            const active = inst && rodInstanceId
                              ? inst.instanceId === rodInstanceId
                              : r.id === loadout.rod.id;
                            const effRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                            const rm = RARITY_META[effRarity];
                            const upCount = getUpgradeCount(inst);
                            const refund = inst
                              ? getGearInstanceSellRefundFc(inst, r.priceFc)
                              : getSellRefundFc('rod', r.id);
                            return (
                              <div key={inst?.instanceId ?? r.id} className="gear-chip-wrap">
                                <button
                                  className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                                  style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : inst && inst.rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                  {...makeLongPressProps(
                                    {
                                      kind: 'rod',
                                      spec: r,
                                      instance: inst,
                                      active,
                                      refundFc: refund,
                                      onEquip: () =>
                                        onChangeLoadout(
                                          { ...loadout, rod: r },
                                          inst ? { rodInstanceId: inst.instanceId } : undefined
                                        ),
                                    },
                                    () => {
                                      onChangeLoadout(
                                        { ...loadout, rod: r },
                                        inst ? { rodInstanceId: inst.instanceId } : undefined
                                      );
                                    }
                                  )}
                                >
                                  {inst && isItemNew(profile, 'rod', inst.instanceId) && (
                                    <span className="new-item-badge">{t('common.new')}</span>
                                  )}
                                  <div className="gear-card-visual-row">
                                    <ItemThumbnail
                                      item={{ kind: 'rod', spec: r, instance: inst }}
                                      accentColor={
                                        getGearSetDef(inst?.setId)?.accentColor ?? rm.color
                                      }
                                    />
                                    <div className="gear-card-badge-col">
                                      <span
                                        className={`rarity-mini-tag rarity-${effRarity}`}
                                        style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                      >
                                        {getGearSetDef(inst?.setId)
                                          ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                          : translateRarity(inst?.rarity ?? 'basic', lang)}
                                      </span>
                                      <span
                                        className={`rod-action-pill compact action-${r.action}`}
                                        title={translateRodAction(r.action, lang)}
                                      >
                                        <span className="rod-act-code">{ROD_ACTION_SHORT[r.action]}</span>
                                      </span>
                                      {upCount > 0 && (
                                        <span className="upgrade-mini-tag">
                                          {upCount}/{MAX_ITEM_UPGRADES}
                                        </span>
                                      )}
                                      {inst && (inst.temperLevel ?? 0) > 0 && (
                                        <span className="temper-mini-tag">
                                          ★{inst.temperLevel}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="chip-title">
                                    {r.brand} {r.name}
                                  </div>
                                  <div className="chip-sub">
                                    {translatePowerClass(r.powerLabel, lang)} ({r.minTestG}–{r.maxTestG} g) · {r.lengthM.toFixed(2)} m · {t('setup.sens')}{' '}
                                    {Math.round(r.sensitivity * 100)}%
                                  </div>
                                  {inst && (inst.stats.length > 0 || getAnyMythicPerkId(inst)) && (() => {
                                    const mId = getAnyMythicPerkId(inst);
                                    const mLoc = mId ? getLocalizedMythicPerk(mId, lang) : null;
                                    return (
                                      <>
                                        <div className="chip-rpg-stats">
                                          {mLoc && (
                                            <span className="mini-stat-chip mythic-stat">
                                              <Sparkles size={9} strokeWidth={2.2} /> {mLoc.label}
                                            </span>
                                          )}
                                          {inst.stats.map((st) => {
                                            const def = getGearStatDef(st.id);
                                            return (
                                              <span
                                                key={st.id}
                                                className={`mini-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                                              >
                                                {def?.tier === 'extra_rare' ? <Sparkles size={9} strokeWidth={2} /> : null}
                                                {formatStatLabel(st, lang)}
                                              </span>
                                            );
                                          })}
                                        </div>
                                        {mLoc && <div className="mythic-card-desc">{mLoc.desc}</div>}
                                      </>
                                    );
                                  })()}
                                </button>
                                <div className="chip-action-row">
                                  {inst && (
                                    <button
                                      type="button"
                                      className="btn-ws-chip"
                                      onClick={() => {
                                        onChangeLoadout(
                                          { ...loadout, rod: r },
                                          { rodInstanceId: inst.instanceId }
                                        );
                                        onOpenCustomize('rod');
                                      }}
                                    >
                                      <Wrench size={10} /> {upCount}/5
                                    </button>
                                  )}
                                  {refund > 0 && (
                                    <button
                                      type="button"
                                      className="btn-sell-chip"
                                      onClick={() =>
                                        requestSellItem('rod', r.id, `${r.brand} ${r.name}`, refund, undefined, inst?.instanceId, {
                                          rarity: inst?.rarity,
                                          setId: inst?.setId,
                                          basePriceFc: r.priceFc,
                                          investedUpgradeFc: inst?.investedUpgradeFc,
                                        })
                                      }
                                    >
                                      <Coins size={10} /> +{refund}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                  </div>
                  <p className="card-desc">{loadout.rod.description}</p>
                </>
              )}
            </section>
          )}

          {/* OWNED REELS */}
          {activeFolder === 'reels' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.spinningReels')}</h2>
                {ownedReels.length > 0 && (
                  <span className="meta-pill">
                    {t('hud.drag')} {report.effectiveMaxDragKg}kg · {report.effectiveRetrieveCmPerTurn}{t('setup.cmTurn')} ·{' '}
                    {Math.round(currentReelHp)}%
                  </span>
                )}
              </div>

              {ownedReels.length === 0 ? (
                <div className="empty-folder-box">
                  <p>{t('setup.noReels')}</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> {t('setup.buyReels')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="sub-label">
                    <Gauge size={14} /> {t('setup.gearRatio')} ({loadout.gearRatio.name})
                  </div>
                  <div className="chip-grid-4" style={{ marginBottom: 10 }}>
                    {REEL_GEAR_RATIOS.map((gr) => {
                      const active = gr.id === loadout.gearRatio.id;
                      const cmTurn = Math.round(
                        loadout.reel.retrieveCmPerTurn * gr.retrieveMultiplier
                      );
                      return (
                        <button
                          key={gr.id}
                          className={`select-chip compact ${active ? 'active' : ''}`}
                          onClick={() => onChangeLoadout({ ...loadout, gearRatio: gr })}
                        >
                          <div className="chip-title">
                            {gr.code} {gr.ratio}:1
                          </div>
                          <div className="chip-sub">{cmTurn} {t('setup.cmTurn')}</div>
                        </button>
                      );
                    })}
                  </div>

                  <ReelSortBar value={reelSort} onChange={handleReelSortChange} />
                  <div className="chip-grid-2">
                    {(profile.reelInstances && profile.reelInstances.length > 0
                      ? profile.reelInstances
                          .map((inst) => ({
                            inst,
                            rl: REELS.find((x) => x.id === inst.baseId),
                          }))
                          .filter((x) => Boolean(x.rl))
                      : ownedReels.map((rl) => ({ inst: undefined, rl }))
                    )
                      .sort((a, b) =>
                        compareReels(
                          a.rl!,
                          b.rl!,
                          reelSort,
                          a.inst?.instanceId ?? a.rl!.id,
                          b.inst?.instanceId ?? b.rl!.id,
                          a.inst,
                          b.inst
                        )
                      )
                      .map(({ inst, rl }) => {
                            if (!rl) return null;
                            const active = inst && reelInstanceId
                              ? inst.instanceId === reelInstanceId
                              : rl.id === loadout.reel.id;
                            const hp = Math.round(reelDurability[rl.id] ?? 100);
                            const effRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                            const rm = RARITY_META[effRarity];
                            const upCount = getUpgradeCount(inst);
                            const refund = inst
                              ? getGearInstanceSellRefundFc(inst, rl.priceFc)
                              : getSellRefundFc('reel', rl.id);
                            return (
                              <div key={inst?.instanceId ?? rl.id} className="gear-chip-wrap">
                                <button
                                  className={`select-chip ${active ? 'active' : ''} ${hp <= 0 ? 'broken' : ''} rarity-${effRarity}`}
                                  style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : inst && inst.rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                                  {...makeLongPressProps(
                                    {
                                      kind: 'reel',
                                      spec: rl,
                                      instance: inst,
                                      hpPct: hp,
                                      active,
                                      refundFc: refund,
                                      onEquip: () =>
                                        onChangeLoadout(
                                          { ...loadout, reel: rl },
                                          inst ? { reelInstanceId: inst.instanceId } : undefined
                                        ),
                                    },
                                    () => {
                                      onChangeLoadout(
                                        { ...loadout, reel: rl },
                                        inst ? { reelInstanceId: inst.instanceId } : undefined
                                      );
                                    }
                                  )}
                                >
                                  {inst && isItemNew(profile, 'reel', inst.instanceId) && (
                                    <span className="new-item-badge">{t('common.new')}</span>
                                  )}
                                  <div className="gear-card-visual-row">
                                    <ItemThumbnail
                                      item={{ kind: 'reel', spec: rl, instance: inst }}
                                      accentColor={
                                        getGearSetDef(inst?.setId)?.accentColor ?? rm.color
                                      }
                                    />
                                    <div className="gear-card-badge-col">
                                      <span
                                        className={`rarity-mini-tag rarity-${effRarity}`}
                                        style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                      >
                                        {getGearSetDef(inst?.setId)
                                          ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                          : translateRarity(inst?.rarity ?? 'basic', lang)}
                                      </span>
                                      {upCount > 0 && (
                                        <span className="upgrade-mini-tag">
                                          {upCount}/{MAX_ITEM_UPGRADES}
                                        </span>
                                      )}
                                      {inst && (inst.temperLevel ?? 0) > 0 && (
                                        <span className="temper-mini-tag">
                                          ★{inst.temperLevel}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="chip-title">
                                    {rl.brand} {rl.name}
                                  </div>
                                  <div className="chip-sub">
                                    {rl.size} · ≤{rl.optimalMaxWeightG} g · {t('hud.drag')} {rl.maxDragKg} kg
                                    · {hp}%
                                  </div>
                                  {inst && (inst.stats.length > 0 || getAnyMythicPerkId(inst)) && (() => {
                                    const mId = getAnyMythicPerkId(inst);
                                    const mLoc = mId ? getLocalizedMythicPerk(mId, lang) : null;
                                    return (
                                      <>
                                        <div className="chip-rpg-stats">
                                          {mLoc && (
                                            <span className="mini-stat-chip mythic-stat">
                                              <Sparkles size={9} strokeWidth={2.2} /> {mLoc.label}
                                            </span>
                                          )}
                                          {inst.stats.map((st) => {
                                            const def = getGearStatDef(st.id);
                                            return (
                                              <span
                                                key={st.id}
                                                className={`mini-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                                              >
                                                {def?.tier === 'extra_rare' ? <Sparkles size={9} strokeWidth={2} /> : null}
                                                {formatStatLabel(st, lang)}
                                              </span>
                                            );
                                          })}
                                        </div>
                                        {mLoc && <div className="mythic-card-desc">{mLoc.desc}</div>}
                                      </>
                                    );
                                  })()}
                                </button>
                                <div className="chip-action-row">
                                  {inst && (
                                    <button
                                      type="button"
                                      className="btn-ws-chip"
                                      onClick={() => {
                                        onChangeLoadout(
                                          { ...loadout, reel: rl },
                                          { reelInstanceId: inst.instanceId }
                                        );
                                        onOpenCustomize('reel');
                                      }}
                                    >
                                      <Wrench size={10} /> {upCount}/5
                                    </button>
                                  )}
                                  {refund > 0 && (
                                    <button
                                      type="button"
                                      className="btn-sell-chip"
                                      onClick={() =>
                                        requestSellItem('reel', rl.id, `${rl.brand} ${rl.name}`, refund, undefined, inst?.instanceId, {
                                          rarity: inst?.rarity,
                                          setId: inst?.setId,
                                          basePriceFc: rl.priceFc,
                                          investedUpgradeFc: inst?.investedUpgradeFc,
                                        })
                                      }
                                    >
                                      <Coins size={10} /> +{refund}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                  </div>
                  <p className="card-desc">{loadout.reel.description}</p>
                </>
              )}
            </section>
          )}

          {/* OWNED BRAIDS */}
          {activeFolder === 'lines' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.braidedLines')}</h2>
                {ownedBraids.length > 0 && (
                  <span className="meta-pill">
                    {loadout.braid.diameterMm}mm · {loadout.braid.breakKg}kg {t('setup.test')} · {t('setup.sens')}{' '}
                    {Math.round(loadout.braid.sensitivity * 100)}%
                  </span>
                )}
              </div>

              {ownedBraids.length === 0 ? (
                <div className="empty-folder-box">
                  <p>{t('setup.noLines')}</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> {t('setup.buyLines')}
                  </button>
                </div>
              ) : (
                <>
                <BraidSortBar value={braidSort} onChange={handleBraidSortChange} />
                <div className="chip-grid-2">
                  {(profile.braidInstances && profile.braidInstances.length > 0
                    ? profile.braidInstances
                        .map((inst) => ({
                          inst,
                          b: BRAIDS.find((x) => x.id === inst.baseId),
                        }))
                        .filter((x) => Boolean(x.b))
                    : ownedBraids.map((b) => ({ inst: undefined, b }))
                  )
                    .sort((a, b) =>
                      compareBraids(
                        a.b!,
                        b.b!,
                        braidSort,
                        a.inst?.instanceId ?? a.b!.id,
                        b.inst?.instanceId ?? b.b!.id,
                        a.inst,
                        b.inst
                      )
                    )
                    .map(({ inst, b }) => {
                    if (!b) return null;
                    const active = inst && braidInstanceId
                      ? inst.instanceId === braidInstanceId
                      : b.id === loadout.braid.id;
                    const effRarity = inst?.setId ? 'set' : inst?.rarity ?? 'basic';
                    const rm = RARITY_META[effRarity];
                    const refund = inst
                      ? getBraidInstanceSellRefundFc(inst, b.priceFc)
                      : getSellRefundFc('braid', b.id);
                    const isInfSpool = Boolean(
                      inst?.stats.some((s) => s.id === 'braid_infinite_spool')
                    );
                    const spoolText = isInfSpool
                      ? '∞ m'
                      : inst
                      ? `${Math.round(inst.remainingLengthM)}/${inst.maxLengthM} m`
                      : `${b.spoolLengthM} m`;
                    return (
                      <div key={inst?.instanceId ?? b.id} className="gear-chip-wrap">
                        <button
                          className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                          style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : inst && inst.rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                          {...makeLongPressProps(
                            {
                              kind: 'braid',
                              spec: b,
                              instance: inst,
                              active,
                              refundFc: refund,
                              onEquip: () =>
                                onChangeLoadout(
                                  { ...loadout, braid: b },
                                  inst ? { braidInstanceId: inst.instanceId } : undefined
                                ),
                            },
                            () =>
                              onChangeLoadout(
                                { ...loadout, braid: b },
                                inst ? { braidInstanceId: inst.instanceId } : undefined
                              )
                          )}
                        >
                          {inst && isItemNew(profile, 'braid', inst.instanceId) && (
                            <span className="new-item-badge">{t('common.new')}</span>
                          )}
                          <div className="gear-card-visual-row">
                            <ItemThumbnail
                              item={{ kind: 'braid', spec: b }}
                              accentColor={
                                getGearSetDef(inst?.setId)?.accentColor ?? rm.color
                              }
                            />
                            <div className="gear-card-badge-col">
                              <span
                                className={`rarity-mini-tag rarity-${effRarity}`}
                                style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                              >
                                {getGearSetDef(inst?.setId)
                                  ? `${translateRarity('set', lang)} · ${getGearSetDef(inst?.setId)?.shortName}`
                                  : translateRarity(inst?.rarity ?? 'basic', lang)}
                              </span>
                            </div>
                          </div>
                          <div className="chip-title">
                            {b.brand} {b.label}
                          </div>
                          <div className="chip-sub">
                            PE #{b.pe} · {b.breakKg} kg · {b.diameterMm} mm · {spoolText}
                          </div>
                          {inst && (inst.stats.length > 0 || getAnyMythicPerkId(inst)) && (() => {
                            const mId = getAnyMythicPerkId(inst);
                            const mLoc = mId ? getLocalizedMythicPerk(mId, lang) : null;
                            return (
                              <>
                                <div className="chip-rpg-stats">
                                  {mLoc && (
                                    <span className="mini-stat-chip mythic-stat">
                                      <Sparkles size={9} strokeWidth={2.2} /> {mLoc.label}
                                    </span>
                                  )}
                                  {inst.stats.map((st) => {
                                    const def = getBraidStatDef(st.id);
                                    const isSpecial = def?.tier === 'rare' || def?.tier === 'chase';
                                    return (
                                      <span
                                        key={st.id}
                                        className={`mini-stat-chip ${isSpecial ? 'extra-rare' : ''}`}
                                      >
                                        {isSpecial ? <Sparkles size={9} strokeWidth={2} /> : null}
                                        {formatBraidStatLabel(st, lang)}
                                      </span>
                                    );
                                  })}
                                </div>
                                {mLoc && <div className="mythic-card-desc">{mLoc.desc}</div>}
                              </>
                            );
                          })()}
                        </button>
                        {refund > 0 && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() =>
                              requestSellItem(
                                'braid',
                                b.id,
                                `${b.brand} ${b.label}`,
                                refund,
                                undefined,
                                inst?.instanceId,
                                {
                                  rarity: inst?.rarity,
                                  setId: inst?.setId,
                                  basePriceFc: b.priceFc,
                                }
                              )
                            }
                          >
                            <Coins size={10} /> +{refund}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                </>
              )}
            </section>
          )}

          {/* OWNED LEADERS */}
          {activeFolder === 'leaders' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.leaders')}</h2>
                <span className="meta-pill">
                  {loadout.leader.pikeBiteOffChance === 0 ? t('setup.pikeProof') : t('setup.pikeRisk')}
                </span>
              </div>
              <div className="chip-grid-2">
                {(() => {
                  const rarRank: Record<ItemRarity, number> = {
                    basic: 0,
                    uncommon: 1,
                    rare: 2,
                    unique: 3,
                    set: 4,
                    mythic: 5,
                  };
                  const directSpec = LEADERS.find((l) => l.id === 'none')!;
                  const rows: Array<{
                    key: string;
                    ld: (typeof LEADERS)[number];
                    inst?: OwnedTerminalInstance;
                  }> = [{ key: 'none', ld: directSpec }];
                  const instRows = (profile.leaderInstances ?? [])
                    .filter((i) => i.qty > 0)
                    .map((inst) => ({
                      key: inst.instanceId,
                      inst,
                      ld: LEADERS.find((l) => l.id === inst.baseId),
                    }))
                    .filter((x): x is { key: string; inst: OwnedTerminalInstance; ld: (typeof LEADERS)[number] } => Boolean(x.ld))
                    .sort((a, b) => {
                      const rd = (rarRank[b.inst.rarity] ?? 0) - (rarRank[a.inst.rarity] ?? 0);
                      if (rd !== 0) return rd;
                      return b.ld.breakKg - a.ld.breakKg;
                    });
                  if (instRows.length > 0) {
                    rows.push(...instRows);
                  } else {
                    for (const ld of ownedLeaders) {
                      if (ld.id === 'none') continue;
                      rows.push({ key: ld.id, ld });
                    }
                  }
                  return rows.map(({ key, ld, inst }) => {
                    const isInf = ld.id === 'none';
                    const active = inst && leaderInstanceId
                      ? inst.instanceId === leaderInstanceId
                      : ld.id === loadout.leader.id && (!inst || !leaderInstanceId);
                    const rarity: ItemRarity = inst?.rarity ?? 'basic';
                    const rm = RARITY_META[rarity] ?? RARITY_META.basic;
                    const isIndest =
                            rarity === 'mythic' ||
                            hasTerminalStat(inst?.stats, 'term_indestructible');
                    const mythicStatId =
                      rarity === 'mythic' ? getMythicStatId(inst?.stats) : null;
                    const mythicLoc = mythicStatId
                      ? getLocalizedTerminalStat(mythicStatId, lang)
                      : null;
                    const qty = inst ? inst.qty : getLeaderStockQty(profile, ld.id);
                    const durPct = isIndest ? 100 : Math.round(inst ? inst.durability : getLeaderDurability(profile, ld.id));
                    const durTier = isIndest ? 'indestructible' : durPct > 60 ? 'ok' : durPct > 25 ? 'warn' : 'danger';
                    const innateLabels = formatLeaderBonuses(ld, t);
                    const rolledStats = inst?.stats ?? [];
                    const isLocked = Boolean(!isInf && inst?.instanceId && isItemLocked(profile, 'leader', inst.instanceId));
                    const unitRefund = isInf
                      ? 0
                      : inst
                      ? getTerminalInstanceSellRefundFc(inst, ld.priceFc, ld.packSize)
                      : getSellRefundFc('leader', ld.id);
                    const batchRefund = unitRefund * Math.max(1, qty);
                    const stackBasePriceFc = Math.max(1, Math.round((ld.priceFc / Math.max(1, ld.packSize)) * Math.max(1, qty)));
                    const newKey = inst?.instanceId ?? ld.id;
                    return (
                      <div key={key} className="gear-chip-wrap">
                        <button
                          className={`select-chip ${active ? 'active' : ''} rarity-${rarity}`}
                          style={
                            active
                              ? { borderColor: rm.color }
                              : rarity !== 'basic'
                              ? { borderColor: rm.borderColor }
                              : undefined
                          }
                          {...makeLongPressProps(
                            {
                              kind: 'leader',
                              spec: ld,
                              instance: inst,
                              qty: isInf ? undefined : qty,
                              durability: isInf ? 100 : durPct,
                              active,
                              refundFc: batchRefund,
                              onEquip: () =>
                                onChangeLoadout(
                                  { ...loadout, leader: ld },
                                  { leaderInstanceId: inst?.instanceId }
                                ),
                            },
                            () =>
                              onChangeLoadout(
                                { ...loadout, leader: ld },
                                { leaderInstanceId: inst?.instanceId }
                              )
                          )}
                        >
                          {!isInf && isItemNew(profile, 'leader', newKey) && (
                            <span className="new-item-badge">{t('common.new')}</span>
                          )}
                          <div className="gear-card-visual-row">
                            <ItemThumbnail
                              item={{ kind: 'leader', spec: ld }}
                              accentColor={
                                rarity !== 'basic'
                                  ? rm.color
                                  : ld.pikeBiteOffChance === 0
                                  ? '#22c55e'
                                  : '#38bdf8'
                              }
                            />
                            <div className="gear-card-badge-col">
                              {!isInf && (
                                <span
                                  className="rarity-mini-tag"
                                  style={{ color: rm.color, borderColor: rm.borderColor }}
                                >
                                  {translateRarity(rarity, lang)}
                                </span>
                              )}
                              {isLocked && (
                                <span
                                  className="v15-prot-pill locked icon-only"
                                  title={t('v15.locked')}
                                  aria-label={t('v15.locked')}
                                >
                                  <Lock size={9} aria-hidden="true" />
                                </span>
                              )}
                              <span className={`term-stock-pill ${isInf ? 'inf' : qty <= 1 ? 'low' : ''}`}>
                                {isInf ? '∞' : `×${qty}`}
                              </span>
                            </div>
                          </div>
                          <div className="chip-title">{ld.name}</div>
                          <div className="chip-sub">
                            {!isInf ? `${ld.breakKg} kg · ` : ''}
                            {ld.category === 'string_steel'
                              ? t('setup.spooksSmall')
                              : t('setup.pikeBitesMult', { m: ld.stealthFactor.toFixed(2) })}{' '}
                            · {t('setup.pikeCut', { pct: Math.round(ld.pikeBiteOffChance * 100) })}
                          </div>
                          {mythicLoc && (
                            <div className="chip-sub mythic-card-desc">{mythicLoc.desc}</div>
                          )}
                          {(innateLabels.length > 0 || rolledStats.length > 0) && (
                            <div className="chip-rpg-stats term-bonuses">
                              {innateLabels.map((lbl, i) => (
                                <span key={`in_${i}`} className="mini-stat-chip innate">{lbl}</span>
                              ))}
                              {rolledStats.map((st) => {
                                const def = getTerminalStatDef(st.id);
                                const isMythic = def?.tier === 'mythic';
                                const isRare = def?.tier === 'chase' || def?.tier === 'rare';
                                return (
                                  <span
                                    key={st.id}
                                    className={`mini-stat-chip ${isMythic ? 'mythic-stat' : isRare ? 'extra-rare' : ''}`}
                                  >
                                    {(isMythic || isRare) && <Sparkles size={9} />}
                                    {formatTerminalStatLabel(st, lang)}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          {!isInf && (
                            <div className={`term-dur-wrap ${durTier}`}>
                              <div className="term-dur-track">
                                <div className={`term-dur-fill ${durTier}`} style={{ width: `${durPct}%` }} />
                              </div>
                              <span className={`term-dur-pct ${durTier}`}>{isIndest ? '∞' : `${durPct}%`}</span>
                            </div>
                          )}
                        </button>
                        {batchRefund > 0 && !isLocked && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() =>
                              requestSellItem(
                                'leader',
                                ld.id,
                                qty > 1 ? `×${qty} ${ld.name}` : `1× ${ld.name}`,
                                batchRefund,
                                undefined,
                                inst?.instanceId,
                                { rarity, basePriceFc: stackBasePriceFc, qty, unitRefundFc: unitRefund }
                              )
                            }
                          >
                            {t('setup.sellShort', { price: batchRefund })}
                          </button>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
              <p className="card-desc">{translateLeaderDesc(loadout.leader.id, loadout.leader.description, lang)}</p>
            </section>
          )}

          {/* OWNED LURES (WITH COLORS, 10-PACK QTY & SOFTBAIT DURABILITY) */}
          {activeFolder === 'lures' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.luresRigging')}</h2>
                <div className="tab-row">
                  {(['softbait', 'hardbait', 'spoon'] as LureCategory[]).map((cat) => {
                    const hasNewInCat = (newLureCountsByCat[cat] ?? 0) > 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`tab-btn ${lureTab === cat ? 'active' : ''} ${hasNewInCat ? 'has-new' : ''}`}
                        onClick={() => setLureTab(cat)}
                      >
                        {cat === 'softbait'
                          ? t('setup.softbaits')
                          : cat === 'hardbait'
                          ? t('setup.hardbaits')
                          : t('setup.spoons')}
                        {hasNewInCat && <span className="tab-new-dot" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredOwnedStacks.length === 0 ? (
                <div className="empty-folder-box">
                  <p>{t('setup.noOwnedCat', { cat: lureTab })}</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> {t('setup.buyCategoryInShop', { cat: lureTab })}
                  </button>
                </div>
              ) : (
                <>
                <LureSortBar value={lureSort} onChange={handleLureSortChange} />
                <div className="chip-grid-2">
                  {filteredOwnedStacks.map(({ stack, lure }) => {
                    const sKey = stack.stackKey || makeLureStackKey(lure.id, stack.colorId);
                    const active = lureStackKey
                      ? sKey === lureStackKey
                      : lure.id === loadout.lure.id && stack.colorId === loadout.lureColorId;
                    const col = getLureColorById(stack.colorId, lure.category);
                    const b = BUOYANCY_BADGE[lure.buoyancy];
                    const effRarity = stack.setId ? 'set' : stack.rarity ?? 'basic';
                    const rm = RARITY_META[effRarity];
                    const isInfinite = hasLureStat(stack.stats, 'lure_cannot_lose');
                    // Softbait lures must NEVER be sellable!
                    const refund = getLureStackSellRefundFc(stack, lure);
                    return (
                      <div key={sKey} className="gear-chip-wrap">
                        <button
                          className={`select-chip ${active ? 'active' : ''} rarity-${effRarity}`}
                          style={effRarity === 'set' ? undefined : active ? { borderColor: rm.color } : stack.rarity && stack.rarity !== 'basic' ? { borderColor: rm.borderColor } : undefined}
                          {...makeLongPressProps(
                            {
                              kind: 'lure',
                              spec: lure,
                              stack,
                              active,
                              refundFc: refund,
                              onEquip: () =>
                                handleSelectOwnedLure(lure.id, stack.colorId, sKey),
                            },
                            () => {
                              handleSelectOwnedLure(lure.id, stack.colorId, sKey);
                            }
                          )}
                        >
                          {isItemNew(profile, 'lure', sKey) && (
                            <span className="new-item-badge">{t('common.new')}</span>
                          )}
                          <div className="gear-card-visual-row">
                            <ItemThumbnail
                              item={{ kind: 'lure', spec: lure, colorId: stack.colorId }}
                              accentColor={
                                getGearSetDef(stack.setId)?.accentColor ?? rm.color
                              }
                            />
                            <div className="gear-card-badge-col">
                              <span className={`buoy-tag ${b.cls}`}>
                                ×{stack.qty} · {b.short}
                              </span>
                              <span
                                className="mini-color-dot"
                                style={{
                                  background: `linear-gradient(135deg, ${col.primaryHex}, ${col.secondaryHex})`,
                                }}
                              />
                              {(effRarity !== 'basic') && (
                                <span
                                  className={`rarity-mini-tag rarity-${effRarity}`}
                                  style={effRarity === 'set' ? undefined : { color: rm.color, borderColor: rm.borderColor }}
                                >
                                  {getGearSetDef(stack.setId)
                                    ? `${translateRarity('set', lang)} · ${getGearSetDef(stack.setId)?.shortName}`
                                    : translateRarity(effRarity, lang)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="chip-title">{lure.name}</div>
                          <div className="chip-sub">
                            {col.shortName} · {lure.weightG} g · {lure.lengthMm} mm
                            {lure.category === 'softbait'
                              ? isInfinite
                                ? ` · ∞ ${t('setup.durShort')}`
                                : ` · ${t('setup.durShort')} ${stack.durability}%`
                              : ''}
                          </div>
                          {stack.stats && stack.stats.length > 0 && (
                            <div className="chip-rpg-stats">
                              {stack.stats.map((ls) => {
                                const def = getLureStatDef(ls.id);
                                return (
                                  <span
                                    key={ls.id}
                                    className={`mini-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                                  >
                                    {def?.isChase ? '✦' : ''}
                                    {formatLureStatLabel(ls, lang)}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          {lure.category === 'softbait' && (
                            <div className="softbait-dur-track">
                              <div
                                className="softbait-dur-fill"
                                style={{
                                  width: isInfinite ? '100%' : `${stack.durability}%`,
                                  background: isInfinite
                                    ? '#f59e0b'
                                    : stack.durability > 50
                                    ? '#22c55e'
                                    : stack.durability > 25
                                    ? '#f59e0b'
                                    : '#ef4444',
                                }}
                              />
                            </div>
                          )}
                        </button>
                        {(refund > 0 || (onListOnMarketplace && stack.rarity && stack.rarity !== 'basic')) && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() =>
                              requestSellItem(
                                'lure',
                                lure.id,
                                `${lure.name} (${getLureColorById(stack.colorId, lure.category).shortName})`,
                                refund,
                                stack.colorId,
                                sKey,
                                {
                                  rarity: stack.rarity,
                                  setId: stack.setId,
                                  basePriceFc: lure.priceFc,
                                }
                              )
                            }
                          >
                            {refund > 0 ? t('setup.sellShort', { price: refund }) : t('mkt.listBtn')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                </>
              )}

              {activeStack && (
                <div className="color-match-strip">
                  <span
                    className="mini-color-dot"
                    style={{
                      background: `linear-gradient(135deg, ${activeColor.primaryHex}, ${activeColor.secondaryHex})`,
                    }}
                  />
                  <span>
                    {t('setup.colorFit', {
                      color: activeColor.name,
                      weather: translateWeatherCondition(scanner.weatherCondition, lang),
                      predator: colorFitPredator.toFixed(2),
                      whitefish: colorFitWhitefish.toFixed(2),
                    })}
                  </span>
                </div>
              )}

              {loadout.lure.supportsRig ? (
                <div className="rig-subsection">
                  <div className="sub-label">
                    <Anchor size={14} /> {t('setup.rigType')}
                  </div>
                  {ownedRigRows.length === 0 ? (
                    <div className="direct-rig-note" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ minWidth: 0, flex: '1 1 160px' }}>{t('setup.noSoftRigs')}</span>
                      <button type="button" className="btn-shop" onClick={onOpenShop}>
                        <ShoppingBag size={13} strokeWidth={1.6} /> {t('setup.shopRigsBtn')}
                      </button>
                    </div>
                  ) : (
                    <>
                    {ownedRigTypes.length > 2 && (
                      <div className="rig-type-filter" role="tablist" aria-label={t('setup.rigType')}>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={effectiveRigTypeFilter === 'all'}
                          className={`rig-filter-pill ${effectiveRigTypeFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setRigTypeFilter('all')}
                        >
                          {t('mkt.all')}
                        </button>
                        {ownedRigTypes.map((rt) => (
                          <button
                            key={rt.id}
                            type="button"
                            role="tab"
                            aria-selected={effectiveRigTypeFilter === rt.id}
                            className={`rig-filter-pill ${effectiveRigTypeFilter === rt.id ? 'active' : ''} ${rt.hasNew ? 'has-new' : ''}`}
                            onClick={() => setRigTypeFilter(rt.id)}
                          >
                            {rt.shortName}
                            {rt.hasNew && <span className="tab-new-dot" aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    )}
                    <RigSortBar value={rigSort} onChange={handleRigSortChange} compact />
                    <div className="chip-grid-3">
                      {sortedFilteredRigRows.map(({ key, rg, inst }) => {
                          const active = inst && rigInstanceId
                            ? inst.instanceId === rigInstanceId
                            : rg.id === loadout.rig.id && (!inst || !rigInstanceId);
                          const rarity: ItemRarity = inst?.rarity ?? 'basic';
                          const rm = RARITY_META[rarity] ?? RARITY_META.basic;
                          const isIndest =
                            rarity === 'mythic' ||
                            hasTerminalStat(inst?.stats, 'term_indestructible');
                          const mythicStatId =
                            rarity === 'mythic' ? getMythicStatId(inst?.stats) : null;
                          const mythicLoc = mythicStatId
                            ? getLocalizedTerminalStat(mythicStatId, lang)
                            : null;
                          const qty = inst ? inst.qty : getRigStockQty(profile, rg.id);
                          const durPct = isIndest ? 100 : Math.round(inst ? inst.durability : getRigDurability(profile, rg.id));
                          const durTier = isIndest ? 'indestructible' : durPct > 60 ? 'ok' : durPct > 25 ? 'warn' : 'danger';
                          const isLocked = Boolean(inst?.instanceId && isItemLocked(profile, 'rig', inst.instanceId));
                          const unitRefund = inst
                            ? getTerminalInstanceSellRefundFc(inst, rg.priceFc, rg.packSize)
                            : getSellRefundFc('rig', rg.id);
                          const batchRefund = unitRefund * Math.max(1, qty);
                          const stackBasePriceFc = Math.max(1, Math.round((rg.priceFc / Math.max(1, rg.packSize)) * Math.max(1, qty)));
                          return (
                            <div key={key} className="gear-chip-wrap">
                              <button
                                className={`select-chip compact ${active ? 'active' : ''} rarity-${rarity}`}
                                style={
                                  active
                                    ? { borderColor: rm.color }
                                    : rarity !== 'basic'
                                    ? { borderColor: rm.borderColor }
                                    : undefined
                                }
                                {...makeLongPressProps(
                                  {
                                    kind: 'rig',
                                    spec: rg,
                                    instance: inst,
                                    qty,
                                    durability: durPct,
                                    active,
                                    refundFc: batchRefund,
                                    onEquip: () =>
                                      onChangeLoadout(
                                        { ...loadout, rig: rg },
                                        { rigInstanceId: inst?.instanceId }
                                      ),
                                  },
                                  () =>
                                    onChangeLoadout(
                                      { ...loadout, rig: rg },
                                      { rigInstanceId: inst?.instanceId }
                                    )
                                )}
                              >
                                <div className="chip-title">{rg.name}</div>
                                {mythicLoc && (
                                  <div className="rig-compact-mythic-tag">✦ {mythicLoc.short}</div>
                                )}
                                <div className="rig-compact-meta">
                                  {inst?.weightG && inst.weightG > 0 ? (
                                    <span className="rig-compact-wt">{inst.weightG}g</span>
                                  ) : null}
                                  <span className="rig-compact-qty">×{qty}</span>
                                  {isLocked && <Lock size={9} aria-hidden="true" />}
                                  {!mythicLoc && inst && inst.stats.length > 0 && (
                                    <span className="rig-compact-rpg" style={{ color: rm.color }}>
                                      ✦{inst.stats.length}
                                    </span>
                                  )}
                                </div>
                                <div className="term-dur-track compact">
                                  <div className={`term-dur-fill ${durTier}`} style={{ width: `${durPct}%` }} />
                                </div>
                              </button>
                              {batchRefund > 0 && !isLocked && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() =>
                                    requestSellItem(
                                      'rig',
                                      rg.id,
                                      qty > 1 ? `×${qty} ${rg.name}` : `1× ${rg.name}`,
                                      batchRefund,
                                      undefined,
                                      inst?.instanceId,
                                      { rarity, basePriceFc: stackBasePriceFc, qty, unitRefundFc: unitRefund }
                                    )
                                  }
                                >
                                  {t('setup.sellShort', { price: batchRefund })}
                                </button>
                              )}
                            </div>
                          );
                      })}
                    </div>
                    {(() => {
                      const activeRigRow = ownedRigRows.find((r) =>
                        r.inst && rigInstanceId
                          ? r.inst.instanceId === rigInstanceId
                          : r.rg.id === loadout.rig.id && (!r.inst || !rigInstanceId)
                      );
                      const activeMythicId =
                        activeRigRow?.inst?.rarity === 'mythic'
                          ? getMythicStatId(activeRigRow.inst.stats)
                          : null;
                      const activeMythicLoc = activeMythicId
                        ? getLocalizedTerminalStat(activeMythicId, lang)
                        : null;
                      if (!activeMythicLoc) return null;
                      return (
                        <div className="active-mythic-rig-banner">
                          <div className="active-mythic-rig-head">
                            <Sparkles size={11} aria-hidden="true" />
                            <strong>{activeMythicLoc.label}</strong>
                          </div>
                          <p className="active-mythic-rig-desc">{activeMythicLoc.desc}</p>
                        </div>
                      );
                    })()}
                    </>
                  )}
                </div>
              ) : (
                <div className="direct-rig-note">
                  {t('setup.directSnap')} ({loadout.lure.weightG}g).
                </div>
              )}
            </section>
          )}

          {/* DEDICATED RIG TYPES & SINKER WEIGHTS INVENTORY TAB */}
          {activeFolder === 'sinkers' && (
            <section className="card">
              <div className="card-head">
                <h2>{t('setup.rigsSinkers')}</h2>
                <button className="btn-shop" onClick={onOpenShop}>
                  <ShoppingBag size={13} strokeWidth={1.6} /> {t('setup.openShop')}
                </button>
              </div>

              <div className="sub-label">
                <Anchor size={13} strokeWidth={1.6} className="text-gold" /> {t('setup.sinkerRigType')}
              </div>
              {!loadout.lure.supportsRig && (
                <div className="direct-rig-note" style={{ marginBottom: 8 }}>
                  {t('setup.hardbaitDirectNote')}
                </div>
              )}
              {ownedRigRows.length === 0 ? (
                <div className="empty-folder-box" style={{ marginBottom: 14 }}>
                  <p>{t('setup.noSoftRigsOwned')}</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} strokeWidth={1.6} /> {t('setup.shopRigsBtn')}
                  </button>
                </div>
              ) : (
                <>
                {ownedRigTypes.length > 1 && (
                <div className="rig-type-filter" role="tablist" aria-label={t('setup.rigType')}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveRigTypeFilter === 'all'}
                    className={`rig-filter-pill ${effectiveRigTypeFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setRigTypeFilter('all')}
                  >
                    {t('mkt.all')}
                  </button>
                  {ownedRigTypes.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      role="tab"
                      aria-selected={effectiveRigTypeFilter === rt.id}
                      className={`rig-filter-pill ${effectiveRigTypeFilter === rt.id ? 'active' : ''} ${rt.hasNew ? 'has-new' : ''}`}
                      onClick={() => setRigTypeFilter(rt.id)}
                    >
                      {rt.shortName}
                      {rt.hasNew && <span className="tab-new-dot" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
                )}
                <RigSortBar value={rigSort} onChange={handleRigSortChange} />
                <div className="chip-grid-2" style={{ marginBottom: 14 }}>
                  {sortedFilteredRigRows.map(({ key, rg, inst }) => {
                      const active = inst && rigInstanceId
                        ? inst.instanceId === rigInstanceId
                        : rg.id === loadout.rig.id && (!inst || !rigInstanceId);
                      const rarity: ItemRarity = inst?.rarity ?? 'basic';
                      const rm = RARITY_META[rarity] ?? RARITY_META.basic;
                      const isIndest =
                            rarity === 'mythic' ||
                            hasTerminalStat(inst?.stats, 'term_indestructible');
                      const mythicStatId =
                        rarity === 'mythic' ? getMythicStatId(inst?.stats) : null;
                      const mythicLoc = mythicStatId
                        ? getLocalizedTerminalStat(mythicStatId, lang)
                        : null;
                      const qty = inst ? inst.qty : getRigStockQty(profile, rg.id);
                      const durPct = isIndest ? 100 : Math.round(inst ? inst.durability : getRigDurability(profile, rg.id));
                      const durTier = isIndest ? 'indestructible' : durPct > 60 ? 'ok' : durPct > 25 ? 'warn' : 'danger';
                      const innateLabels = formatRigBonuses(rg, t);
                      const rolledStats = inst?.stats ?? [];
                      const isLocked = Boolean(inst?.instanceId && isItemLocked(profile, 'rig', inst.instanceId));
                      const unitRefund = inst
                        ? getTerminalInstanceSellRefundFc(inst, rg.priceFc, rg.packSize)
                        : getSellRefundFc('rig', rg.id);
                      const batchRefund = unitRefund * Math.max(1, qty);
                      const stackBasePriceFc = Math.max(1, Math.round((rg.priceFc / Math.max(1, rg.packSize)) * Math.max(1, qty)));
                      const newKey = inst?.instanceId ?? rg.id;
                      return (
                        <div key={key} className="gear-chip-wrap">
                          <button
                            className={`select-chip ${active ? 'active' : ''} rarity-${rarity}`}
                            style={
                              active
                                ? { borderColor: rm.color }
                                : rarity !== 'basic'
                                ? { borderColor: rm.borderColor }
                                : undefined
                            }
                            {...makeLongPressProps(
                              {
                                kind: 'rig',
                                spec: rg,
                                instance: inst,
                                qty,
                                durability: durPct,
                                active,
                                refundFc: batchRefund,
                                onEquip: () => {
                                  if (!loadout.lure.supportsRig) return;
                                  onChangeLoadout(
                                    { ...loadout, rig: rg },
                                    { rigInstanceId: inst?.instanceId }
                                  );
                                },
                              },
                              () => {
                                if (!loadout.lure.supportsRig) return;
                                onChangeLoadout(
                                  { ...loadout, rig: rg },
                                  { rigInstanceId: inst?.instanceId }
                                );
                              }
                            )}
                          >
                            {isItemNew(profile, 'rig', newKey) && (
                              <span className="new-item-badge">{t('common.new')}</span>
                            )}
                            <div className="gear-card-visual-row">
                              <ItemThumbnail
                                item={{ kind: 'rig', spec: rg }}
                                accentColor={rarity !== 'basic' ? rm.color : '#a78bfa'}
                                size="sm"
                              />
                              <div className="gear-card-badge-col">
                                <span
                                  className="rarity-mini-tag"
                                  style={{ color: rm.color, borderColor: rm.borderColor }}
                                >
                                  {translateRarity(rarity, lang)}
                                </span>
                                {isLocked && (
                                  <span
                                    className="v15-prot-pill locked icon-only"
                                    title={t('v15.locked')}
                                    aria-label={t('v15.locked')}
                                  >
                                    <Lock size={9} aria-hidden="true" />
                                  </span>
                                )}
                                <span className={`term-stock-pill ${qty <= 1 ? 'low' : ''}`}>
                                  ×{qty}
                                </span>
                              </div>
                            </div>
                            <div className="chip-title">
                              {inst?.weightG && inst.weightG > 0 && (
                                <span className="rig-wt-tag">{inst.weightG}g</span>
                              )}
                              {rg.name}
                            </div>
                            {mythicLoc ? (
                              <div className="chip-sub mythic-card-desc">{mythicLoc.desc}</div>
                            ) : (
                              <div className="chip-sub term-desc-clamp">{translateRigDesc(rg.id, rg.description, lang)}</div>
                            )}
                            {(innateLabels.length > 0 || rolledStats.length > 0) && (
                              <div className="chip-rpg-stats term-bonuses">
                                {innateLabels.map((lbl, i) => (
                                  <span key={`in_${i}`} className="mini-stat-chip innate">{lbl}</span>
                                ))}
                                {rolledStats.map((st) => {
                                  const def = getTerminalStatDef(st.id);
                                  const isMythic = def?.tier === 'mythic';
                                  const isRare = def?.tier === 'chase' || def?.tier === 'rare';
                                  return (
                                    <span
                                      key={st.id}
                                      className={`mini-stat-chip ${isMythic ? 'mythic-stat' : isRare ? 'extra-rare' : ''}`}
                                    >
                                      {(isMythic || isRare) && <Sparkles size={9} />}
                                      {formatTerminalStatLabel(st, lang)}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <div className={`term-dur-wrap ${durTier}`}>
                              <div className="term-dur-track">
                                <div className={`term-dur-fill ${durTier}`} style={{ width: `${durPct}%` }} />
                              </div>
                              <span className={`term-dur-pct ${durTier}`}>{isIndest ? '∞' : `${durPct}%`}</span>
                            </div>
                          </button>
                          {batchRefund > 0 && !isLocked && (
                            <button
                              type="button"
                              className="btn-sell-chip"
                              onClick={() =>
                                requestSellItem(
                                  'rig',
                                  rg.id,
                                  qty > 1 ? `×${qty} ${rg.name}` : `1× ${rg.name}`,
                                  batchRefund,
                                  undefined,
                                  inst?.instanceId,
                                  { rarity, basePriceFc: stackBasePriceFc, qty, unitRefundFc: unitRefund }
                                )
                              }
                            >
                              {t('setup.sellShort', { price: batchRefund })}
                            </button>
                          )}
                        </div>
                      );
                  })}
                </div>
                </>
              )}
              <p className="card-desc">{t('setup.sinkersDesc')}</p>
            </section>
          )}
            </>
          )}

          {/* MULTI-LAKE & SPOT PICKER */}
          {activeFolder === 'lake' && (
            <section className="card">
              <div className="card-head">
                <h2>
                  <Compass size={15} className="inline-mr" /> {lakeCfg.name} (
                  {lakeCfg.coords.lat.toFixed(3)}°N {lakeCfg.coords.lon.toFixed(3)}°E ·{' '}
                  {lakeCfg.elevationM}m · Max {scanner.maxDepthM ?? getLakeMaxDepthM(lakeId)}m)
                </h2>
                <span className="meta-pill">{spot.label}</span>
              </div>

              {onChangeLake && (
                <div className="chip-grid" style={{ marginBottom: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))' }}>
                  {ALL_LAKE_IDS.map((id) => {
                    const c = getLakeConfig(id);
                    const active = id === lakeId;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`select-chip compact ${active ? 'active' : ''}`}
                        style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '8px 10px' }}
                        onClick={() => onChangeLake(id)}
                      >
                        <strong style={{ fontSize: '0.78rem' }}>{translateLakeName(id, lang, true)}</strong>
                        <span style={{ fontSize: '0.64rem', opacity: 0.78 }}>
                          {t('lake.maxDepth')} {getLakeMaxDepthM(id)}m · {c.presetSpots.length} {t('setup.spots')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="species-activity-grid" style={{ marginBottom: 14 }}>
                {lakeCfg.allowedSpecies.filter((spId) => spId !== 'goldfish').map((spId) => {
                  const sp = FISH_SPECIES[spId];
                  const actPct = scanner.speciesActivity[spId];
                  const isNightSleep = actPct === 0;
                  return (
                    <div key={spId} className="stat-box">
                      <span className="stat-label">
                        {translateSpeciesName(spId, lang)} ({sp.minLengthCm}–{sp.maxLengthCm}cm)
                      </span>
                      <span
                        className={`stat-val ${isNightSleep ? 'text-slate-500' : 'text-sky-400'}`}
                      >
                        {isNightSleep ? t('setup.nightSleep') : t('setup.livePct', { pct: actPct })}
                      </span>
                      <span className="chip-sub">{sp.schoolingLabel}</span>
                    </div>
                  );
                })}
              </div>

              <div className="lake-picker-wrap">
                <svg
                  viewBox="0 0 264 188"
                  className="lake-map-svg"
                  onClick={handleMapClick}
                  role="button"
                  aria-label={`Select fishing spot on ${lakeCfg.name} perimeter`}
                >
                  <defs>
                    <radialGradient id="lakeDepthGrad" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor={lakeCfg.waterDeepHex} />
                      <stop offset="65%" stopColor={lakeCfg.waterShallowHex} />
                      <stop offset="100%" stopColor="#2a7d75" />
                    </radialGradient>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    width="264"
                    height="188"
                    rx="10"
                    fill={lakeId === 'tbilisi_sea' ? '#3a3723' : '#223324'}
                    stroke="#334155"
                    strokeWidth="2"
                  />
                  <path
                    d={
                      lakeCfg.shorelinePts
                        .map(
                          ([x, z], idx) =>
                            `${idx === 0 ? 'M' : 'L'} ${lakeProj.toX(x).toFixed(1)} ${lakeProj.toY(z).toFixed(1)}`
                        )
                        .join(' ') + ' Z'
                    }
                    fill="url(#lakeDepthGrad)"
                    stroke="#b7a480"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <text
                    x="132"
                    y="96"
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="10"
                    fontWeight="700"
                    opacity="0.72"
                  >
                    {lakeCfg.shortName.toUpperCase()}
                  </text>
                  {lakeCfg.unfishableZones.map((z, idx) => (
                    <ellipse
                      key={idx}
                      cx={lakeProj.toX(z.x)}
                      cy={lakeProj.toY(z.z)}
                      rx={z.rx * lakeProj.scale}
                      ry={z.rz * lakeProj.scale}
                      fill="rgba(74, 102, 42, 0.72)"
                      stroke="rgba(163, 198, 92, 0.65)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  ))}

                  {lakeCfg.walkableRects.map((r, idx) => (
                    <rect
                      key={`pw_${idx}`}
                      x={lakeProj.toX(r.minX)}
                      y={lakeProj.toY(r.minZ)}
                      width={Math.max(4, (r.maxX - r.minX) * lakeProj.scale)}
                      height={Math.max(3, (r.maxZ - r.minZ) * lakeProj.scale)}
                      fill="#a67c52"
                      stroke="#3b281a"
                      strokeWidth="0.6"
                    />
                  ))}

                  {lakeCfg.presetSpots.map((p) => (
                    <circle
                      key={p.id}
                      cx={lakeProj.toX(p.x)}
                      cy={lakeProj.toY(p.z)}
                      r={3.8}
                      fill="#1e293b"
                      stroke="#7dd3fc"
                      strokeWidth="1.2"
                    />
                  ))}

                  <g>
                    <circle
                      cx={lakeProj.toX(spot.x)}
                      cy={lakeProj.toY(spot.z)}
                      r={8.5}
                      fill="#facc15"
                      fillOpacity="0.28"
                    />
                    <circle
                      cx={lakeProj.toX(spot.x)}
                      cy={lakeProj.toY(spot.z)}
                      r={4.8}
                      fill="#facc15"
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                  </g>
                </svg>

                <div className="spot-presets">
                  {lakeCfg.presetSpots.map((p) => (
                    <button
                      key={p.id}
                      className={`select-chip compact ${spot.id === p.id ? 'active' : ''}`}
                      onClick={() => onChangeSpot(p)}
                    >
                      {p.label}
                    </button>
                  ))}
                  <p className="spot-hint">{scanner.rationale}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* FIXED OBSIDIAN & GOLD BOTTOM NAVIGATION DOCK */}
      <div className="obsidian-bottom-dock-wrap">
        <nav className="obsidian-bottom-nav" aria-label="Primary Navigation">
          <button
            type="button"
            className={`nav-slot has-badge ${activeFolder !== 'lake' && activeFolder !== 'presets' ? 'active' : ''}`}
            onClick={() => setActiveFolder('rods')}
          >
            <Sliders size={18} strokeWidth={1.6} />
            {totalNewCount > 0 && activeFolder === 'presets' && (
              <span className="nav-new-dot" aria-hidden="true" />
            )}
            <span>{t('setup.navTackle')}</span>
          </button>
          <button type="button" className="nav-slot" onClick={onOpenShop}>
            <ShoppingBag size={18} strokeWidth={1.6} />
            <span>{t('setup.navShop')}</span>
          </button>
          <button
            type="button"
            className={`nav-center-orb ${canStartFishing ? '' : 'disabled'}`}
            disabled={!canStartFishing}
            onClick={playable.ready && rigCheck.ok ? onStartFishing : onOpenShop}
            title={
              canStartFishing
                ? `${translateLakeName(lakeId, lang, true)} (${report.maxCastDistanceM}m)`
                : !rigCheck.ok
                ? t('setup.sinkerRequired')
                : t('setup.openShop')
            }
          >
            <Play size={14} strokeWidth={2.2} fill="currentColor" />
            <span>{t('setup.navFish')}</span>
          </button>
          <button type="button" className="nav-slot" onClick={onOpenLeaderboard}>
            <Trophy size={18} strokeWidth={1.6} />
            <span>{t('setup.navRecords')}</span>
          </button>
          <button
            type="button"
            className={`nav-slot has-badge ${activeFolder === 'presets' ? 'active' : ''}`}
            onClick={() => setActiveFolder('presets')}
          >
            <Layers size={18} strokeWidth={1.6} />
            <span className="nav-slot-badge">{profile.presets?.length ?? 0}/5</span>
            <span>{t('preset.navLabel')}</span>
          </button>
        </nav>
      </div>

      {inspectedItem && (() => {
        const lockKind: MarketplaceItemKind | null =
          inspectedItem.kind === 'rod' ||
          inspectedItem.kind === 'reel' ||
          inspectedItem.kind === 'braid' ||
          inspectedItem.kind === 'lure' ||
          inspectedItem.kind === 'leader' ||
          inspectedItem.kind === 'rig'
            ? inspectedItem.kind
            : null;
        const lockTargetId =
          inspectedItem.kind === 'rod' ||
          inspectedItem.kind === 'reel' ||
          inspectedItem.kind === 'braid' ||
          inspectedItem.kind === 'leader' ||
          inspectedItem.kind === 'rig'
            ? inspectedItem.instance?.instanceId
            : inspectedItem.kind === 'lure'
            ? inspectedItem.stack.stackKey ?? makeLureStackKey(inspectedItem.spec.id, inspectedItem.stack.colorId)
            : undefined;
        const presetKeys = getPresetUsedKeys(profile);
        const isLocked = Boolean(lockKind && lockTargetId && isItemLocked(profile, lockKind, lockTargetId));
        const inPreset = Boolean(lockKind && lockTargetId && presetKeys.has(makeItemLockKey(lockKind, lockTargetId)));
        return (
          <ItemInfoModal
            item={inspectedItem}
            rpgBonuses={rpgBonuses}
            isLocked={isLocked}
            inPreset={inPreset}
            onToggleLock={
              lockKind && lockTargetId && onToggleItemLock
                ? () => onToggleItemLock(lockKind, lockTargetId)
                : undefined
            }
            equippedLoadout={loadout}
            onClose={() => setInspectedItem(null)}
          />
        );
      })()}

      {pendingSell && (() => {
        const parsedMarketPrice = Math.max(0, Math.round(Number(marketPriceInput) || 0));
        const feeFc = marketTradeOnly ? 0 : getMarketplaceListingFeeFc(parsedMarketPrice);
        const canSubmitMarket =
          (marketTradeOnly ||
            (parsedMarketPrice >= 10 &&
              parsedMarketPrice <= 5_000_000 &&
              profile.coins >= feeFc)) &&
          !marketplaceBusy;
        return (
          <div
            className="modal-backdrop sell-confirm-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !marketplaceBusy && setPendingSell(null)}
          >
            <div className="modal-card sell-confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="sell-confirm-head">
                <h3>{sellMode === 'market' ? t('mkt.listTitle') : t('setup.sellItemTitle')}</h3>
                <button
                  type="button"
                  className="btn-icon-sm"
                  disabled={marketplaceBusy}
                  onClick={() => setPendingSell(null)}
                  aria-label={t('common.cancel')}
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </div>

              {sellMode === 'choice' ? (
                <>
                  <p className="sell-confirm-body">
                    <strong>{pendingSell.label}</strong>
                    <br />
                    {pendingSell.refundFc > 0
                      ? t('setup.sellItemConfirm', {
                          item: pendingSell.label,
                          price: pendingSell.refundFc.toLocaleString(),
                        })
                      : t('mkt.softbaitMarketOnly')}
                  </p>
                  <div className="sell-choice-stack">
                    {pendingSell.refundFc > 0 &&
                      (pendingSell.kind === 'leader' || pendingSell.kind === 'rig') &&
                      (pendingSell.qty ?? 1) > 1 && (
                        <>
                          <button
                            type="button"
                            className="btn-ghost sell-choice-btn instant batch"
                            onClick={() => {
                              const item = pendingSell;
                              setPendingSell(null);
                              onSellItem(item.kind, item.id, item.colorId, item.instanceOrStackKey, true);
                            }}
                          >
                            <Coins size={15} strokeWidth={1.8} />
                            <div>
                              <strong>{t('setup.sellAllBatch', { qty: pendingSell.qty ?? 1 })}</strong>
                              <span>+{pendingSell.refundFc.toLocaleString()} FC (20%)</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            className="btn-ghost sell-choice-btn instant single"
                            onClick={() => {
                              const item = pendingSell;
                              setPendingSell(null);
                              onSellItem(item.kind, item.id, item.colorId, item.instanceOrStackKey, false);
                            }}
                          >
                            <Coins size={15} strokeWidth={1.8} />
                            <div>
                              <strong>{t('setup.sellOneUnit')}</strong>
                              <span>+{(pendingSell.unitRefundFc ?? pendingSell.refundFc).toLocaleString()} FC (20%)</span>
                            </div>
                          </button>
                        </>
                      )}
                    {pendingSell.refundFc > 0 &&
                      !(
                        (pendingSell.kind === 'leader' || pendingSell.kind === 'rig') &&
                        (pendingSell.qty ?? 1) > 1
                      ) && (
                        <button
                          type="button"
                          className="btn-ghost sell-choice-btn instant"
                          onClick={() => {
                            const item = pendingSell;
                            setPendingSell(null);
                            onSellItem(item.kind, item.id, item.colorId, item.instanceOrStackKey);
                          }}
                        >
                          <Coins size={15} strokeWidth={1.8} />
                          <div>
                            <strong>{t('mkt.sellInstant')}</strong>
                            <span>+{pendingSell.refundFc.toLocaleString()} FC (20%)</span>
                          </div>
                        </button>
                      )}
                    {pendingSell.canListOnMarket && (
                      <button
                        type="button"
                        className="btn-gold-pill sell-choice-btn market"
                        onClick={openMarketplaceSellForm}
                      >
                        <Store size={15} strokeWidth={1.8} />
                        <div>
                          <strong>{t('mkt.sellOnMarket')}</strong>
                          <span>{t('mkt.sellOnMarketSub')}</span>
                        </div>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="sell-confirm-body" style={{ marginBottom: 8 }}>
                    <strong>{pendingSell.label}</strong>
                  </p>
                  <button
                    type="button"
                    className={`market-trade-only-toggle ${marketTradeOnly ? 'active' : ''}`}
                    disabled={marketplaceBusy}
                    onClick={() => setMarketTradeOnly((v) => !v)}
                    aria-pressed={marketTradeOnly}
                  >
                    <span className="market-trade-only-toggle-left">
                      <ArrowLeftRight size={13} />
                      <span>{t('mkt.onlyAcceptTrades')}</span>
                    </span>
                    <span className="market-trade-only-toggle-pill" aria-hidden="true">
                      {marketTradeOnly ? <Check size={11} strokeWidth={3} /> : null}
                    </span>
                  </button>
                  {marketTradeOnly ? (
                    <div className="market-trade-only-hint">{t('mkt.tradesOnlyHint')}</div>
                  ) : (
                    <>
                      <label className="market-price-label">
                        {t('mkt.enterPrice')}
                        <span className="market-approx-hint">
                          {marketSuggestedFc
                            ? t('mkt.suggestedPrice', {
                                price: marketSuggestedFc.toLocaleString(),
                              })
                            : ''}
                        </span>
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={5000000}
                        inputMode="numeric"
                        className="market-price-input"
                        value={marketPriceInput}
                        placeholder={marketSuggestedFc ? `~${marketSuggestedFc}` : '100'}
                        onChange={(e) => setMarketPriceInput(e.target.value)}
                      />
                      <div className="market-fee-row">
                        <span>
                          {t('mkt.listingFee')}: <strong>-{feeFc.toLocaleString()} FC (10%)</strong>
                        </span>
                        <span className={profile.coins < feeFc ? 'text-rose-400' : 'text-emerald-400'}>
                          {t('mkt.netIfSold')}: <strong>{(parsedMarketPrice - feeFc).toLocaleString()} FC</strong>
                        </span>
                      </div>
                    </>
                  )}
                  <div className="sell-confirm-actions">
                    <button
                      type="button"
                      className="btn-ghost sell-confirm-cancel"
                      disabled={marketplaceBusy}
                      onClick={() => setSellMode('choice')}
                    >
                      {t('common.back')}
                    </button>
                    <button
                      type="button"
                      className="btn-gold-pill sell-confirm-ok"
                      disabled={!canSubmitMarket}
                      onClick={async () => {
                        if (!onListOnMarketplace || !pendingSell) return;
                        const ok = await onListOnMarketplace({
                          kind: pendingSell.kind as MarketplaceItemKind,
                          baseId: pendingSell.id,
                          instanceOrStackKey: pendingSell.instanceOrStackKey,
                          colorId: pendingSell.colorId,
                          priceFc: marketTradeOnly ? 0 : parsedMarketPrice,
                          tradeOnly: marketTradeOnly || undefined,
                        });
                        if (ok) setPendingSell(null);
                      }}
                    >
                      {marketTradeOnly ? (
                        <>
                          <ArrowLeftRight size={14} strokeWidth={1.8} /> {t('mkt.putForTrade')}
                        </>
                      ) : (
                        <>
                          <Store size={14} strokeWidth={1.8} /> {t('mkt.putForSale')} (-{feeFc.toLocaleString()} FC)
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </>
  );
};
