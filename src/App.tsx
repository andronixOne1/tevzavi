import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, ShieldAlert, Smartphone, Vibrate } from 'lucide-react';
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
  getFishSizeCategory,
} from './data/tackle';
import type {
  BaseSpeciesId,
  FishSpeciesId,
  FishingSpot,
  FishSpeciesSpec,
  LureSpec,
  TackleLoadout,
} from './data/tackle';
import {
  MORMYSH_MAX_LURE_MM,
  MORMYSH_MAX_SINKER_G,
  computeBigFishIntensity,
  computeDistanceHapticFactor,
  computeLineFishFightFactors,
  computeRodBendLoad,
  createHookedFish,
  detectFishingTechnique,
  evaluateFishBite,
  evaluateHooksetSuccess,
  evaluateSetup,
  getEffectiveShoreDistanceM,
  getLakeDepth,
  isInsideLake,
  rollPredatorAmbush,
  type FishingTechniqueInfo,
} from './engine/physics';
import {
  ALL_LAKE_IDS,
  MAX_SPOT_WALK_RADIUS_M,
  MAX_WALK_BACK_FROM_WATER_M,
  getHiddenHabitatMultiplierFor,
  getLakeConfig,
  getLakeMaxDepthM,
  isInsideReedBedFor,
  isOnWalkableStructureFor,
  moveAlongLakeShore,
  type LakeId,
} from './data/lakesRegistry';
import type { HookedFish } from './engine/physics';
import {
  fetchLiveLisiScanner,
  getDefaultLisiSnapshot,
} from './engine/lisiScanner';
import type { LisiScannerSnapshot } from './engine/lisiScanner';
import {
  triggerBigFishInitialPushHaptic,
  triggerBigFishTakeHaptic,
  triggerBiteHaptic,
  triggerBottomTapHaptic,
  triggerCastCancelHaptic,
  triggerCatchHaptic,
  triggerDragMicroFeedback,
  triggerFishHeadShakeHaptic,
  triggerFishPullDragHaptic,
  triggerJigFlickHaptic,
  triggerLureVibrationHaptic,
  triggerSnapHaptic,
  triggerSplashHaptic,
  unlockAudioAndHaptics,
  type LureWobbleStyle,
} from './engine/haptics';
import {
  ensureAudioUnlocked,
  getMusicEnabled,
  getSfxEnabled,
  installAudioLifecycle,
  setMusicEnabled,
  setSfxEnabled,
} from './engine/audioManager';
import {
  installGlobalUiClickSfx,
  playCastWhooshSfx,
  playCatchFanfareSfx,
  playCoinsSfx,
  playCountdownBeepSfx,
  playErrorSfx,
  playFootstepSfx,
  playHooksetSfx,
  playLootboxRevealSfx,
  playLureWobbleSfx,
  playPartyInviteSfx,
  playPresetSwitchSfx,
  playPurchaseSfx,
  playReelTickSfx,
  playSnagFreeSfx,
  playSnagThudSfx,
  playSurfaceStrikeSfx,
  playTopwaterPopSfx,
} from './engine/soundEffects';
import { GyroController } from './engine/gyro';
import {
  LakeScene,
  getSavedGraphicsQuality,
  saveGraphicsQuality,
  type GraphicsQuality,
  type ScenePartyMemberVisual,
  type SceneVisualState,
} from './scene/LakeScene';
import {
  ANDROID_APK_DOWNLOAD_URL,
  getAppInstallPlatform,
  usePwaInstallPrompt,
} from './engine/appInstall';
import {
  APP_VERSION,
  PATCH_NOTES,
  checkAppUpdateStatus,
  getOrCreateDeviceId,
  type UpdateRequirement,
} from './engine/appVersion';
import { TackleSetup } from './components/TackleSetup';
import { FishingHUD } from './components/FishingHUD';
import type { CatchRecord } from './components/FishingHUD';
import { CatchShowcaseModal } from './components/CatchShowcaseModal';
import type { CaughtFishDetails } from './components/CatchShowcaseModal';
import { PlayerNameModal } from './components/PlayerNameModal';
import { ForceUpdateModal } from './components/ForceUpdateModal';
import {
  startAmbientSoundscape,
  stopAmbientSoundscape,
  updateAmbientSoundscape,
} from './engine/ambientAudio';
import {
  claimFishpediaMilestone,
  computeFishpediaMasteryBonuses,
  getFishpediaSummary,
  mergeLeaderboardCatchesIntoFishpedia,
  recordCatchInFishpedia,
} from './data/fishpedia';
import {
  advanceContractsOnCatch,
  claimContractReward,
  countClaimableContracts,
  ensureFreshContracts,
  rerollDailyContract,
} from './data/contracts';
import {
  EVENT_GOLDEN_RING_TARGET_CATCHES,
  formatCountdownMs,
  formatTimedEventTitle,
  getTimedEventState,
  type TimedEventDef,
} from './data/timedEvents';
import {
  claimAllPendingTimedEventPrizesAtomic,
  joinTimedEventAtomic,
  submitTimedEventCatchAtomic,
  subscribeTimedEvent,
  type TimedEventDoc,
} from './services/timedEventService';
import {
  toggleItemLock,
  clearNewItemKey,
  clearNewItemKeys,
  makeNewItemKey,
  type MarketplaceItemKind,
  type NewItemKind,
} from './engine/economy';
import { ROD_ACTION_PROFILES } from './data/rodAction';
const ShopModal = lazy(() => import('./components/ShopModal').then((m) => ({ default: m.ShopModal })));
const LeaderboardModal = lazy(() => import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal })));
import { LakePickerModal } from './components/LakePickerModal';
import { NewYearFireworksOverlay } from './components/NewYearFireworksOverlay';
const CustomizePage = lazy(() => import('./components/CustomizePage').then((m) => ({ default: m.CustomizePage })));
const LootboxPage = lazy(() => import('./components/LootboxPage').then((m) => ({ default: m.LootboxPage })));
const PartyLobbyModal = lazy(() => import('./components/PartyLobbyModal').then((m) => ({ default: m.PartyLobbyModal })));
const FishpediaModal = lazy(() => import('./components/FishpediaModal').then((m) => ({ default: m.FishpediaModal })));
const ContractsModal = lazy(() => import('./components/ContractsModal').then((m) => ({ default: m.ContractsModal })));
const TimedEventsModal = lazy(() => import('./components/TimedEventsModal').then((m) => ({ default: m.TimedEventsModal })));
import { PartyChallengeModal } from './components/PartyChallengeModal';
import {
  INVITE_COOLDOWN_MS,
  PARTY_HEARTBEAT_MS,
  PRESENCE_HEARTBEAT_MS,
  activateChallengeIfReady,
  claimChallengePayout,
  clearSettledChallenge,
  computeStaticPartyMemberPos,
  createParty,
  disbandParty,
  findActivePartyForPlayer,
  findPartyByCode,
  forfeitHardcoreRoll,
  getChallengeFormat,
  isLootEscrowChallenge,
  joinParty,
  kickPartyMember,
  leaveParty,
  markPlayerOffline,
  proposeChallenge,
  recordPartyCatch,
  respondToChallenge,
  respondToPartyInvite,
  sendPartyHeartbeat,
  sendPartyInvite,
  settleChallengeIfReady,
  startPartySession,
  submitHardcoreRoll,
  subscribeIncomingInvites,
  subscribeOpenParties,
  subscribeParty,
  updatePartyLakeInLobby,
  updatePartyMemberSpot,
  upsertPlayerPresence,
  type ChallengeDurationMin,
  type ChallengeFormat,
  type ChallengeRuleMode,
  type PartyDoc,
  type PartyInvite,
} from './services/partyService';
import {
  getNotificationPermission,
  requestNotificationPermission,
  showPartyInviteNotification,
  type NotifPermissionState,
} from './services/notifications';
import { useI18n } from './i18n/I18nContext';
import {
  LANG_OPTIONS,
  translateLakeName,
  translateRarity,
  translateSpeciesName,
  translateWeatherCondition,
} from './i18n/translations';
import type { SurfaceStrikeStyle } from './scene/LakeScene';
import { getLureColorById } from './data/lureColors';
import {
  computeLoadoutRpgBonuses,
  formatLureStatLabel,
  isMythicTerminalInstance,
  type ItemRarity,
  type LootboxCrateId,
  type RolledLureStat,
} from './data/rpgItems';
import {
  findMatchingPreset,
  type TacklePreset,
} from './data/presets';
import {
  addLootboxKeys,
  addSpecialLureStack,
  applyGearUpgrade,
  applyHardcoreLootPoolToProfile,
  applySavedLoadoutIds,
  applySoftbaitHitWear,
  applyTerminalTackleLoss,
  calculateFishSellPrice,
  consumeBraidLength,
  consumeOneLureUnit,
  countHardcoreLootItems,
  createStarterProfile,
  damageLeaderDurability,
  damageRigDurability,
  deleteTacklePreset,
  ensureWeightStockMigrated,
  evaluateReedCastSnag,
  evaluateSnagEvent,
  exchangeBlackMarketItems,
  extractHardcoreLootDelta,
  fuseGearDuplicate,
  rerollGearInstanceStat,
  rollSnagSeverity,
  type BlackMarketCategory,
  type BlackMarketResultItem,
  type SnagSeverity,
  applyVaultForgerTrophyProc,
  enforceSingleMythicLoadout,
  extractLoadoutIds,
  getBraidInstanceById,
  getBraidRefillCostFc,
  getGearInstanceById,
  getLeaderInstanceById,
  getOwnedLureStacks,
  getRecordSellBonusPct,
  getRigInstanceById,
  getRigStockQty,
  hasPlayableLoadout,
  isLoadoutRiggedToFish,
  LOW_LINE_THRESHOLD_M,
  MYTHIC_GOLDEN_RING_TARGET_CATCHES,
  makeLureStackKey,
  openLootbox,
  openMultipleLootboxes,
  purchaseLootboxKeys,
  purchaseStarterBundle,
  refillBraidInstance,
  resolveOwnedLoadout,
  resolvePresetToLoadout,
  rollCatchLootDrops,
  rollRandomFoundLure,
  sellOwnedItem,
  upsertTacklePreset,
  type LootboxReward,
  type PlayerProfile,
  type SellableGearKind,
  type StarterBundleId,
} from './engine/economy';
import {
  awaitPendingProfileSync,
  checkSantaCarpussy2027Claimed,
  claimNewYear2027FirstCatch,
  ensureAnonymousAuth,
  isEligibleForSantaCarpussy2027,
  markSantaCarpussy2027Claimed,
  fetchPlayerBestRecordRank,
  fetchPlayerLeaderboardCatches,
  findProfileByDeviceId,
  findProfileByUsername,
  flushPendingLeaderboardQueue,
  flushPendingProfileSync,
  loadLocalProfile,
  loadProfileFromCloud,
  makeLeaderboardSpeciesKey,
  recordLakeCatchLength,
  saveLocalProfile,
  submitLeaderboardEntry,
  syncProfileToCloud,
  type LeaderboardSpeciesBucket,
} from './services/firebaseDb';
import type { TradeOfferItemPick } from './engine/economy';
const MarketplaceModal = lazy(() =>
  import('./components/MarketplaceModal').then((m) => ({ default: m.MarketplaceModal }))
);
import {
  acceptTradeOfferAtomic,
  buyMarketplaceListingAtomic,
  cancelMarketplaceListingAtomic,
  cancelTradeOfferAtomic,
  claimResolvedTradeOffersAtomic,
  claimUnclaimedSalesAtomic,
  createMarketplaceListingAtomic,
  createTradeOfferAtomic,
  declineTradeOfferAtomic,
  generateListingId,
  generateTradeOfferId,
  subscribeIncomingTradeOffersCount,
  subscribeOffererPendingClaims,
  subscribeUnclaimedSalesCount,
  type MarketplaceListing,
  type MarketplaceTradeOffer,
} from './services/marketplaceService';
import './App.css';

type GamePhase = 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight' | 'snagged';

const PENDING_CATCH_STORAGE_KEY = 'tevzavi_pending_catch_v1';

interface PendingCatchPayout {
  playerId: string;
  speciesName: string;
  weightKg: number;
  sellPriceFc: number;
  savedAt: number;
}

function clearPendingCatchPayout(): void {
  try {
    window.localStorage.removeItem(PENDING_CATCH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function consumePendingCatchPayout(playerId: string): PendingCatchPayout | null {
  try {
    const raw = window.localStorage.getItem(PENDING_CATCH_STORAGE_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_CATCH_STORAGE_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingCatchPayout>;
    if (
      parsed &&
      parsed.playerId === playerId &&
      typeof parsed.sellPriceFc === 'number' &&
      Number.isFinite(parsed.sellPriceFc) &&
      parsed.sellPriceFc > 0 &&
      typeof parsed.speciesName === 'string' &&
      typeof parsed.weightKg === 'number'
    ) {
      return {
        playerId: parsed.playerId,
        speciesName: parsed.speciesName,
        weightKg: parsed.weightKg,
        sellPriceFc: Math.round(parsed.sellPriceFc),
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const INITIAL_LOADOUT: TackleLoadout = {
  rod: RODS[0],
  reel: REELS[0],
  gearRatio: REEL_GEAR_RATIOS.find((g) => g.id === 'std')!,
  braid: BRAIDS[0],
  leader: LEADERS[0],
  lure: LURES[0],
  lureColorId: LURES[0].defaultColorId,
  rig: RIGS[0],
  weight: WEIGHTS[0],
};

function resolveValidLakeId(raw?: string): LakeId {
  return ALL_LAKE_IDS.includes(raw as LakeId) ? (raw as LakeId) : 'lisi_lake';
}

function getMaxWaterDistanceAlongRay(
  spot: FishingSpot,
  yaw: number,
  lakeId: LakeId,
  scene?: LakeScene | null,
  maxDistM = 200
): number {
  const ray3d = scene?.getMaxWaterDistanceAlongRay3D(spot.x, spot.z, yaw, maxDistM);
  if (ray3d !== null && ray3d !== undefined) {
    return ray3d;
  }
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  let maxWater = 0;
  let firstWater = 0;
  let enteredWater = false;
  const minStartD = isOnWalkableStructureFor(lakeId, spot.x, spot.z) ? 1.5 : 1;
  for (let d = minStartD; d <= maxDistM; d += 1.5) {
    const inside = isInsideLake(spot.x + fx * d, spot.z + fz * d, 1.6, lakeId);
    if (inside) {
      if (!enteredWater) firstWater = d;
      enteredWater = true;
      maxWater = d;
    } else if (enteredWater) {
      break;
    } else if (d > 26) {
      // Never hit water within 26m ahead — facing away from lake!
      return 0;
    }
  }
  return enteredWater && maxWater - firstWater >= 2.0 ? maxWater : 0;
}

export default function App() {
  const { lang, setLang, t } = useI18n();
  const [outOfLurePrompt, setOutOfLurePrompt] = useState<{
    lureName: string;
    hasOtherLures: boolean;
  } | null>(null);
  const [lowLinePrompt, setLowLinePrompt] = useState<{
    braidName: string;
    remainingM: number;
    maxM: number;
    instanceId: string;
    refillCostFc: number;
  } | null>(null);
  const [initialTackleFolder, setInitialTackleFolder] = useState<'rods' | 'lures' | 'presets' | undefined>(
    undefined
  );
  const [ariNaninaActive, setAriNaninaActive] = useState(false);
  const ariNaninaTimerRef = useRef<number | null>(null);
  const [nyFireworksActive, setNyFireworksActive] = useState(false);
  const pendingOutOfLureAfterShowcaseRef = useRef<{
    lureName: string;
    hasOtherLures: boolean;
  } | null>(null);
  const initialMigratedProfileRef = useRef<PlayerProfile | null | undefined>(undefined);
  if (initialMigratedProfileRef.current === undefined) {
    const local = loadLocalProfile();
    initialMigratedProfileRef.current = local ? ensureWeightStockMigrated(local).profile : null;
  }
  const initialMigratedProfile = initialMigratedProfileRef.current;

  const [profile, setProfile] = useState<PlayerProfile | null>(initialMigratedProfile);
  const [showNameModal, setShowNameModal] = useState<boolean>(() => !initialMigratedProfile);
  const [nameSubmitBusy, setNameSubmitBusy] = useState(false);
  const [nameSubmitError, setNameSubmitError] = useState<string | null>(null);
  const [checkingDeviceAccount, setCheckingDeviceAccount] = useState<boolean>(() => !initialMigratedProfile);
  const [updateReq, setUpdateReq] = useState<UpdateRequirement | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const [showShop, setShowShop] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [lakePickerMode, setLakePickerMode] = useState<'launch' | 'switch' | null>(null);
  const [activePartyId, setActivePartyId] = useState<string | null>(null);
  const [activeParty, setActiveParty] = useState<PartyDoc | null>(null);
  const [openParties, setOpenParties] = useState<PartyDoc[]>([]);
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [showChallengeCreate, setShowChallengeCreate] = useState(false);
  const [dismissedResultId, setDismissedResultId] = useState<string | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<PartyInvite[]>([]);
  const [inviteCooldowns, setInviteCooldowns] = useState<Record<string, number>>({});
  const [notifPermission, setNotifPermission] = useState<NotifPermissionState>(() =>
    getNotificationPermission()
  );
  const [joiningInviteId, setJoiningInviteId] = useState<string | null>(null);
  const seenInviteKeyRef = useRef<Set<string>>(new Set());
  const [inGameReturnReady, setInGameReturnReady] = useState(false);
  const skipAutoReconnectPartyRef = useRef(false);
  const [partyCatchToast, setPartyCatchToast] = useState<{
    text: string;
    colorSlot: number;
  } | null>(null);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const seenCatchIdRef = useRef<string | null>(null);
  const partyCatchTimeoutRef = useRef<number | null>(null);
  const paidChallengeIdsRef = useRef<Set<string>>(new Set());
  const claimedChallengeIdsRef = useRef<Set<string>>(new Set());
  const autoJoinedPartyRef = useRef<string | null>(null);
  const challengeLockedRef = useRef<boolean>(false);
  const [mapLoading, setMapLoading] = useState<{ active: boolean; progressPct: number }>({
    active: false,
    progressPct: 0,
  });
  const mapLoadingRef = useRef(false);
  mapLoadingRef.current = mapLoading.active;

  const [gyroGate, setGyroGate] = useState<'prompt' | 'checking' | 'granted' | 'denied'>('prompt');
  const [gyroError, setGyroError] = useState<string | null>(null);
  const [screen, setScreen] = useState<'setup' | 'fishing' | 'customize' | 'lootbox'>('setup');
  const [customizeInitialKind, setCustomizeInitialKind] = useState<'rod' | 'reel' | 'black_market'>('rod');
  const [rodInstanceId, setRodInstanceId] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.rodInstanceId ?? initialMigratedProfile?.rodInstances?.[0]?.instanceId
  );
  const [reelInstanceId, setReelInstanceId] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.reelInstanceId ?? initialMigratedProfile?.reelInstances?.[0]?.instanceId
  );
  const [braidInstanceId, setBraidInstanceId] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.braidInstanceId ?? initialMigratedProfile?.braidInstances?.[0]?.instanceId
  );
  const [leaderInstanceId, setLeaderInstanceId] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.leaderInstanceId
  );
  const [rigInstanceId, setRigInstanceId] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.rigInstanceId
  );
  const [lureStackKey, setLureStackKey] = useState<string | undefined>(
    () => initialMigratedProfile?.lastLoadout?.lureStackKey
  );
  const [lockedSpeciesId, setLockedSpeciesId] = useState<FishSpeciesId | null>(null);
  const [depthLockM, setDepthLockM] = useState<number | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() =>
    getSavedGraphicsQuality()
  );
  const installPlatform = useMemo(() => getAppInstallPlatform(), []);
  const { canPromptPwa, promptPwaInstall } = usePwaInstallPrompt();

  const handleChangeGraphicsQuality = useCallback((q: GraphicsQuality) => {
    setGraphicsQuality(q);
    saveGraphicsQuality(q);
    sceneRef.current?.setGraphicsQuality(q);
  }, []);
  const [loadout, setLoadout] = useState<TackleLoadout>(() =>
    initialMigratedProfile
      ? applySavedLoadoutIds(initialMigratedProfile, INITIAL_LOADOUT, initialMigratedProfile.lastLoadout)
      : INITIAL_LOADOUT
  );
  const [recordRank, setRecordRank] = useState<1 | 2 | 3 | null>(null);
  const recordRankRef = useRef<1 | 2 | 3 | null>(null);
  recordRankRef.current = recordRank;
  const [lakeId, setLakeId] = useState<LakeId>(() =>
    resolveValidLakeId(loadLocalProfile()?.lastLakeId)
  );
  const [spot, setSpot] = useState<FishingSpot>(() => {
    const initLake = resolveValidLakeId(loadLocalProfile()?.lastLakeId);
    return getLakeConfig(initLake).presetSpots[0];
  });
  const spotAnchorRef = useRef<{ x: number; z: number }>({ x: spot.x, z: spot.z });
  const lastWalkLimitToastMsRef = useRef(0);
  const [scanner, setScanner] = useState<LisiScannerSnapshot>(() =>
    getDefaultLisiSnapshot(resolveValidLakeId(loadLocalProfile()?.lastLakeId))
  );
  const [scannerLoading, setScannerLoading] = useState(false);
  const scannerReqSeqRef = useRef(0);
  const activity = scanner.overallLevel;

  const [rodBroken, setRodBroken] = useState(false);
  const [reelDurability, setReelDurability] = useState<Record<string, number>>(() =>
    Object.fromEntries(REELS.map((r) => [r.id, 100]))
  );

  const [dragPercent, setDragPercent] = useState(45);
  const [retrieveSpeed, setRetrieveSpeed] = useState<1 | 2 | 3>(2);
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(() => getMusicEnabled());
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => getSfxEnabled());
  const lastReelSfxMsRef = useRef(0);
  const lastFootstepSfxMsRef = useRef(0);
  const prevCountdownRef = useRef<number | null>(null);
  const [catches, setCatches] = useState<CatchRecord[]>([]);
  const [showMarketplace, setShowMarketplace] = useState(false);
  const [showFishpedia, setShowFishpedia] = useState(false);
  const [cloudProfileSettled, setCloudProfileSettled] = useState(false);
  const fishpediaBackfillAttemptedRef = useRef<Set<string>>(new Set());
  const [showContracts, setShowContracts] = useState(false);
  const [showTimedEvents, setShowTimedEvents] = useState(false);
  const [timedEventNow, setTimedEventNow] = useState(() => Date.now());
  const [activeEventDoc, setActiveEventDoc] = useState<TimedEventDoc | null>(null);
  const [techniqueCue, setTechniqueCue] = useState<{ id: number; label: string } | null>(null);
  const techniqueCueTimerRef = useRef<number | null>(null);
  const techniqueSeqRef = useRef(0);
  const [showPatchNotes, setShowPatchNotes] = useState(false);
  const [unclaimedSalesCount, setUnclaimedSalesCount] = useState(0);
  const [incomingTradeOffersCount, setIncomingTradeOffersCount] = useState(0);
  const [pendingTradeClaimsCount, setPendingTradeClaimsCount] = useState(0);
  const marketActivityCount =
    unclaimedSalesCount + incomingTradeOffersCount + pendingTradeClaimsCount;
  const [marketplaceBusy, setMarketplaceBusy] = useState(false);
  const marketplaceBusyRef = useRef(false);
  const [claimedSalesNotice, setClaimedSalesNotice] = useState<{
    count: number;
    totalCoins: number;
  } | null>(null);
  const [caughtShowcase, setCaughtShowcase] = useState<CaughtFishDetails | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'success' | 'danger' | 'warn';
  } | null>(null);

  // HUD synced snapshot
  const [hudState, setHudState] = useState<{
    phase: GamePhase;
    crosshairDistanceM: number;
    lureDistanceM: number;
    lureDepthM: number;
    bottomDepthM: number;
    onBottom: boolean;
    tensionKg: number;
    hookedFish: HookedFish | null;
    biteSpeciesHint: string | null;
    isPumpingRod: boolean;
    isPumpAndReelDanger: boolean;
    castYawRad: number;
    spotX: number;
    spotZ: number;
    snagProgress: number;
    snagOverloadPct: number;
    snagSeverity: SnagSeverity | null;
    activeTechnique: FishingTechniqueInfo | null;
    goldenRingLive: boolean;
    goldenRingTimeLeftS: number;
    goldenCastActive: boolean;
    eventGoldenRingCatches: number;
    momentumStacks: number;
    echoBuoyHud: { chain: number; timeLeftS: number } | null;
  }>(() => {
    const initSpot = getLakeConfig(resolveValidLakeId(loadLocalProfile()?.lastLakeId)).presetSpots[0];
    return {
      phase: 'idle',
      crosshairDistanceM: 8,
      lureDistanceM: 0,
      lureDepthM: 0,
      bottomDepthM: 0.6,
      onBottom: false,
      tensionKg: 0,
      hookedFish: null,
      biteSpeciesHint: null,
      isPumpingRod: false,
      isPumpAndReelDanger: false,
      castYawRad: initSpot.facingYaw,
      spotX: initSpot.x,
      spotZ: initSpot.z,
      snagProgress: 0,
      snagOverloadPct: 0,
      snagSeverity: null,
      activeTechnique: null,
      goldenRingLive: false,
      goldenRingTimeLeftS: 0,
      goldenCastActive: false,
      eventGoldenRingCatches: 0,
      momentumStacks: 0,
      echoBuoyHud: null,
    };
  });

  const activeRodInstance = useMemo(() => {
    if (!profile) return null;
    const exact = getGearInstanceById(profile, 'rod', rodInstanceId);
    if (exact && exact.baseId === loadout.rod.id) return exact;
    const rank: Record<string, number> = { basic: 0, uncommon: 1, rare: 2, unique: 3, set: 4, mythic: 5 };
    const matches = (profile.rodInstances ?? [])
      .filter((i) => i.baseId === loadout.rod.id)
      .sort((a, b) => (rank[b.rarity ?? 'basic'] ?? 0) - (rank[a.rarity ?? 'basic'] ?? 0));
    return matches[0] ?? null;
  }, [profile, rodInstanceId, loadout.rod.id]);

  const activeReelInstance = useMemo(() => {
    if (!profile) return null;
    const exact = getGearInstanceById(profile, 'reel', reelInstanceId);
    if (exact && exact.baseId === loadout.reel.id) return exact;
    const rank: Record<string, number> = { basic: 0, uncommon: 1, rare: 2, unique: 3, set: 4, mythic: 5 };
    const matches = (profile.reelInstances ?? [])
      .filter((i) => i.baseId === loadout.reel.id)
      .sort((a, b) => (rank[b.rarity ?? 'basic'] ?? 0) - (rank[a.rarity ?? 'basic'] ?? 0));
    return matches[0] ?? null;
  }, [profile, reelInstanceId, loadout.reel.id]);

  const activeLureStackObj = useMemo(() => {
    if (!profile) return null;
    if (lureStackKey) {
      const exact = profile.ownedLures[lureStackKey];
      if (
        exact &&
        exact.qty > 0 &&
        exact.lureId === loadout.lure.id &&
        exact.colorId === loadout.lureColorId
      ) {
        return exact;
      }
    }
    const basic = profile.ownedLures[makeLureStackKey(loadout.lure.id, loadout.lureColorId)];
    if (basic && basic.qty > 0) return basic;
    return (
      Object.values(profile.ownedLures).find(
        (st) => st.qty > 0 && st.lureId === loadout.lure.id && st.colorId === loadout.lureColorId
      ) ?? null
    );
  }, [profile, lureStackKey, loadout.lure.id, loadout.lureColorId]);

  const activeBraidInstance = useMemo(() => {
    if (!profile) return null;
    return getBraidInstanceById(profile, braidInstanceId, loadout.braid.id) ?? null;
  }, [profile, braidInstanceId, loadout.braid.id]);

  const activeLeaderInstance = useMemo(() => {
    if (!profile || loadout.leader.id === 'none') return null;
    return getLeaderInstanceById(profile, leaderInstanceId, loadout.leader.id) ?? null;
  }, [profile, leaderInstanceId, loadout.leader.id]);

  const activeRigInstance = useMemo(() => {
    if (!profile || loadout.rig.id === 'direct') return null;
    return getRigInstanceById(profile, rigInstanceId, loadout.rig.id) ?? null;
  }, [profile, rigInstanceId, loadout.rig.id]);

  const remainingLineM = activeBraidInstance?.remainingLengthM ?? loadout.braid.spoolLengthM;

  const activePreset = useMemo(
    () =>
      findMatchingPreset(profile?.presets ?? [], loadout, {
        rodInstanceId: activeRodInstance?.instanceId,
        reelInstanceId: activeReelInstance?.instanceId,
        braidInstanceId: activeBraidInstance?.instanceId,
        leaderInstanceId: activeLeaderInstance?.instanceId,
        rigInstanceId: activeRigInstance?.instanceId,
        lureStackKey: activeLureStackObj?.stackKey,
      }),
    [
      profile?.presets,
      loadout,
      activeRodInstance?.instanceId,
      activeReelInstance?.instanceId,
      activeBraidInstance?.instanceId,
      activeLeaderInstance?.instanceId,
      activeRigInstance?.instanceId,
      activeLureStackObj?.stackKey,
    ]
  );

  const rpgBonuses = useMemo(() => {
    const base = computeLoadoutRpgBonuses(
      activeRodInstance,
      activeReelInstance,
      activeLureStackObj?.stats,
      activeBraidInstance,
      activeLureStackObj?.setId,
      activeLeaderInstance,
      loadout.lure.supportsRig ? activeRigInstance : null
    );
    const mastery = computeFishpediaMasteryBonuses(profile?.fishpedia).bonuses;
    const merged = { ...base };
    for (const [k, v] of Object.entries(mastery)) {
      if (typeof v === 'number') {
        const key = k as keyof typeof merged;
        if (typeof merged[key] === 'number') {
          (merged[key] as number) = (merged[key] as number) + v;
        }
      }
    }
    return merged;
  }, [
    activeRodInstance,
    activeReelInstance,
    activeLureStackObj,
    activeBraidInstance,
    activeLeaderInstance,
    activeRigInstance,
    loadout.lure.supportsRig,
    profile?.fishpedia,
  ]);

  const physics = useMemo(
    () => evaluateSetup(loadout, activity, rpgBonuses, remainingLineM),
    [loadout, activity, rpgBonuses, remainingLineM]
  );

  // Clear Mythic active controls when switching lakes or unequipping the Mythic item
  useEffect(() => {
    setLockedSpeciesId(null);
  }, [lakeId]);
  useEffect(() => {
    if (!rpgBonuses.mythicBraidPheromone) setLockedSpeciesId(null);
    if (!rpgBonuses.mythicBraidDepthLock) setDepthLockM(null);
    if (!rpgBonuses.mythicReelMomentum) simRef.current.momentumStacks = 0;
  }, [
    rpgBonuses.mythicBraidPheromone,
    rpgBonuses.mythicBraidDepthLock,
    rpgBonuses.mythicReelMomentum,
  ]);

  // Mutable high-frequency simulation ref
  const simRef = useRef({
    phase: 'idle' as GamePhase,
    aimYawOffsetRad: 0,
    castGyroYaw: 0,
    primaryHeld: false,
    fightReelBoost: 0,
    crosshairDistanceM: 6,
    crosshairDir: 1,
    castStartDist: 0,
    castTargetDist: 20,
    castProgress: 0,
    lureDistanceM: 0,
    lureDepthM: 0,
    lureVelY: 0,
    bottomDepthM: 0.6,
    onBottom: false,
    wasOnBottom: false,
    pauseDurationS: 0,
    recentJigEnergy: 0,
    lastJigStrength: 0.5,
    rodPitchImpulse: 0,
    rodRollImpulse: 0,
    rodFlickSeq: 0,
    rodFlickStrength: 0,
    rodFlickLateral: 0,
    rodFlickIsMicro: false,
    rodBendLoad: 0,
    rodLateralLoad: 0,
    rodShakeAmplitude: 0,
    tipBiteDip: 0,
    splashPulse: 0,
    tensionKg: 0,
    biteTimer: 0,
    biteWindowMaxS: 1.8,
    biteCooldownS: 0,
    biteSpecies: null as FishSpeciesSpec | null,
    pendingBiteFish: null as HookedFish | null,
    hookedFish: null as HookedFish | null,
    hookedFoundLure: null as {
      lure: LureSpec;
      colorId: string;
      colorName: string;
      rarity: ItemRarity;
      stats: RolledLureStat[];
      distanceM: number;
      depthM: number;
      lateralAngleRad: number;
      dragForceKg: number;
      swayPhase: number;
      elapsedS: number;
    } | null,
    fishHeadingYaw: 0,
    fishFacingMode: 'away' as 'away' | 'toward',
    fishFacingCooldownS: 0,
    prevLureX: 0,
    prevLureZ: 0,
    lastDragAudioMs: 0,
    lastPullHapticMs: 0,
    lastNearShoreThrashMs: 0,
    lastLureVibMs: 0,
    lureWobbleStep: 0,
    lureWobbleAmp: 0,
    lureWobbleFreqHz: 0,
    nextHeadShakeTimer: 0.45,
    headShakeActiveTimer: 0,
    gyroPitch: 0,
    prevGyroPitch: 0,
    moveForward: 0,
    moveStrafe: 0,
    walkSyncAccum: 0,
    gyroRoll: 0,
    gyroYaw: 0,
    gyroPitchRateDegS: 0,
    rodLiftPower: 0,
    pumpSlackTimer: 0,
    overloadDurationS: 0,
    lineFatigue: 0,
    effectiveLineOutM: 0,
    isPumpingRod: false,
    isPumpAndReelDanger: false,
    snagProgress: 0,
    snagOverloadS: 0,
    snagGraceS: 0,
    snagReason: null as 'reeds' | 'bottom' | null,
    snagSeverity: null as SnagSeverity | null,
    lastSnagLootMs: 0,
    lastSnagPullMs: 0,
    swipePointerId: null as number | null,
    swipeLastX: 0,
    swipeLastY: 0,
    fightLookYawOffsetRad: 0,
    fightLookPitchOffsetRad: 0,
    goldenRingActive: false,
    goldenRingX: 0,
    goldenRingZ: 0,
    goldenRingRadiusM: 3.2,
    goldenRingTimerS: 0,
    goldenRingRetryCooldownS: 0,
    goldenRingSource: null as 'mythic' | 'event' | null,
    goldenCastActive: false,
    goldenCastSource: null as 'mythic' | 'event' | null,
    goldenCastElapsedS: 0,
    eventGoldenRingEventId: null as string | null,
    eventGoldenRingCatches: 0,
    santaCarpussyCastActive: false,
    santaCarpussyElapsedS: 0,
    momentumStacks: 0,
    echoBuoy: null as null | {
      x: number;
      z: number;
      radiusM: number;
      timerS: number;
      maxTimerS: number;
      chain: number;
      speciesId: FishSpeciesId;
      minLengthCm: number;
    },
    echoCatchChain: 0,
    echoCastActive: false,
    sonarHotspots: [] as Array<{ x: number; z: number; radiusM: number; intensity: number }>,
    sonarRefreshTimerS: 0,
  });

  const santaCarpussyAvailableRef = useRef(false);
  useEffect(() => {
    if (!profile || !isEligibleForSantaCarpussy2027(profile)) {
      santaCarpussyAvailableRef.current = false;
      return;
    }
    let cancelled = false;
    santaCarpussyAvailableRef.current = true;
    void checkSantaCarpussy2027Claimed(profile.playerId).then((claimed) => {
      if (!cancelled && claimed) {
        santaCarpussyAvailableRef.current = false;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profile?.playerId, profile?.santaCarpussy2027Caught]);

  const sceneContainerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LakeScene | null>(null);
  const gyroRef = useRef<GyroController | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  // Latest React values accessible inside rAF loop
  const latestPropsRef = useRef({
    profile,
    loadout,
    lakeId,
    spot,
    activity,
    scanner,
    physics,
    rpgBonuses,
    activeRodInstance,
    activeReelInstance,
    activeBraidInstance,
    activeLeaderInstance,
    activeRigInstance,
    remainingLineM,
    activeLureStackKey: activeLureStackObj?.stackKey ?? makeLureStackKey(loadout.lure.id, loadout.lureColorId),
    dragPercent,
    retrieveSpeed,
    rodBroken,
    reelDurability,
    activeParty,
    partyMembersVisual: [] as ScenePartyMemberVisual[],
    lockedSpeciesId: null as FishSpeciesId | null,
    depthLockM: null as number | null,
    t,
    lang,
  });

  const partyMembersVisual = useMemo<ScenePartyMemberVisual[]>(() => {
    if (!activeParty || !profile) return [];
    const out: ScenePartyMemberVisual[] = [];
    for (const pid of activeParty.memberIds) {
      if (pid === profile.playerId) continue;
      const m = activeParty.members[pid];
      if (!m) continue;
      const pos = computeStaticPartyMemberPos(activeParty.id, m, activeParty.lakeId);
      out.push({
        playerId: m.playerId,
        name: m.name,
        colorSlot: m.colorSlot,
        x: pos.x,
        z: pos.z,
        facingYaw: pos.facingYaw,
        spotLabel: m.spotLabel,
      });
    }
    return out;
  }, [activeParty, profile?.playerId]);

  latestPropsRef.current = {
    profile,
    loadout,
    lakeId,
    spot,
    activity,
    scanner,
    physics,
    rpgBonuses,
    activeRodInstance,
    activeReelInstance,
    activeBraidInstance,
    activeLeaderInstance,
    activeRigInstance,
    remainingLineM,
    activeLureStackKey: activeLureStackObj?.stackKey ?? makeLureStackKey(loadout.lure.id, loadout.lureColorId),
    dragPercent,
    retrieveSpeed,
    rodBroken,
    reelDurability,
    activeParty,
    partyMembersVisual,
    lockedSpeciesId,
    depthLockM,
    t,
    lang,
  };

  const updateProfile = useCallback((next: PlayerProfile) => {
    setProfile(next);
    const preferredLureKey =
      next.lastLoadout?.lureStackKey ?? latestPropsRef.current.activeLureStackKey;
    const preferredRigInstId =
      next.lastLoadout?.rigInstanceId ?? latestPropsRef.current.activeRigInstance?.instanceId;
    const preferredLeaderInstId =
      next.lastLoadout?.leaderInstanceId ?? latestPropsRef.current.activeLeaderInstance?.instanceId;
    setLoadout((cur) => {
      const resolved = resolveOwnedLoadout(next, cur, preferredLureKey, preferredRigInstId);
      if (resolved.lure.supportsRig && resolved.rig.id !== 'direct') {
        const matchedRig =
          (preferredRigInstId
            ? next.rigInstances?.find(
                (i) => i.instanceId === preferredRigInstId && i.baseId === resolved.rig.id && i.qty > 0
              )
            : undefined) ??
          next.rigInstances?.find(
            (i) =>
              i.baseId === resolved.rig.id &&
              i.weightG === resolved.weight.grams &&
              i.qty > 0
          );
        if (matchedRig && matchedRig.instanceId !== preferredRigInstId) {
          setRigInstanceId(matchedRig.instanceId);
        } else if (!matchedRig && preferredRigInstId) {
          setRigInstanceId(undefined);
        }
      } else if (preferredRigInstId) {
        setRigInstanceId(undefined);
      }
      if (resolved.leader.id !== 'none') {
        const matchedLeader =
          (preferredLeaderInstId
            ? next.leaderInstances?.find(
                (i) => i.instanceId === preferredLeaderInstId && i.baseId === resolved.leader.id && i.qty > 0
              )
            : undefined) ??
          getLeaderInstanceById(next, undefined, resolved.leader.id);
        if (matchedLeader?.instanceId !== preferredLeaderInstId) {
          setLeaderInstanceId(matchedLeader?.instanceId);
        }
      } else if (preferredLeaderInstId) {
        setLeaderInstanceId(undefined);
      }
      if (preferredLureKey) {
        const curSt = next.ownedLures[preferredLureKey];
        if (!curSt || curSt.qty <= 0) {
          const nextSt = Object.values(next.ownedLures).find(
            (s) => s.qty > 0 && s.lureId === resolved.lure.id && s.colorId === resolved.lureColorId
          );
          if (nextSt?.stackKey) setLureStackKey(nextSt.stackKey);
        }
      }
      return resolved;
    });
    syncProfileToCloud(next);
  }, []);

  // Mandatory app/web version check on launch & app resume
  useEffect(() => {
    let active = true;
    const runCheck = () => {
      checkAppUpdateStatus().then((req) => {
        if (active && req) {
          setUpdateReq(req);
        }
      });
    };
    runCheck();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'success' | 'danger' | 'warn' = 'info', durationMs = 3400) => {
      setToast({ text, tone });
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = window.setTimeout(() => setToast(null), durationMs);
    },
    []
  );

  const handleSavePreset = useCallback(
    (preset: TacklePreset): { ok: boolean; error?: string } => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const res = upsertTacklePreset(profile, preset);
      if (!res.ok) return { ok: false, error: res.error };
      updateProfile(res.profile);
      showToast(t('preset.savedToast', { name: preset.name.trim() }), 'success', 2200);
      return { ok: true };
    },
    [profile, updateProfile, showToast, t]
  );

  const handleDeletePreset = useCallback(
    (presetId: string) => {
      if (!profile) return;
      const next = deleteTacklePreset(profile, presetId);
      updateProfile(next);
      showToast(t('preset.deletedToast'), 'info', 2000);
    },
    [profile, updateProfile, showToast, t]
  );

  const handleApplyPreset = useCallback(
    (preset: TacklePreset) => {
      if (!profile) return;
      const rawResolved = resolvePresetToLoadout(profile, preset, loadout);
      const enforced = enforceSingleMythicLoadout(profile, rawResolved.loadout, {
        rodInstanceId: rawResolved.rodInstanceId,
        reelInstanceId: rawResolved.reelInstanceId,
        braidInstanceId: rawResolved.braidInstanceId,
        leaderInstanceId: rawResolved.leaderInstanceId,
        rigInstanceId: rawResolved.rigInstanceId,
      });
      const resolvedLoadout = enforced.loadout;
      const nextIds = enforced.ids;
      setRodInstanceId(nextIds.rodInstanceId);
      setReelInstanceId(nextIds.reelInstanceId);
      setBraidInstanceId(nextIds.braidInstanceId);
      setLeaderInstanceId(nextIds.leaderInstanceId);
      setRigInstanceId(nextIds.rigInstanceId);
      setLureStackKey(rawResolved.lureStackKey);
      setLoadout(resolvedLoadout);
      if (resolvedLoadout.rod.id !== loadout.rod.id) setRodBroken(false);
      updateProfile({
        ...profile,
        lastLoadout: extractLoadoutIds(resolvedLoadout, {
          rodInstanceId: nextIds.rodInstanceId,
          reelInstanceId: nextIds.reelInstanceId,
          braidInstanceId: nextIds.braidInstanceId,
          leaderInstanceId: nextIds.leaderInstanceId,
          rigInstanceId: nextIds.rigInstanceId,
          lureStackKey: rawResolved.lureStackKey,
        }),
        updatedAt: Date.now(),
      });
      playPresetSwitchSfx();
      if (enforced.swappedSlots.length > 0) {
        showToast(t('toast.mythicSwapGeneric'), 'info', 3600);
      } else if (rawResolved.missingSlots.length > 0) {
        showToast(
          t('preset.partialToast', {
            name: preset.name,
            slots: rawResolved.missingSlots.join(', '),
          }),
          'warn',
          3600
        );
      } else {
        showToast(t('preset.equippedToast', { name: preset.name }), 'success', 2200);
      }
    },
    [profile, loadout, updateProfile, showToast, t]
  );

  // Resolve phone/device ID, auto-restore device-bound account, and hydrate cloud profile
  useEffect(() => {
    let active = true;
    const initAccount = async () => {
      await ensureAnonymousAuth();
      if (!active) return;
      const deviceId = await getOrCreateDeviceId();
      if (!active) return;
      deviceIdRef.current = deviceId;

      const applyPendingCatchRecovery = (prof: PlayerProfile): PlayerProfile => {
        const pending = consumePendingCatchPayout(prof.playerId);
        if (!pending) return prof;
        const recovered: PlayerProfile = {
          ...prof,
          coins: prof.coins + pending.sellPriceFc,
          totalEarnedCoins: prof.totalEarnedCoins + pending.sellPriceFc,
          updatedAt: Math.max(Date.now(), prof.updatedAt + 1000),
        };
        syncProfileToCloud(recovered);
        showToast(
          t('toast.recoveredUnsold', {
            species: translateSpeciesName(pending.speciesName, lang),
            kg: pending.weightKg.toFixed(2),
            fc: pending.sellPriceFc,
          }),
          'success',
          4800
        );
        return recovered;
      };

      const local = loadLocalProfile();
      if (!local) {
        try {
          const bound = await findProfileByDeviceId(deviceId);
          if (!active) return;
          if (bound) {
            const mig = ensureWeightStockMigrated({
              ...bound,
              deviceId,
              nameLower: bound.name.trim().toLowerCase(),
            });
            const recovered = applyPendingCatchRecovery(mig.profile);
            setProfile(recovered);
            setRodInstanceId(recovered.lastLoadout?.rodInstanceId ?? recovered.rodInstances?.[0]?.instanceId);
            setReelInstanceId(recovered.lastLoadout?.reelInstanceId ?? recovered.reelInstances?.[0]?.instanceId);
            setBraidInstanceId(recovered.lastLoadout?.braidInstanceId ?? recovered.braidInstances?.[0]?.instanceId);
            setLeaderInstanceId(recovered.lastLoadout?.leaderInstanceId);
            setRigInstanceId(recovered.lastLoadout?.rigInstanceId);
            setLureStackKey(recovered.lastLoadout?.lureStackKey);
            const boundLake = resolveValidLakeId(recovered.lastLakeId);
            const boundSpot = getLakeConfig(boundLake).presetSpots[0];
            setLakeId(boundLake);
            setSpot(boundSpot);
            spotAnchorRef.current = { x: boundSpot.x, z: boundSpot.z };
            setLoadout((cur) => applySavedLoadoutIds(recovered, cur, recovered.lastLoadout));
            setShowNameModal(false);
            syncProfileToCloud(recovered);
            fetchPlayerBestRecordRank(recovered.playerId, boundLake).then((rank) => {
              if (active) setRecordRank(rank);
            });
            if (!hasPlayableLoadout(recovered).ready) {
              setShowShop(true);
            }
            showToast(t('toast.welcomeBack', { name: recovered.name }), 'success', 3600);
          }
        } finally {
          if (active) setCheckingDeviceAccount(false);
          if (active) setCloudProfileSettled(true);
        }
        return;
      }

      if (active) setCheckingDeviceAccount(false);
      const localLake = resolveValidLakeId(local.lastLakeId);
      fetchPlayerBestRecordRank(local.playerId, localLake).then((rank) => {
        if (active) setRecordRank(rank);
      });
      const localMig = ensureWeightStockMigrated(local);
      let workingLocal = localMig.profile;
      let needsSync = localMig.migrated;
      if (workingLocal.deviceId !== deviceId || workingLocal.nameLower !== workingLocal.name.trim().toLowerCase()) {
        workingLocal = {
          ...workingLocal,
          deviceId,
          nameLower: workingLocal.name.trim().toLowerCase(),
        };
        needsSync = true;
      }
      if (needsSync) {
        setProfile(workingLocal);
        setRodInstanceId(workingLocal.lastLoadout?.rodInstanceId ?? workingLocal.rodInstances?.[0]?.instanceId);
        setReelInstanceId(workingLocal.lastLoadout?.reelInstanceId ?? workingLocal.reelInstances?.[0]?.instanceId);
        setBraidInstanceId(workingLocal.lastLoadout?.braidInstanceId ?? workingLocal.braidInstances?.[0]?.instanceId);
        setLeaderInstanceId(workingLocal.lastLoadout?.leaderInstanceId);
        setRigInstanceId(workingLocal.lastLoadout?.rigInstanceId);
        setLureStackKey(workingLocal.lastLoadout?.lureStackKey);
        setLoadout((cur) => applySavedLoadoutIds(workingLocal, cur, workingLocal.lastLoadout));
      }
      loadProfileFromCloud(local.playerId)
        .then((cloud) => {
          if (!active) return;
          let chosen = workingLocal;
          let usedCloud = false;
          let mustSync = needsSync;
          if (cloud) {
            const cloudRev = cloud.marketplaceRevision ?? 0;
            const localRev = workingLocal.marketplaceRevision ?? 0;
            const cloudCatches = cloud.totalCatches ?? 0;
            const localCatches = workingLocal.totalCatches ?? 0;
            const cloudIsNewer =
              cloudRev > localRev ||
              (cloudRev === localRev &&
                (cloudCatches > localCatches ||
                  (cloudCatches === localCatches && (cloud.updatedAt ?? 0) > (local.updatedAt ?? 0))));
            if (cloudIsNewer) {
              const cloudMig = ensureWeightStockMigrated({
                ...cloud,
                deviceId,
                nameLower: cloud.name.trim().toLowerCase(),
              });
              chosen = cloudMig.profile;
              usedCloud = true;
              mustSync = cloudMig.migrated || cloud.deviceId !== deviceId;
            } else if (
              localCatches > cloudCatches ||
              (workingLocal.presets?.length ?? 0) > (cloud.presets?.length ?? 0) ||
              (cloud.terminalRpgVersion ?? 0) < (workingLocal.terminalRpgVersion ?? 0) ||
              (cloud.setReworkVersion ?? 0) < (workingLocal.setReworkVersion ?? 0) ||
              (cloud.indestructibleRefundVersion ?? 0) < (workingLocal.indestructibleRefundVersion ?? 0) ||
              (cloud.goldenRingRefundVersion ?? 0) < (workingLocal.goldenRingRefundVersion ?? 0) ||
              (cloud.updatedAt ?? 0) < (workingLocal.updatedAt ?? 0) ||
              cloud.deviceId !== deviceId
            ) {
              mustSync = true;
            }
          } else {
            mustSync = true;
          }
          const recovered = applyPendingCatchRecovery(chosen);
          const recoveredChanged = recovered !== chosen;
          if (usedCloud || recoveredChanged) {
            setProfile(recovered);
            setRodInstanceId(recovered.lastLoadout?.rodInstanceId ?? recovered.rodInstances?.[0]?.instanceId);
            setReelInstanceId(recovered.lastLoadout?.reelInstanceId ?? recovered.reelInstances?.[0]?.instanceId);
            setBraidInstanceId(recovered.lastLoadout?.braidInstanceId ?? recovered.braidInstances?.[0]?.instanceId);
            setLeaderInstanceId(recovered.lastLoadout?.leaderInstanceId);
            setRigInstanceId(recovered.lastLoadout?.rigInstanceId);
            setLureStackKey(recovered.lastLoadout?.lureStackKey);
            setLoadout((cur) => applySavedLoadoutIds(recovered, cur, recovered.lastLoadout));
          }
          if (mustSync || recoveredChanged) {
            syncProfileToCloud(recovered, { immediate: true });
          }
        })
        .catch(() => {
          if (!active) return;
          const recovered = applyPendingCatchRecovery(workingLocal);
          if (recovered !== workingLocal) {
            setProfile(recovered);
            syncProfileToCloud(recovered);
          } else if (needsSync) {
            syncProfileToCloud(workingLocal);
          }
        })
        .finally(() => {
          if (active) setCloudProfileSettled(true);
        });
    };
    initAccount();
    return () => {
      active = false;
    };
  }, [showToast]);

  const sampleUnifiedDepthAt = useCallback(
    (x: number, z: number, activeLakeId: LakeId, scSnap: LisiScannerSnapshot): number => {
      const liveDepth =
        scSnap.lakeId === activeLakeId ? scSnap.sampleLiveDepth?.(x, z) ?? null : null;
      const bathDepth = liveDepth ?? getLakeDepth(x, z, activeLakeId);
      // Smooth C1 blend between the 3D GLB shoreline lip (0.22m..2.6m) and deep scanner bathymetry
      // so lures never hit a sudden depth cliff stepping off the shallow bank while preserving deep basins.
      const meshFloor = sceneRef.current?.getUnderwaterFloorDepth(x, z) ?? null;
      if (meshFloor !== null && meshFloor < bathDepth) {
        const t = Math.max(0, Math.min(1, (meshFloor - 0.22) / (2.6 - 0.22)));
        const blend = t * t * (3 - 2 * t);
        return meshFloor + (bathDepth - meshFloor) * blend;
      }
      return bathDepth;
    },
    []
  );

  const sampleHudDepthAt = useCallback(
    (x: number, z: number): number =>
      sampleUnifiedDepthAt(
        x,
        z,
        latestPropsRef.current.lakeId,
        latestPropsRef.current.scanner
      ),
    [sampleUnifiedDepthAt]
  );

  const refreshLiveScanner = useCallback(
    async (targetLakeId?: LakeId) => {
      const activeLake = targetLakeId ?? latestPropsRef.current.lakeId;
      const reqSeq = ++scannerReqSeqRef.current;
      setScannerLoading(true);
      const snap = await fetchLiveLisiScanner(activeLake);
      if (reqSeq !== scannerReqSeqRef.current || activeLake !== latestPropsRef.current.lakeId) {
        return;
      }
      setScanner(snap);
      setScannerLoading(false);
    },
    []
  );

  useEffect(() => {
    flushPendingLeaderboardQueue().catch(() => {});
    refreshLiveScanner(lakeId);
    const intervalId = window.setInterval(() => {
      refreshLiveScanner(lakeId);
      flushPendingLeaderboardQueue().catch(() => {});
    }, 5 * 60 * 1000);
    const onOnline = () => {
      flushPendingLeaderboardQueue().catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshLiveScanner(lakeId);
        flushPendingLeaderboardQueue().catch(() => {});
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshLiveScanner, lakeId]);

  const resetToIdle = useCallback(() => {
    const s = simRef.current;
    s.phase = 'idle';
    s.primaryHeld = false;
    s.fightReelBoost = 0;
    s.lureDistanceM = 0;
    s.lureDepthM = 0;
    s.lureVelY = 0;
    s.onBottom = false;
    s.wasOnBottom = false;
    s.tensionKg = 0;
    s.biteSpecies = null;
    s.pendingBiteFish = null;
    s.biteCooldownS = 0;
    s.hookedFish = null;
    s.hookedFoundLure = null;
    s.snagReason = null;
    s.snagSeverity = null;
    s.tipBiteDip = 0;
    s.rodBendLoad = 0;
    s.rodLateralLoad = 0;
    s.rodShakeAmplitude = 0;
    s.lureWobbleAmp = 0;
    s.lureWobbleFreqHz = 0;
    s.headShakeActiveTimer = 0;
    s.rodLiftPower = 0;
    s.pumpSlackTimer = 0;
    s.overloadDurationS = 0;
    s.lineFatigue = 0;
    s.effectiveLineOutM = 0;
    s.isPumpingRod = false;
    s.isPumpAndReelDanger = false;
    s.snagProgress = 0;
    s.snagOverloadS = 0;
    s.lastNearShoreThrashMs = 0;
    s.snagGraceS = 0;
    s.lastLureVibMs = 0;
    s.fightLookYawOffsetRad = 0;
    s.fightLookPitchOffsetRad = 0;
    s.moveForward = 0;
    s.moveStrafe = 0;
    s.goldenCastActive = false;
    s.goldenCastSource = null;
    s.goldenCastElapsedS = 0;
    s.santaCarpussyCastActive = false;
    s.santaCarpussyElapsedS = 0;
    s.echoCastActive = false;
  }, []);

  const hookFishFromBite = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'bite' || !s.biteSpecies) return;
    const {
      loadout: ld,
      activity: actLvl,
      scanner: scSnap,
      physics: ph,
      rpgBonuses: rpg,
      activeLureStackKey: sKey,
    } = latestPropsRef.current;

    const remainingFrac = s.biteTimer / Math.max(0.5, s.biteWindowMaxS);
    const strikeCheck = evaluateHooksetSuccess(
      s.biteSpecies,
      ld,
      actLvl,
      scSnap,
      remainingFrac,
      rpg
    );

    if (!strikeCheck.hooked) {
      // Realistic short-strike / missed hookset — fish bit without hooking!
      const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
      triggerJigFlickHaptic(0.5, effSens);
      s.phase = 'in_water';
      s.biteSpecies = null;
      s.pendingBiteFish = null;
      s.tipBiteDip = 0;
      s.rodPitchImpulse = 0.45;
      s.biteCooldownS = 2.8 + Math.random() * 1.8;

      const missTxt =
        strikeCheck.missReason === 'short_large'
          ? t('toast.shortStrikeLarge')
          : t('toast.shortStrike');
      // Softbait durability wear & tiny hit-loss chance on short strike!
      const curProf = latestPropsRef.current.profile;
      if (curProf && ld.lure.category === 'softbait') {
        const wear = applySoftbaitHitWear(
          curProf,
          ld.lure,
          ld.lureColorId,
          'short_strike',
          sKey,
          rpg.softbaitSavePct,
          rpg.lureCannotLose
        );
        updateProfile(wear.profile);
        if (wear.rippedOff) {
          showToast(
            t('toast.shortStrikeRipped', {
              miss: missTxt,
              lure: ld.lure.name,
              left: wear.remainingQty,
            }),
            'warn',
            3600
          );
          if (wear.remainingQty === 0) {
            resetToIdle();
            setOutOfLurePrompt({
              lureName: ld.lure.name,
              hasOtherLures: getOwnedLureStacks(wear.profile).length > 0,
            });
          }
          return;
        } else if (wear.wornOut) {
          showToast(
            t('toast.shortStrikeTorn', {
              miss: missTxt,
              left: wear.remainingQty,
            }),
            'warn',
            3200
          );
          if (wear.remainingQty === 0) {
            resetToIdle();
            setOutOfLurePrompt({
              lureName: ld.lure.name,
              hasOtherLures: getOwnedLureStacks(wear.profile).length > 0,
            });
          }
          return;
        }
      }

      showToast(missTxt, 'info', 2600);
      return;
    }

    const maxDepthCap = scSnap.maxDepthM ?? getLakeMaxDepthM(latestPropsRef.current.lakeId);
    const pendingFish = s.pendingBiteFish;
    const fish = pendingFish
      ? {
          ...pendingFish,
          distanceM: Math.max(4, s.lureDistanceM),
          depthM: Math.max(0.1, s.lureDepthM),
          targetDepthM: Math.min(
            Math.max(0.5, maxDepthCap - 0.5),
            Math.max(0.1, s.lureDepthM) + 0.8
          ),
        }
      : (() => {
          const evHook = getTimedEventState(Date.now());
          const isTrophyEvent =
            evHook.inWindow &&
            evHook.current.kind === 'bonus' &&
            evHook.current.bonusType === 'trophy_surge' &&
            evHook.current.lakeId === latestPropsRef.current.lakeId;
          const fishRpg = isTrophyEvent
            ? { ...rpg, biggerFishPct: (rpg.biggerFishPct ?? 0) + 30 }
            : rpg;
          return createHookedFish(
            s.biteSpecies,
            ld.lure.lengthMm,
            Math.max(4, s.lureDistanceM),
            Math.max(0.1, s.lureDepthM),
            fishRpg,
            maxDepthCap
          );
        })();
    s.pendingBiteFish = null;
    s.hookedFish = fish;
    s.fishFacingMode = 'away';
    s.fishFacingCooldownS = 0.25;
    s.fishHeadingYaw =
      latestPropsRef.current.spot.facingYaw +
      s.aimYawOffsetRad +
      s.castGyroYaw +
      fish.lateralAngleRad +
      Math.PI;
    s.lineFatigue = 0;
    s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
    s.overloadDurationS = 0;
    s.phase = 'fight';
    s.biteSpecies = null;
    playHooksetSfx();
    const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
    const bigPush = computeBigFishIntensity(fish.species, fish.lengthCm, fish.weightKg);
    if (bigPush > 0) {
      s.rodPitchImpulse = Math.min(1.25, 0.75 + bigPush * 0.45);
      s.splashPulse = Math.max(0.85, 0.75 + bigPush * 0.35);
      s.nextHeadShakeTimer = Math.max(s.nextHeadShakeTimer, 1.05);
      triggerBigFishInitialPushHaptic(fish.species.baseSpecies, fish.weightKg, bigPush, effSens);
    } else {
      s.rodPitchImpulse = 0.22 + Math.min(0.53, fish.weightKg * 0.28);
      s.splashPulse = 0.25 + Math.min(0.6, fish.weightKg * 0.32);
      triggerBiteHaptic('strike', effSens);
    }
    showToast(
      strikeCheck.secondChance
        ? t('toast.secondChanceHooked')
        : t('toast.fishOn'),
      'warn',
      2400
    );
  }, [showToast, updateProfile, resetToIdle, t]);

  const handleCutSnag = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'snagged') return;
    const { loadout: ld, profile: curProf, rpgBonuses: rpgCut } = latestPropsRef.current;
    triggerSnapHaptic();
    resetToIdle();
    if (curProf) {
      if (latestPropsRef.current.rpgBonuses.mythicReelMomentum) {
        s.momentumStacks = 0;
      }
      const lost = consumeOneLureUnit(
        curProf,
        ld.lure.id,
        ld.lureColorId,
        latestPropsRef.current.activeLureStackKey,
        false,
        rpgCut.lureCannotLose
      );
      let nextProf = lost.protected ? curProf : lost.profile;
      const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snag', {
        leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
        rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
      });
      nextProf = termLoss.profile;
      updateProfile(nextProf);
      const extraNote = termLoss.summaryParts.length > 0 ? ` + ${termLoss.summaryParts.join(' + ')}` : '';
      if (lost.protected) {
        showToast(
          t('toast.lineCutIndestructible', { extra: extraNote, lure: ld.lure.name }),
          'warn',
          4000
        );
        return;
      }
      showToast(
        t('toast.lineCutLost', { lure: ld.lure.name, left: lost.remainingQty, extra: extraNote }),
        'danger',
        4400
      );
      if (lost.remainingQty === 0) {
        setOutOfLurePrompt({
          lureName: ld.lure.name,
          hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
        });
      }
    } else {
      showToast(t('toast.lineCutSimple', { lure: ld.lure.name }), 'danger', 3400);
    }
  }, [resetToIdle, showToast, updateProfile, t]);

  const applyJigImpulse = useCallback(
    (strength = 0.85, lateral = 0, isHardStrike = false, isMicroTwitch = false) => {
      const s = simRef.current;
      const { physics: ph, loadout: ld } = latestPropsRef.current;
      if (s.phase === 'bite') {
        if (isMicroTwitch) return;
        hookFishFromBite();
        return;
      }
      if (s.phase === 'snagged') {
        if (isMicroTwitch) return;
        // Active snag struggle: gyro rod pops build freeing progress based on snag severity!
        const rpgSnag = latestPropsRef.current.rpgBonuses;
        const sev = s.snagSeverity ?? 'stubborn';
        const canBreakDeadlock = rpgSnag.braidUnbreakable || rpgSnag.snagFreePct >= 15;
        const freeSpeedMult = 1 + rpgSnag.snagFreePct / 100;
        const overloadResistMult = Math.max(
          0.62,
          1 - rpgSnag.snagFreePct * 0.006 - (rpgSnag.shockAbsPct ?? 0) * 0.003
        );
        const braidFactor = Math.max(0.72, Math.min(1.28, 0.72 + ld.braid.breakKg * 0.035));
        const weedlessBonus = ld.lure.supportsRig && ld.rig.id === 'texas' ? 0.06 : 0;

        if (sev === 'light') {
          const popGain = (0.18 + strength * 0.12 + weedlessBonus) * freeSpeedMult;
          s.snagProgress = Math.min(1, s.snagProgress + popGain);
          s.snagOverloadS += 0.07 * overloadResistMult;
        } else if (sev === 'stubborn') {
          const popGain = (0.11 + strength * 0.08 + weedlessBonus) * freeSpeedMult * braidFactor;
          s.snagProgress = Math.min(1, s.snagProgress + popGain);
          s.snagOverloadS += 0.28 * overloadResistMult;
        } else if (canBreakDeadlock) {
          const popGain = (0.10 + strength * 0.07 + weedlessBonus) * freeSpeedMult * braidFactor;
          s.snagProgress = Math.min(1, s.snagProgress + popGain);
          s.snagOverloadS += 0.30 * overloadResistMult;
        } else {
          // Dead Snag without Un-Snag (15%+) or Unbreakable — jammed hard!
          s.snagProgress = Math.min(0.22, s.snagProgress + 0.06);
          s.snagOverloadS += 0.42;
        }
        s.rodPitchImpulse = Math.min(0.95, 0.45 * strength);
        s.rodBendLoad = Math.min(0.98, s.rodBendLoad + 0.16);
        s.rodFlickSeq += 1;
        s.rodFlickStrength = strength;
        s.rodFlickLateral = lateral;
        s.rodFlickIsMicro = false;
        s.lastSnagPullMs = performance.now();
        triggerJigFlickHaptic(Math.min(1, strength * 0.9), ph.tackleSensitivity);
        return;
      }
      if (s.phase !== 'in_water') return;

      const distFactor = computeDistanceHapticFactor(s.lureDistanceM);
      triggerJigFlickHaptic(
        isMicroTwitch ? strength * 0.55 : strength,
        ph.tackleSensitivity * distFactor
      );
      s.lastJigStrength = strength;
      s.rodFlickSeq += 1;
      s.rodFlickStrength = strength;
      s.rodFlickLateral = lateral;
      s.rodFlickIsMicro = isMicroTwitch;
      // Under-test = sharper impulse; over-test = heavier damped impulse + tip bend
      const tipResp = ph.rodTipResponsiveness;
      const impulseGain = Math.max(0.45, Math.min(1.45, tipResp));
      if (isMicroTwitch) {
        s.rodPitchImpulse = Math.max(
          s.rodPitchImpulse,
          Math.min(0.55, (0.16 + 0.35 * strength) * impulseGain)
        );
        s.rodRollImpulse = Math.max(-0.55, Math.min(0.55, lateral * 0.55 * impulseGain));
      } else {
        s.rodPitchImpulse = Math.min(1.25, (isHardStrike ? 0.8 : 0.55) * strength * impulseGain);
        s.rodRollImpulse = Math.max(-1, Math.min(1, lateral * 0.9 * impulseGain));
      }
      s.rodBendLoad = Math.min(
        0.65,
        Math.max(s.rodBendLoad, ph.rodTipStaticSag + (0.08 + 0.14 * strength) / Math.max(0.35, tipResp))
      );
      const sinkerG = ld.lure.supportsRig ? ld.weight.grams : 0;
      const isMormyshGear =
        ld.lure.category === 'softbait' &&
        sinkerG <= MORMYSH_MAX_SINKER_G &&
        ld.lure.lengthMm <= MORMYSH_MAX_LURE_MM;
      const energyScale = isMicroTwitch ? (isMormyshGear ? 0.65 : 0.58) : 0.95;
      const minEnergyStrength = isMicroTwitch && isMormyshGear ? 0.32 : 0.28;
      s.recentJigEnergy = Math.min(
        1.85,
        s.recentJigEnergy + energyScale * Math.max(minEnergyStrength, strength) * ph.jigEfficiency
      );

      // Physical upward hop in water column scaled by jig efficiency & sinker weight
      const isTopwaterHardbait =
        ld.lure.category === 'hardbait' && (ld.lure.targetRunDepthM ?? 1) <= 0.2;
      if (isTopwaterHardbait) {
        if (isMicroTwitch) {
          s.lureDepthM = Math.min(0.14, Math.max(0.03, s.lureDepthM));
          s.lureVelY = Math.max(s.lureVelY, 0.16);
          s.lureDistanceM = Math.max(1.2, s.lureDistanceM - 0.08 * strength);
          s.onBottom = false;
          s.wasOnBottom = false;
          s.splashPulse = Math.max(s.splashPulse, 0.35);
          return;
        }
        // Walk-the-dog surface flick: snappy surface walk & splash without diving deep
        s.lureDepthM = Math.min(0.14, Math.max(0.03, s.lureDepthM));
        s.lureVelY = Math.max(s.lureVelY, 0.32 + 0.2 * strength);
        s.lureDistanceM = Math.max(1.2, s.lureDistanceM - 0.26 * strength);
        s.onBottom = false;
        s.wasOnBottom = false;
        s.splashPulse = Math.max(s.splashPulse, 0.85);
        playTopwaterPopSfx();
        const spWtd = latestPropsRef.current.spot;
        const wtdYaw = spWtd.facingYaw + s.aimYawOffsetRad + s.castGyroYaw;
        const fxT = -Math.sin(wtdYaw);
        const fzT = -Math.cos(wtdYaw);
        sceneRef.current?.spawnTopwaterSplash(
          spWtd.x + fxT * s.lureDistanceM,
          spWtd.z + fzT * s.lureDistanceM,
          0.75 + strength * 0.45
        );
        const cueId = ++techniqueSeqRef.current;
        setTechniqueCue({ id: cueId, label: 'WALK-THE-DOG · +15% BITE' });
        if (techniqueCueTimerRef.current) window.clearTimeout(techniqueCueTimerRef.current);
        techniqueCueTimerRef.current = window.setTimeout(() => setTechniqueCue(null), 1800);
      } else {
        const sinkComp = Math.max(0, ph.sinkRateMs) * 0.42;
        if (isMicroTwitch) {
          // Delicate quiver: in-place suspension for mormyshing gear instead of climbing to surface
          const quiverLift = isMormyshGear
            ? (0.04 + 0.14 * strength + Math.max(0, ph.sinkRateMs) * 0.35) * ph.jigEfficiency
            : (0.2 + 0.45 * strength + Math.max(0, ph.sinkRateMs) * 0.55) * ph.jigEfficiency;
          s.lureVelY = Math.max(s.lureVelY, Math.min(isMormyshGear ? 0.28 : 0.95, quiverLift));
          s.lureDistanceM = Math.max(
            1.2,
            s.lureDistanceM - (isMormyshGear ? 0.03 : 0.06) * strength * ph.jigEfficiency
          );
        } else if (isMormyshGear && strength <= 0.95) {
          // Controlled gentle hop for ultra-light mormyshing gear
          const gentleHop =
            (0.18 + 0.34 * strength + Math.max(0, ph.sinkRateMs) * 0.35) * ph.jigEfficiency;
          s.lureVelY = Math.max(s.lureVelY, gentleHop);
          s.lureDistanceM = Math.max(1.2, s.lureDistanceM - 0.16 * strength * ph.jigEfficiency);
        } else {
          const hopVel = (1.65 + 0.85 * strength + sinkComp) * ph.jigEfficiency;
          s.lureVelY = Math.max(s.lureVelY, hopVel);
          s.lureDistanceM = Math.max(1.2, s.lureDistanceM - 0.35 * strength * ph.jigEfficiency);
        }
        s.onBottom = false;
        s.wasOnBottom = false;
        if (s.lureDepthM < 0.35) {
          s.splashPulse = 0.7;
        }
      }
    },
    [hookFishFromBite]
  );

  // Suppress iOS press-and-hold magnifying glass / loupe & text callouts on the game canvas
  useEffect(() => {
    const el = sceneContainerRef.current;
    if (!el || screen !== 'fishing') return;
    const prevent = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener('contextmenu', prevent);
    el.addEventListener('gesturestart', prevent);
    el.addEventListener('selectstart', prevent);
    return () => {
      el.removeEventListener('contextmenu', prevent);
      el.removeEventListener('gesturestart', prevent);
      el.removeEventListener('selectstart', prevent);
    };
  }, [screen]);

  // Mount / Unmount Three.js scene when entering/leaving fishing view or switching lakes
  useEffect(() => {
    if (screen !== 'fishing' || !sceneContainerRef.current) return;
    let mounted = true;
    setMapLoading({ active: true, progressPct: 6 });
    const safetyTimer = window.setTimeout(() => {
      if (mounted) setMapLoading({ active: false, progressPct: 100 });
    }, 15000);

    let lakeScene: LakeScene;
    try {
      lakeScene = new LakeScene(
        sceneContainerRef.current,
        getSavedGraphicsQuality(),
        lakeId,
        (status) => {
          if (!mounted) return;
          if (status.loaded) {
            window.clearTimeout(safetyTimer);
            setMapLoading({ active: false, progressPct: 100 });
          } else {
            setMapLoading((prev) => ({
              active: true,
              progressPct: Math.max(prev.progressPct, status.progressPct),
            }));
          }
        }
      );
    } catch (err) {
      console.error('[Tevzavi] WebGL init failed:', err);
      window.clearTimeout(safetyTimer);
      setMapLoading({ active: false, progressPct: 0 });
      showToast(
        latestPropsRef.current.t('toast.webglFailed'),
        'danger',
        6000
      );
      return () => {
        mounted = false;
      };
    }
    sceneRef.current = lakeScene;
    gyroRef.current?.recenter();
    resetToIdle();

    return () => {
      mounted = false;
      window.clearTimeout(safetyTimer);
      setMapLoading({ active: false, progressPct: 0 });
      lakeScene.dispose();
      sceneRef.current = null;
    };
  }, [screen, lakeId, resetToIdle, showToast]);

  const handleRecenterGyro = useCallback(() => {
    gyroRef.current?.recenter();
    simRef.current.gyroYaw = 0;
    simRef.current.gyroPitch = 0;
    simRef.current.gyroRoll = 0;
    simRef.current.castGyroYaw = 0;
    sceneRef.current?.recenterView();
    showToast(t('toast.gyroRecentered'), 'info', 1400);
  }, [showToast]);

  // Cleanup gyroscope on unmount
  useEffect(() => {
    return () => {
      gyroRef.current?.disable();
    };
  }, []);

  const handleRequestGyroAccess = useCallback(async () => {
    setGyroGate('checking');
    setGyroError(null);
    unlockAudioAndHaptics();
    ensureAudioUnlocked();

    if (!gyroRef.current) {
      gyroRef.current = new GyroController({
        onJigImpulse: (strength, lateral, isHardStrike, isMicroTwitch) =>
          applyJigImpulse(strength, lateral, isHardStrike, isMicroTwitch),
        onTiltUpdate: (pitch, roll, yaw, pitchRateDegS) => {
          simRef.current.gyroPitch = pitch;
          simRef.current.gyroRoll = roll;
          simRef.current.gyroYaw = yaw;
          simRef.current.gyroPitchRateDegS = pitchRateDegS;
        },
      });
    }

    const res = await gyroRef.current.enableAndVerify();
    if (res.ok) {
      setGyroGate('granted');
    } else {
      setGyroError(
        res.reason ?? 'Gyroscope access was declined. Tevzavi cannot be played without motion sensors.'
      );
      setGyroGate('denied');
    }
  }, [applyJigImpulse]);

  // Install background music lifecycle + global soft UI click SFX once on mount
  useEffect(() => {
    const cleanAudio = installAudioLifecycle();
    const cleanClicks = installGlobalUiClickSfx();
    return () => {
      cleanAudio();
      cleanClicks();
    };
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicEnabledState((prev) => {
      const next = !prev;
      setMusicEnabled(next);
      return next;
    });
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabledState((prev) => {
      const next = !prev;
      setSfxEnabled(next);
      return next;
    });
  }, []);

  const handlePrimaryDown = useCallback(() => {
    if (mapLoadingRef.current) return;
    if (challengeLockedRef.current) {
      showToast(t('toast.waitCountdown'), 'warn', 1400);
      return;
    }
    const s = simRef.current;
    const {
      rodBroken: broken,
      reelDurability: rDur,
      loadout: ld,
      physics: ph,
      spot: sp,
    } = latestPropsRef.current;
    if (broken || (rDur[ld.reel.id] ?? 100) <= 0) return;

    if (s.phase === 'idle') {
      const curProfCheck = latestPropsRef.current.profile;
      if (curProfCheck) {
        const sKey = latestPropsRef.current.activeLureStackKey;
        const stObj =
          (sKey ? curProfCheck.ownedLures[sKey] : undefined) ??
          curProfCheck.ownedLures[makeLureStackKey(ld.lure.id, ld.lureColorId)];
        if (!stObj || stObj.qty <= 0) {
          setOutOfLurePrompt({
            lureName: ld.lure.name,
            hasOtherLures: getOwnedLureStacks(curProfCheck).length > 0,
          });
          return;
        }
        const rigStatus = isLoadoutRiggedToFish(ld);
        if (!rigStatus.ok) {
          showToast(t('toast.needWeightedRig'), 'warn', 2600);
          return;
        }
      }
      if (latestPropsRef.current.remainingLineM < 4 || ph.maxCastDistanceM < 3.5) {
        showToast(t('toast.outOfBraid'), 'warn', 2600);
        return;
      }
      const totalYaw = sp.facingYaw + s.aimYawOffsetRad + s.gyroYaw;
      const waterAhead = getMaxWaterDistanceAlongRay(
        sp,
        totalYaw,
        latestPropsRef.current.lakeId,
        sceneRef.current
      );
      if (waterAhead < 3.5) {
        showToast(
          t('toast.turnTowardWater', {
            lake: translateLakeName(latestPropsRef.current.lakeId, lang, true),
          }),
          'warn',
          2000
        );
        return;
      }
      s.moveForward = 0;
      s.moveStrafe = 0;
      s.primaryHeld = true;
      s.phase = 'aiming';
      s.crosshairDistanceM = Math.min(4, waterAhead);
      s.crosshairDir = 1;
    } else if (s.phase === 'bite') {
      s.primaryHeld = true;
      hookFishFromBite();
    } else {
      s.primaryHeld = true;
    }
  }, [hookFishFromBite, showToast]);

  const handlePrimaryUp = useCallback(() => {
    const s = simRef.current;
    s.primaryHeld = false;
    s.fightReelBoost = 0;

    if (s.phase === 'aiming') {
      const { loadout: ld, physics: ph, spot: sp, lakeId: activeLakeId } = latestPropsRef.current;
      const totalYaw = sp.facingYaw + s.aimYawOffsetRad + s.gyroYaw;
      const waterAhead = getMaxWaterDistanceAlongRay(sp, totalYaw, activeLakeId, sceneRef.current);
      if (waterAhead < 3.5) {
        resetToIdle();
        showToast(t('toast.cannotCastLand'), 'warn', 2200);
        return;
      }

      // 1. Apply reel wear per cast
      setReelDurability((prev) => {
        const cur = prev[ld.reel.id] ?? 100;
        const next = Math.max(0, Number((cur - ph.reelWearPerCast).toFixed(2)));
        if (cur > 0 && next <= 0) {
          triggerSnapHaptic();
          showToast(
            t('toast.reelBroken', { reel: ld.reel.name, g: ph.totalWeightG }),
            'danger',
            4500
          );
        }
        return { ...prev, [ld.reel.id]: next };
      });

      // 2. Check rod break from overload
      if (ph.rodBreakChanceOnCast > 0 && Math.random() < ph.rodBreakChanceOnCast) {
        setRodBroken(true);
        triggerSnapHaptic();
        resetToIdle();
        showToast(
          t('toast.rodSnapped', {
            rod: ld.rod.name,
            min: ld.rod.minTestG,
            max: ld.rod.maxTestG,
            g: ph.totalWeightG,
          }),
          'danger',
          5000
        );
        return;
      }

      // 3. Check thin braid crack-off on heavy cast
      if (ph.braidSnapChanceOnCast > 0 && Math.random() < ph.braidSnapChanceOnCast) {
        triggerSnapHaptic();
        resetToIdle();
        const curProf = latestPropsRef.current.profile;
        let extraNote = '';
        if (curProf) {
          const braidLoss = consumeBraidLength(
            curProf,
            latestPropsRef.current.activeBraidInstance?.instanceId,
            ld.braid.id,
            Math.min(18, latestPropsRef.current.remainingLineM)
          );
          let nextProf = braidLoss.profile;
          const rpgCast = latestPropsRef.current.rpgBonuses;
          if (!rpgCast.lureCannotLose) {
            const lostLure = consumeOneLureUnit(
              nextProf,
              ld.lure.id,
              ld.lureColorId,
              latestPropsRef.current.activeLureStackKey,
              false,
              rpgCast.lureCannotLose
            );
            nextProf = lostLure.profile;
            if (lostLure.remainingQty === 0) {
              setOutOfLurePrompt({
                lureName: ld.lure.name,
                hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
              });
            }
          }
          const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snap', {
            leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
            rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
          });
          updateProfile(termLoss.profile);
          const parts = [
            ...(rpgCast.lureCannotLose ? [] : [ld.lure.name]),
            ...termLoss.summaryParts,
          ];
          if (parts.length > 0) {
            extraNote = t('toast.lostItemsSuffix', { items: parts.join(', ') });
          }
        }
        showToast(
          t('toast.lineCrackOff', {
            braid: ld.braid.label,
            kg: ld.braid.breakKg,
            g: ph.totalWeightG,
            extra: extraNote,
          }),
          'danger',
          4800
        );
        return;
      }

      // Launch cast! Lock current gyro heading into the cast direction
      s.castGyroYaw = s.gyroYaw;
      s.phase = 'casting';
      s.castStartDist = 1.0;
      s.castTargetDist = s.crosshairDistanceM;
      s.castProgress = 0;
      s.rodPitchImpulse = -0.6;
      s.rodFlickSeq += 1;
      s.rodFlickStrength = 0.85;
      s.rodFlickLateral = 0;
      s.rodFlickIsMicro = false;
      playCastWhooshSfx(Math.min(1, s.crosshairDistanceM / Math.max(10, ph.maxCastDistanceM)));
    }
  }, [resetToIdle, showToast]);

  const handleAimStep = useCallback((deltaRad: number) => {
    const s = simRef.current;
    s.aimYawOffsetRad += deltaRad;
  }, []);

  // Swipe left/right anywhere on the 3D lake canvas to rotate view (360° idle/aim, free-look while reeling/fighting!)
  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    s.swipePointerId = e.pointerId;
    s.swipeLastX = e.clientX;
    s.swipeLastY = e.clientY;
  }, []);

  const handleCanvasPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    if (s.swipePointerId !== e.pointerId) return;
    const dx = e.clientX - s.swipeLastX;
    const dy = e.clientY - s.swipeLastY;
    s.swipeLastX = e.clientX;
    s.swipeLastY = e.clientY;
    if (s.phase === 'idle' || s.phase === 'aiming') {
      // Inverted horizontal swipe view control — full 360° rotation!
      const sensitivity = 0.0052;
      s.aimYawOffsetRad += dx * sensitivity;
    } else {
      // Free-look while retrieving, biting, fighting, or snagged (works multi-touch while holding REEL!)
      s.fightLookYawOffsetRad += dx * 0.0055;
      s.fightLookPitchOffsetRad = Math.max(
        -0.42,
        Math.min(0.55, s.fightLookPitchOffsetRad - dy * 0.0042)
      );
    }
  }, []);

  const handleCanvasPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current;
    if (s.swipePointerId === e.pointerId) {
      s.swipePointerId = null;
    }
  }, []);

  const handleRepairGear = useCallback(() => {
    setRodBroken(false);
    setReelDurability((prev) => ({ ...prev, [loadout.reel.id]: 100 }));
    showToast(t('toast.gearRepaired'), 'success', 2000);
  }, [loadout.reel.id, showToast]);

  const handleMoveInput = useCallback((forward: number, strafe: number) => {
    simRef.current.moveForward = forward;
    simRef.current.moveStrafe = strafe;
  }, []);

  const handleFightReelBoostChange = useCallback((boost01: number) => {
    simRef.current.fightReelBoost = Math.max(0, Math.min(1, boost01));
  }, []);

  const handleCancelCast = useCallback(() => {
    if (simRef.current.phase !== 'aiming') return;
    resetToIdle();
    triggerCastCancelHaptic();
    showToast(t('toast.castCancelled'), 'info', 1400);
  }, [resetToIdle, showToast]);

  const handleTeleportSpot = useCallback(
    (nextSpot: FishingSpot) => {
      resetToIdle();
      gyroRef.current?.recenter();
      simRef.current.aimYawOffsetRad = 0;
      simRef.current.gyroYaw = 0;
      simRef.current.gyroPitch = 0;
      simRef.current.gyroRoll = 0;
      simRef.current.castGyroYaw = 0;
      sceneRef.current?.recenterView();
      spotAnchorRef.current = { x: nextSpot.x, z: nextSpot.z };
      setSpot(nextSpot);
      const curParty = latestPropsRef.current.activeParty;
      const curProf = latestPropsRef.current.profile;
      if (curParty && curProf) {
        updatePartyMemberSpot(curParty.id, curProf.playerId, nextSpot);
      }
      showToast(t('toast.teleportedSpot', { spot: nextSpot.label }), 'success', 2200);
    },
    [resetToIdle, showToast]
  );

  const handleChangeLake = useCallback(
    (nextLakeId: LakeId) => {
      resetToIdle();
      gyroRef.current?.recenter();
      simRef.current.aimYawOffsetRad = 0;
      simRef.current.gyroYaw = 0;
      simRef.current.gyroPitch = 0;
      simRef.current.gyroRoll = 0;
      simRef.current.castGyroYaw = 0;
      sceneRef.current?.recenterView();
      const cfg = getLakeConfig(nextLakeId);
      const firstSpot = cfg.presetSpots[0];
      setLakeId(nextLakeId);
      scannerReqSeqRef.current++;
      setScanner(getDefaultLisiSnapshot(nextLakeId));
      spotAnchorRef.current = { x: firstSpot.x, z: firstSpot.z };
      setSpot(firstSpot);
      setRecordRank(null);
      const curProf = latestPropsRef.current.profile;
      if (curProf) {
        updateProfile({
          ...curProf,
          lastLakeId: nextLakeId,
          updatedAt: Date.now(),
        });
        fetchPlayerBestRecordRank(curProf.playerId, nextLakeId).then((rank) => {
          setRecordRank(rank);
        });
      }
      refreshLiveScanner(nextLakeId);
      showToast(t('toast.traveledLake', { lake: translateLakeName(nextLakeId, lang) }), 'success', 2400);
    },
    [resetToIdle, updateProfile, refreshLiveScanner, showToast]
  );

  // ==================== PARTY & CHALLENGE REAL-TIME SYNC ====================
  // Automatically re-attach leader or members to their active party when entering the lobby menu
  useEffect(() => {
    const pid = profile?.playerId;
    if (!pid || activePartyId || screen !== 'setup' || skipAutoReconnectPartyRef.current) return;
    let cancelled = false;
    findActivePartyForPlayer(pid).then((found) => {
      if (cancelled || !found || skipAutoReconnectPartyRef.current) return;
      seenCatchIdRef.current = found.lastCatch?.id ?? null;
      // Mark as already auto-joined so we don't yank them out of Tackle/Lobby automatically
      autoJoinedPartyRef.current = `${found.id}:${found.lakeId}`;
      setActiveParty(found);
      setActivePartyId(found.id);
      if (found.status === 'in_game') {
        setInGameReturnReady(true);
        if (lakeId !== found.lakeId) {
          handleChangeLake(found.lakeId);
        }
      }
      showToast(latestPropsRef.current.t('toast.partyReconnected', { party: found.name }), 'info', 2600);
    });
    return () => {
      cancelled = true;
    };
  }, [profile?.playerId, activePartyId, screen, lakeId, handleChangeLake, showToast]);

  useEffect(() => {
    if (!showPartyModal || activePartyId) return;
    const unsub = subscribeOpenParties((rows) => {
      setOpenParties(rows);
    });
    return () => unsub();
  }, [showPartyModal, activePartyId]);

  useEffect(() => {
    if (!activePartyId) {
      setActiveParty(null);
      return;
    }
    const unsub = subscribeParty(activePartyId, (party) => {
      if (!party) {
        setActiveParty(null);
        setActivePartyId(null);
        showToast(latestPropsRef.current.t('toast.partyDisbanded'), 'info', 2600);
        return;
      }
      const myPid = latestPropsRef.current.profile?.playerId;
      if (myPid && !party.memberIds.includes(myPid)) {
        skipAutoReconnectPartyRef.current = true;
        setActiveParty(null);
        setActivePartyId(null);
        autoJoinedPartyRef.current = null;
        setShowPartyModal(false);
        setShowChallengeCreate(false);
        window.setTimeout(() => {
          skipAutoReconnectPartyRef.current = false;
        }, 4000);
        const wasKicked = party.lastKicked?.playerId === myPid;
        showToast(
          wasKicked
            ? latestPropsRef.current.t('party.kickedNotice', { party: party.name })
            : latestPropsRef.current.t('party.removedNotice', { party: party.name }),
          'warn',
          4200
        );
        return;
      }
      setActiveParty(party);
    });
    return () => unsub();
  }, [activePartyId, showToast]);

  // Low-frequency presence heartbeat (60s) — ZERO walking movement writes!
  useEffect(() => {
    if (!activePartyId || !profile?.playerId) return;
    const pid = profile.playerId;
    const iv = window.setInterval(() => {
      sendPartyHeartbeat(activePartyId, pid);
    }, PARTY_HEARTBEAT_MS);
    return () => window.clearInterval(iv);
  }, [activePartyId, profile?.playerId]);

  // Auto-launch into party's chosen lake when leader starts session or joining live
  useEffect(() => {
    if (!activeParty || activeParty.status !== 'in_game') return;
    const joinKey = `${activeParty.id}:${activeParty.lakeId}`;
    if (autoJoinedPartyRef.current !== joinKey) {
      autoJoinedPartyRef.current = joinKey;
      if (lakeId !== activeParty.lakeId) {
        handleChangeLake(activeParty.lakeId);
      }
      if (screen === 'setup') {
        gyroRef.current?.recenter();
        simRef.current.gyroPitch = 0;
        simRef.current.gyroRoll = 0;
        simRef.current.gyroYaw = 0;
        setShowPartyModal(false);
        setScreen('fishing');
        showToast(
          latestPropsRef.current.t('toast.partyJoinedLake', {
            party: activeParty.name,
            lake: translateLakeName(activeParty.lakeId, latestPropsRef.current.lang),
          }),
          'success',
          3000
        );
      }
    }
  }, [activeParty?.id, activeParty?.status, activeParty?.lakeId, lakeId, screen, handleChangeLake, showToast]);

  // Teammate catch popup: "X caught a Z fish of N centimeters"
  useEffect(() => {
    const c = activeParty?.lastCatch;
    if (!c || !profile?.playerId) return;
    if (seenCatchIdRef.current === null) {
      seenCatchIdRef.current = c.id;
      return;
    }
    if (c.id === seenCatchIdRef.current) return;
    seenCatchIdRef.current = c.id;
    if (c.playerId === profile.playerId) return;
    if (partyCatchTimeoutRef.current) {
      window.clearTimeout(partyCatchTimeoutRef.current);
    }
    setPartyCatchToast({
      text: latestPropsRef.current.t('toast.partyCatchBroadcast', {
        player: c.playerName,
        species: translateSpeciesName(c.speciesLabel, latestPropsRef.current.lang),
        cm: c.lengthCm.toFixed(1),
      }),
      colorSlot: c.colorSlot,
    });
    partyCatchTimeoutRef.current = window.setTimeout(() => {
      setPartyCatchToast(null);
    }, 4500);
  }, [activeParty?.lastCatch?.id, profile?.playerId]);

  // High-resolution local timer during challenge countdown / active / rolling phase
  const chStatus = activeParty?.challenge?.status;
  const chId = activeParty?.challenge?.id;
  useEffect(() => {
    if (
      !activeParty ||
      !chStatus ||
      (chStatus !== 'countdown' && chStatus !== 'active' && chStatus !== 'rolling')
    ) {
      challengeLockedRef.current = false;
      return;
    }
    const tick = () => {
      const now = Date.now();
      setNowTickMs(now);
      const ch = activeParty.challenge;
      if (!ch) return;
      if (ch.status === 'countdown' && ch.countdownEndsAt) {
        challengeLockedRef.current = now < ch.countdownEndsAt;
        if (now >= ch.countdownEndsAt) {
          activateChallengeIfReady(activeParty.id);
        }
      } else {
        challengeLockedRef.current = false;
      }
      if (ch.status === 'active' && ch.endsAt && now >= ch.endsAt) {
        settleChallengeIfReady(activeParty.id);
      }
      if (
        ch.status === 'rolling' &&
        isLootEscrowChallenge(ch) &&
        ch.hardcoreRoll &&
        now >= ch.hardcoreRoll.roundDeadlineAt
      ) {
        settleChallengeIfReady(activeParty.id);
      }
    };
    tick();
    const iv = window.setInterval(tick, 120);
    return () => {
      window.clearInterval(iv);
      challengeLockedRef.current = false;
    };
  }, [
    activeParty?.id,
    chId,
    chStatus,
    activeParty?.challenge?.countdownEndsAt,
    activeParty?.challenge?.endsAt,
    activeParty?.challenge?.hardcoreRoll?.roundDeadlineAt,
  ]);

  // Deduct bet upfront the moment challenge enters countdown (guarantees leave/refresh loses bet!)
  useEffect(() => {
    const ch = activeParty?.challenge;
    if (!ch || !profile) return;
    if (ch.status !== 'countdown' && ch.status !== 'active') return;
    if (!ch.participantIds.includes(profile.playerId)) return;
    if (paidChallengeIdsRef.current.has(ch.id)) return;
    const lsKey = `tevzavi_ch_bet_${ch.id}_${profile.playerId}`;
    try {
      if (window.localStorage.getItem(lsKey) === '1') {
        paidChallengeIdsRef.current.add(ch.id);
        return;
      }
      window.localStorage.setItem(lsKey, '1');
    } catch {
      // ignore storage errors
    }
    paidChallengeIdsRef.current.add(ch.id);
    resetToIdle();
    const nextCoins = Math.max(0, profile.coins - ch.betFc);
    updateProfile({
      ...profile,
      coins: nextCoins,
      updatedAt: Date.now(),
    });
    showToast(t('toast.challengeBetLocked', { fc: ch.betFc.toLocaleString() }), 'warn', 2400);
  }, [activeParty?.challenge?.id, activeParty?.challenge?.status, profile, resetToIdle, updateProfile, showToast]);

  // Atomically claim winner payout (or 0-catch refund) once per settled challenge
  useEffect(() => {
    const ch = activeParty?.challenge;
    if (!activeParty || !ch || ch.status !== 'settled' || !profile) return;
    if (!ch.winnerIds.includes(profile.playerId)) return;
    if (claimedChallengeIdsRef.current.has(ch.id)) return;
    if ((ch.claimedByIds ?? []).includes(profile.playerId)) {
      claimedChallengeIdsRef.current.add(ch.id);
      return;
    }
    claimedChallengeIdsRef.current.add(ch.id);
    claimChallengePayout(activeParty.id, ch.id, profile.playerId).then(
      ({ payoutFc, hardcoreLootPool }) => {
        const lootCount = countHardcoreLootItems(hardcoreLootPool);
        if (payoutFc > 0 || lootCount > 0) {
          const cur = latestPropsRef.current.profile;
          if (cur) {
            const withLoot =
              hardcoreLootPool && lootCount > 0
                ? applyHardcoreLootPoolToProfile(cur, hardcoreLootPool)
                : cur;
            updateProfile({
              ...withLoot,
              coins: withLoot.coins + payoutFc,
              totalEarnedCoins: withLoot.totalEarnedCoins + (ch.refundedAll ? 0 : payoutFc),
              updatedAt: Date.now(),
            });
            triggerCatchHaptic();
            if (hardcoreLootPool && lootCount > 0) {
              playLootboxRevealSfx(
                hardcoreLootPool.rigInstances?.some((r) => r.rarity === 'mythic') ||
                  hardcoreLootPool.leaderInstances?.some((l) => l.rarity === 'mythic')
                  ? 'mythic'
                  : 'set'
              );
            }
            playCoinsSfx();
            const wonFmt = getChallengeFormat(ch);
            showToast(
              ch.refundedAll
                ? latestPropsRef.current.t('toast.challengeRefunded', { fc: payoutFc.toLocaleString() })
                : lootCount > 0
                ? latestPropsRef.current.t(
                    wonFmt === 'roulette'
                      ? 'toast.challengeRouletteWon'
                      : 'toast.challengeHardcoreWon',
                    {
                      fc: payoutFc.toLocaleString(),
                      count: lootCount,
                    }
                  )
                : latestPropsRef.current.t('toast.challengeWon', { fc: payoutFc.toLocaleString() }),
              'success',
              5200
            );
          }
        }
      }
    );
  }, [activeParty?.id, activeParty?.challenge?.id, activeParty?.challenge?.status, profile?.playerId, updateProfile, showToast]);

  const handleCreateParty = useCallback(
    async (opts: { name: string; password: string; lakeId: LakeId }): Promise<string | null> => {
      if (!profile) return 'Profile not ready.';
      try {
        const p = await createParty({
          name: opts.name,
          password: opts.password,
          lakeId: opts.lakeId,
          player: { playerId: profile.playerId, name: profile.name },
          initialSpot: opts.lakeId === lakeId ? spot : undefined,
        });
        skipAutoReconnectPartyRef.current = false;
        seenCatchIdRef.current = null;
        autoJoinedPartyRef.current = null;
        setActiveParty(p);
        setActivePartyId(p.id);
        showToast(t('toast.partyCreated', { party: p.name, code: p.code }), 'success', 3200);
        return null;
      } catch (err) {
        console.error('[Party] create failed:', err);
        return 'Could not create party right now.';
      }
    },
    [profile, lakeId, spot, showToast]
  );

  const handleJoinParty = useCallback(
    async (partyId: string, password: string): Promise<string | null> => {
      if (!profile) return 'Profile not ready.';
      const res = await joinParty({
        partyId,
        password,
        player: { playerId: profile.playerId, name: profile.name },
        currentLakeId: lakeId,
        initialSpot: spot,
      });
      if (res.error || !res.party) return res.error ?? 'Could not join party.';
      skipAutoReconnectPartyRef.current = false;
      seenCatchIdRef.current = res.party.lastCatch?.id ?? null;
      autoJoinedPartyRef.current = null;
      setActiveParty(res.party);
      setActivePartyId(res.party.id);
      if (res.party.status === 'in_game') {
        handleChangeLake(res.party.lakeId);
        setShowPartyModal(false);
        setScreen('fishing');
      }
      showToast(t('toast.partyJoined', { party: res.party.name }), 'success', 2600);
      return null;
    },
    [profile, lakeId, spot, handleChangeLake, showToast]
  );

  const handleJoinPartyByCode = useCallback(
    async (code: string, password: string): Promise<string | null> => {
      const found = await findPartyByCode(code);
      if (!found) return 'No active party found with that code.';
      return handleJoinParty(found.id, password);
    },
    [handleJoinParty]
  );

  const handleLeaveParty = useCallback(async () => {
    if (!activePartyId || !profile) return;
    const pId = activePartyId;
    const ch = activeParty?.challenge;
    const forfeited = Boolean(
      ch && (ch.status === 'countdown' || ch.status === 'active') && ch.participantIds.includes(profile.playerId)
    );
    skipAutoReconnectPartyRef.current = true;
    setActivePartyId(null);
    setActiveParty(null);
    autoJoinedPartyRef.current = null;
    setShowPartyModal(false);
    setShowChallengeCreate(false);
    await leaveParty(pId, profile.playerId);
    window.setTimeout(() => {
      skipAutoReconnectPartyRef.current = false;
    }, 4000);
    showToast(
      forfeited
        ? t('toast.partyLeftForfeit', { fc: ch?.betFc.toLocaleString() ?? '' })
        : t('toast.partyLeft'),
      forfeited ? 'warn' : 'info',
      3000
    );
  }, [activePartyId, activeParty?.challenge, profile, showToast]);

  const handleDisbandParty = useCallback(async () => {
    if (!activePartyId || !profile) return;
    const pId = activePartyId;
    const res = await disbandParty(pId, profile.playerId);
    if (!res.ok) {
      showToast(res.error ?? t('toast.partyDisbandFail'), 'danger', 2800);
      return;
    }
    skipAutoReconnectPartyRef.current = true;
    setActivePartyId(null);
    setActiveParty(null);
    autoJoinedPartyRef.current = null;
    setShowPartyModal(false);
    setShowChallengeCreate(false);
    window.setTimeout(() => {
      skipAutoReconnectPartyRef.current = false;
    }, 4000);
    showToast(t('toast.partyDisbanded'), 'info', 2600);
  }, [activePartyId, profile, showToast]);

  const handleKickPartyMember = useCallback(
    async (targetPlayerId: string, targetName: string) => {
      if (!activePartyId || !profile) return;
      const res = await kickPartyMember(activePartyId, profile.playerId, targetPlayerId);
      if (!res.ok) {
        showToast(
          res.code === 'CHALLENGE_ACTIVE'
            ? t('party.kickBlockedChallenge')
            : res.error ?? t('party.kickFailed'),
          'danger',
          3200
        );
        return;
      }
      showToast(
        t('party.kickedMemberToast', { name: res.kickedName ?? targetName }),
        'info',
        2800
      );
    },
    [activePartyId, profile, showToast, t]
  );

  const handleReturnToGame = useCallback(() => {
    if (activeParty?.status === 'in_game' && lakeId !== activeParty.lakeId) {
      handleChangeLake(activeParty.lakeId);
    }
    gyroRef.current?.recenter();
    simRef.current.gyroPitch = 0;
    simRef.current.gyroRoll = 0;
    simRef.current.gyroYaw = 0;
    setShowPartyModal(false);
    setLakePickerMode(null);
    setScreen('fishing');
  }, [activeParty, lakeId, handleChangeLake]);

  const handleChangePartyLake = useCallback(
    async (nextLakeId: LakeId) => {
      if (!activePartyId || !profile) return;
      await updatePartyLakeInLobby(activePartyId, profile.playerId, nextLakeId);
    },
    [activePartyId, profile]
  );

  const handleStartPartySession = useCallback(
    async (targetLakeId: LakeId) => {
      if (!activePartyId || !profile) return;
      await startPartySession(activePartyId, profile.playerId, targetLakeId);
      setShowPartyModal(false);
    },
    [activePartyId, profile]
  );

  const handleProposeChallenge = useCallback(
    async (opts: {
      betFc: number;
      durationMin: ChallengeDurationMin;
      ruleMode: ChallengeRuleMode;
      targetSpecies: BaseSpeciesId | null;
      targetSpeciesLabel: string | null;
      format?: ChallengeFormat;
      hardcore?: boolean;
    }): Promise<string | null> => {
      if (!activePartyId || !profile) return 'Not in a party.';
      if (profile.coins < opts.betFc) return 'Not enough FC for that bet.';
      const res = await proposeChallenge(activePartyId, profile.playerId, opts);
      if (!res.ok) return res.error ?? 'Could not send challenge.';
      const fmt = opts.format ?? (opts.hardcore ? 'roulette' : 'standard');
      showToast(
        fmt === 'roulette'
          ? t('toast.challengeRouletteSent')
          : fmt === 'hardcore'
          ? t('toast.challengeHardcoreSent')
          : t('toast.challengeInviteSent'),
        'success',
        2600
      );
      return null;
    },
    [activePartyId, profile, showToast, t]
  );

  const handleSubmitHardcoreRoll = useCallback(async () => {
    if (!activePartyId || !profile || !activeParty?.challenge?.id) {
      return { ok: false, error: 'Not in an active showdown.' };
    }
    return submitHardcoreRoll(activePartyId, activeParty.challenge.id, profile.playerId);
  }, [activePartyId, profile, activeParty?.challenge?.id]);

  const handleForfeitHardcoreRoll = useCallback(async () => {
    if (!activePartyId || !profile || !activeParty?.challenge?.id) return;
    await forfeitHardcoreRoll(activePartyId, activeParty.challenge.id, profile.playerId);
    showToast(t('toast.challengeForfeited'), 'warn', 3200);
  }, [activePartyId, profile, activeParty?.challenge?.id, showToast]);

  const handleRespondChallenge = useCallback(
    async (accept: boolean) => {
      if (!activePartyId || !profile) return;
      await respondToChallenge(activePartyId, profile.playerId, accept);
      if (!accept) {
        showToast(t('toast.challengeCancelled'), 'info', 2000);
      }
    },
    [activePartyId, profile, showToast]
  );

  const lastPresencePushRef = useRef<{ at: number; partyId: string | null }>({
    at: 0,
    partyId: null,
  });

  // Live online presence: write once on login (throttled when solo),
  // and run the 3-min heartbeat only while Party Lobby is open or inside a party.
  useEffect(() => {
    const pid = profile?.playerId;
    const pname = profile?.name;
    if (!pid || !pname) return;

    const presenceStatus: 'lobby' | 'fishing' = screen === 'fishing' ? 'fishing' : 'lobby';
    const presenceHeartbeatActive = showPartyModal || Boolean(activePartyId);
    const pushPresence = (force = false) => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      const prev = lastPresencePushRef.current;
      if (!force && prev.partyId === activePartyId && now - prev.at < 60_000) {
        return;
      }
      lastPresencePushRef.current = { at: now, partyId: activePartyId };
      upsertPlayerPresence({
        playerId: pid,
        name: pname,
        lakeId,
        status: presenceStatus,
        partyId: activePartyId,
      });
    };

    pushPresence(presenceHeartbeatActive);
    const iv = presenceHeartbeatActive
      ? window.setInterval(() => pushPresence(true), PRESENCE_HEARTBEAT_MS)
      : undefined;
    const onVis = () => {
      if (presenceHeartbeatActive && document.visibilityState === 'visible') {
        pushPresence(true);
      }
    };
    const onHide = () => {
      flushPendingProfileSync().catch(() => {});
      markPlayerOffline(pid);
    };
    const onVisFlush = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingProfileSync().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('visibilitychange', onVisFlush);
    window.addEventListener('pagehide', onHide);
    return () => {
      if (iv !== undefined) window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('visibilitychange', onVisFlush);
      window.removeEventListener('pagehide', onHide);
    };
  }, [profile?.playerId, profile?.name, screen, lakeId, activePartyId, showPartyModal]);

  // Real-time incoming party invites + OS/Service Worker push notification trigger
  useEffect(() => {
    const pid = profile?.playerId;
    if (!pid) {
      setIncomingInvites([]);
      return;
    }
    const unsub = subscribeIncomingInvites(pid, (invites) => {
      setIncomingInvites(invites);
      for (const inv of invites) {
        const key = `${inv.id}:${inv.createdAt}`;
        if (seenInviteKeyRef.current.has(key)) continue;
        seenInviteKeyRef.current.add(key);
        if (inv.partyId === activePartyId) continue;
        triggerJigFlickHaptic(0.65, 0.8);
        playPartyInviteSfx();
        showPartyInviteNotification(inv);
      }
    });
    return () => unsub();
  }, [profile?.playerId, activePartyId]);

  const handleEnableNotifications = useCallback(async () => {
    const next = await requestNotificationPermission();
    setNotifPermission(next);
    if (next === 'granted') {
      showToast(t('toast.pushEnabled'), 'success', 2600);
    } else if (next === 'denied') {
      showToast(t('toast.pushBlocked'), 'warn', 3200);
    }
  }, [showToast]);

  const handleSendPartyInvite = useCallback(
    async (invitee: {
      playerId: string;
      name: string;
    }): Promise<{ ok: boolean; cooldownRemainingSec?: number; error?: string }> => {
      if (!activeParty || !profile) return { ok: false, error: 'Create or join a party first.' };
      const res = await sendPartyInvite({
        party: activeParty,
        inviter: { playerId: profile.playerId, name: profile.name },
        invitee,
      });
      if (res.ok) {
        setInviteCooldowns((prev) => ({
          ...prev,
          [invitee.playerId]: (res.createdAt ?? Date.now()) + INVITE_COOLDOWN_MS,
        }));
        showToast(t('toast.partyInvited', { name: invitee.name, party: activeParty.name }), 'success', 2800);
      } else if (res.cooldownRemainingSec) {
        setInviteCooldowns((prev) => ({
          ...prev,
          [invitee.playerId]: Date.now() + res.cooldownRemainingSec! * 1000,
        }));
      }
      return res;
    },
    [activeParty, profile, showToast]
  );

  const handleAcceptInvite = useCallback(
    async (invite: PartyInvite) => {
      if (!profile) return;
      if (activeParty && activeParty.id !== invite.partyId) {
        const ch = activeParty.challenge;
        if (ch && (ch.status === 'countdown' || ch.status === 'active')) {
          showToast(t('toast.partySwitchBlocked'), 'warn', 3200);
          return;
        }
      }
      setJoiningInviteId(invite.id);
      try {
        if (activeParty && activeParty.id !== invite.partyId) {
          await leaveParty(activeParty.id, profile.playerId);
        }
        const res = await joinParty({
          partyId: invite.partyId,
          password: '',
          inviteId: invite.id,
          player: { playerId: profile.playerId, name: profile.name },
          currentLakeId: lakeId,
          initialSpot: spot,
        });
        if (res.error || !res.party) {
          showToast(res.error ?? t('toast.partyJoinInviteFail'), 'danger', 3200);
          return;
        }
        setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id));
        skipAutoReconnectPartyRef.current = false;
        seenCatchIdRef.current = res.party.lastCatch?.id ?? null;
        autoJoinedPartyRef.current = null;
        setActiveParty(res.party);
        setActivePartyId(res.party.id);
        setShowPartyModal(res.party.status === 'lobby');
        if (res.party.status === 'in_game') {
          handleChangeLake(res.party.lakeId);
          setScreen('fishing');
        }
        showToast(t('toast.partyJoined', { party: res.party.name }), 'success', 2800);
      } finally {
        setJoiningInviteId(null);
      }
    },
    [profile, activeParty, lakeId, spot, handleChangeLake, showToast]
  );

  const handleDeclineInvite = useCallback(async (invite: PartyInvite) => {
    setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id));
    await respondToPartyInvite(invite.id, 'declined');
  }, []);

  const challengeCountdownSec =
    activeParty?.challenge?.status === 'countdown' && activeParty.challenge.countdownEndsAt
      ? Math.max(0, Math.ceil((activeParty.challenge.countdownEndsAt - nowTickMs) / 1000))
      : null;

  useEffect(() => {
    if (challengeCountdownSec !== null && challengeCountdownSec !== prevCountdownRef.current) {
      if (challengeCountdownSec > 0 && challengeCountdownSec <= 3) {
        playCountdownBeepSfx(false);
      } else if (challengeCountdownSec === 0 && prevCountdownRef.current !== null && prevCountdownRef.current > 0) {
        playCountdownBeepSfx(true);
      }
    }
    prevCountdownRef.current = challengeCountdownSec;
  }, [challengeCountdownSec]);
  const challengeRemainingMs =
    activeParty?.challenge?.status === 'active' && activeParty.challenge.endsAt
      ? Math.max(0, activeParty.challenge.endsAt - nowTickMs)
      : null;


  // Keyboard aim/cast helpers (no keyboard jigging — gyroscope is the only way to jig!)
  useEffect(() => {
    if (screen !== 'fishing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') {
        handleAimStep(0.12);
      } else if (e.key === 'ArrowRight') {
        handleAimStep(-0.12);
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'r' || e.key === 'R') {
        handlePrimaryDown();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'c' || e.key === 'C' || e.key === 'r' || e.key === 'R') {
        handlePrimaryUp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, handleAimStep, handlePrimaryDown, handlePrimaryUp]);

  // Main 60fps Physics Simulation Loop
  useEffect(() => {
    if (screen !== 'fishing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let lastHudPhase = '';
    let lastHudYaw = NaN;
    let lastHudBottomDepth = NaN;
    let lastHudSpotX = NaN;
    let lastHudSpotZ = NaN;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = simRef.current;
      if (s.phase !== 'fight' || !s.primaryHeld) {
        s.fightReelBoost = 0;
      }
      const {
        loadout: ld,
        lakeId: activeLakeId,
        spot: sp,
        activity: actLvl,
        scanner: scSnap,
        physics: ph,
        dragPercent: dragPct,
        retrieveSpeed: retSpd,
        rodBroken: broken,
      } = latestPropsRef.current;

      const isPreCast = s.phase === 'idle' || s.phase === 'aiming';
      // Full 360° camera rotation; once cast, line stays anchored while gyro looks around
      const activeCastYawOffset = isPreCast
        ? s.aimYawOffsetRad + s.gyroYaw
        : s.aimYawOffsetRad + s.castGyroYaw;
      const lookYawOffsetRad = isPreCast ? 0 : s.gyroYaw - s.castGyroYaw;
      const totalYaw = sp.facingYaw + activeCastYawOffset;
      const fx = -Math.sin(totalYaw);
      const fz = -Math.cos(totalYaw);

      // Walk smoothly along the 3D water-geometry border: 30m across shore, 5m back (stops at mountains)
      if (!mapLoadingRef.current && s.phase === 'idle' && (s.moveForward !== 0 || s.moveStrafe !== 0)) {
        const rx = Math.cos(totalYaw);
        const rz = -Math.sin(totalYaw);
        const walkSpeed = 5.4;
        const dx = (fx * s.moveForward + rx * s.moveStrafe) * walkSpeed * dt;
        const dz = (fz * s.moveForward + rz * s.moveStrafe) * walkSpeed * dt;
        const moved = moveAlongLakeShore(
          activeLakeId,
          sp.x,
          sp.z,
          dx,
          dz,
          (x, z) => sceneRef.current?.getGroundHeight(x, z) ?? null,
          {
            anchorX: spotAnchorRef.current.x,
            anchorZ: spotAnchorRef.current.z,
            maxRadiusM: MAX_SPOT_WALK_RADIUS_M,
            maxBackFromWaterM: MAX_WALK_BACK_FROM_WATER_M,
            anchorTerrainY:
              sceneRef.current?.getGroundHeight(spotAnchorRef.current.x, spotAnchorRef.current.z) ??
              null,
          },
          (x, z) => sceneRef.current?.sampleWaterBorder(x, z) ?? null
        );
        if (moved.hitZoneLimit && now - lastWalkLimitToastMsRef.current > 5000) {
          lastWalkLimitToastMsRef.current = now;
          showToast(latestPropsRef.current.t('toast.shoreZoneEdge'), 'info', 2600);
        }
        if (moved.moved) {
          sp.x = Number(moved.x.toFixed(2));
          sp.z = Number(moved.z.toFixed(2));
          if (now - lastFootstepSfxMsRef.current > 390) {
            lastFootstepSfxMsRef.current = now;
            playFootstepSfx();
          }
          s.walkSyncAccum += dt;
          if (s.walkSyncAccum >= 0.12) {
            s.walkSyncAccum = 0;
            const shoreName = getLakeConfig(activeLakeId).shortName;
            setSpot((prev) => ({
              ...prev,
              id: `${activeLakeId}_walk`,
              label: `${shoreName} Shore (${Math.round(sp.x)}m, ${Math.round(sp.z)}m)`,
              x: sp.x,
              z: sp.z,
            }));
          }
        }
      }

      const maxLakeRay = getMaxWaterDistanceAlongRay(sp, totalYaw, activeLakeId, sceneRef.current);
      const maxAllowedCast = Math.min(ph.maxCastDistanceM, maxLakeRay);

      // Golden Ring skill-shot loop — mutually exclusive between Golden Ring Event & Mythic perk (never duplicates!)
      const rpgRing = latestPropsRef.current.rpgBonuses;
      const profRing = latestPropsRef.current.profile;
      const evRingState = getTimedEventState(Date.now());
      const isGoldenRingEventLive =
        evRingState.inWindow &&
        evRingState.current.kind === 'bonus' &&
        evRingState.current.bonusType === 'golden_ring' &&
        evRingState.current.lakeId === activeLakeId;
      if (isGoldenRingEventLive && s.eventGoldenRingEventId !== evRingState.current.eventId) {
        s.eventGoldenRingEventId = evRingState.current.eventId;
        s.eventGoldenRingCatches = 0;
        if (s.goldenRingActive && s.goldenRingSource === 'mythic') {
          s.goldenRingActive = false;
          s.goldenRingTimerS = 0;
          s.goldenRingSource = null;
        }
      } else if (!isGoldenRingEventLive && s.goldenRingSource === 'event') {
        s.goldenRingActive = false;
        s.goldenRingTimerS = 0;
        s.goldenRingSource = null;
      }

      const activeRingSource: 'event' | 'mythic' | null = isGoldenRingEventLive
        ? 'event'
        : rpgRing.mythicGoldenRing && profRing
        ? 'mythic'
        : null;
      const activeRingReady =
        activeRingSource === 'event'
          ? s.eventGoldenRingCatches >= EVENT_GOLDEN_RING_TARGET_CATCHES
          : activeRingSource === 'mythic'
          ? (profRing?.mythicGoldenRingCatches ?? 0) >= MYTHIC_GOLDEN_RING_TARGET_CATCHES
          : false;

      s.goldenRingRetryCooldownS = Math.max(0, s.goldenRingRetryCooldownS - dt);
      if (activeRingSource && activeRingReady) {
        if (s.goldenRingActive) {
          if (s.phase !== 'casting') {
            s.goldenRingTimerS -= dt;
          } else {
            s.goldenRingTimerS = Math.max(0.15, s.goldenRingTimerS - dt * 0.25);
          }
          if (s.goldenRingTimerS <= 0) {
            s.goldenRingActive = false;
            s.goldenRingTimerS = 0;
            s.goldenRingSource = null;
            s.goldenRingRetryCooldownS = 10;
          }
        } else if (
          (s.phase === 'idle' || s.phase === 'aiming') &&
          !s.goldenCastActive &&
          s.goldenRingRetryCooldownS <= 0 &&
          maxLakeRay >= 7.5
        ) {
          const ringYawOffset = (Math.random() - 0.5) * 0.14;
          const ringYaw = totalYaw + ringYawOffset;
          const rayWater = getMaxWaterDistanceAlongRay(sp, ringYaw, activeLakeId, sceneRef.current);
          const useYaw = rayWater >= 7.5 ? ringYaw : totalYaw;
          const useMaxWater = rayWater >= 7.5 ? rayWater : maxLakeRay;
          const maxCastable = Math.min(useMaxWater - 2.5, Math.max(6.5, ph.maxCastDistanceM * 0.8));
          const maxVisibleDist = Math.min(18, maxCastable);
          const minVisibleDist = Math.min(7.5, Math.max(5.0, maxVisibleDist * 0.52));
          const dist =
            minVisibleDist + Math.random() * Math.max(0, maxVisibleDist - minVisibleDist);
          s.goldenRingX = sp.x - Math.sin(useYaw) * dist;
          s.goldenRingZ = sp.z - Math.cos(useYaw) * dist;
          s.goldenRingRadiusM = 3.2;
          s.goldenRingTimerS = 5.0;
          s.goldenRingActive = true;
          s.goldenRingSource = activeRingSource;
          playLootboxRevealSfx('mythic');
          showToast(latestPropsRef.current.t('hud.goldenRingAppeared'), 'success', 4200);
        }
      } else if (s.goldenRingActive && (!activeRingSource || !activeRingReady)) {
        s.goldenRingActive = false;
        s.goldenRingTimerS = 0;
        s.goldenRingSource = null;
      }

      // Echo Spool Buoy countdown
      if (s.echoBuoy) {
        if (!rpgRing.mythicReelEchoSpool) {
          s.echoBuoy = null;
          s.echoCatchChain = 0;
        } else {
          s.echoBuoy.timerS -= s.phase === 'casting' ? dt * 0.25 : dt;
          if (s.echoBuoy.timerS <= 0) {
            s.echoBuoy = null;
            s.echoCatchChain = 0;
          }
        }
      }

      // Live Sonar Blank — refresh 3 cyan trophy/habitat hotspots every 10s
      if (rpgRing.mythicRodLiveSonar) {
        s.sonarRefreshTimerS -= dt;
        if (s.sonarRefreshTimerS <= 0 || s.sonarHotspots.length === 0) {
          s.sonarRefreshTimerS = 10.0;
          const lakeSpecies = getLakeConfig(activeLakeId).allowedSpecies.filter(
            (id) => id !== 'goldfish' && id !== 'santa_carpussy' && id !== 'small_perch' && id !== 'small_pike'
          );
          const scanList = lakeSpecies.length > 0 ? lakeSpecies : getLakeConfig(activeLakeId).allowedSpecies;
          const candidates: Array<{ x: number; z: number; radiusM: number; intensity: number; score: number }> = [];
          for (let a = -0.85; a <= 0.85; a += 0.28) {
            const rayYaw = totalYaw + a;
            const rayWater = getMaxWaterDistanceAlongRay(sp, rayYaw, activeLakeId, sceneRef.current);
            if (rayWater < 8) continue;
            const maxScanDist = Math.min(rayWater - 2.5, Math.max(12, ph.maxCastDistanceM * 0.92));
            for (let frac = 0.35; frac <= 0.92; frac += 0.28) {
              const d = Math.max(6, maxScanDist * frac);
              const px = sp.x - Math.sin(rayYaw) * d;
              const pz = sp.z - Math.cos(rayYaw) * d;
              const bestSp = scanList.reduce(
                (acc, id) => Math.max(acc, getHiddenHabitatMultiplierFor(activeLakeId, px, pz, id, scSnap)),
                0.5
              );
              candidates.push({ x: px, z: pz, radiusM: 4.5, intensity: Math.min(1, bestSp / 1.8), score: bestSp });
            }
          }
          candidates.sort((a, b) => b.score - a.score);
          const picked: Array<{ x: number; z: number; radiusM: number; intensity: number }> = [];
          for (const c of candidates) {
            if (picked.length >= 3) break;
            if (picked.every((p) => Math.hypot(p.x - c.x, p.z - c.z) >= 8)) {
              picked.push({ x: c.x, z: c.z, radiusM: c.radiusM, intensity: c.intensity });
            }
          }
          s.sonarHotspots = picked;
        }
      } else if (s.sonarHotspots.length > 0) {
        s.sonarHotspots = [];
        s.sonarRefreshTimerS = 0;
      }

      // Compute upward rod-pull intensity from gyroscope pitch velocity + elevation
      // Loaded rod easing taper: during a fight the rod flexes smoothly instead of spiking instantaneously
      const pitchDeltaRate = Math.max(0, (s.gyroPitch - s.prevGyroPitch) / Math.max(0.008, dt));
      s.prevGyroPitch = s.gyroPitch;
      const gyroUpRate = Math.max(0, s.gyroPitchRateDegS / 65);
      const instantLift = Math.max(pitchDeltaRate * 1.15, gyroUpRate);
      const heldLift = s.gyroPitch > 0.24 ? Math.min(0.7, (s.gyroPitch - 0.24) * 1.4) : 0;
      const targetLift = Math.min(1.25, Math.max(instantLift, heldLift));
      const liftEaseRate = s.phase === 'fight' ? 3.4 : 9.0;
      s.rodLiftPower += (targetLift - s.rodLiftPower) * Math.min(1, dt * liftEaseRate);
      s.pumpSlackTimer = Math.max(0, s.pumpSlackTimer - dt);

      // Decay visual impulses: sharp snap-back when under-test, heavy slow smoothing when overloaded!
      const tipDecay = 7.5 * Math.max(0.32, Math.min(1.75, ph.rodTipResponsiveness));
      s.rodPitchImpulse *= Math.exp(-tipDecay * dt);
      s.rodRollImpulse *= Math.exp(-tipDecay * dt);
      const sinkerGNow = ld.lure.supportsRig ? ld.weight.grams : 0;
      const isMormyshGearNow =
        ld.lure.category === 'softbait' &&
        sinkerGNow <= MORMYSH_MAX_SINKER_G &&
        ld.lure.lengthMm <= MORMYSH_MAX_LURE_MM;
      const jigEnergyDecayRate =
        isMormyshGearNow && s.phase === 'in_water' && !s.onBottom ? 0.24 : 0.65;
      s.recentJigEnergy = Math.max(0, s.recentJigEnergy - dt * jigEnergyDecayRate);
      s.splashPulse = Math.max(0, s.splashPulse - dt * 1.6);

      // Helper to compute world coordinates of lure
      const lateralAngle = s.hookedFish
        ? s.hookedFish.lateralAngleRad
        : s.hookedFoundLure
        ? s.hookedFoundLure.lateralAngleRad
        : 0;
      const lureYaw = totalYaw + lateralAngle;
      const lfx = -Math.sin(lureYaw);
      const lfz = -Math.cos(lureYaw);
      const lureWorldX = sp.x + lfx * s.lureDistanceM;
      const lureWorldZ = sp.z + lfz * s.lureDistanceM;
      const fallbackMeshFloor = sceneRef.current?.getUnderwaterFloorDepth(lureWorldX, lureWorldZ);
      s.bottomDepthM = sampleUnifiedDepthAt(lureWorldX, lureWorldZ, activeLakeId, scSnap);

      let lureWorldY = -s.lureDepthM;
      let lureVisible = false;
      let lineSlack = 0;
      let wobblingHardbaitNow = false;

      if (s.phase === 'aiming') {
        if (maxAllowedCast <= 3.0) {
          s.crosshairDistanceM = Math.max(0, maxAllowedCast);
        } else {
          const oscSpeed = Math.max(14, maxAllowedCast * 0.85);
          s.crosshairDistanceM += s.crosshairDir * oscSpeed * dt;
          if (s.crosshairDistanceM >= maxAllowedCast) {
            s.crosshairDistanceM = maxAllowedCast;
            s.crosshairDir = -1;
          } else if (s.crosshairDistanceM <= 3.0) {
            s.crosshairDistanceM = 3.0;
            s.crosshairDir = 1;
          }
        }
        s.rodPitchImpulse = 0.45; // backswing while holding cast
        s.rodBendLoad = Math.min(0.45, ph.totalWeightG / (ld.rod.maxTestG * 1.4));
        const aimX = sp.x + fx * s.crosshairDistanceM;
        const aimZ = sp.z + fz * s.crosshairDistanceM;
        s.bottomDepthM = sampleUnifiedDepthAt(aimX, aimZ, activeLakeId, scSnap);
      } else if (s.phase === 'casting') {
        lureVisible = true;
        const flightDuration = Math.max(0.45, Math.min(1.5, s.castTargetDist / 38));
        s.castProgress += dt / flightDuration;
        if (s.castProgress >= 1) {
          s.castProgress = 1;
          s.lureDistanceM = s.castTargetDist;
          s.lureDepthM = 0.08;
          s.lureVelY = 0;
          s.splashPulse = 1.0;
          triggerSplashHaptic(ph.totalWeightG, computeDistanceHapticFactor(s.castTargetDist));
          const landX = sp.x + lfx * s.castTargetDist;
          const landZ = sp.z + lfz * s.castTargetDist;
          if (santaCarpussyAvailableRef.current) {
            s.santaCarpussyCastActive = true;
            s.santaCarpussyElapsedS = 0;
            s.biteCooldownS = 0;
          }
          if (s.goldenRingActive) {
            const distToRing = Math.hypot(landX - s.goldenRingX, landZ - s.goldenRingZ);
            if (distToRing <= s.goldenRingRadiusM + 1.2) {
              s.goldenCastActive = true;
              s.goldenCastSource = s.goldenRingSource;
              s.goldenCastElapsedS = 0;
              s.biteCooldownS = 0;
              s.goldenRingActive = false;
              s.goldenRingTimerS = 0;
              s.goldenRingSource = null;
              s.goldenRingRetryCooldownS = 0;
              playCatchFanfareSfx('trophy');
              showToast(latestPropsRef.current.t('hud.goldenCastHit'), 'success', 4800);
            }
          }
          if (s.echoBuoy && Math.hypot(landX - s.echoBuoy.x, landZ - s.echoBuoy.z) <= s.echoBuoy.radiusM + 1.5) {
            s.echoCastActive = true;
            s.biteCooldownS = 0;
          }
          const reedHit = isInsideReedBedFor(activeLakeId, landX, landZ);
          if (
            !s.goldenCastActive &&
            !s.santaCarpussyCastActive &&
            reedHit.inReeds &&
            evaluateReedCastSnag(ld, reedHit.isHeavyMarsh, latestPropsRef.current.rpgBonuses)
          ) {
            s.phase = 'snagged';
            s.snagReason = 'reeds';
            const sev = rollSnagSeverity(ld, 'reeds', latestPropsRef.current.rpgBonuses);
            s.snagSeverity = sev;
            playSnagThudSfx();
            s.primaryHeld = false;
            s.snagProgress = 0;
            s.snagOverloadS = 0;
            s.rodBendLoad = 0.72;
            s.tensionKg = Math.min(ph.effectiveBreakKg * 0.65, 2.2);
            triggerBottomTapHaptic(18, ph.tackleSensitivity, true);
            if (sev === 'deadlock') {
              const canBreak =
                latestPropsRef.current.rpgBonuses.braidUnbreakable ||
                latestPropsRef.current.rpgBonuses.snagFreePct >= 15;
              showToast(
                canBreak
                  ? latestPropsRef.current.t('toast.deadSnagCanBreak')
                  : latestPropsRef.current.t('toast.deadSnagBlocked'),
                canBreak ? 'warn' : 'danger',
                canBreak ? 4400 : 4800
              );
            } else if (sev === 'light') {
              showToast(
                latestPropsRef.current.t('toast.lightSnag'),
                'warn',
                3600
              );
            } else {
              showToast(
                latestPropsRef.current.t('toast.heavySnag'),
                'warn',
                4000
              );
            }
          } else {
            s.phase = 'in_water';
          }
        } else {
          s.lureDistanceM =
            s.castStartDist + (s.castTargetDist - s.castStartDist) * s.castProgress;
          const arcHeight = Math.min(11, s.castTargetDist * 0.16);
          lureWorldY = 1.5 * (1 - s.castProgress) + 4 * s.castProgress * (1 - s.castProgress) * arcHeight;
        }
        s.rodBendLoad = 0.18 * (1 - s.castProgress);
      } else if (s.phase === 'in_water' || s.phase === 'bite') {
        lureVisible = true;
        const isTopwaterHardbait =
          ld.lure.category === 'hardbait' && (ld.lure.targetRunDepthM ?? 1) <= 0.2;
        const lureClearanceM = Math.max(0.06, ld.lure.lengthMm / 2000 + ld.rig.bottomHoverM);
        const maxLureDepth = Math.max(0.08, s.bottomDepthM - lureClearanceM);

        // Horizontal retrieve
        const isReeling = s.primaryHeld && s.phase === 'in_water';
        if (isReeling) {
          s.pauseDurationS = 0;
          const speedMult =
            retSpd === 1 ? (isMormyshGearNow ? 0.30 : 0.62) : retSpd === 2 ? 1.12 : 1.72;
          const chronoRetrieveMult = latestPropsRef.current.rpgBonuses.mythicReelChronoWinch ? 2.0 : 1.0;
          const retrieveMs = (ph.effectiveRetrieveCmPerTurn / 100) * 1.8 * speedMult * chronoRetrieveMult;
          s.lureDistanceM = Math.max(0, s.lureDistanceM - retrieveMs * dt);

          // Vertical motion while retrieving
          if (isTopwaterHardbait) {
            // Topwater poppers & walkers NEVER dive past 0.2 m underwater
            const walkTarget = Math.min(0.2, Math.max(0.03, ld.lure.targetRunDepthM ?? 0.05));
            s.lureDepthM += (walkTarget - s.lureDepthM) * Math.min(1, dt * 6.5);
            s.lureDepthM = Math.max(0.03, Math.min(0.2, s.lureDepthM));
            s.lureVelY = 0;
            s.onBottom = false;
            s.wasOnBottom = false;
          } else if (ld.lure.targetRunDepthM !== undefined) {
            const targetD = Math.min(ld.lure.targetRunDepthM, Math.max(0.05, s.bottomDepthM - 0.12));
            if (ph.sinkRateMs > 0.05 && s.lureDepthM > targetD) {
              // Sinking hardbaits counted down deep climb back gradually instead of rocketing up
              const climbBlend = Math.min(1, dt * (0.35 + speedMult * 0.42));
              s.lureDepthM += (targetD - s.lureDepthM) * climbBlend;
            } else {
              s.lureDepthM += (targetD - s.lureDepthM) * Math.min(1, dt * (1.4 + speedMult * 0.8));
            }
            s.lureVelY += (0 - s.lureVelY) * Math.min(1, dt * 6);
            s.onBottom = false;
            s.wasOnBottom = false;
          } else {
            // Realistic line-angle + hydrodynamic lift vs dynamic gravity for sinking lures
            const rodTipHeightM = Math.max(0.55, Math.min(2.7, 1.55 + s.gyroPitch * 1.1));
            const horizDist = Math.max(1.2, s.lureDistanceM);
            const lineSin =
              (rodTipHeightM + s.lureDepthM) /
              Math.hypot(horizDist, rodTipHeightM + s.lureDepthM);
            const isMormyshCreep = isMormyshGearNow && retSpd === 1;
            const hydroLift = isMormyshCreep
              ? 0.03
              : ld.lure.category === 'spoon'
              ? 0.09
              : ld.lure.category === 'hardbait'
              ? 0.08
              : 0.045;
            const upwardVel = retrieveMs * (lineSin * (isMormyshCreep ? 0.38 : 0.52) + hydroLift);
            const dynamicGravity = ph.sinkRateMs > 0 ? ph.sinkRateMs * 0.62 : ph.sinkRateMs;
            const effectiveGravity = isMormyshCreep
              ? Math.max(dynamicGravity, ph.sinkRateMs * 0.65)
              : dynamicGravity;
            const targetVelY = Math.max(-0.65, Math.min(0.75, upwardVel - effectiveGravity));
            s.lureVelY += (targetVelY - s.lureVelY) * Math.min(1, dt * 5.5);
            s.lureDepthM -= s.lureVelY * dt;

            if (s.lureDepthM <= 0.08) {
              s.lureDepthM = 0.08;
              if (s.lureVelY > 0) s.lureVelY = 0;
              s.onBottom = false;
            } else if (s.lureDepthM >= maxLureDepth) {
              s.lureDepthM = maxLureDepth;
              if (s.lureVelY < 0) s.lureVelY = 0;
              s.onBottom = true;
            } else {
              s.onBottom = false;
            }
            s.wasOnBottom = s.onBottom;
          }
          s.tensionKg = Math.min(0.6, 0.04 + ph.totalWeightG * 0.008 * speedMult);
          const targetReelBend = Math.min(
            0.55,
            ph.rodTipStaticSag + 0.05 + (ph.totalWeightG / ld.rod.maxTestG) * 0.16
          );
          const bendRate = Math.max(2.5, Math.min(18.0, 9.5 * ph.rodTipResponsiveness));
          s.rodBendLoad += (targetReelBend - s.rodBendLoad) * Math.min(1, dt * bendRate);
          lineSlack = 0.04;

          // Subtle reel click cadence while actively retrieving
          const reelSfxInterval = retSpd === 3 ? 130 : retSpd === 2 ? 175 : 235;
          if (now - lastReelSfxMsRef.current >= reelSfxInterval) {
            lastReelSfxMsRef.current = now;
            playReelTickSfx(retSpd);
          }

          // Underwater wobble/flutter vibration when reeling hardbaits & spoons
          if (
            (ld.lure.category === 'hardbait' || ld.lure.category === 'spoon') &&
            s.lureDistanceM > 1.3
          ) {
            const weightNorm = Math.min(1, Math.sqrt(Math.max(1, ld.lure.weightG)) / 8.5);
            const isTopwater = isTopwaterHardbait;
            const isVib =
              /tn60|tn70|trigon|vib|ratlin/i.test(ld.lure.name) ||
              /tn60|tn70|vib/i.test(ld.lure.id);
            const isCrank =
              /chubby|deep|magnum|crank/i.test(ld.lure.name) ||
              (ld.lure.targetRunDepthM ?? 0) >= 1.5;
            let wobbleStyle: LureWobbleStyle;
            let vibProfile: number;
            let sharpness: number;
            let vibIntervalMs: number;
            if (ld.lure.category === 'spoon') {
              wobbleStyle = 'spoon';
              vibProfile = 0.46 + weightNorm * 0.44;
              sharpness = 0.30;
              vibIntervalMs = retSpd === 1 ? 260 : retSpd === 2 ? 185 : 135;
            } else if (isTopwater) {
              wobbleStyle = 'none';
              vibProfile = 0.28 + weightNorm * 0.16;
              sharpness = 0.38;
              vibIntervalMs = retSpd === 1 ? 260 : retSpd === 2 ? 190 : 145;
            } else if (isVib) {
              wobbleStyle = 'vib';
              vibProfile = 0.78 + weightNorm * 0.22;
              sharpness = 0.84;
              vibIntervalMs = retSpd === 1 ? 155 : retSpd === 2 ? 112 : 82;
            } else if (isCrank) {
              wobbleStyle = 'crank';
              vibProfile = 0.68 + weightNorm * 0.26;
              sharpness = 0.58;
              vibIntervalMs = retSpd === 1 ? 180 : retSpd === 2 ? 128 : 94;
            } else {
              wobbleStyle = 'minnow';
              vibProfile = 0.44 + weightNorm * 0.34;
              sharpness = 0.50;
              vibIntervalMs = retSpd === 1 ? 210 : retSpd === 2 ? 150 : 110;
            }
            const speedStrength = retSpd === 1 ? 0.56 : retSpd === 2 ? 0.8 : 1.0;
            const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
            const isSubsurfaceWobble =
              wobbleStyle === 'crank' || wobbleStyle === 'vib' || wobbleStyle === 'minnow';
            if (isSubsurfaceWobble) {
              wobblingHardbaitNow = true;
              const styleAmpScale = wobbleStyle === 'crank' ? 1.0 : wobbleStyle === 'vib' ? 0.85 : 0.68;
              const targetAmp = Math.min(1.0, vibProfile * speedStrength * effSens * styleAmpScale);
              s.lureWobbleAmp += (targetAmp - s.lureWobbleAmp) * Math.min(1, dt * 12);
              s.lureWobbleFreqHz = 1000 / (vibIntervalMs * 2);
            }
            if (now - s.lastLureVibMs >= vibIntervalMs) {
              s.lastLureVibMs = now;
              s.lureWobbleStep += 1;
              const beatStrength = vibProfile * speedStrength;
              triggerLureVibrationHaptic(
                ld.lure.category,
                beatStrength,
                sharpness,
                effSens,
                { wobbleStyle, wobblePhase: s.lureWobbleStep }
              );
              if (wobbleStyle === 'crank' || wobbleStyle === 'vib' || wobbleStyle === 'minnow') {
                const pan = s.lureWobbleStep % 2 === 0 ? -0.55 : 0.55;
                playLureWobbleSfx(pan, beatStrength * effSens, wobbleStyle);
              }
            }
          }
        } else {
          s.pauseDurationS += dt;
          if (isTopwaterHardbait) {
            // Topwater lures float back onto the surface film (0.04 m) during walk-the-dog pauses
            s.lureDepthM += (0.04 - s.lureDepthM) * Math.min(1, dt * 7.5);
            s.lureDepthM = Math.max(0.03, Math.min(0.2, s.lureDepthM));
            s.lureVelY = 0;
            s.onBottom = false;
            s.wasOnBottom = false;
          } else {
            // Paused: continuous weight-differentiated vertical acceleration
            // Heavy sinkers accelerate downward briskly; light nano jigs hang & glide smoothly!
            const targetVelY = -ph.sinkRateMs; // positive = rising, negative = sinking
            const gravityAccel = Math.max(0, ph.sinkRateMs) * 1.55;
            const velBlend = s.lureVelY > 0 ? 2.1 + gravityAccel * 0.85 : 2.5 + gravityAccel;
            s.lureVelY += (targetVelY - s.lureVelY) * Math.min(1, dt * velBlend);
            s.lureDepthM -= s.lureVelY * dt;

            if (s.lureDepthM <= 0.04) {
              s.lureDepthM = 0.04; // Floating on surface
              if (s.lureVelY > 0) s.lureVelY = 0;
            }
            if (s.lureDepthM >= maxLureDepth) {
              s.lureDepthM = maxLureDepth;
              if (s.lureVelY < 0) s.lureVelY = 0;
              s.onBottom = true;
              if (!s.wasOnBottom && ph.sinkRateMs > 0.05) {
                const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
                triggerBottomTapHaptic(ph.totalWeightG, effSens, ph.canFeelBottomTap);
              }
            } else {
              s.onBottom = false;
            }
            s.wasOnBottom = s.onBottom;
          }
          s.tensionKg = s.onBottom ? 0.01 : Math.min(0.15, ph.totalWeightG * 0.004);
          const targetPauseBend = s.onBottom
            ? ph.rodTipStaticSag * 0.25
            : Math.min(0.48, ph.rodTipStaticSag + (ph.totalWeightG / ld.rod.maxTestG) * 0.06);
          const bendRate = Math.max(2.2, Math.min(18.0, 9.0 * ph.rodTipResponsiveness));
          s.rodBendLoad += (targetPauseBend - s.rodBendLoad) * Math.min(1, dt * bendRate);
          lineSlack = s.onBottom ? 0.85 : 0.25;
        }

        // Depth-Lock Singularity — continuously hold locked depth during BOTH retrieve and pauses!
        const activeDepthLockM = latestPropsRef.current.rpgBonuses.mythicBraidDepthLock
          ? latestPropsRef.current.depthLockM
          : null;
        if (activeDepthLockM !== null && s.phase === 'in_water') {
          const targetLockD = Math.max(0.15, Math.min(maxLureDepth, activeDepthLockM));
          const maxStep = 3.5 * dt;
          const deltaD = targetLockD - s.lureDepthM;
          s.lureDepthM += Math.abs(deltaD) <= maxStep ? deltaD : Math.sign(deltaD) * maxStep;
          s.lureVelY = 0;
          s.onBottom = s.lureDepthM >= maxLureDepth - 0.04;
          s.wasOnBottom = s.onBottom;
        }

        lureWorldY = -s.lureDepthM;

        // Retrieved all the way back to the 3D water-geometry border / bank?
        const lureInWater = sceneRef.current?.isPointInWaterBorder(lureWorldX, lureWorldZ, 0.22);
        if ((s.lureDistanceM <= 1.15 || (isReeling && lureInWater === false)) && s.phase === 'in_water') {
          resetToIdle();
        } else if (s.phase === 'in_water') {
          s.biteCooldownS = Math.max(0, s.biteCooldownS - dt);
          s.snagGraceS = Math.max(0, s.snagGraceS - dt);

          // 1) Reedbed & bottom snag check when actively moving the lure (reeling or jigging)
          const isMovingLure = isReeling || s.recentJigEnergy > 0.16;
          const rpgCur = latestPropsRef.current.rpgBonuses;
          const snagRes =
            !s.goldenCastActive && !s.santaCarpussyCastActive && s.snagGraceS <= 0 && s.lureDistanceM > 1.6 && isMovingLure
              ? evaluateSnagEvent(
                  ld,
                  lureWorldX,
                  lureWorldZ,
                  s.lureDepthM,
                  s.bottomDepthM,
                  isMovingLure,
                  dt,
                  rpgCur,
                  activeLakeId
                )
              : { snagged: false, reason: null as 'reeds' | 'bottom' | null };
          if (snagRes.snagged) {
            s.phase = 'snagged';
            s.snagReason = snagRes.reason;
            const sev = rollSnagSeverity(
              ld,
              snagRes.reason ?? 'bottom',
              latestPropsRef.current.rpgBonuses
            );
            s.snagSeverity = sev;
            playSnagThudSfx();
            s.primaryHeld = false;
            s.snagProgress = 0;
            s.snagOverloadS = 0;
            s.rodBendLoad = 0.72;
            s.tensionKg = Math.min(ph.effectiveBreakKg * 0.65, 2.2);
            triggerBottomTapHaptic(18, ph.tackleSensitivity, true);
            if (sev === 'deadlock') {
              const canBreak =
                latestPropsRef.current.rpgBonuses.braidUnbreakable ||
                latestPropsRef.current.rpgBonuses.snagFreePct >= 15;
              showToast(
                canBreak
                  ? latestPropsRef.current.t('toast.deadSnagCanBreak')
                  : latestPropsRef.current.t('toast.deadSnagBlocked'),
                canBreak ? 'warn' : 'danger',
                canBreak ? 4400 : 4800
              );
            } else if (sev === 'light') {
              showToast(
                latestPropsRef.current.t('toast.lightSnag'),
                'warn',
                3600
              );
            } else {
              showToast(
                latestPropsRef.current.t('toast.heavySnag'),
                'warn',
                4000
              );
            }
          } else if (
            // 2) Reduced water retrieve chance to hook a lost lure (0.0014 -> 0.00055, boosted by Treasure Magnet)
            isReeling &&
            s.biteCooldownS <= 0 &&
            s.lureDistanceM > 6.0 &&
            Math.random() < 0.00055 * (1 + rpgCur.treasureMagnetPct / 100) * dt
          ) {
            const found = rollRandomFoundLure(rpgCur.treasureMagnetPct);
            s.phase = 'fight';
            s.hookedFish = null;
            s.biteSpecies = null;
            s.pendingBiteFish = null;
            s.tipBiteDip = 0;
            s.hookedFoundLure = {
              lure: found.lure,
              colorId: found.colorId,
              colorName: found.colorName,
              rarity: found.rarity,
              stats: found.stats,
              distanceM: Math.max(4.0, s.lureDistanceM),
              depthM: Math.min(Math.max(0.25, s.bottomDepthM - 0.12), Math.max(0.25, s.lureDepthM)),
              lateralAngleRad: 0,
              dragForceKg: 0.18 + Math.min(0.42, found.lure.weightG * 0.014),
              swayPhase: 0,
              elapsedS: 0,
            };
            s.biteCooldownS = 8.0;
            triggerBottomTapHaptic(10, ph.tackleSensitivity, true);
            showToast(
              latestPropsRef.current.t('toast.heavyTug'),
              'warn',
              3000
            );
          } else {
            // 3) Roll for fish bite (integrates hidden scanner spatial habitat zones & lure color!)
            const evLive = getTimedEventState(Date.now());
            const isEventBonusActive =
              evLive.inWindow &&
              evLive.current.kind === 'bonus' &&
              evLive.current.lakeId === activeLakeId;
            const goldfishPerkMult =
              1 + (latestPropsRef.current.rpgBonuses.goldfishEncounterPct ?? 0) / 100;
            if (s.goldenCastActive) {
              s.goldenCastElapsedS += dt;
            }
            if (s.santaCarpussyCastActive) {
              s.santaCarpussyElapsedS += dt;
            }
            const eventModifiers =
              isEventBonusActive || goldfishPerkMult > 1.001 || s.goldenCastActive
                ? {
                    goldfishMult:
                      (isEventBonusActive && evLive.current.bonusType === 'goldfish_2x'
                        ? 2.0
                        : 1.0) *
                      goldfishPerkMult *
                      (s.goldenCastActive ? 10.0 : 1.0),
                    activityMult:
                      (isEventBonusActive && evLive.current.bonusType === 'activity_plus_30'
                        ? 1.3
                        : 1.0) * (s.goldenCastActive ? 5.5 : 1.0),
                  }
                : undefined;
            const inSonarHotspot =
              rpgCur.mythicRodLiveSonar &&
              s.sonarHotspots.some(
                (h) => Math.hypot(lureWorldX - h.x, lureWorldZ - h.z) <= h.radiusM
              );
            const inEchoBuoy =
              rpgCur.mythicReelEchoSpool &&
              Boolean(s.echoBuoy) &&
              (s.echoCastActive ||
                Math.hypot(lureWorldX - s.echoBuoy!.x, lureWorldZ - s.echoBuoy!.z) <=
                  s.echoBuoy!.radiusM + 1.5);
            const mythicBiteRuntime =
              rpgCur.mythicBraidPheromone ||
              inSonarHotspot ||
              inEchoBuoy ||
              s.momentumStacks > 0
                ? {
                    lockedSpeciesId: rpgCur.mythicBraidPheromone
                      ? latestPropsRef.current.lockedSpeciesId
                      : null,
                    inSonarHotspot,
                    echoSpeciesId: inEchoBuoy ? s.echoBuoy!.speciesId : null,
                    momentumStacks: rpgCur.mythicReelMomentum ? s.momentumStacks : 0,
                  }
                : undefined;
            const rawStruck =
              s.biteCooldownS <= 0
                ? evaluateFishBite(
                    ld,
                    ph,
                    actLvl,
                    scSnap,
                    retSpd,
                    s.pauseDurationS,
                    s.lastJigStrength,
                    s.lureDepthM,
                    s.bottomDepthM,
                    isReeling,
                    s.recentJigEnergy,
                    s.lureDistanceM,
                    lureWorldX,
                    lureWorldZ,
                    dt,
                    rpgCur,
                    activeLakeId,
                    eventModifiers,
                    mythicBiteRuntime
                  )
                : null;
            let struck =
              rawStruck && s.goldenCastActive && Math.random() < 0.35
                ? FISH_SPECIES.goldfish
                : rawStruck;
            // Guaranteed Santa Carpussy 100% catch on eligible users' first cast today!
            if (
              s.santaCarpussyCastActive &&
              s.lureDistanceM > 1.2 &&
              (s.santaCarpussyElapsedS >= 1.4 || s.lureDistanceM <= 4.5 || rawStruck)
            ) {
              struck = FISH_SPECIES.santa_carpussy;
            }
            // Guaranteed bite safety net on a Golden Cast so short 14m casts can never whiff!
            if (
              !struck &&
              s.goldenCastActive &&
              s.lureDistanceM > 1.3 &&
              (s.goldenCastElapsedS >= 2.8 || s.lureDistanceM <= 4.0)
            ) {
              if (Math.random() < 0.35) {
                struck = FISH_SPECIES.goldfish;
              } else {
                const lakeAllowed = getLakeConfig(activeLakeId).allowedSpecies;
                const adultPool = lakeAllowed.filter(
                  (id) => id !== 'small_perch' && id !== 'small_pike' && id !== 'goldfish'
                );
                const pool = adultPool.length > 0 ? adultPool : lakeAllowed;
                const matched = pool.filter((id) => {
                  const mm = FISH_SPECIES[id]?.preferredLureMm;
                  return mm && ld.lure.lengthMm >= mm[0] * 0.7 && ld.lure.lengthMm <= mm[1] * 1.4;
                });
                const pickFrom = matched.length > 0 ? matched : pool;
                const pickedId = pickFrom[Math.floor(Math.random() * pickFrom.length)] ?? pool[0] ?? lakeAllowed[0];
                struck = FISH_SPECIES[pickedId] ?? FISH_SPECIES.big_perch;
              }
            }
            if (struck) {
              const wasGoldenCast = s.goldenCastActive;
              if (s.santaCarpussyCastActive) {
                s.santaCarpussyCastActive = false;
                s.santaCarpussyElapsedS = 0;
              }
              if (wasGoldenCast && struck.id !== 'santa_carpussy') {
                const castSrc = s.goldenCastSource;
                s.goldenCastActive = false;
                s.goldenCastSource = null;
                s.goldenCastElapsedS = 0;
                if (castSrc === 'event') {
                  s.eventGoldenRingCatches = 0;
                } else {
                  const curProfRing = latestPropsRef.current.profile;
                  if (curProfRing) {
                    updateProfile({
                      ...curProfRing,
                      mythicGoldenRingCatches: 0,
                      updatedAt: Date.now(),
                    });
                  }
                }
              }
              s.phase = 'bite';
              s.biteSpecies = struck;
              const biteShoreDistM = getEffectiveShoreDistanceM(
                activeLakeId,
                lureWorldX,
                lureWorldZ,
                s.lureDistanceM
              );
              const isTrophySurgeLive =
                isEventBonusActive && evLive.current.bonusType === 'trophy_surge';
              const fishRpgForBite = isTrophySurgeLive
                ? { ...rpgCur, biggerFishPct: (rpgCur.biggerFishPct ?? 0) + 30 }
                : rpgCur;
              const echoBuoyForFish = inEchoBuoy ? s.echoBuoy : null;
              if (echoBuoyForFish) {
                s.echoCatchChain = echoBuoyForFish.chain;
                s.echoBuoy = null;
                s.echoCastActive = false;
              } else {
                s.echoCatchChain = 0;
              }
              const pendingFish = createHookedFish(
                struck,
                ld.lure.lengthMm,
                Math.max(4, s.lureDistanceM),
                Math.max(0.1, s.lureDepthM),
                fishRpgForBite,
                scSnap.maxDepthM ?? getLakeMaxDepthM(activeLakeId),
                wasGoldenCast,
                biteShoreDistM,
                inSonarHotspot || echoBuoyForFish || s.momentumStacks > 0
                  ? {
                      forceBigOrTrophy: inSonarHotspot,
                      echoMinLengthCm: echoBuoyForFish?.minLengthCm,
                      momentumStacks: rpgCur.mythicReelMomentum ? s.momentumStacks : 0,
                    }
                  : undefined
              );
              s.pendingBiteFish = pendingFish;
              const winS = struck.biteStyle === 'nibble' ? 2.1 : 1.75;
              s.biteTimer = winS;
              s.biteWindowMaxS = winS;
              const isSurfaceStrike =
                s.lureDepthM <= 0.45 ||
                (ld.lure.category === 'hardbait' && (ld.lure.targetRunDepthM ?? 1) <= 0.2);
              if (isSurfaceStrike) {
                s.splashPulse = Math.max(s.splashPulse, 1.0);
                playSurfaceStrikeSfx();
                const rStyle = Math.random();
                const strikeStyle: SurfaceStrikeStyle =
                  rStyle < 0.36 ? 'leap' : rStyle < 0.7 ? 'side_lunge' : 'splash';
                sceneRef.current?.triggerSurfaceBiteStrike({
                  x: lureWorldX,
                  z: lureWorldZ,
                  species: struck.baseSpecies,
                  lengthCm: pendingFish.lengthCm,
                  style: strikeStyle,
                });
              }
              const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(s.lureDistanceM);
              const bigTake = computeBigFishIntensity(
                pendingFish.species,
                pendingFish.lengthCm,
                pendingFish.weightKg
              );
              if (bigTake > 0) {
                s.rodPitchImpulse = Math.max(s.rodPitchImpulse, 0.35 + bigTake * 0.45);
                s.rodBendLoad = Math.max(s.rodBendLoad, 0.38 + bigTake * 0.28);
                triggerBigFishTakeHaptic(struck.biteStyle, bigTake, effSens);
              } else {
                triggerBiteHaptic(struck.biteStyle, effSens);
              }
            }
          }
        } else if (s.phase === 'bite') {
          s.biteTimer -= dt;
          // Distinct rod tip dip/twitch animation during bite!
          const freq = s.biteSpecies?.biteStyle === 'nibble' ? 24 : 14;
          s.tipBiteDip = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.001 * freq));
          s.rodBendLoad = Math.max(s.rodBendLoad, 0.22);
          lineSlack = 0.02;

          if (s.biteTimer <= 0) {
            // Missed the bite window
            s.phase = 'in_water';
            s.biteSpecies = null;
            s.pendingBiteFish = null;
            s.tipBiteDip = 0;
            s.biteCooldownS = 3.2 + Math.random() * 2.0;
            showToast(latestPropsRef.current.t('toast.missedBite'), 'info', 2100);
          }
        }
      } else if (s.phase === 'snagged') {
        lureVisible = true;
        lureWorldY = -s.lureDepthM;
        const pullingRod = s.rodLiftPower > 0.28 || now - s.lastSnagPullMs < 420;
        const reelingSnag = s.primaryHeld;
        const rpgSnag = latestPropsRef.current.rpgBonuses;
        const sev = s.snagSeverity ?? 'stubborn';
        const canBreakDeadlock = rpgSnag.braidUnbreakable || rpgSnag.snagFreePct >= 15;
        const maxProgress = sev === 'deadlock' && !canBreakDeadlock ? 0.22 : 1.0;
        const freeSpeedMult = 1 + rpgSnag.snagFreePct / 100;
        const overloadResistMult = Math.max(
          0.62,
          1 - rpgSnag.snagFreePct * 0.006 - (rpgSnag.shockAbsPct ?? 0) * 0.003
        );
        const braidFactor = Math.max(0.72, Math.min(1.28, 0.72 + ld.braid.breakKg * 0.035));

        if (sev === 'light') {
          if (reelingSnag && pullingRod) {
            s.snagOverloadS += dt * 0.95 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.16 * freeSpeedMult);
            s.tensionKg = Math.min(
              ph.effectiveFightBreakKg * 1.12,
              ph.effectiveFightBreakKg * (0.66 + (s.snagOverloadS / 1.15) * 0.42)
            );
            s.rodBendLoad = Math.min(1.1, 0.82 + Math.sin(now * 0.022) * 0.07);
          } else if (reelingSnag) {
            s.snagOverloadS += dt * 0.20 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.28 * freeSpeedMult);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.78, 1.2 + s.snagProgress * 1.9);
            s.rodBendLoad = 0.72 + Math.sin(now * 0.012) * 0.05;
          } else if (pullingRod) {
            s.snagOverloadS = Math.max(0, s.snagOverloadS - dt * 0.55);
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.22 * freeSpeedMult);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.68, 1.0 + s.rodLiftPower * 1.5);
            s.rodBendLoad = 0.68 + Math.sin(now * 0.01) * 0.04;
          } else {
            s.snagOverloadS = Math.max(0, s.snagOverloadS - dt * 1.05);
            s.tensionKg += (0.55 - s.tensionKg) * Math.min(1, dt * 5);
            s.rodBendLoad = 0.52 + Math.sin(now * 0.005) * 0.03;
          }
        } else if (sev === 'stubborn') {
          if (reelingSnag && pullingRod) {
            s.snagOverloadS += dt * 1.45 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.12 * freeSpeedMult);
            s.tensionKg = Math.min(
              ph.effectiveFightBreakKg * 1.2,
              ph.effectiveFightBreakKg * (0.76 + (s.snagOverloadS / 1.15) * 0.45)
            );
            s.rodBendLoad = Math.min(1.16, 0.90 + Math.sin(now * 0.026) * 0.08);
          } else if (reelingSnag) {
            s.snagOverloadS += dt * 0.58 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.16 * freeSpeedMult * braidFactor);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.88, 1.6 + s.snagProgress * 2.2);
            s.rodBendLoad = 0.82 + Math.sin(now * 0.014) * 0.05;
          } else if (pullingRod) {
            s.snagOverloadS += dt * 0.24 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.11 * freeSpeedMult * braidFactor);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.78, 1.2 + s.rodLiftPower * 1.8);
            s.rodBendLoad = 0.76 + Math.sin(now * 0.011) * 0.05;
          } else {
            s.snagOverloadS = Math.max(0, s.snagOverloadS - dt * 0.72);
            s.snagProgress = Math.max(0, s.snagProgress - dt * 0.055);
            s.tensionKg += (0.65 - s.tensionKg) * Math.min(1, dt * 5);
            s.rodBendLoad = 0.58 + Math.sin(now * 0.005) * 0.03;
          }
        } else if (canBreakDeadlock) {
          if (reelingSnag && pullingRod) {
            s.snagOverloadS += dt * 1.45 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.11 * freeSpeedMult);
            s.tensionKg = Math.min(
              ph.effectiveFightBreakKg * 1.2,
              ph.effectiveFightBreakKg * (0.78 + (s.snagOverloadS / 1.15) * 0.45)
            );
            s.rodBendLoad = Math.min(1.18, 0.92 + Math.sin(now * 0.026) * 0.08);
          } else if (reelingSnag) {
            s.snagOverloadS += dt * 0.64 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.14 * freeSpeedMult * braidFactor);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.9, 1.7 + s.snagProgress * 2.3);
            s.rodBendLoad = 0.84 + Math.sin(now * 0.015) * 0.06;
          } else if (pullingRod) {
            s.snagOverloadS += dt * 0.30 * overloadResistMult;
            s.snagProgress = Math.min(maxProgress, s.snagProgress + dt * 0.10 * freeSpeedMult * braidFactor);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.8, 1.3 + s.rodLiftPower * 1.9);
            s.rodBendLoad = 0.78 + Math.sin(now * 0.011) * 0.05;
          } else {
            s.snagOverloadS = Math.max(0, s.snagOverloadS - dt * 0.68);
            s.snagProgress = Math.max(0, s.snagProgress - dt * 0.06);
            s.tensionKg += (0.7 - s.tensionKg) * Math.min(1, dt * 5);
            s.rodBendLoad = 0.60 + Math.sin(now * 0.005) * 0.03;
          }
        } else {
          // Dead Snag without Un-Snag (15%+) or Unbreakable — jammed hard, high snap risk!
          if (reelingSnag && pullingRod) {
            s.snagOverloadS += dt * 1.65;
            s.snagProgress = Math.min(0.22, s.snagProgress + dt * 0.06);
            s.tensionKg = Math.min(
              ph.effectiveFightBreakKg * 1.24,
              ph.effectiveFightBreakKg * (0.84 + (s.snagOverloadS / 1.15) * 0.42)
            );
            s.rodBendLoad = Math.min(1.2, 0.95 + Math.sin(now * 0.03) * 0.09);
          } else if (reelingSnag) {
            s.snagOverloadS += dt * 0.82;
            s.snagProgress = Math.min(0.22, s.snagProgress + dt * 0.08);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.98, 2.0 + s.snagProgress * 3.0);
            s.rodBendLoad = 0.88 + Math.sin(now * 0.018) * 0.07;
          } else if (pullingRod) {
            s.snagOverloadS += dt * 0.52;
            s.snagProgress = Math.min(0.22, s.snagProgress + dt * 0.06);
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.9, 1.5 + s.rodLiftPower * 2.1);
            s.rodBendLoad = 0.82 + Math.sin(now * 0.014) * 0.06;
          } else {
            s.snagOverloadS = Math.max(0, s.snagOverloadS - dt * 0.55);
            s.snagProgress = Math.max(0, s.snagProgress - dt * 0.08);
            s.tensionKg += (0.75 - s.tensionKg) * Math.min(1, dt * 5);
            s.rodBendLoad = 0.62 + Math.sin(now * 0.005) * 0.03;
          }
        }
        lineSlack = reelingSnag || pullingRod ? 0 : 0.18;

        if (s.snagOverloadS >= 1.15) {
          if (rpgSnag.braidUnbreakable) {
            // Unbreakable line resists snag overload — cools overload and nudges progress!
            s.snagOverloadS = 0.55;
            s.snagProgress = Math.min(1, s.snagProgress + (sev === 'deadlock' ? 0.24 : 0.18));
            showToast(
              sev === 'deadlock'
                ? latestPropsRef.current.t('toast.unbreakableDeadSnag')
                : latestPropsRef.current.t('toast.unbreakableSnag'),
              'success',
              2200
            );
          } else {
            triggerSnapHaptic();
            const lostMeters = Math.max(4, s.lureDistanceM);
            resetToIdle();
            const curProf = latestPropsRef.current.profile;
            const salvaged = rpgSnag.luckySalvagePct > 0 && Math.random() < rpgSnag.luckySalvagePct / 100;
            if (curProf) {
              const braidLoss = consumeBraidLength(
                curProf,
                latestPropsRef.current.activeBraidInstance?.instanceId,
                ld.braid.id,
                lostMeters
              );
              let nextProf = braidLoss.profile;
              const lineNote =
                braidLoss.lostM > 0
                  ? ` (-${braidLoss.lostM}m line, ${Math.round(braidLoss.remainingM)}m left)`
                  : '';
              if (braidLoss.isLowLine && latestPropsRef.current.activeBraidInstance) {
                const inst = {
                  ...latestPropsRef.current.activeBraidInstance,
                  remainingLengthM: braidLoss.remainingM,
                };
                setLowLinePrompt({
                  braidName: `${ld.braid.brand} ${ld.braid.label}`,
                  remainingM: Math.round(braidLoss.remainingM),
                  maxM: braidLoss.maxM,
                  instanceId: inst.instanceId,
                  refillCostFc: getBraidRefillCostFc(inst),
                });
              }
              if (salvaged) {
                const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snag', {
        leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
        rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
      });
                nextProf = termLoss.profile;
                updateProfile(nextProf);
                const extraNote =
                  termLoss.summaryParts.length > 0
                    ? latestPropsRef.current.t('toast.lostItemsSuffix', {
                        items: termLoss.summaryParts.join(', '),
                      })
                    : '';
                showToast(
                  latestPropsRef.current.t('toast.snagSnappedSalvage', {
                    line: lineNote,
                    lure: ld.lure.name,
                    extra: extraNote,
                  }),
                  'success',
                  4200
                );
              } else {
                const lost = consumeOneLureUnit(
                  nextProf,
                  ld.lure.id,
                  ld.lureColorId,
                  latestPropsRef.current.activeLureStackKey,
                  false,
                  rpgSnag.lureCannotLose
                );
                nextProf = lost.protected ? nextProf : lost.profile;
                const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snag', {
        leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
        rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
      });
                nextProf = termLoss.profile;
                updateProfile(nextProf);
                const extraNote = termLoss.summaryParts.length > 0 ? ` + ${termLoss.summaryParts.join(' + ')}` : '';
                if (lost.protected) {
                  showToast(
                    latestPropsRef.current.t('toast.snagSnappedIndestructible', {
                      line: lineNote,
                      extra: extraNote,
                      lure: ld.lure.name,
                    }),
                    'warn',
                    4400
                  );
                  return;
                }
                showToast(
                  latestPropsRef.current.t('toast.snagSnappedLost', {
                    lure: ld.lure.name,
                    left: lost.remainingQty,
                    extra: extraNote,
                    line: lineNote,
                  }),
                  'danger',
                  4800
                );
                if (lost.remainingQty === 0) {
                  setOutOfLurePrompt({
                    lureName: ld.lure.name,
                    hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
                  });
                }
              }
            } else {
              showToast(
                latestPropsRef.current.t('toast.snagSnappedSimple', { lure: ld.lure.name }),
                'danger',
                3800
              );
            }
            return;
          }
        }

        if (s.snagProgress >= 1.0) {
          const clearedReason = s.snagReason;
          const clearedSeverity = s.snagSeverity;
          s.snagProgress = 0;
          s.snagOverloadS = 0;
          s.snagGraceS = 2.2;
          s.snagReason = null;
          s.snagSeverity = null;
          s.rodBendLoad = 0.15;
          s.biteCooldownS = 2.5;
          // Anti-farm cooldown: reed snags NEVER drop keys and rarely drop a lost lure;
          // catching bigger fish is the primary way to earn Lootbox Keys & upgraded lures!
          const snagLootOffCooldown = now - s.lastSnagLootMs >= 90_000;
          const isReedSnag = clearedReason === 'reeds';
          const sevLootMult =
            clearedSeverity === 'deadlock' ? 1.5 : clearedSeverity === 'light' ? 0.8 : 1.0;
          const lureFindRate = (isReedSnag ? 0.008 : 0.015) * sevLootMult;
          const keyFindRate = (isReedSnag ? 0 : 0.01) * sevLootMult;
          const foundBonusLure =
            snagLootOffCooldown &&
            Math.random() < lureFindRate * (1 + rpgSnag.treasureMagnetPct / 100);
          const foundKey =
            snagLootOffCooldown &&
            keyFindRate > 0 &&
            Math.random() < keyFindRate * (1 + rpgSnag.keyFinderPct / 100);
          if (foundBonusLure || foundKey) {
            s.lastSnagLootMs = now;
          }
          triggerJigFlickHaptic(0.95, ph.tackleSensitivity);
          const wornMsgs: string[] = [];
          if (latestPropsRef.current.profile) {
            let nextSnagProf = latestPropsRef.current.profile;
            if (foundKey) {
              nextSnagProf = addLootboxKeys(nextSnagProf, 1);
            }
            if (ld.leader.id !== 'none') {
              const ldWear = damageLeaderDurability(
                nextSnagProf,
                ld.leader.id,
                6,
                latestPropsRef.current.activeLeaderInstance?.instanceId
              );
              nextSnagProf = ldWear.profile;
              if (ldWear.wornOut) {
                wornMsgs.push(
                  latestPropsRef.current.t('toast.woreOutItem', {
                    item: ld.leader.name,
                    left: ldWear.remainingQty,
                  })
                );
              }
            }
            if (ld.lure.supportsRig && ld.rig.id !== 'direct') {
              const rgWear = damageRigDurability(
                nextSnagProf,
                ld.rig.id,
                8,
                latestPropsRef.current.activeRigInstance?.instanceId
              );
              nextSnagProf = rgWear.profile;
              if (rgWear.wornOut) {
                wornMsgs.push(
                  latestPropsRef.current.t('toast.woreOutItem', {
                    item: ld.rig.name,
                    left: rgWear.remainingQty,
                  })
                );
              }
            }
            updateProfile(nextSnagProf);
            const stillHasSoftRig =
              !ld.lure.supportsRig ||
              (nextSnagProf.rigInstances ?? []).some(
                (i) => i.qty > 0 && RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
              );
            if (!stillHasSoftRig) {
              resetToIdle();
              showToast(
                latestPropsRef.current.t('toast.outOfSoftbaitRigs', {
                  prefix: wornMsgs.length > 0 ? `${wornMsgs.join(' · ')} — ` : '',
                }),
                'warn',
                4200
              );
              return;
            }
          }
          if (wornMsgs.length > 0) {
            showToast(wornMsgs.join(' · '), 'warn', 3400);
          }
          if (foundBonusLure) {
            const found = rollRandomFoundLure(rpgSnag.treasureMagnetPct);
            s.phase = 'fight';
            s.hookedFish = null;
            s.biteSpecies = null;
            s.pendingBiteFish = null;
            s.tipBiteDip = 0;
            s.hookedFoundLure = {
              lure: found.lure,
              colorId: found.colorId,
              colorName: found.colorName,
              rarity: found.rarity,
              stats: found.stats,
              distanceM: Math.max(4.0, s.lureDistanceM),
              depthM: Math.min(Math.max(0.25, s.bottomDepthM - 0.12), Math.max(0.25, s.lureDepthM)),
              lateralAngleRad: 0,
              dragForceKg: 0.2 + Math.min(0.42, found.lure.weightG * 0.014),
              swayPhase: 0,
              elapsedS: 0,
            };
            showToast(
              latestPropsRef.current.t('toast.snagPoppedHanging'),
              'warn',
              3200
            );
            playSnagFreeSfx();
          } else {
            s.phase = 'in_water';
            playSnagFreeSfx();
            showToast(
              foundKey
                ? latestPropsRef.current.t('toast.snagPoppedKey')
                : latestPropsRef.current.t('toast.snagPoppedSaved'),
              'success',
              2800
            );
          }
        }
      } else if (s.phase === 'fight' && s.hookedFoundLure) {
        lureVisible = true;
        lineSlack = 0;
        const obj = s.hookedFoundLure;
        obj.elapsedS += dt;
        obj.swayPhase += dt * 3.1;

        // Gentle water-current sway as you reel in the snagged lost lure
        const targetLat = Math.sin(obj.swayPhase * 0.55) * 0.09;
        obj.lateralAngleRad += (targetLat - obj.lateralAngleRad) * Math.min(1, dt * 2.5);

        const resistanceKg = obj.dragForceKg * (0.85 + 0.28 * Math.sin(obj.swayPhase));
        const dragKg = (dragPct / 100) * ph.effectiveMaxDragKg;
        const reeling = s.primaryHeld;
        const reelBoost = reeling ? Math.max(0, Math.min(1, s.fightReelBoost)) : 0;
        const isPullingRod = s.rodLiftPower > 0.28;
        s.isPumpingRod = isPullingRod && !reeling;
        s.isPumpAndReelDanger = false;

        const foundCapKg = latestPropsRef.current.rpgBonuses.braidUnbreakable
          ? Math.max(ph.effectiveFightBreakKg, ph.effectiveMaxDragKg)
          : ph.effectiveFightBreakKg;
        const targetTension =
          reeling || isPullingRod
            ? Math.min(
                Math.min(
                  foundCapKg * 1.08,
                  dragKg * (0.85 + reelBoost * 0.45)
                ),
                resistanceKg *
                  (reeling && isPullingRod ? 1.35 : reeling ? 1.15 : 1.05) *
                  (1 + reelBoost * 0.48)
              )
            : Math.max(0.06, resistanceKg * 0.45);
        s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * (7.0 + reelBoost * 3.0));

        if (reeling) {
          const gain =
            (ph.effectiveRetrieveCmPerTurn / 100) *
            1.45 *
            (1 + reelBoost * 1.15) *
            Math.max(0.55, 1 - resistanceKg / Math.max(0.8, dragKg * 2.5));
          obj.distanceM = Math.max(0, obj.distanceM - gain * dt);
        }
        if (isPullingRod) {
          obj.distanceM = Math.max(0, obj.distanceM - s.rodLiftPower * 0.85 * dt);
        }

        if ((reeling || isPullingRod) && now - s.lastPullHapticMs > 140) {
          s.lastPullHapticMs = now;
          const effSens = ph.tackleSensitivity * computeDistanceHapticFactor(obj.distanceM);
          triggerFishPullDragHaptic(0.18, effSens);
        }

        // Depth lifts cleanly toward surface as it nears the bank
        if (obj.distanceM < 5.0) {
          const surfaceTarget = Math.max(0.14, obj.distanceM * 0.14);
          obj.depthM += (surfaceTarget - obj.depthM) * Math.min(1, dt * 3.0);
        } else {
          const nextD = obj.depthM + (reeling || isPullingRod ? -0.35 : 0.28) * dt;
          obj.depthM = Math.max(0.2, Math.min(Math.max(0.25, s.bottomDepthM - 0.15), nextD));
        }

        s.lureDistanceM = obj.distanceM;
        s.lureDepthM = obj.depthM;
        lureWorldY = -obj.depthM;

        const baseBend = computeRodBendLoad(s.tensionKg, ld.rod.maxTestG, ld.rod.stiffness);
        s.rodBendLoad += (Math.max(0.05, baseBend) - s.rodBendLoad) * Math.min(1, dt * 9.0);
        s.rodShakeAmplitude = 0;
        const targetRodLat = obj.lateralAngleRad * (0.45 + 0.65 * Math.min(1.0, baseBend));
        s.rodLateralLoad += (targetRodLat - s.rodLateralLoad) * Math.min(1, dt * 7.0);
        s.tipBiteDip = 0;

        if (
          !latestPropsRef.current.rpgBonuses.braidUnbreakable &&
          s.tensionKg > ph.effectiveFightBreakKg * 1.03
        ) {
          triggerSnapHaptic();
          resetToIdle();
          const curProf = latestPropsRef.current.profile;
          let extraNote = '';
          if (curProf) {
            const lineDist = Math.hypot(obj.distanceM, obj.depthM);
            const braidLoss = consumeBraidLength(
              curProf,
              latestPropsRef.current.activeBraidInstance?.instanceId,
              ld.braid.id,
              Math.min(latestPropsRef.current.remainingLineM, Math.max(4, lineDist))
            );
            let nextProf = braidLoss.profile;
            const rpgObj = latestPropsRef.current.rpgBonuses;
            if (!rpgObj.lureCannotLose) {
              const lostLure = consumeOneLureUnit(
                nextProf,
                ld.lure.id,
                ld.lureColorId,
                latestPropsRef.current.activeLureStackKey,
                false,
                rpgObj.lureCannotLose
              );
              nextProf = lostLure.profile;
              if (lostLure.remainingQty === 0) {
                setOutOfLurePrompt({
                  lureName: ld.lure.name,
                  hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
                });
              }
            }
            const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snap', {
              leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
              rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
            });
            updateProfile(termLoss.profile);
            const parts = [
              ...(rpgObj.lureCannotLose ? [] : [ld.lure.name]),
              ...termLoss.summaryParts,
            ];
            if (parts.length > 0) {
              extraNote = latestPropsRef.current.t('toast.lostItemsSuffix', {
                items: parts.join(', '),
              });
            }
          }
          if (latestPropsRef.current.rpgBonuses.mythicReelMomentum) s.momentumStacks = 0;
          showToast(
            latestPropsRef.current.t('toast.snagLineSnappedObject', { extra: extraNote }),
            'danger',
            4200
          );
          return;
        }

        // Landed the lost lure! Softbaits always grant exactly 1x piece (never a 10-pack).
        if (obj.distanceM <= 1.25) {
          const curProf = latestPropsRef.current.profile;
          if (curProf) {
            const added = addSpecialLureStack(
              curProf,
              obj.lure.id,
              obj.colorId,
              1,
              obj.rarity,
              obj.stats
            );
            updateProfile(added.profile);
          }
          triggerCatchHaptic();
          const isSoft = obj.lure.category === 'softbait';
          playCatchFanfareSfx(
            obj.rarity === 'unique' ? 'trophy' : obj.rarity === 'rare' ? 'big' : 'small'
          );
          resetToIdle();
          s.biteCooldownS = 4.0;
          const rarityTag =
            obj.rarity !== 'basic'
              ? `[${translateRarity(obj.rarity, latestPropsRef.current.lang).toUpperCase()}] `
              : '';
          const statTxt =
            obj.stats.length > 0
              ? ` (${obj.stats.map((x) => formatLureStatLabel(x)).join(' · ')})`
              : '';
          showToast(
            latestPropsRef.current.t(isSoft ? 'toast.luckyFindSoft' : 'toast.luckyFindHard', {
              rarity: rarityTag,
              brand: obj.lure.brand,
              lure: obj.lure.name,
              color: obj.colorName,
              stats: statTxt,
            }),
            'success',
            5600
          );
        }
      } else if (s.phase === 'fight' && s.hookedFish) {
        lureVisible = true;
        const fish = s.hookedFish;
        const fightRayLimitM = Math.max(
          250,
          Math.ceil(latestPropsRef.current.remainingLineM) + 25
        );
        const maxFightRay = Math.max(
          fish.distanceM,
          getMaxWaterDistanceAlongRay(sp, lureYaw, activeLakeId, sceneRef.current, fightRayLimitM)
        );
        const peelFishOut = (peelRateMs: number) => {
          const prevDist = fish.distanceM;
          const candDist = Math.min(maxFightRay, prevDist + peelRateMs * dt);
          const peelX = sp.x + lfx * candDist;
          const peelZ = sp.z + lfz * candDist;
          if (
            candDist > prevDist + 0.0005 &&
            sceneRef.current?.isPointInWaterBorder(peelX, peelZ, 0.55) !== false
          ) {
            fish.distanceM = candDist;
          } else {
            // Blocked by bank/water border ahead: steer fish laterally into open water instead of adding phantom line!
            const sideDir = fish.lateralAngleRad >= 0 ? -1 : 1;
            fish.targetLateralAngleRad = Math.max(
              -0.58,
              Math.min(0.58, fish.lateralAngleRad + sideDir * 0.35)
            );
          }
          s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
        };
        const applyLineLoss = (
          metersOut: number
        ): { lostMeters: number; lossSummary: string } => {
          const curProf = latestPropsRef.current.profile;
          const curRem = latestPropsRef.current.remainingLineM;
          const clampedLoss = Math.min(curRem, Math.max(4, metersOut));
          let actualLostMeters = clampedLoss;
          let lossSummary = '';
          if (curProf) {
            const braidLoss = consumeBraidLength(
              curProf,
              latestPropsRef.current.activeBraidInstance?.instanceId,
              ld.braid.id,
              clampedLoss
            );
            actualLostMeters = braidLoss.lostM;
            let nextProf = braidLoss.profile;
            const rpgSnap = latestPropsRef.current.rpgBonuses;
            if (!rpgSnap.lureCannotLose) {
              const lostLure = consumeOneLureUnit(
                nextProf,
                ld.lure.id,
                ld.lureColorId,
                latestPropsRef.current.activeLureStackKey,
                false,
                rpgSnap.lureCannotLose
              );
              nextProf = lostLure.profile;
              if (lostLure.remainingQty === 0) {
                setOutOfLurePrompt({
                  lureName: ld.lure.name,
                  hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
                });
              }
            }
            const termLoss = applyTerminalTackleLoss(nextProf, ld, 'snap', {
              leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
              rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
            });
            const parts = [
              ...(rpgSnap.lureCannotLose ? [] : [ld.lure.name]),
              ...termLoss.summaryParts,
            ];
            if (parts.length > 0) {
              lossSummary = ` · Lost: ${parts.join(', ')}`;
            }
            updateProfile(termLoss.profile);
            if (
              (braidLoss.isLowLine || braidLoss.remainingM <= 0) &&
              latestPropsRef.current.activeBraidInstance
            ) {
              const inst = {
                ...latestPropsRef.current.activeBraidInstance,
                remainingLengthM: braidLoss.remainingM,
              };
              setLowLinePrompt({
                braidName: `${ld.braid.brand} ${ld.braid.label}`,
                remainingM: Math.round(braidLoss.remainingM),
                maxM: braidLoss.maxM,
                instanceId: inst.instanceId,
                refillCostFc: getBraidRefillCostFc(inst),
              });
            }
          }
          return { lostMeters: actualLostMeters, lossSummary };
        };
        // One-time predator ambush check while actively reeling in a smaller hooked fish
        const ambushMaxCm = latestPropsRef.current.rpgBonuses.mythicRodPredatorCall
          ? 65
          : latestPropsRef.current.rpgBonuses.setAmbushMaster
          ? 55
          : 45;
        if (
          !fish.ambushChecked &&
          !fish.ambushPrey &&
          fish.lengthCm <= ambushMaxCm &&
          s.primaryHeld &&
          fish.fightElapsedS >= 1.1 &&
          fish.distanceM >= 4.5
        ) {
          const ambushed = rollPredatorAmbush(
            fish,
            activeLakeId,
            scSnap,
            scSnap.maxDepthM ?? getLakeMaxDepthM(activeLakeId),
            latestPropsRef.current.rpgBonuses
          );
          fish.ambushChecked = true;
          if (ambushed) {
            ambushed.distanceM = Math.min(maxFightRay, ambushed.distanceM);
            s.hookedFish = ambushed;
            s.fishFacingMode = 'away';
            s.fishFacingCooldownS = 0.25;
            s.fishHeadingYaw = lureYaw + Math.PI;
            s.effectiveLineOutM = Math.hypot(ambushed.distanceM, ambushed.depthM);
            s.rodPitchImpulse = 1.0;
            s.splashPulse = 1.0;
            s.tensionKg = Math.min(ph.effectiveFightBreakKg * 0.82, ambushed.pullForceKg * 0.7);
            const ambushBig = Math.max(
              0.65,
              computeBigFishIntensity(ambushed.species, ambushed.lengthCm, ambushed.weightKg)
            );
            s.nextHeadShakeTimer = Math.max(s.nextHeadShakeTimer, 1.1);
            triggerBigFishInitialPushHaptic(ambushed.species.baseSpecies, ambushed.weightKg, ambushBig, 1.0);
            showToast(
              latestPropsRef.current.t('toast.predatorAmbush'),
              'danger',
              4800
            );
            return;
          }
        }

        const spId = fish.species.baseSpecies;
        const isBigCarp = spId === 'common_carp' || spId === 'grass_carp';
        const isCrucian = spId === 'crucian_carp';
        const isChub = spId === 'european_chub';
        const isZander = spId === 'zander';
        const isCatfish = spId === 'wels_catfish';
        const isRoach = spId === 'common_roach';
        const isGoldfish = spId === 'goldfish';
        const isAmbushFight = Boolean(fish.ambushPrey);
        const rpgFight = latestPropsRef.current.rpgBonuses;
        const fightFactors = computeLineFishFightFactors(
          fish.lengthCm,
          fish.weightKg,
          ld.braid.pe,
          ld.leader.breakKg,
          { braidUnbreakable: rpgFight.braidUnbreakable, reelMaxDragKg: ph.effectiveMaxDragKg }
        );
        // Big slow herbivores (carp, grass carp, crucian) and bottom-hugging trophy zander tire slower than agile sprinters
        const isSmallPike = fish.species.id === 'small_pike';
        const isActivePredator =
          (spId === 'pike' && !isSmallPike) || spId === 'perch' || isChub;
        const staminaDrainMult =
          (spId === 'grass_carp'
            ? 1.22
            : spId === 'common_carp'
            ? 0.8
            : isCatfish
            ? 0.45
            : isCrucian
            ? 0.56
            : isRoach
            ? 0.65
            : isZander
            ? 0.92
            : isSmallPike
            ? 1.38
            : isActivePredator
            ? 1.18
            : 1.0) *
          (isAmbushFight ? 0.72 : 1.0) *
          (rpgFight.mythicReelChronoWinch ? 2.0 : 1.0) *
          fightFactors.staminaDrainScale;
        fish.fightElapsedS += dt;
        fish.headShakePhase += dt * (spId === 'perch' ? 28 : isRoach ? 24 : isChub ? 20 : isCrucian ? 14 : isZander ? 13 : isCatfish ? 8 : 10);

        // Species-specific realistic swimming & fight behaviour with fatigue cycles:
        // - Perch: rapid erratic darting + frequent sharp head shakes
        // - Pike: long heavy dragging sweeps across the lake, rare head shakes
        // - Common/Grass Carp: relentless bulldozing runs, huge stamina resistance
        // - Crucian Carp: stubborn mid-weight surges with steady pulls
        // - European Chub: brisk darting runs & snappy head shakes
        fish.burstTimer -= dt;
        if (fish.burstTimer <= 0) {
          if (fish.energyState === 'burst') {
            // After a burst, chance to enter a fatigue rest window grows as stamina drops
            const sizeFreshPenalty =
              fish.lengthCm >= 65 && fish.stamina > 0.35
                ? Math.min(0.24, (fish.lengthCm - 60) * 0.006)
                : 0;
            const fatigueChance = Math.max(
              isGoldfish ? 0.10 : 0.18,
              0.48 + (1 - fish.stamina) * 0.42 - sizeFreshPenalty - (isGoldfish ? 0.16 : 0)
            );
            if (Math.random() < fatigueChance) {
              fish.energyState = 'fatigued';
              fish.isBursting = false;
              fish.isFatigued = true;
              fish.burstTimer =
                (2.0 + (1 - fish.stamina) * 2.3 + Math.random() * 1.1) *
                fightFactors.fatigueWindowMult *
                (fish.lengthCm < 40 ? 0.68 : 1.0) *
                (isGoldfish ? 0.65 : 1.0);
            } else {
              fish.energyState = 'steady';
              fish.isBursting = false;
              fish.isFatigued = false;
              fish.burstTimer = (0.8 + Math.random() * 0.9) / Math.max(0.55, fightFactors.burstFreqMult);
            }
          } else if (fish.energyState === 'fatigued') {
            // Small fish dart/burst more frequently; big/trophy fish settle into heavy tank pulls more often
            const rallyBurst =
              Math.random() <
              Math.max(0.18, Math.min(0.86, (0.35 + fish.stamina * 0.42) * fightFactors.burstFreqMult));
            fish.energyState = rallyBurst ? 'burst' : 'steady';
            fish.isBursting = rallyBurst;
            fish.isFatigued = false;
            const staminaScale = 0.45 + 0.55 * fish.stamina;
            const rallyDurMult = rallyBurst ? fightFactors.burstDurationMult : 1.0;
            if (spId === 'perch' || isRoach) {
              fish.burstTimer = (0.55 + Math.random() * 0.65) * staminaScale * rallyDurMult;
            } else if (isCatfish) {
              fish.burstTimer = (2.4 + Math.random() * 1.9) * staminaScale * rallyDurMult;
            } else if (isGoldfish) {
              fish.burstTimer = (1.8 + Math.random() * 1.4) * staminaScale * rallyDurMult;
            } else if (isBigCarp) {
              fish.burstTimer = (2.0 + Math.random() * 1.6) * staminaScale * rallyDurMult;
            } else if (isCrucian) {
              fish.burstTimer = (1.1 + Math.random() * 1.0) * staminaScale * rallyDurMult;
            } else if (isChub) {
              fish.burstTimer = (0.9 + Math.random() * 0.9) * staminaScale * rallyDurMult;
            } else if (spId === 'pike' || isZander) {
              fish.burstTimer = (1.5 + Math.random() * 1.3) * staminaScale * rallyDurMult;
            } else {
              fish.burstTimer = (1.0 + Math.random() * 1.0) * staminaScale * rallyDurMult;
            }
          } else {
            // From steady -> either fatigue or burst (smaller fish burst much more often than trophy tanks)
            const toFatigue =
              Math.random() <
              Math.max(
                0.12,
                Math.min(
                  0.72,
                  (0.35 + (1 - fish.stamina) * 0.45) / Math.max(0.6, fightFactors.burstFreqMult) -
                    (isGoldfish ? 0.14 : 0)
                )
              );
            if (toFatigue) {
              fish.energyState = 'fatigued';
              fish.isBursting = false;
              fish.isFatigued = true;
              fish.burstTimer =
                (1.8 + (1 - fish.stamina) * 2.0 + Math.random() * 0.9) *
                fightFactors.fatigueWindowMult *
                (fish.lengthCm < 40 ? 0.68 : 1.0) *
                (isGoldfish ? 0.65 : 1.0);
            } else {
              fish.energyState = 'burst';
              fish.isBursting = true;
              fish.isFatigued = false;
              const staminaScale = 0.5 + 0.5 * fish.stamina;
              fish.burstTimer =
                (isCatfish
                  ? 2.4 + Math.random() * 1.9
                  : isBigCarp
                  ? 2.0 + Math.random() * 1.6
                  : spId === 'pike' || isZander
                  ? 1.6 + Math.random() * 1.3
                  : isCrucian
                  ? 1.1 + Math.random() * 1.0
                  : isChub
                  ? 0.9 + Math.random() * 0.9
                  : 0.8 + Math.random() * 0.9) *
                staminaScale *
                fightFactors.burstDurationMult;
            }
          }

          const swingScale = fish.isFatigued ? 0.35 : 1.0;
          const swing =
            (Math.random() > 0.5 ? 1 : -1) *
            (isBigCarp || (spId === 'pike' && !isSmallPike)
              ? 0.25 + Math.random() * 0.35
              : 0.16 + Math.random() * 0.32) *
            swingScale;
          fish.targetLateralAngleRad = Math.max(-0.58, Math.min(0.58, swing));

          const minD = Math.min(0.4, s.bottomDepthM * 0.3);
          const maxD = Math.max(0.5, s.bottomDepthM - 0.25);
          if (fish.isFatigued) {
            // Fatigued fish rises slightly and yields toward the angler
            fish.targetDepthM = Math.min(maxD, Math.max(minD, fish.depthM * 0.72));
          } else {
            fish.targetDepthM = fish.isBursting
              ? Math.min(maxD, Math.max(minD, s.bottomDepthM * (0.45 + Math.random() * 0.4)))
              : Math.min(maxD, Math.max(minD, fish.depthM * 0.78));
          }
        }

        // Smooth lateral velocity integration (NO teleporting!)
        const angleErr = fish.targetLateralAngleRad - fish.lateralAngleRad;
        const speciesAgility =
          spId === 'perch'
            ? 1.35
            : isChub
            ? 1.2
            : isCrucian
            ? 0.92
            : isBigCarp
            ? 0.85
            : 0.78;
        const stateSpeed = fish.isFatigued ? 0.12 : fish.isBursting ? 0.52 : 0.24;
        const maxAngularSpeed = stateSpeed * speciesAgility * (0.35 + 0.65 * fish.stamina);
        const desiredVel = Math.max(-maxAngularSpeed, Math.min(maxAngularSpeed, angleErr * 1.75));
        fish.lateralVelRad += (desiredVel - fish.lateralVelRad) * Math.min(1, dt * 3.8);
        const nextLat = Math.max(-0.62, Math.min(0.62, fish.lateralAngleRad + fish.lateralVelRad * dt));
        const candYaw = totalYaw + nextLat;
        const candFishX = sp.x + -Math.sin(candYaw) * fish.distanceM;
        const candFishZ = sp.z + -Math.cos(candYaw) * fish.distanceM;
        if (
          fish.distanceM > 2.0 &&
          sceneRef.current?.isPointInWaterBorder(candFishX, candFishZ, 0.55) === false
        ) {
          fish.lateralVelRad *= -0.35;
          fish.targetLateralAngleRad = -Math.sign(nextLat || 1) * 0.15;
        } else {
          fish.lateralAngleRad = nextLat;
        }

        const staminaMult = 0.28 + 0.72 * fish.stamina;
        const speciesBurstMult = isCatfish
          ? 1.44
          : isBigCarp
          ? 1.32
          : isZander
          ? 1.36
          : isCrucian
          ? 1.38
          : isChub
          ? 1.36
          : isRoach
          ? 1.18
          : spId === 'pike'
          ? 1.4
          : 1.32;
        const speciesSteadyMult = isCatfish
          ? 0.82
          : isBigCarp
          ? 0.76
          : isZander
          ? 0.72
          : isCrucian
          ? 0.72
          : isChub
          ? 0.65
          : isRoach
          ? 0.58
          : spId === 'pike'
          ? 0.74
          : 0.62;
        const burstMult = fish.isFatigued
          ? 0.24
          : fish.isBursting
          ? speciesBurstMult
          : speciesSteadyMult * fightFactors.steadyTankMult;
        const baseFishPowerKg = Math.max(
          fightFactors.effectiveFightMassKg * fish.species.fightPower * fightFactors.sizePowerMult,
          fightFactors.minSizeBasePullKg * (0.72 + fish.species.fightPower * 0.22)
        );
        const targetPull =
          baseFishPowerKg * staminaMult * burstMult * (isAmbushFight ? 1.12 : 1.0);
        fish.pullForceKg += (targetPull - fish.pullForceKg) * Math.min(1, dt * 4.5);

        const dragKg = (dragPct / 100) * ph.effectiveMaxDragKg;
        const prevFightDistM = fish.distanceM;
        const reeling = s.primaryHeld;
        const reelBoost = reeling ? Math.max(0, Math.min(1, s.fightReelBoost)) : 0;
        const isPullingRod = s.rodLiftPower > 0.28;
        const isPumpAndReel = reeling && isPullingRod;
        s.isPumpingRod = isPullingRod && !reeling;
        s.isPumpAndReelDanger = isPumpAndReel;

        const fatigueMult = (1 + rpgFight.fatiguePct / 100) * (isGoldfish ? 0.62 : 1.0);
        const tensionCapBaseKg = rpgFight.braidUnbreakable
          ? Math.max(ph.effectiveFightBreakKg, ph.effectiveMaxDragKg, dragKg * 1.15)
          : ph.effectiveFightBreakKg;

        // Pressure-dependent stamina drain (low drag/tension barely tires a big fish)
        const appliedPressureRatio = Math.max(
          0.24,
          Math.min(1.4, s.tensionKg / Math.max(0.08, baseFishPowerKg * 0.55))
        );

        // Line fatigue (thin-line abrasion/fray) lowers effective breaking strength under sustained redline
        const rawTensionFrac = s.tensionKg / Math.max(0.1, ph.effectiveFightBreakKg);
        if (!rpgFight.braidUnbreakable && rawTensionFrac > 0.74 && fightFactors.underGunned > 0.2) {
          s.lineFatigue = Math.min(
            1,
            s.lineFatigue +
              dt *
                (rawTensionFrac - 0.72) *
                (0.12 + Math.min(0.35, fightFactors.underGunned * 0.14))
          );
        }
        const effectiveLimitKg = ph.effectiveFightBreakKg * (1 - s.lineFatigue * 0.18);

        // Fluorocarbon stretch + soft rod blank cushion shock spikes during fights
        const shockDamp = 1 / (0.82 + 0.18 * ph.shockCushionMultiplier);
        const headShakeSpike =
          s.headShakeActiveTimer > 0
            ? 1.0 + Math.min(0.22, 0.06 + fightFactors.underGunned * 0.07)
            : 1.0;
        let isPullingHard = false;

        if (isPumpAndReel) {
          // DANGER: Pulling up the rod WHILE reeling spikes line tension — eased through rod taper first!
          const spikeMult = (1.38 + s.rodLiftPower * 0.48 + reelBoost * 0.25) * shockDamp;
          const targetTension = Math.min(
            tensionCapBaseKg * 1.42,
            (fish.pullForceKg * 0.85 + Math.min(fish.pullForceKg * 1.35, dragKg * 0.65)) *
              spikeMult *
              headShakeSpike
          );
          // Progressive taper ramp so a quick accidental pull bends deeply & warns before snapping
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 5.2);
          fish.stamina = Math.max(
            0.05,
            fish.stamina - dt * 0.14 * fatigueMult * staminaDrainMult * appliedPressureRatio
          );
          isPullingHard = true;

          // Minimal gain while risking a snap
          if (dragKg >= fish.pullForceKg * 0.9) {
            const gain = 0.55 * fightFactors.controlMult * dt;
            fish.distanceM = Math.max(0, fish.distanceM - gain);
            s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
          } else {
            const peelSpeed = Math.min(
              5.0,
              (fish.pullForceKg - dragKg) * 0.45 * fightFactors.peelSpeedMult
            );
            peelFishOut(peelSpeed);
          }

          // Taper grace buffer: brief fast pull warns you; sustained pull+reel snaps the line!
          // Never snap on the initial 2.2s hookset run; Unbreakable lines never snap under tension
          const rpgPump = latestPropsRef.current.rpgBonuses;
          const canIgnoreSnapPump = rpgPump.braidUnbreakable;
          if (
            !canIgnoreSnapPump &&
            fish.fightElapsedS >= 2.2 &&
            s.tensionKg > effectiveLimitKg * 0.88
          ) {
            s.overloadDurationS += dt;
            const graceWindowS = 0.48 * ph.shockCushionMultiplier;
            if (s.overloadDurationS > graceWindowS) {
              const overFrac = s.tensionKg / Math.max(0.1, effectiveLimitKg) - 0.88;
              const snapProbThisTick = Math.min(0.55, (0.65 + overFrac * 3.8) * dt);
              if (Math.random() < snapProbThisTick) {
                if (latestPropsRef.current.rpgBonuses.mythicReelMomentum) s.momentumStacks = 0;
                triggerSnapHaptic();
                const { lostMeters, lossSummary } = applyLineLoss(Math.hypot(fish.distanceM, fish.depthM));
                resetToIdle();
                showToast(
                  latestPropsRef.current.t('toast.lineSnappedPump', {
                    m: Math.round(lostMeters),
                    loss: lossSummary,
                  }),
                  'danger',
                  5400
                );
                return;
              }
            }
          } else {
            s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 1.8);
          }
        } else if (reeling) {
          // Proper wind phase: when a big fish overpowers drag, the reel drag SLIPS & peels line out
          // instead of snapping instantly on hookset!
          const boostSpeedMult = 1 + reelBoost * 1.15;
          const boostForceMult = 1 + reelBoost * 0.42;
          const boostTensionMult = 1 + reelBoost * 0.45;
          const boostStaminaMult = 1 + reelBoost * 0.28;
          const postPumpBonus = s.pumpSlackTimer > 0 ? 1.45 : 1.0;
          const postPumpRelief = s.pumpSlackTimer > 0 ? 0.84 : 1.0;
          const reelForce = dragKg * (fish.isFatigued ? 1.35 : 1.0) * postPumpBonus * boostForceMult;
          const dragSmoothMult = Math.max(0.75, 1 - rpgFight.dragSmoothPct / 100);
          // Drag clutch caps steady tension near dragKg so big fish peel line instead of instant hookset snaps!
          const surgeBypassKg = fish.isBursting
            ? Math.max(0, fish.pullForceKg - dragKg) *
              (0.10 + reelBoost * 0.16) *
              shockDamp
            : 0;
          const boostedTensionCap = Math.min(
            tensionCapBaseKg * 1.18,
            dragKg * (1.04 + reelBoost * 0.34) + surgeBypassKg
          );
          const rawTargetTension = Math.min(
            boostedTensionCap,
            ((Math.min(fish.pullForceKg, dragKg * 1.06) * 0.82 +
              Math.min(fish.pullForceKg * 0.45, dragKg * 0.22)) *
              postPumpRelief *
              dragSmoothMult *
              boostTensionMult +
              surgeBypassKg * 0.5) *
              headShakeSpike
          );
          s.tensionKg += (rawTargetTension - s.tensionKg) * Math.min(1, dt * (7 + reelBoost * 3.0));

          // Only snap from reeling overload AFTER the 2.2s hookset run AND when drag/boost pushes past break limit
          const canIgnoreSnapReel = rpgFight.braidUnbreakable;
          if (
            !canIgnoreSnapReel &&
            fish.fightElapsedS >= 2.2 &&
            s.tensionKg > effectiveLimitKg * 0.92
          ) {
            s.overloadDurationS +=
              dt * (0.55 + reelBoost * 0.75 + (fish.isBursting ? 0.35 : 0));
            const reelGraceS = Math.max(0.45, 0.85 * ph.shockCushionMultiplier);
            if (s.overloadDurationS > reelGraceS && s.tensionKg > effectiveLimitKg * 0.94) {
              const overFrac = s.tensionKg / Math.max(0.1, effectiveLimitKg) - 0.92;
              const snapProbThisTick = Math.min(0.45, (0.45 + overFrac * 3.4) * dt);
              if (Math.random() < snapProbThisTick) {
                if (latestPropsRef.current.rpgBonuses.mythicReelMomentum) s.momentumStacks = 0;
                triggerSnapHaptic();
                const { lostMeters, lossSummary } = applyLineLoss(Math.hypot(fish.distanceM, fish.depthM));
                resetToIdle();
                const tFn = latestPropsRef.current.t;
                showToast(
                  `${
                    fightFactors.isThinLine
                      ? tFn('toast.lineSnappedThin', { pe: ld.braid.pe })
                      : tFn('toast.lineSnappedSurge')
                  } (-${Math.round(lostMeters)}m line)${lossSummary}`,
                  'danger',
                  5400
                );
                return;
              }
            }
          } else {
            s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 2.2);
          }

          const requiredForce = fish.isFatigued
            ? Math.max(fish.pullForceKg * 0.82, fightFactors.fatigueResistanceKg)
            : fish.pullForceKg * 0.82;
          if (reelForce >= requiredForce) {
            const fatigueGainBoost = fish.isFatigued ? 1.45 : 1.0;
            const gainRatioFloor = fightFactors.underGunned > 0.3 ? 0.10 : 0.28;
            const gainSpeed =
              (ph.effectiveRetrieveCmPerTurn / 100) *
              1.65 *
              ld.gearRatio.torqueBonus *
              postPumpBonus *
              fatigueGainBoost *
              boostSpeedMult *
              (rpgFight.mythicReelChronoWinch ? 1.45 : 1.0) *
              fightFactors.controlMult *
              Math.max(gainRatioFloor, 1 - fish.pullForceKg / Math.max(0.5, reelForce * 1.35));
            fish.distanceM = Math.max(0, fish.distanceM - gainSpeed * dt);
            s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
            fish.stamina = Math.max(
              0.05,
              fish.stamina -
                dt * 0.14 * fatigueMult * staminaDrainMult * boostStaminaMult * appliedPressureRatio
            );
            isPullingHard = fish.isBursting;
          } else if (fish.isFatigued) {
            // Fatigued big fish resists light drag like dead weight — slow crawl, pump the rod to gain!
            const crawlSpeed = 0.12 * fightFactors.controlMult;
            fish.distanceM = Math.max(0, fish.distanceM - crawlSpeed * dt);
            s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
            fish.stamina = Math.max(
              0.05,
              fish.stamina -
                dt * 0.10 * fatigueMult * staminaDrainMult * boostStaminaMult * Math.max(0.22, appliedPressureRatio)
            );
          } else {
            // Big fish overpowers drag -> peels line out like a tank!
            const excessPullKg = fish.pullForceKg - dragKg;
            if (excessPullKg > 0.05) {
              const peelSpeed = Math.min(
                7.6,
                Math.max(0.32, excessPullKg * 0.62 * fightFactors.peelSpeedMult)
              );
              peelFishOut(peelSpeed);
              fish.stamina = Math.max(
                0.05,
                fish.stamina -
                  dt * 0.13 * fatigueMult * staminaDrainMult * boostStaminaMult * Math.max(0.22, appliedPressureRatio)
              );
              isPullingHard = true;
              // Subtle drag clicker/buzz micro-feedback: ONLY while reeling AND fish peels drag!
              if (peelSpeed > 0.15 && now - s.lastDragAudioMs > Math.max(125, 235 - peelSpeed * 32)) {
                s.lastDragAudioMs = now;
                const effDragSens = ph.tackleSensitivity * computeDistanceHapticFactor(fish.distanceM);
                const tension01 = Math.max(
                  0,
                  Math.min(1, s.tensionKg / Math.max(0.2, effectiveLimitKg))
                );
                triggerDragMicroFeedback(peelSpeed, effDragSens, tension01);
              }
            } else {
              const holdCrawlSpeed = 0.06 * fightFactors.controlMult;
              fish.distanceM = Math.max(0, fish.distanceM - holdCrawlSpeed * dt);
              s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
              fish.stamina = Math.max(
                0.05,
                fish.stamina -
                  dt * 0.11 * fatigueMult * staminaDrainMult * boostStaminaMult * Math.max(0.22, appliedPressureRatio)
              );
              isPullingHard = fish.isBursting;
            }
          }
          if (fish.isBursting && reelBoost > 0.2) {
            isPullingHard = true;
          }
        } else if (isPullingRod) {
          // Proper PUMP phase (reeling paused, pulling rod up!):
          // Adds controlled tension, tires fish faster, and pulls fish closer (huge gain when fatigued!)
          const pumpIntoBurstThin = fish.isBursting && fightFactors.underGunned > 0.25;
          const pumpExtraTension =
            (Math.min(fish.pullForceKg * 1.15, dragKg * 0.42) + fish.pullForceKg * 0.34) *
            Math.min(1, s.rodLiftPower);
          const pumpCap = rpgFight.braidUnbreakable
            ? Math.max(effectiveLimitKg * 0.90, dragKg * 1.25)
            : pumpIntoBurstThin
            ? ph.effectiveFightBreakKg * 1.15
            : effectiveLimitKg * 0.90;
          const pumpRaw = pumpIntoBurstThin
            ? (fish.pullForceKg * 0.74 + pumpExtraTension) *
              fightFactors.burstShockMult *
              headShakeSpike *
              shockDamp
            : (fish.pullForceKg * 0.7 + pumpExtraTension) * shockDamp;
          const targetTension = Math.min(pumpCap, pumpRaw);
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 7.5);

          const canIgnoreSnapBur = rpgFight.braidUnbreakable;
          if (
            !canIgnoreSnapBur &&
            fish.fightElapsedS >= 2.2 &&
            pumpIntoBurstThin &&
            s.tensionKg > effectiveLimitKg * 0.88
          ) {
            s.overloadDurationS += dt * (0.7 + Math.min(0.6, fightFactors.underGunned * 0.25));
            const pumpGraceS = Math.max(0.32, 0.58 * ph.shockCushionMultiplier);
            if (s.overloadDurationS > pumpGraceS) {
              const overFrac = s.tensionKg / Math.max(0.1, effectiveLimitKg) - 0.88;
              const snapProbThisTick = Math.min(0.55, (0.55 + overFrac * 3.8) * dt);
              if (Math.random() < snapProbThisTick) {
                if (latestPropsRef.current.rpgBonuses.mythicReelMomentum) s.momentumStacks = 0;
                triggerSnapHaptic();
                const { lostMeters, lossSummary } = applyLineLoss(Math.hypot(fish.distanceM, fish.depthM));
                resetToIdle();
                const tFn = latestPropsRef.current.t;
                showToast(
                  `${
                    fightFactors.isThinLine
                      ? tFn('toast.lineSnappedThin', { pe: ld.braid.pe })
                      : tFn('toast.lineSnappedSurge')
                  } (-${Math.round(lostMeters)}m line)${lossSummary}`,
                  'danger',
                  5400
                );
                return;
              }
            }
          } else {
            s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 1.6);
          }

          const dragCanHold = fish.isFatigued
            ? dragKg * 1.35 >= fish.pullForceKg
            : dragKg * 1.08 >= fish.pullForceKg;
          if (dragCanHold) {
            const pumpStateMult = fish.isFatigued ? 2.5 : fish.isBursting ? 0.35 : 1.35;
            const rodLeverage = 0.78 + (ld.rod.lengthM / 2.4) * 0.42;
            const capacityFactor = Math.max(
              0.32,
              1.3 - fish.pullForceKg / Math.max(0.6, tensionCapBaseKg * 1.15)
            );
            const pumpGainMs =
              s.rodLiftPower *
              pumpStateMult *
              rodLeverage *
              capacityFactor *
              fightFactors.controlMult;
            fish.distanceM = Math.max(0, fish.distanceM - pumpGainMs * dt);
            s.effectiveLineOutM = Math.hypot(fish.distanceM, fish.depthM);
          } else {
            // Drag slips under a fish stronger than current drag — tilting up alone cannot winch a tank!
            const peelSpeed = Math.min(
              5.2,
              Math.max(0.25, (fish.pullForceKg - dragKg) * 0.45 * fightFactors.peelSpeedMult)
            );
            peelFishOut(peelSpeed);
          }
          fish.stamina = Math.max(
            0.05,
            fish.stamina -
              dt * (0.16 + 0.14 * s.rodLiftPower) * fatigueMult * staminaDrainMult * appliedPressureRatio
          );
          s.pumpSlackTimer = 1.35;
          isPullingHard = !fish.isFatigued;
        } else {
          // Paused & rod steady: let fish tire itself against drag on bursts
          const targetTension = Math.min(
            dragKg * 1.04,
            fish.pullForceKg * 0.78 * headShakeSpike
          );
          s.tensionKg += (targetTension - s.tensionKg) * Math.min(1, dt * 6);
          if (s.tensionKg < effectiveLimitKg * 0.86) {
            s.overloadDurationS = Math.max(0, s.overloadDurationS - dt * 2.2);
          }
          if (fish.isBursting && fish.pullForceKg > dragKg * 0.55) {
            const speciesPeelCap = isBigCarp ? 1.8 : isCatfish ? 4.8 : 4.0;
            const speciesPeelSlope = isBigCarp ? 0.14 : 0.26;
            const burstPeel = Math.min(
              speciesPeelCap,
              Math.max(
                0.18,
                (fish.pullForceKg - dragKg * 0.55) * speciesPeelSlope * fightFactors.peelSpeedMult
              )
            );
            peelFishOut(burstPeel);
            fish.stamina = Math.max(
              0.05,
              fish.stamina - dt * 0.095 * fatigueMult * staminaDrainMult * Math.max(0.22, appliedPressureRatio)
            );
            isPullingHard = true;
          } else if (!fish.isFatigued && fish.lengthCm >= 65 && fish.pullForceKg > dragKg * 0.85) {
            // Big / trophy tank steady pull: even between bursts, heavy fish slowly peel loose drag!
            const tankPeel = Math.min(
              2.4,
              (fish.pullForceKg - dragKg * 0.85) * 0.18 * fightFactors.peelSpeedMult
            );
            peelFishOut(tankPeel);
            fish.stamina = Math.max(
              0.05,
              fish.stamina - dt * 0.06 * fatigueMult * staminaDrainMult * Math.max(0.22, appliedPressureRatio)
            );
            isPullingHard = true;
          } else if (fish.isFatigued) {
            // If you don't pump or reel while it's fatigued, it slowly catches its breath
            fish.stamina = Math.min(
              0.65,
              fish.stamina + dt * (0.025 + Math.min(0.03, fightFactors.underGunned * 0.015))
            );
          }
        }

        // Species-specific tactile haptics scaled by tackle sensitivity & distance:
        // 1) Head-shake bursts (quiet during fatigue windows!)
        const effFightSens = ph.tackleSensitivity * computeDistanceHapticFactor(fish.distanceM);
        s.nextHeadShakeTimer -= dt;
        s.headShakeActiveTimer = Math.max(0, s.headShakeActiveTimer - dt);
        if (s.nextHeadShakeTimer <= 0) {
          if (fish.isFatigued) {
            s.nextHeadShakeTimer = 0.85;
          } else if (spId === 'perch' || isRoach) {
            s.nextHeadShakeTimer = 0.36 + Math.random() * 0.48;
            s.headShakeActiveTimer = 0.26;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          } else if (isChub) {
            s.nextHeadShakeTimer = 0.55 + Math.random() * 0.55;
            s.headShakeActiveTimer = 0.24;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          } else if (isZander) {
            s.nextHeadShakeTimer = 1.25 + Math.random() * 0.9;
            s.headShakeActiveTimer = 0.24;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          } else if (isCrucian) {
            s.nextHeadShakeTimer = 1.4 + Math.random() * 1.0;
            s.headShakeActiveTimer = 0.22;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          } else if (isBigCarp || isCatfish) {
            s.nextHeadShakeTimer = 2.2 + Math.random() * 1.6;
            s.headShakeActiveTimer = 0.26;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          } else {
            // Pike: rare heavy head shakes
            s.nextHeadShakeTimer = 2.8 + Math.random() * 2.0;
            s.headShakeActiveTimer = 0.2;
            triggerFishHeadShakeHaptic(spId, fish.weightKg, effFightSens);
          }
        }

        // 2) Continuous ultra-soft dragging haptics during pulls (Pike, Carp, Zander & Catfish primary feel)
        if (!fish.isFatigued && (spId === 'pike' || isBigCarp || isCrucian || isZander || isCatfish) && (isPullingHard || s.tensionKg > 0.35)) {
          const pullCadenceMs = 56;
          if (s.headShakeActiveTimer <= 0 && now - s.lastPullHapticMs > pullCadenceMs) {
            s.lastPullHapticMs = now;
            const pullStrength01 = Math.min(1, s.tensionKg / Math.max(0.8, tensionCapBaseKg));
            triggerFishPullDragHaptic(pullStrength01, effFightSens);
          }
        }

        // Smooth depth transitions (comes up near surface as it nears the dock)
        const effectiveTargetDepth =
          fish.distanceM < 5.5
            ? Math.min(fish.targetDepthM, Math.max(0.18, fish.distanceM * 0.16))
            : fish.targetDepthM;
        fish.depthM += (effectiveTargetDepth - fish.depthM) * Math.min(1, dt * 2.2);
        const fightMeshFloorNow = sceneRef.current?.getUnderwaterFloorDepth(
          sp.x + lfx * fish.distanceM,
          sp.z + lfz * fish.distanceM
        );
        const aheadDistM = Math.max(0.5, fish.distanceM - 0.6);
        const fightMeshFloorAhead = sceneRef.current?.getUnderwaterFloorDepth(
          sp.x + lfx * aheadDistM,
          sp.z + lfz * aheadDistM
        );
        const fightMeshFloor =
          fightMeshFloorNow !== null && fightMeshFloorNow !== undefined &&
          fightMeshFloorAhead !== null && fightMeshFloorAhead !== undefined
            ? Math.min(fightMeshFloorNow, fightMeshFloorAhead)
            : fightMeshFloorNow ?? fightMeshFloorAhead;
        const safeBottomM =
          fightMeshFloor !== null && fightMeshFloor !== undefined && fightMeshFloor < 1.35
            ? Math.min(s.bottomDepthM, fightMeshFloor)
            : s.bottomDepthM;
        const fishClearanceM = Math.max(0.20, (fish.lengthCm / 100) * 0.26);
        const maxFishDepthM = Math.max(0.02, safeBottomM - fishClearanceM);
        fish.depthM = Math.max(0.02, Math.min(maxFishDepthM, fish.depthM));

        // Iconic PIKE & BROWN TROUT "CANDLE" JUMP: leaps vertically out of water violently wiggling its head to throw the lure!
        if (spId === 'pike' || spId === 'brown_trout') {
          const isTrout = spId === 'brown_trout';
          const candleDur = isTrout ? 1.45 : 1.83;
          const minCandleLenCm = isTrout ? 28 : 42;
          if (fish.isCandling) {
            fish.candleTimer = Math.max(0, (fish.candleTimer ?? 0) - dt);
            fish.depthM = 0.04;
            s.rodShakeAmplitude = Math.max(
              s.rodShakeAmplitude,
              (isTrout ? 0.62 : 0.56) + Math.min(0.38, fish.lengthCm / 220)
            );
            if (now - s.lastPullHapticMs > (isTrout ? 135 : 160)) {
              s.lastPullHapticMs = now;
              triggerFishHeadShakeHaptic(spId, fish.weightKg, 1.0);
            }
            // Hook-throw risk if line goes slack during the airborne head-shakes!
            const rodActionHoldPct = ROD_ACTION_PROFILES[ld.rod.action].hookHoldBonusPct;
            const rigHoldPct = ld.lure.supportsRig ? ld.rig.hookHoldBonusPct ?? 0 : 0;
            const hookHoldSafe = 1 - Math.min(0.65, ((latestPropsRef.current.rpgBonuses.hookHoldPct ?? 0) + rodActionHoldPct + rigHoldPct) / 100);
            if (
              !latestPropsRef.current.rpgBonuses.setCandleAnchor &&
              (fish.candleTimer ?? 0) > (isTrout ? 0.25 : 0.35) &&
              (fish.candleTimer ?? 0) < (isTrout ? 1.15 : 1.35) &&
              ((!reeling && !isPullingRod) ||
                (reeling &&
                  dragKg < Math.min(0.35, fish.pullForceKg * 0.15) &&
                  s.tensionKg < Math.min(0.22, Math.max(0.05, fish.pullForceKg * 0.45)))) &&
              Math.random() < (isTrout ? 0.38 : 0.32) * hookHoldSafe * dt
            ) {
              triggerSplashHaptic(Math.max(15, Math.min(80, fish.weightKg * 18)));
              resetToIdle();
              showToast(
                isTrout
                  ? latestPropsRef.current.t('toast.troutThrewLure')
                  : latestPropsRef.current.t('toast.pikeThrewLure'),
                'warn',
                4200
              );
              return;
            }
            if ((fish.candleTimer ?? 0) <= 0) {
              fish.isCandling = false;
              fish.candleCooldownS = isTrout
                ? 2.8 + Math.random() * 2.4
                : 7.5 + Math.random() * 5.0;
              s.splashPulse = 1.0;
              triggerSplashHaptic(Math.max(15, Math.min(80, fish.weightKg * 18)));
            }
          } else {
            fish.candleCooldownS = Math.max(
              0,
              (fish.candleCooldownS ?? (isTrout ? 1.3 : 3.5)) - dt
            );
            if (
              fish.lengthCm >= minCandleLenCm &&
              (fish.candleCooldownS ?? 0) <= 0 &&
              fish.fightElapsedS >= (isTrout ? 1.0 : 2.2) &&
              fish.stamina > (isTrout ? 0.14 : 0.18) &&
              fish.distanceM >= (isTrout ? 2.5 : 4.0) &&
              fish.distanceM <= (isTrout ? 42.0 : 36.0) &&
              (fish.isBursting || fish.depthM < (isTrout ? 2.6 : 1.6)) &&
              Math.random() < (isTrout ? 0.55 : 0.24) * dt
            ) {
              fish.isCandling = true;
              fish.candleTimer = candleDur;
              fish.depthM = 0.04;
              s.splashPulse = 1.0;
              triggerSplashHaptic(Math.max(15, Math.min(80, fish.weightKg * 18)));
              triggerFishHeadShakeHaptic(spId, fish.weightKg, 1.0);
              showToast(
                isTrout
                  ? latestPropsRef.current.t('toast.troutCandleLeap')
                  : latestPropsRef.current.t('toast.pikeCandleLeap'),
                'warn',
                3200
              );
            }
          }
        }

        s.lureDistanceM = fish.distanceM;
        s.lureDepthM = fish.depthM;
        const activeCandleDur = spId === 'brown_trout' ? 1.45 : 1.83;
        const candleProg = fish.isCandling
          ? Math.max(0, Math.min(1, 1 - (fish.candleTimer ?? 0) / activeCandleDur))
          : 0;
        const candlePeakH =
          spId === 'brown_trout'
            ? 0.95 + Math.min(0.65, fish.lengthCm / 95)
            : 1.05 + Math.min(0.75, fish.lengthCm / 120);
        lureWorldY = fish.isCandling
          ? Math.sin(candleProg * Math.PI) * candlePeakH
          : -fish.depthM;
        if (fish.isCandling) {
          s.splashPulse = Math.max(s.splashPulse, 0.85);
        }
        if (fish.depthM < 0.75 && fish.isBursting) {
          s.splashPulse = Math.max(s.splashPulse, 0.72);
        }
        if (
          fish.distanceM < 7.5 &&
          fish.depthM < 0.9 &&
          (fish.isBursting || s.headShakeActiveTimer > 0 || fish.isCandling) &&
          now - s.lastNearShoreThrashMs > (fish.isCandling ? 240 : 420)
        ) {
          s.lastNearShoreThrashMs = now;
          const fishWorldX = sp.x + lfx * fish.distanceM;
          const fishWorldZ = sp.z + lfz * fish.distanceM;
          const thrashScale = Math.max(0.65, Math.min(1.65, 0.7 + fish.lengthCm / 90));
          sceneRef.current?.spawnNearShoreThrash(fishWorldX, fishWorldZ, thrashScale);
        }

        // Compute clean target swimming heading for the 3D fish mesh
        // (+Z of all 9 FBX models is the nose/head; lureYaw points from player toward fish,
        // so +PI faces AWAY from the player when running/bursting, and lureYaw faces TOWARD the player when pulling in)
        const radialSpeed = (fish.distanceM - prevFightDistM) / Math.max(0.001, dt);
        const isRunningAway = fish.isBursting || radialSpeed > 0.06;
        const isPullingIn =
          !isRunningAway && (radialSpeed < -0.04 || reeling || isPullingRod || fish.isFatigued);
        s.fishFacingCooldownS = Math.max(0, s.fishFacingCooldownS - dt);
        if (isRunningAway) {
          if (s.fishFacingMode !== 'away') {
            s.fishFacingMode = 'away';
            s.fishFacingCooldownS = 0.22;
          }
        } else if (isPullingIn && s.fishFacingCooldownS <= 0) {
          if (s.fishFacingMode !== 'toward') {
            s.fishFacingMode = 'toward';
            s.fishFacingCooldownS = 0.22;
          }
        }
        const awayYaw = lureYaw + Math.PI;
        const towardYaw = lureYaw;
        const latTurnAway = Math.max(-0.52, Math.min(0.52, fish.lateralVelRad * 0.85));
        const latTurnToward = Math.max(-0.30, Math.min(0.30, fish.lateralVelRad * 0.45));
        s.fishHeadingYaw =
          s.fishFacingMode === 'away' ? awayYaw + latTurnAway : towardYaw - latTurnToward;

        // Realistic rod bending based on tension vs rod test & stiffness
        const baseBend = computeRodBendLoad(s.tensionKg, ld.rod.maxTestG, ld.rod.stiffness);
        const shakeFactor = s.headShakeActiveTimer > 0 ? 1.0 : 0.12;
        const headShake =
          Math.sin(fish.headShakePhase) *
          (0.04 + 0.05 * Math.min(1, baseBend)) *
          shakeFactor;
        const targetBend = Math.max(0.02, baseBend + headShake);
        s.rodBendLoad += (targetBend - s.rodBendLoad) * Math.min(1, dt * 11);
        s.rodShakeAmplitude =
          s.headShakeActiveTimer > 0
            ? (spId === 'perch' ? 1.0 : 0.45)
            : 0;

        const targetLat = fish.lateralAngleRad * (0.45 + 0.85 * Math.min(1.2, baseBend));
        s.rodLateralLoad += (targetLat - s.rodLateralLoad) * Math.min(1, dt * 8);
        s.tipBiteDip = 0;
        lineSlack = 0;

        // 1. Check Pike razor-teeth bite-off (respects Razor Guard, Indestructible lure & Indestructible leader!)
        const rpgEnd = latestPropsRef.current.rpgBonuses;
        if (
          fish.species.hasRazorTeeth &&
          ld.leader.pikeBiteOffChance > 0 &&
          !rpgEnd.lureCannotLose &&
          !rpgEnd.leaderCannotLose &&
          !rpgEnd.mythicPhantomWire &&
          fish.fightElapsedS > (fish.biteOffChecksDone + 1) * 2.1 &&
          fish.biteOffChecksDone < 3
        ) {
          fish.biteOffChecksDone += 1;
          const razorMult = Math.max(0.35, 1 - rpgEnd.razorGuardPct / 100);
          const ambushBiteOffMult = isAmbushFight ? 0.5 : 1.0;
          if (Math.random() < ld.leader.pikeBiteOffChance * 0.55 * razorMult * ambushBiteOffMult) {
            triggerSnapHaptic();
            resetToIdle();
            const curProf = latestPropsRef.current.profile;
            let extraNote = '';
            if (curProf) {
              const lost = consumeOneLureUnit(
                curProf,
                ld.lure.id,
                ld.lureColorId,
                latestPropsRef.current.activeLureStackKey,
                false,
                rpgEnd.lureCannotLose
              );
              let nextProf = lost.profile;
              const termLoss = applyTerminalTackleLoss(nextProf, ld, 'pike_cutoff', {
                leaderInstanceId: latestPropsRef.current.activeLeaderInstance?.instanceId,
                rigInstanceId: latestPropsRef.current.activeRigInstance?.instanceId,
              });
              nextProf = termLoss.profile;
              if (termLoss.summaryParts.length > 0) {
                extraNote = ` + ${termLoss.summaryParts.join(' + ')}`;
              }
              updateProfile(nextProf);
              if (lost.remainingQty === 0) {
                setOutOfLurePrompt({
                  lureName: ld.lure.name,
                  hasOtherLures: getOwnedLureStacks(nextProf).length > 0,
                });
              }
            }
            showToast(
              latestPropsRef.current.t('toast.pikeBiteOff', {
                leader: ld.leader.name,
                lure: ld.lure.name,
                extra: extraNote,
              }),
              'danger',
              5600
            );
            return;
          }
        }

        // 2. Check braid / leader snap from excessive tension (respects hookset grace & shock cushion!)
        const canIgnoreSnapEnd = rpgEnd.braidUnbreakable;
        if (
          !canIgnoreSnapEnd &&
          fish.fightElapsedS >= 2.2 &&
          s.tensionKg > effectiveLimitKg * 1.03 &&
          s.overloadDurationS > Math.max(0.35, 0.55 * ph.shockCushionMultiplier)
        ) {
          const snapTensionKg = s.tensionKg;
          if (rpgEnd.mythicReelMomentum) s.momentumStacks = 0;
          triggerSnapHaptic();
          const { lostMeters, lossSummary } = applyLineLoss(Math.hypot(fish.distanceM, fish.depthM));
          resetToIdle();
          showToast(
            `${
              fightFactors.isThinLine
                ? latestPropsRef.current.t('toast.lineSnappedThin', { pe: ld.braid.pe })
                : latestPropsRef.current.t('toast.lineSnappedLimit', {
                    t: snapTensionKg.toFixed(1),
                    limit: effectiveLimitKg.toFixed(1),
                  })
            }${latestPropsRef.current.t('toast.lineLossSuffix', {
              m: Math.round(lostMeters),
              loss: lossSummary,
            })}`,
            'danger',
            5400
          );
          return;
        }

        // 2s. Check spool-out against actual physical line in water (respects spool capacity, infinite spool & unbreakable stats!)
        const actualLineOutM = Math.hypot(fish.distanceM, fish.depthM);
        s.effectiveLineOutM = actualLineOutM;
        const spoolCapM = Math.max(5, latestPropsRef.current.remainingLineM);
        if (!rpgEnd.braidInfiniteSpool && actualLineOutM >= spoolCapM) {
          if (rpgEnd.braidUnbreakable) {
            fish.distanceM = Math.min(
              fish.distanceM,
              Math.sqrt(Math.max(0, spoolCapM * spoolCapM - fish.depthM * fish.depthM))
            );
            s.effectiveLineOutM = spoolCapM;
            const arborRodActionHold = ROD_ACTION_PROFILES[ld.rod.action].hookHoldBonusPct;
            const arborRigHold = ld.lure.supportsRig ? ld.rig.hookHoldBonusPct ?? 0 : 0;
            const arborHookHoldMult = Math.max(0.45, 1 - (rpgEnd.hookHoldPct + arborRodActionHold + arborRigHold) / 100);
            if (fish.isBursting && Math.random() < 0.28 * arborHookHoldMult * dt) {
              if (rpgEnd.mythicReelMomentum) s.momentumStacks = 0;
              triggerJigFlickHaptic(0.55, effFightSens);
              s.phase = 'in_water';
              s.lureDistanceM = fish.distanceM;
              s.lureDepthM = fish.depthM;
              s.hookedFish = null;
              s.rodBendLoad = 0.05;
              s.rodShakeAmplitude = 0;
              s.isPumpingRod = false;
              s.isPumpAndReelDanger = false;
              s.tensionKg = 0.02;
              s.biteCooldownS = 3.0;
              showToast(
                latestPropsRef.current.t('toast.arborHookPulled'),
                'warn',
                4200
              );
              return;
            }
          } else {
            if (rpgEnd.mythicReelMomentum) s.momentumStacks = 0;
            const { lossSummary } = applyLineLoss(spoolCapM);
            triggerSnapHaptic();
            resetToIdle();
            showToast(
              `${latestPropsRef.current.t('toast.lineSpooled', { dist: Math.round(spoolCapM) })}${lossSummary}`,
              'danger',
              5400
            );
            return;
          }
        }

        const isSlackControl = !reeling && !isPullingRod;
        const lowTensionThresholdKg = Math.min(
          Math.max(0.05, fish.pullForceKg * 0.55),
          Math.max(0.12, Math.min(1.1, dragKg * 0.26))
        );
        // Actively reeling or pumping keeps the line tight; only flag low tension when off controls
        // or when drag is set absurdly loose relative to a heavier fish
        const isLowTension =
          (isSlackControl && s.tensionKg < lowTensionThresholdKg) ||
          (reeling &&
            dragKg < Math.min(0.35, fish.pullForceKg * 0.15) &&
            s.tensionKg < lowTensionThresholdKg);

        // 2a. Ambush predator can let go if fatigued or line goes slack/low tension — reverting to your original hooked fish
        if (
          !rpgEnd.setAmbushApex &&
          fish.ambushPrey &&
          isSlackControl &&
          (fish.isFatigued || isLowTension) &&
          fish.fightElapsedS > 1.8 &&
          Math.random() < 0.065 * dt
        ) {
          const prey = fish.ambushPrey;
          triggerJigFlickHaptic(0.55, effFightSens);
          s.hookedFish = {
            species: prey.species,
            sizeCategory: prey.sizeCategory,
            lengthCm: prey.lengthCm,
            weightKg: prey.weightKg,
            stamina: 0.35,
            maxStamina: 1.0,
            burstTimer: 1.2,
            isBursting: false,
            isFatigued: false,
            energyState: 'steady',
            pullForceKg: prey.weightKg * prey.species.fightPower * 0.6,
            distanceM: fish.distanceM,
            depthM: fish.depthM,
            targetDepthM: fish.depthM,
            lateralAngleRad: fish.lateralAngleRad,
            targetLateralAngleRad: fish.lateralAngleRad,
            lateralVelRad: 0,
            headShakePhase: Math.random() * Math.PI * 2,
            fightElapsedS: 0.5,
            biteOffChecksDone: 0,
            ambushChecked: true,
          };
          s.tensionKg = Math.max(0.15, prey.weightKg * 0.45);
          s.rodBendLoad = 0.16;
          showToast(
            latestPropsRef.current.t('toast.predatorLetGo'),
            'warn',
            3600
          );
          return;
        }

        // 2b. Realistic throw-hook chance: very small while pulling/bursting, bigger if fatigued & low tension (Chrono-Winch eliminates slack throws!)
        if (fish.fightElapsedS > 1.2 && !rpgEnd.mythicReelChronoWinch) {
          const rodActionHoldPct = ROD_ACTION_PROFILES[ld.rod.action].hookHoldBonusPct;
          const rigHoldPct = ld.lure.supportsRig ? ld.rig.hookHoldBonusPct ?? 0 : 0;
          const hookHoldMult = Math.max(0.45, 1 - (rpgEnd.hookHoldPct + rodActionHoldPct + rigHoldPct) / 100);
          let rawThrowRatePerSec: number;
          if (fish.isBursting) {
            // Fish is surging hard against the line — very small chance to throw the hook
            rawThrowRatePerSec = isLowTension ? 0.004 : 0.0014;
          } else if (fish.isFatigued) {
            // Fatigued fish with slack / low tension can easily shake free; keep reeling or pumping!
            if (isSlackControl && isLowTension) {
              rawThrowRatePerSec = 0.068;
            } else if (isSlackControl) {
              rawThrowRatePerSec = 0.048;
            } else if (isLowTension) {
              rawThrowRatePerSec = 0.036;
            } else {
              rawThrowRatePerSec = 0.0025;
            }
          } else {
            // Steady pull — very small chance unless line goes slack with low tension
            rawThrowRatePerSec =
              isSlackControl && isLowTension
                ? 0.012
                : isLowTension
                ? 0.0055
                : 0.0018;
          }
          const baseThrowRatePerSec = rawThrowRatePerSec * hookHoldMult;
          const shakeMult = s.headShakeActiveTimer > 0 ? (fish.isFatigued ? 1.8 : 1.35) : 1.0;
          if (Math.random() < baseThrowRatePerSec * shakeMult * dt) {
            if (rpgEnd.mythicReelMomentum) s.momentumStacks = 0;
            triggerJigFlickHaptic(0.45, effFightSens);
            const wasSlack =
              (fish.isFatigued && (isSlackControl || isLowTension)) ||
              (isSlackControl && isLowTension);
            s.phase = 'in_water';
            s.lureDistanceM = fish.distanceM;
            s.lureDepthM = fish.depthM;
            s.hookedFish = null;
            s.rodBendLoad = 0.05;
            s.rodShakeAmplitude = 0;
            s.isPumpingRod = false;
            s.isPumpAndReelDanger = false;
            s.tensionKg = 0.02;
            s.biteCooldownS = 3.0;
            showToast(
              wasSlack
                ? latestPropsRef.current.t('toast.fishCameOffSlack')
                : latestPropsRef.current.t('toast.fishCameOff'),
              'warn',
              3600
            );
            return;
          }
        }

        // 3. Check if fish is landed!
        if (fish.distanceM <= 1.5) {
          triggerCatchHaptic();
          const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const colorSpec = getLureColorById(ld.lureColorId, ld.lure.category);
          const activeRank = recordRankRef.current;
          const recordBonusPct = getRecordSellBonusPct(activeRank);
          const sizeCategory =
            fish.sizeCategory ?? getFishSizeCategory(fish.species.id, fish.lengthCm);
          playCatchFanfareSfx(fish.ambushPrey ? 'ambush' : sizeCategory);
          const baseSellPriceFc = calculateFishSellPrice(
            fish.species.id,
            fish.weightKg,
            fish.lengthCm,
            activeRank,
            sizeCategory
          );
          const isTrophyOrBig = sizeCategory === 'trophy' || sizeCategory === 'big';
          const trophyBonusMult =
            isTrophyOrBig && rpgEnd.trophyPayoutPct > 0
              ? 1 + rpgEnd.trophyPayoutPct / 100
              : 1;
          const setCoinMult =
            rpgEnd.setFishCoinPct > 0 ? 1 + rpgEnd.setFishCoinPct / 100 : 1;
          const doubled =
            rpgEnd.doubleFishPricePct > 0 && Math.random() < rpgEnd.doubleFishPricePct / 100;
          const mythicCoinMult = rpgEnd.mythicDoubleRewards
            ? fish.species.id === 'goldfish' || fish.species.id === 'santa_carpussy'
              ? 1.5
              : 2.0
            : 1.0;
          const momentumCoinMult = rpgEnd.mythicReelMomentum
            ? 1 + s.momentumStacks * 0.15
            : 1.0;
          // Tandem Weave: 35% chance to land a second identical-species fish alongside the first!
          let ambushPrey = fish.ambushPrey;
          if (
            !ambushPrey &&
            rpgEnd.mythicBraidTandem &&
            fish.species.id !== 'goldfish' &&
            fish.species.id !== 'santa_carpussy' &&
            Math.random() < 0.35
          ) {
            const tandemRatio = 0.72 + Math.random() * 0.24;
            const tandemLen = Number(
              Math.max(fish.species.minLengthCm, fish.lengthCm * tandemRatio).toFixed(1)
            );
            const tandemWt = Number(
              Math.max(0.05, fish.weightKg * Math.pow(tandemLen / Math.max(1, fish.lengthCm), 3)).toFixed(2)
            );
            ambushPrey = {
              species: fish.species,
              sizeCategory: getFishSizeCategory(fish.species.id, tandemLen),
              lengthCm: tandemLen,
              weightKg: tandemWt,
              isTandem: true,
            };
          }
          const ambushSetMult = ambushPrey && !ambushPrey.isTandem && rpgEnd.setAmbushDoublePayout ? 2.0 : 1.0;
          const sellPriceFc = Math.round(
            baseSellPriceFc *
              trophyBonusMult *
              setCoinMult *
              mythicCoinMult *
              momentumCoinMult *
              ambushSetMult *
              (doubled ? 2 : 1)
          );
          const preySizeCategory = ambushPrey
            ? ambushPrey.sizeCategory ??
              getFishSizeCategory(ambushPrey.species.id, ambushPrey.lengthCm)
            : undefined;
          const preyBaseSellFc = ambushPrey
            ? calculateFishSellPrice(
                ambushPrey.species.id,
                ambushPrey.weightKg,
                ambushPrey.lengthCm,
                activeRank,
                preySizeCategory
              )
            : 0;
          const preyIsTrophyOrBig = preySizeCategory === 'trophy' || preySizeCategory === 'big';
          const preyTrophyMult =
            preyIsTrophyOrBig && rpgEnd.trophyPayoutPct > 0
              ? 1 + rpgEnd.trophyPayoutPct / 100
              : 1;
          const preySellPriceFc = ambushPrey
            ? Math.round(
                preyBaseSellFc *
                  preyTrophyMult *
                  setCoinMult *
                  mythicCoinMult *
                  ambushSetMult *
                  (doubled ? 2 : 1)
              )
            : 0;
          const totalSellPriceFc = sellPriceFc + preySellPriceFc;
          const rec: CatchRecord = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            speciesName: fish.species.name,
            lengthCm: fish.lengthCm,
            weightKg: fish.weightKg,
            lureName: `${ld.lure.name} (${colorSpec.shortName})`,
            timestamp: ts,
          };
          if (ambushPrey) {
            const preyRec: CatchRecord = {
              id: `${Date.now()}_p_${Math.random().toString(36).slice(2, 6)}`,
              speciesName: ambushPrey.species.name,
              lengthCm: ambushPrey.lengthCm,
              weightKg: ambushPrey.weightKg,
              lureName: `${ld.lure.name} (${colorSpec.shortName})`,
              timestamp: ts,
            };
            setCatches((prev) => [rec, preyRec, ...prev]);
          } else {
            setCatches((prev) => [rec, ...prev]);
          }

          // Apply softbait durability wear on catch, update catch records & roll RPG loot drops!
          const curProf = latestPropsRef.current.profile;
          const activePartyForPot = latestPropsRef.current.activeParty;
          const activeChForPot = activePartyForPot?.challenge;
          const caughtAtLanding = Date.now();
          const challengePotMode = Boolean(
            curProf &&
              activePartyForPot &&
              activeChForPot &&
              activeChForPot.status === 'active' &&
              activeChForPot.participantIds.includes(curProf.playerId) &&
              !(activeChForPot.forfeitedIds ?? []).includes(curProf.playerId) &&
              caughtAtLanding >= (activeChForPot.countdownEndsAt ?? 0) &&
              caughtAtLanding <= (activeChForPot.endsAt ?? Infinity)
          );
          const hardcoreChallengeMode = Boolean(
            challengePotMode && isLootEscrowChallenge(activeChForPot)
          );
          let hcLootDelta: ReturnType<typeof extractHardcoreLootDelta> = null;
          let caughtBonusDrops: CaughtFishDetails['bonusDrops'];
          let displaySellFc = totalSellPriceFc;
          if (curProf) {
            const wearEvent =
              fish.species.baseSpecies === 'pike' ? 'catch_pike' : 'catch_perch';
            const wear = applySoftbaitHitWear(
              curProf,
              ld.lure,
              ld.lureColorId,
              wearEvent,
              latestPropsRef.current.activeLureStackKey,
              rpgEnd.softbaitSavePct,
              rpgEnd.lureCannotLose
            );
            if (wear.remainingQty === 0) {
              pendingOutOfLureAfterShowcaseRef.current = {
                lureName: ld.lure.name,
                hasOtherLures: getOwnedLureStacks(wear.profile).length > 0,
              };
            }
            const evLand = getTimedEventState(Date.now());
            const isKeys2xEvent =
              evLand.inWindow &&
              evLand.current.kind === 'bonus' &&
              evLand.current.bonusType === 'keys_2x' &&
              evLand.current.lakeId === activeLakeId;
            const momentumLootMult = rpgEnd.mythicReelMomentum
              ? 1 + s.momentumStacks * 0.10
              : 1.0;
            const dropRes = rollCatchLootDrops(
              wear.profile,
              fish.species.id,
              fish.lengthCm,
              rpgEnd,
              sizeCategory,
              fish.weightKg,
              isKeys2xEvent || momentumLootMult > 1.001
                ? {
                    keyMult: isKeys2xEvent ? 2.0 : 1.0,
                    lootDropMult: momentumLootMult,
                  }
                : undefined
            );
            if (hardcoreChallengeMode) {
              hcLootDelta = extractHardcoreLootDelta(wear.profile, dropRes.profile, curProf.name);
            }
            // In Hardcore Challenge mode, keep wear.profile so the catcher keeps ZERO drops locally —
            // all rolled drops go straight into the shared Firestore escrow pool!
            const postDropProfile = hardcoreChallengeMode ? wear.profile : dropRes.profile;
            if (
              dropRes.drops.keysFound > 0 ||
              doubled ||
              dropRes.drops.bonusLure ||
              (dropRes.drops.goldfishBundle && dropRes.drops.goldfishBundle.length > 0) ||
              (dropRes.drops.giantDrops && dropRes.drops.giantDrops.length > 0) ||
              (dropRes.drops.specimenDrops && dropRes.drops.specimenDrops.length > 0) ||
              Boolean(dropRes.drops.mythicRigDrop)
            ) {
              caughtBonusDrops = {
                keysFound: dropRes.drops.keysFound,
                doubledPayout: doubled,
                bonusLure: dropRes.drops.bonusLure
                  ? {
                      name: dropRes.drops.bonusLure.lure.name,
                      colorName: dropRes.drops.bonusLure.colorName,
                      qty: dropRes.drops.bonusLure.qty,
                      rarity: dropRes.drops.bonusLure.rarity,
                      stats: dropRes.drops.bonusLure.stats,
                    }
                  : undefined,
                goldfishBundle: dropRes.drops.goldfishBundle,
                giantDrops: dropRes.drops.giantDrops,
                specimenDrops: dropRes.drops.specimenDrops,
                mythicRigDrop: dropRes.drops.mythicRigDrop,
              };
            }
            const fpRes = recordCatchInFishpedia(postDropProfile.fishpedia, {
              lakeId: activeLakeId,
              baseSpecies: fish.species.baseSpecies,
              lengthCm: fish.lengthCm,
              weightKg: fish.weightKg,
              sizeCategory,
              lureName: ld.lure.name,
            });
            const fpFinal = ambushPrey
              ? recordCatchInFishpedia(fpRes.nextState, {
                  lakeId: activeLakeId,
                  baseSpecies: ambushPrey.species.baseSpecies,
                  lengthCm: ambushPrey.lengthCm,
                  weightKg: ambushPrey.weightKg,
                  sizeCategory: preySizeCategory ?? getFishSizeCategory(ambushPrey.species.id, ambushPrey.lengthCm),
                  lureName: ld.lure.name,
                })
              : fpRes;
            let v15Prof: PlayerProfile = {
              ...postDropProfile,
              fishpedia: fpFinal.nextState,
            };
            const isTopwaterCatch =
              ld.lure.category === 'hardbait' && (ld.lure.targetRunDepthM ?? 1) <= 0.2;
            const isMormyshCatch =
              ld.lure.category === 'softbait' &&
              (ld.lure.supportsRig ? ld.weight.grams : 0) <= MORMYSH_MAX_SINKER_G &&
              ld.lure.lengthMm <= MORMYSH_MAX_LURE_MM;
            const localHr = new Date().getHours();
            const isNightCatch = localHr >= 21 || localHr < 6;
            const evNow = getTimedEventState(Date.now());
            const evBonusFc =
              evNow.inWindow &&
              evNow.current.kind === 'bonus' &&
              evNow.current.bonusType === 'fc_plus_40' &&
              evNow.current.lakeId === activeLakeId;
            const finalSellFc =
              evBonusFc && !challengePotMode
                ? Math.round(totalSellPriceFc * 1.4)
                : totalSellPriceFc;
            displaySellFc = finalSellFc;
            const ctRes = advanceContractsOnCatch(v15Prof, {
              lakeId: activeLakeId,
              baseSpecies: fish.species.baseSpecies,
              sizeCategory,
              isTopwater: isTopwaterCatch || rpgEnd.mythicRodApexActivity,
              isNight: isNightCatch || rpgEnd.mythicRodApexActivity,
              isMormyshing: isMormyshCatch || rpgEnd.mythicRodApexActivity,
              rodMaxTestG: ld.rod.maxTestG,
              earnedFc: challengePotMode ? 0 : finalSellFc,
            });
            v15Prof = ctRes.profile;
            if (ambushPrey) {
              const ctPreyRes = advanceContractsOnCatch(v15Prof, {
                lakeId: activeLakeId,
                baseSpecies: ambushPrey.species.baseSpecies,
                sizeCategory: preySizeCategory ?? getFishSizeCategory(ambushPrey.species.id, ambushPrey.lengthCm),
                isTopwater: isTopwaterCatch || rpgEnd.mythicRodApexActivity,
                isNight: isNightCatch || rpgEnd.mythicRodApexActivity,
                isMormyshing: isMormyshCatch || rpgEnd.mythicRodApexActivity,
                rodMaxTestG: ld.rod.maxTestG,
                earnedFc: 0,
              });
              v15Prof = ctPreyRes.profile;
            }

            if (
              evNow.inWindow &&
              evNow.current.kind === 'competition' &&
              evNow.current.lakeId === activeLakeId
            ) {
              const evCatches = [
                {
                  baseSpecies: fish.species.baseSpecies,
                  lengthCm: fish.lengthCm,
                  weightKg: fish.weightKg,
                },
                ...(ambushPrey
                  ? [
                      {
                        baseSpecies: ambushPrey.species.baseSpecies,
                        lengthCm: ambushPrey.lengthCm,
                        weightKg: ambushPrey.weightKg,
                      },
                    ]
                  : []),
              ];
              submitTimedEventCatchAtomic(
                evNow.current,
                v15Prof.playerId,
                v15Prof.name,
                evCatches
              ).catch(() => {});
            }

            const isGoldenRingEvNow =
              evNow.inWindow &&
              evNow.current.kind === 'bonus' &&
              evNow.current.bonusType === 'golden_ring' &&
              evNow.current.lakeId === activeLakeId;
            const catchIncrement = ambushPrey ? 2 : 1;
            if (isGoldenRingEvNow) {
              if (s.eventGoldenRingEventId !== evNow.current.eventId) {
                s.eventGoldenRingEventId = evNow.current.eventId;
                s.eventGoldenRingCatches = 0;
              }
              s.eventGoldenRingCatches = Math.min(
                EVENT_GOLDEN_RING_TARGET_CATCHES,
                s.eventGoldenRingCatches + catchIncrement
              );
            }

            let updatedProf: PlayerProfile = {
              ...v15Prof,
              coins: v15Prof.coins + (challengePotMode ? 0 : finalSellFc),
              totalEarnedCoins:
                v15Prof.totalEarnedCoins + (challengePotMode ? 0 : finalSellFc),
              totalCatches: v15Prof.totalCatches + catchIncrement,
              ...(!isGoldenRingEvNow && rpgEnd.mythicGoldenRing
                ? {
                    mythicGoldenRingCatches: Math.min(
                      MYTHIC_GOLDEN_RING_TARGET_CATCHES,
                      (v15Prof.mythicGoldenRingCatches ?? 0) + catchIncrement
                    ),
                  }
                : {}),
              bestPerchKg: Math.max(
                v15Prof.bestPerchKg,
                fish.species.baseSpecies === 'perch' ? fish.weightKg : 0,
                ambushPrey?.species.baseSpecies === 'perch' ? ambushPrey.weightKg : 0
              ),
              bestPerchCm: Math.max(
                v15Prof.bestPerchCm,
                fish.species.baseSpecies === 'perch' ? fish.lengthCm : 0,
                ambushPrey?.species.baseSpecies === 'perch' ? ambushPrey.lengthCm : 0
              ),
              bestPikeKg: Math.max(
                v15Prof.bestPikeKg,
                fish.species.baseSpecies === 'pike' ? fish.weightKg : 0,
                ambushPrey?.species.baseSpecies === 'pike' ? ambushPrey.weightKg : 0
              ),
              bestPikeCm: Math.max(
                v15Prof.bestPikeCm,
                fish.species.baseSpecies === 'pike' ? fish.lengthCm : 0,
                ambushPrey?.species.baseSpecies === 'pike' ? ambushPrey.lengthCm : 0
              ),
            };
            const termWornMsgs: string[] = [];
            if (ld.leader.id !== 'none') {
              const ldDmg =
                4 + (fish.species.hasRazorTeeth ? 5 : 0) + Math.min(8, Math.round(fish.weightKg * 1.1));
              const ldWear = damageLeaderDurability(
                updatedProf,
                ld.leader.id,
                ldDmg,
                latestPropsRef.current.activeLeaderInstance?.instanceId
              );
              updatedProf = ldWear.profile;
              if (ldWear.wornOut) {
                termWornMsgs.push(
                  latestPropsRef.current.t('toast.woreOutItem', {
                    item: ld.leader.name,
                    left: ldWear.remainingQty,
                  })
                );
              }
            }
            if (ld.lure.supportsRig && ld.rig.id !== 'direct') {
              const rgDmg = 5 + Math.min(7, Math.round(fish.weightKg * 0.9));
              const rgWear = damageRigDurability(
                updatedProf,
                ld.rig.id,
                rgDmg,
                latestPropsRef.current.activeRigInstance?.instanceId
              );
              updatedProf = rgWear.profile;
              if (rgWear.wornOut) {
                termWornMsgs.push(
                  latestPropsRef.current.t('toast.woreOutItem', {
                    item: ld.rig.name,
                    left: rgWear.remainingQty,
                  })
                );
              }
            }
            if (fish.species.id === 'santa_carpussy') {
              santaCarpussyAvailableRef.current = false;
              updatedProf = { ...updatedProf, santaCarpussy2027Caught: true };
              void markSantaCarpussy2027Claimed(updatedProf.playerId, updatedProf.name);
            }
            // Momentum Gearbox: increment streak stack (max 5) on landed catch
            if (rpgEnd.mythicReelMomentum) {
              s.momentumStacks = Math.min(5, s.momentumStacks + 1);
            }
            // Echo Spool: spawn a 90s Echo Buoy on Big/Trophy landing (up to 3x escalating chain)
            if (
              rpgEnd.mythicReelEchoSpool &&
              (sizeCategory === 'big' || sizeCategory === 'trophy') &&
              fish.species.id !== 'goldfish' &&
              fish.species.id !== 'santa_carpussy'
            ) {
              if (s.echoCatchChain >= 3) {
                s.echoCatchChain = 0;
                s.echoBuoy = null;
              } else {
                const echoDist = Math.max(6, Math.min(24, fish.distanceM > 4 ? fish.distanceM : 12));
                const echoYaw = totalYaw + (Math.random() - 0.5) * 0.16;
                s.echoBuoy = {
                  x: sp.x - Math.sin(echoYaw) * echoDist,
                  z: sp.z - Math.cos(echoYaw) * echoDist,
                  radiusM: 3.6,
                  timerS: 90,
                  maxTimerS: 90,
                  chain: s.echoCatchChain + 1,
                  speciesId: fish.species.id,
                  minLengthCm: fish.lengthCm,
                };
                s.echoCatchChain = 0;
                showToast(
                  latestPropsRef.current.t('hud.echoChain', {
                    c: s.echoBuoy.chain,
                    s: 90,
                  }),
                  'info',
                  4200
                );
              }
            } else {
              s.echoCatchChain = 0;
            }
            // Vault Forger: Trophy catch proc (free 5-key crate OR +1 Set Pity all crates + free reroll token every 10 Trophies)
            if (rpgEnd.mythicReelVaultForger && sizeCategory === 'trophy' && !challengePotMode) {
              const vfRes = applyVaultForgerTrophyProc(updatedProf);
              updatedProf = vfRes.profile;
              if (vfRes.freeCrateReward) {
                showToast(
                  latestPropsRef.current.t('toast.vaultForgerCrate', {
                    name: vfRes.freeCrateReward.name,
                  }),
                  'success',
                  5600
                );
              } else if (vfRes.pityBoosted) {
                showToast(latestPropsRef.current.t('toast.vaultForgerPity'), 'info', 4200);
              }
              if (vfRes.earnedRerollToken) {
                showToast(latestPropsRef.current.t('toast.vaultForgerToken'), 'success', 4800);
              }
            }
            updateProfile(updatedProf);
            if (termWornMsgs.length > 0) {
              showToast(termWornMsgs.join(' · '), 'warn', 3800);
            }
            if (ctRes.newlyCompletedCount > 0) {
              showToast(latestPropsRef.current.t('toast.contractComplete'), 'success', 3800);
            } else if (fpRes.newStamp) {
              const sizeKey =
                sizeCategory === 'trophy'
                  ? 'toast.sizeTrophy'
                  : sizeCategory === 'big'
                  ? 'toast.sizeBig'
                  : 'toast.sizeSmall';
              showToast(
                latestPropsRef.current.t('toast.fishpediaStamp', {
                  size: latestPropsRef.current.t(sizeKey),
                }),
                'info',
                3000
              );
            }

            const bonusNotes: string[] = [];
            if (doubled) bonusNotes.push(latestPropsRef.current.t('toast.bonusDoublePayout'));
            if (dropRes.drops.keysFound > 0) {
              bonusNotes.push(
                dropRes.drops.keysFound > 1
                  ? latestPropsRef.current.t('toast.bonusKeys', { count: dropRes.drops.keysFound })
                  : latestPropsRef.current.t('toast.bonusKeyOne')
              );
            }
            if (dropRes.drops.bonusLure) {
              const bl = dropRes.drops.bonusLure;
              const statTxt = bl.stats.map((x) => formatLureStatLabel(x)).join(', ');
              bonusNotes.push(
                `🎁 [${translateRarity(bl.rarity, latestPropsRef.current.lang).toUpperCase()}] ${bl.lure.name} ×${bl.qty}${statTxt ? ` (${statTxt})` : ''}`
              );
            }
            if (dropRes.drops.giantDrops && dropRes.drops.giantDrops.length > 0) {
              bonusNotes.push(
                latestPropsRef.current.t('toast.bonusGiantDrops', {
                  count: dropRes.drops.giantDrops.length,
                })
              );
            }
            if (dropRes.drops.specimenDrops && dropRes.drops.specimenDrops.length > 0) {
              bonusNotes.push(
                latestPropsRef.current.t('toast.bonusSpecimenDrops', {
                  count: dropRes.drops.specimenDrops.length,
                })
              );
            }
            if (
              fish.species.id === 'santa_carpussy' &&
              dropRes.drops.mythicRigDrop &&
              dropRes.drops.goldfishBundle?.length
            ) {
              playLootboxRevealSfx('mythic');
              const mDrop = dropRes.drops.mythicRigDrop;
              const isLeaderDrop = mDrop.kind === 'leader';
              showToast(
                `🎅 Santa Carpussy! +1 Mythic ${isLeaderDrop ? mDrop.name : `${mDrop.weightG}g ${mDrop.name}`} + ${dropRes.drops.keysFound} keys & ${dropRes.drops.goldfishBundle.length} jackpot drops!`,
                'success',
                8000
              );
            } else if (dropRes.drops.mythicRigDrop) {
              playLootboxRevealSfx('mythic');
              const mDrop = dropRes.drops.mythicRigDrop;
              const tFn = latestPropsRef.current.t;
              const dropTitle =
                mDrop.kind === 'rod'
                  ? tFn('catch.mythicRodDrop')
                  : mDrop.kind === 'reel'
                  ? tFn('catch.mythicReelDrop')
                  : mDrop.kind === 'braid'
                  ? tFn('catch.mythicBraidDrop')
                  : mDrop.kind === 'leader'
                  ? tFn('catch.mythicLeaderDrop')
                  : tFn('catch.mythicDrop');
              const isGearOrLeader = mDrop.kind === 'rod' || mDrop.kind === 'reel' || mDrop.kind === 'braid' || mDrop.kind === 'leader';
              showToast(
                hardcoreChallengeMode
                  ? isGearOrLeader
                    ? tFn('toast.escrowedMythicLeader', { name: mDrop.name })
                    : tFn('toast.escrowedMythic', { w: mDrop.weightG, name: mDrop.name })
                  : isGearOrLeader
                  ? `${dropTitle} ${mDrop.name}`
                  : `${dropTitle} ${mDrop.weightG}g ${mDrop.name}`,
                'success',
                7000
              );
            } else if (dropRes.drops.goldfishBundle && dropRes.drops.goldfishBundle.length > 0) {
              showToast(
                hardcoreChallengeMode
                  ? latestPropsRef.current.t('toast.escrowedGoldfish', {
                      keys: dropRes.drops.keysFound,
                      count: dropRes.drops.goldfishBundle.length,
                    })
                  : latestPropsRef.current.t('toast.mythicGoldfishDrop', {
                      keys: dropRes.drops.keysFound,
                      count: dropRes.drops.goldfishBundle.length,
                    }),
                'success',
                6500
              );
            } else if (bonusNotes.length > 0) {
              showToast(
                hardcoreChallengeMode
                  ? latestPropsRef.current.t('toast.escrowedPoolBanner', {
                      notes: bonusNotes.join(' · '),
                    })
                  : latestPropsRef.current.t('toast.lootDropBanner', {
                      notes: bonusNotes.join(' · '),
                    }),
                hardcoreChallengeMode ? 'warn' : 'success',
                5200
              );
            }

            // Submit catch(es) to Firebase species Leaderboard & per-lake cumulative length leaderboard
            const toLbBucket = (base: FishSpeciesSpec['baseSpecies']): LeaderboardSpeciesBucket =>
              base === 'perch'
                ? 'perch'
                : base === 'pike'
                ? 'pike'
                : base === 'zander'
                ? 'zander'
                : base === 'wels_catfish'
                ? 'catfish'
                : 'other';
            const caughtAtNow = Date.now();
            const lbPromises: Array<Promise<boolean>> = [
              submitLeaderboardEntry({
                lakeId: activeLakeId,
                playerId: updatedProf.playerId,
                playerName: updatedProf.name,
                species: makeLeaderboardSpeciesKey(activeLakeId, toLbBucket(fish.species.baseSpecies)),
                speciesLabel: fish.species.name,
                weightKg: fish.weightKg,
                lengthCm: fish.lengthCm,
                lureName: ld.lure.name,
                colorName: colorSpec.shortName,
                spotLabel: sp.label,
                caughtAt: caughtAtNow,
              }),
              recordLakeCatchLength(
                updatedProf.playerId,
                updatedProf.name,
                Number((fish.lengthCm + (ambushPrey?.lengthCm ?? 0)).toFixed(1)),
                activeLakeId,
                ambushPrey ? 2 : 1
              ),
            ];
            if (ambushPrey) {
              lbPromises.push(
                submitLeaderboardEntry({
                  lakeId: activeLakeId,
                  playerId: updatedProf.playerId,
                  playerName: updatedProf.name,
                  species: makeLeaderboardSpeciesKey(
                    activeLakeId,
                    toLbBucket(ambushPrey.species.baseSpecies)
                  ),
                  speciesLabel: ambushPrey.species.name,
                  weightKg: ambushPrey.weightKg,
                  lengthCm: ambushPrey.lengthCm,
                  lureName: ld.lure.name,
                  colorName: colorSpec.shortName,
                  spotLabel: sp.label,
                  caughtAt: caughtAtNow + 1,
                })
              );
            }
            Promise.all(lbPromises).then(() => {
              fetchPlayerBestRecordRank(updatedProf.playerId, activeLakeId).then((r) =>
                setRecordRank(r)
              );
            });

            // Broadcast catch to party teammates, add fish value to pot & count toward active challenge!
            const curParty = latestPropsRef.current.activeParty;
            const ch = curParty?.challenge;
            const isChallengeCatchNow = Boolean(
              curParty &&
                ch &&
                ch.status === 'active' &&
                ch.participantIds.includes(updatedProf.playerId) &&
                !(ch.forfeitedIds ?? []).includes(updatedProf.playerId) &&
                caughtAtNow >= (ch.countdownEndsAt ?? 0) &&
                caughtAtNow <= (ch.endsAt ?? Infinity)
            );
            if (curParty) {
              const myMember = curParty.members[updatedProf.playerId];
              const eligibleLengths: number[] = [];
              if (isChallengeCatchNow && ch) {
                const caughtList = ambushPrey ? [fish, ambushPrey] : [fish];
                for (const cf of caughtList) {
                  if (ch.ruleMode === 'total_cm' || cf.species.baseSpecies === ch.targetSpecies) {
                    eligibleLengths.push(Number(cf.lengthCm.toFixed(1)));
                  }
                }
              }
              recordPartyCatch(
                curParty.id,
                {
                  id: `pc_${caughtAtNow}_${Math.random().toString(36).slice(2, 6)}`,
                  playerId: updatedProf.playerId,
                  playerName: updatedProf.name,
                  colorSlot: myMember?.colorSlot ?? 0,
                  speciesBase: fish.species.baseSpecies,
                  speciesLabel: ambushPrey
                    ? `${fish.species.name} & ${ambushPrey.species.name}`
                    : fish.species.name,
                  lengthCm: Number((fish.lengthCm + (ambushPrey?.lengthCm ?? 0)).toFixed(1)),
                  weightKg: Number((fish.weightKg + (ambushPrey?.weightKg ?? 0)).toFixed(2)),
                  caughtAt: caughtAtNow,
                },
                eligibleLengths,
                isChallengeCatchNow ? totalSellPriceFc : 0,
                hardcoreChallengeMode ? hcLootDelta : null
              );
            }
            void claimNewYear2027FirstCatch(updatedProf.playerId, updatedProf.name).then(
              (won) => {
                if (won) setNyFireworksActive(true);
              }
            );
          }

          const isTrophy = sizeCategory === 'trophy';
          if (isTrophy && Math.random() < 0.02) {
            setAriNaninaActive(true);
            if (ariNaninaTimerRef.current) window.clearTimeout(ariNaninaTimerRef.current);
            ariNaninaTimerRef.current = window.setTimeout(() => {
              setAriNaninaActive(false);
            }, 2000);
          }
          setCaughtShowcase({
            speciesId: fish.species.id,
            speciesName: fish.species.name,
            baseSpecies: fish.species.baseSpecies,
            lengthCm: fish.lengthCm,
            weightKg: fish.weightKg,
            sellPriceFc: displaySellFc,
            predatorSellPriceFc: ambushPrey ? sellPriceFc : undefined,
            ambushPrey: ambushPrey
              ? {
                  speciesId: ambushPrey.species.id,
                  speciesName: ambushPrey.species.name,
                  baseSpecies: ambushPrey.species.baseSpecies,
                  sizeCategory: preySizeCategory,
                  lengthCm: ambushPrey.lengthCm,
                  weightKg: ambushPrey.weightKg,
                  sellPriceFc: preySellPriceFc,
                  isTandem: ambushPrey.isTandem,
                }
              : undefined,
            recordBonusPct,
            recordRank: activeRank,
            challengePotMode,
            sizeCategory,
            isTrophy,
            bonusDrops: caughtBonusDrops,
            lureName: ld.lure.name,
            colorName: colorSpec.name,
            rigName: ld.rig.name,
            rodName: `${ld.rod.brand} ${ld.rod.name}`,
            reelName: `${ld.reel.name} ${ld.gearRatio.code}`,
            braidLabel: ld.braid.label,
            leaderName: ld.leader.name,
            spotLabel: sp.label,
            depthM: Math.max(0.5, s.bottomDepthM),
            waterTempC: scSnap.waterTempC,
            weatherLabel: scSnap.weatherLabel,
            timestamp: ts,
          });
          resetToIdle();
        }
      }

      s.prevLureX = lureWorldX;
      s.prevLureZ = lureWorldZ;

      // Push live visual state to Three.js scene
      if (sceneRef.current) {
        const visual: SceneVisualState = {
          spot: sp,
          aimYawOffsetRad: activeCastYawOffset,
          lookYawOffsetRad,
          lookPitchOffsetRad: s.gyroPitch,
          touchLookYawOffsetRad: s.fightLookYawOffsetRad,
          touchLookPitchOffsetRad: s.fightLookPitchOffsetRad,
          loadout: ld,
          rodInstance: latestPropsRef.current.activeRodInstance,
          reelInstance: latestPropsRef.current.activeReelInstance,
          lureChameleon: latestPropsRef.current.rpgBonuses.lureChameleon,
          activity: actLvl,
          overallActivityScore: scSnap.overallActivityScore,
          weather: {
            condition: scSnap.weatherCondition,
            cloudCoverPct: scSnap.cloudCoverPct,
            windSpeedKmh: scSnap.windSpeedKmh,
            lightPhase: scSnap.lightPhase,
          },
          phase: s.phase,
          isReeling: s.primaryHeld && (s.phase === 'in_water' || s.phase === 'fight'),
          retrieveSpeed: retSpd,
          fightReelBoost: s.phase === 'fight' && s.primaryHeld ? s.fightReelBoost : 0,
          crosshairDistanceM: s.crosshairDistanceM,
          goldenRing: s.goldenRingActive
            ? {
                active: true,
                x: s.goldenRingX,
                z: s.goldenRingZ,
                radiusM: s.goldenRingRadiusM,
                remainingFrac: Math.max(0, Math.min(1, s.goldenRingTimerS / 5.0)),
              }
            : undefined,
          sonarHotspots:
            s.sonarHotspots.length > 0 ? s.sonarHotspots : undefined,
          echoBuoy: s.echoBuoy
            ? {
                x: s.echoBuoy.x,
                z: s.echoBuoy.z,
                radiusM: s.echoBuoy.radiusM,
                remainingFrac: Math.max(0, Math.min(1, s.echoBuoy.timerS / s.echoBuoy.maxTimerS)),
                chain: s.echoBuoy.chain,
              }
            : null,
          lureWorldPos: {
            x: lureWorldX,
            y:
              lureWorldY < 0 && fallbackMeshFloor !== null && fallbackMeshFloor !== undefined
                ? Math.max(lureWorldY, -(fallbackMeshFloor - 0.04))
                : lureWorldY,
            z: lureWorldZ,
          },
          lureVisible,
          rodBendLoad: s.rodBendLoad,
          rodLateralLoad: s.rodLateralLoad,
          rodShakeAmplitude: s.rodShakeAmplitude,
          lureWobbleAmplitude: wobblingHardbaitNow
            ? s.lureWobbleAmp
            : (s.lureWobbleAmp = Math.max(0, s.lureWobbleAmp - dt * 6.5)),
          lureWobbleFreqHz: s.lureWobbleFreqHz,
          tipBiteDip: s.tipBiteDip,
          rodPitchImpulse: s.rodPitchImpulse + s.gyroPitch * 0.65,
          rodRollImpulse: s.rodRollImpulse + s.gyroRoll * 0.55,
          rodYawGyro: s.gyroYaw - s.castGyroYaw,
          rodTipResponsiveness: ph.rodTipResponsiveness,
          rodFlickSeq: s.rodFlickSeq,
          rodFlickStrength: s.rodFlickStrength,
          rodFlickLateral: s.rodFlickLateral,
          rodFlickIsMicro: s.rodFlickIsMicro,
          rigTotalWeightG: ph.totalWeightG,
          lineSlack,
          rodBroken: broken,
          splashPulse: s.splashPulse,
          fishVisual: s.hookedFish
            ? {
                speciesId: s.hookedFish.species.baseSpecies,
                lengthCm: s.hookedFish.lengthCm,
                weightKg: s.hookedFish.weightKg,
                headingYaw: s.fishHeadingYaw,
                isBursting: s.hookedFish.isBursting,
                isRunningAway: s.fishFacingMode === 'away',
                isFatigued: s.hookedFish.isFatigued,
                isCandling: Boolean(s.hookedFish.isCandling),
                candleProgress: s.hookedFish.isCandling
                  ? Math.max(
                      0,
                      Math.min(
                        1,
                        1 -
                          (s.hookedFish.candleTimer ?? 0) /
                            (s.hookedFish.species.baseSpecies === 'brown_trout' ? 1.45 : 1.83)
                      )
                    )
                  : 0,
                lateralVelRad: s.hookedFish.lateralVelRad,
              }
            : null,
          partyMembers: latestPropsRef.current.partyMembersVisual,
        };
        sceneRef.current.updateState(visual);
      }

      // Sync lightweight HUD state (~24Hz active / throttled & change-gated while idle to avoid React stalls)
      const hudInterval = s.phase === 'idle' && !s.goldenRingActive && !s.echoBuoy ? 0.15 : 0.042;
      hudSyncAccum += dt;
      if (hudSyncAccum >= hudInterval) {
        hudSyncAccum = 0;
        const shouldSync =
          s.phase !== 'idle' ||
          s.goldenRingActive ||
          s.goldenCastActive ||
          Boolean(s.echoBuoy) ||
          s.phase !== lastHudPhase ||
          Number.isNaN(lastHudYaw) ||
          Math.abs(totalYaw - lastHudYaw) > 0.04 ||
          Math.abs(s.bottomDepthM - lastHudBottomDepth) > 0.05 ||
          Number.isNaN(lastHudSpotX) ||
          Math.hypot(sp.x - lastHudSpotX, sp.z - lastHudSpotZ) > 0.25;
        if (shouldSync) {
          lastHudPhase = s.phase;
          lastHudYaw = totalYaw;
          lastHudBottomDepth = s.bottomDepthM;
          lastHudSpotX = sp.x;
          lastHudSpotZ = sp.z;
          const activeTechnique: FishingTechniqueInfo | null =
            s.phase === 'in_water' || s.phase === 'bite'
              ? detectFishingTechnique(
                  ld,
                  ph,
                  s.primaryHeld && s.phase === 'in_water',
                  retSpd,
                  s.pauseDurationS,
                  s.lastJigStrength,
                  s.recentJigEnergy,
                  s.lureDepthM,
                  s.bottomDepthM,
                  s.onBottom
                )
              : null;
          setHudState({
            phase: s.phase,
            crosshairDistanceM: s.crosshairDistanceM,
            lureDistanceM: s.lureDistanceM,
            lureDepthM: s.lureDepthM,
            bottomDepthM: s.bottomDepthM,
            onBottom: s.onBottom,
            tensionKg: s.tensionKg,
            hookedFish: s.hookedFish ? { ...s.hookedFish } : null,
            isPumpingRod: s.isPumpingRod,
            isPumpAndReelDanger: s.isPumpAndReelDanger,
            castYawRad: totalYaw,
            spotX: sp.x,
            spotZ: sp.z,
            snagProgress: s.snagProgress,
            snagOverloadPct: Math.min(100, Math.round((s.snagOverloadS / 1.15) * 100)),
            snagSeverity: s.snagSeverity,
            activeTechnique,
            goldenRingLive: s.goldenRingActive,
            goldenRingTimeLeftS: s.goldenRingActive ? Math.max(0, s.goldenRingTimerS) : 0,
            goldenCastActive: s.goldenCastActive,
            eventGoldenRingCatches: s.eventGoldenRingCatches,
            momentumStacks: s.momentumStacks,
            echoBuoyHud: s.echoBuoy
              ? { chain: s.echoBuoy.chain, timeLeftS: Math.max(0, s.echoBuoy.timerS) }
              : null,
            biteSpeciesHint: s.biteSpecies
              ? s.biteSpecies.biteStyle === 'nibble'
                ? 'Light Nibble'
                : 'Heavy Strike'
              : null,
          });
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, resetToIdle, showToast, updateProfile, sampleUnifiedDepthAt]);

  const handleBuyStarterBundle = useCallback(
    (bundleId: StarterBundleId) => {
      if (!profile) return;
      const res = purchaseStarterBundle(profile, bundleId);
      if (res.error) {
        playErrorSfx();
        showToast(res.error, 'warn', 3200);
        return;
      }
      playPurchaseSfx();
      setRodInstanceId(res.lastLoadout.rodInstanceId);
      setReelInstanceId(res.lastLoadout.reelInstanceId);
      setBraidInstanceId(res.lastLoadout.braidInstanceId);
      setLeaderInstanceId(res.lastLoadout.leaderInstanceId);
      setRigInstanceId(res.lastLoadout.rigInstanceId);
      setLureStackKey(res.lastLoadout.lureStackKey);
      setRodBroken(false);
      updateProfile(res.profile);
      setLoadout((cur) => applySavedLoadoutIds(res.profile, cur, res.lastLoadout));
      setShowShop(false);
      showToast(
        t('toast.equippedStarter', {
          bundle: bundleId.toUpperCase(),
          fc: res.costFc.toLocaleString(),
        }),
        'success',
        3200
      );
    },
    [profile, showToast, updateProfile]
  );

  const handleSellItem = useCallback(
    (
      kind: SellableGearKind,
      id: string,
      colorId?: string,
      instanceOrStackKey?: string,
      sellAll = false
    ) => {
      if (!profile) return;
      const res = sellOwnedItem(profile, kind, id, colorId, instanceOrStackKey, sellAll);
      if (res.error) {
        playErrorSfx();
        showToast(res.error, 'warn', 2800);
        return;
      }
      playCoinsSfx();
      updateProfile(res.profile);
      showToast(t('toast.soldItem', { fc: res.refundFc.toLocaleString() }), 'success', 2600);
    },
    [profile, showToast, updateProfile]
  );

  const handleSellLootboxItems = useCallback(
    (
      targets: Array<{
        slot: 'primary' | 'bonusLure' | 'secondBonusLure' | 'bonusTerminal' | 'bonusBraid';
        kind: SellableGearKind;
        id: string;
        colorId?: string;
        instanceOrStackKey?: string;
        sellAll?: boolean;
      }>
    ) => {
      if (!profile || targets.length === 0) {
        return { ok: false, soldCount: 0, totalFc: 0, soldSlots: [] as Array<'primary' | 'bonusLure' | 'secondBonusLure' | 'bonusTerminal' | 'bonusBraid'> };
      }
      let working = profile;
      let totalFc = 0;
      let soldCount = 0;
      let lastError: string | undefined;
      const soldSlots: Array<'primary' | 'bonusLure' | 'secondBonusLure' | 'bonusTerminal' | 'bonusBraid'> = [];
      for (const item of targets) {
        const res = sellOwnedItem(
          working,
          item.kind,
          item.id,
          item.colorId,
          item.instanceOrStackKey,
          Boolean(item.sellAll)
        );
        if (res.error || res.refundFc <= 0) {
          lastError = res.error;
          continue;
        }
        working = res.profile;
        totalFc += res.refundFc;
        soldCount += 1;
        soldSlots.push(item.slot);
      }
      if (soldCount === 0) {
        playErrorSfx();
        if (lastError) showToast(lastError, 'warn', 2800);
        return { ok: false, soldCount: 0, totalFc: 0, soldSlots: [] };
      }
      playCoinsSfx();
      updateProfile(working);
      showToast(
        soldCount === 1
          ? t('toast.soldItem', { fc: totalFc.toLocaleString() })
          : t('toast.soldLootboxAll', { n: soldCount, fc: totalFc.toLocaleString() }),
        'success',
        2800
      );
      return { ok: true, soldCount, totalFc, soldSlots };
    },
    [profile, showToast, updateProfile, t]
  );

  const handleUpgradeGear = useCallback(
    (kind: 'rod' | 'reel', instanceId: string, slotId: string, optionId: string) => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const promoteBonus = computeFishpediaMasteryBonuses(profile.fishpedia).workshopPromotePct;
      const res = applyGearUpgrade(profile, kind, instanceId, slotId, optionId, promoteBonus);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      updateProfile(res.profile);
      if (res.promoted && res.newRarity) {
        triggerCatchHaptic();
        showToast(
          t('toast.upgradePromoted', { rarity: translateRarity(res.newRarity, lang).toUpperCase() }),
          'success',
          3800
        );
      } else {
        triggerJigFlickHaptic(0.55, 0.9);
      }
      return {
        ok: true,
        promoted: res.promoted,
        newRarity: res.newRarity,
        newStat: res.newStat,
      };
    },
    [profile, showToast, updateProfile]
  );

  const handleRerollGearStat = useCallback(
    (kind: 'rod' | 'reel', instanceId: string, statIndex: number) => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const useFreeToken = (profile.freeRerollTokens ?? 0) > 0;
      const res = rerollGearInstanceStat(profile, kind, instanceId, statIndex, { useFreeToken });
      if (res.error) return { ok: false, error: res.error };
      updateProfile(res.profile);
      triggerJigFlickHaptic(0.6, 0.9);
      return { ok: true, newStat: res.newStat, costFc: res.costFc };
    },
    [profile, updateProfile]
  );

  const handleFuseGearDuplicate = useCallback(
    (kind: 'rod' | 'reel', targetInstanceId: string, donorInstanceId: string) => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const equippedId =
        kind === 'rod' ? activeRodInstance?.instanceId : activeReelInstance?.instanceId;
      const res = fuseGearDuplicate(profile, kind, targetInstanceId, donorInstanceId, equippedId);
      if (res.error) return { ok: false, error: res.error };
      updateProfile(res.profile);
      triggerCatchHaptic();
      return {
        ok: true,
        newTemperLevel: res.newTemperLevel,
        refundFc: res.refundFc,
        costFc: res.costFc,
      };
    },
    [activeReelInstance?.instanceId, activeRodInstance?.instanceId, profile, updateProfile]
  );

  const handleBlackMarketExchange = useCallback(
    (
      category: BlackMarketCategory,
      itemKeys: string[]
    ): { ok: boolean; result?: BlackMarketResultItem; error?: string } => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const res = exchangeBlackMarketItems(profile, category, itemKeys, {
        braidInstanceId: activeBraidInstance?.instanceId,
        leaderInstanceId: activeLeaderInstance?.instanceId,
        rigInstanceId: activeRigInstance?.instanceId,
        lureStackKey: activeLureStackObj?.stackKey,
      });
      if (res.error || !res.result) {
        return { ok: false, error: res.error ?? 'Exchange failed.' };
      }
      updateProfile(res.profile);
      triggerCatchHaptic();
      return { ok: true, result: res.result };
    },
    [
      activeBraidInstance?.instanceId,
      activeLeaderInstance?.instanceId,
      activeLureStackObj?.stackKey,
      activeRigInstance?.instanceId,
      profile,
      updateProfile,
    ]
  );

  const handleEquipBlackMarketResult = useCallback(
    (result: BlackMarketResultItem) => {
      if (!profile) return;
      let nextLd = { ...loadout };
      let nextBraidId = activeBraidInstance?.instanceId;
      let nextLeaderId = activeLeaderInstance?.instanceId;
      let nextRigId = activeRigInstance?.instanceId;
      let nextLureKey = activeLureStackObj?.stackKey;
      let clearKey = '';
      let equippedLabel = result.name;
      let swappedRig = false;
      let swappedLeader = false;

      let bmPreferredSlot: 'braid' | 'rig' | 'leader' | undefined;
      if (result.kind === 'braid' && result.braidInstance) {
        const braid = BRAIDS.find((b) => b.id === result.baseId);
        if (!braid) return;
        nextLd = { ...nextLd, braid };
        nextBraidId = result.braidInstance.instanceId;
        clearKey = makeNewItemKey('braid', nextBraidId);
        equippedLabel = `${braid.brand} ${braid.label}`;
        bmPreferredSlot = 'braid';
      } else if (result.kind === 'rig' && result.rigInstance) {
        const rig = RIGS.find((r) => r.id === result.baseId);
        if (!rig) return;
        nextLd = { ...nextLd, rig };
        if (result.rigInstance.weightId) {
          const wSpec = WEIGHTS.find((w) => w.id === result.rigInstance!.weightId);
          if (wSpec) nextLd = { ...nextLd, weight: wSpec };
        }
        nextRigId = result.rigInstance.instanceId;
        clearKey = makeNewItemKey('rig', nextRigId);
        equippedLabel = rig.name;
        bmPreferredSlot = 'rig';
      } else if (result.kind === 'leader' && result.leaderInstance) {
        const leader = LEADERS.find((l) => l.id === result.baseId);
        if (!leader) return;
        nextLd = { ...nextLd, leader };
        nextLeaderId = result.leaderInstance.instanceId;
        clearKey = makeNewItemKey('leader', nextLeaderId);
        equippedLabel = leader.name;
        bmPreferredSlot = 'leader';
      } else if (result.kind === 'lure' && result.lureStackKey && result.lureColorId) {
        const lure = LURES.find((l) => l.id === result.baseId);
        if (!lure) return;
        nextLd = { ...nextLd, lure, lureColorId: result.lureColorId };
        nextLureKey = result.lureStackKey;
        setLureStackKey(nextLureKey);
        if (!lure.supportsRig) {
          nextRigId = undefined;
          setRigInstanceId(undefined);
        }
        clearKey = makeNewItemKey('lure', nextLureKey);
        equippedLabel = lure.name;
      } else {
        return;
      }

      const bmEnforced = enforceSingleMythicLoadout(
        profile,
        nextLd,
        {
          rodInstanceId: activeRodInstance?.instanceId,
          reelInstanceId: activeReelInstance?.instanceId,
          braidInstanceId: nextBraidId,
          leaderInstanceId: nextLeaderId,
          rigInstanceId: nextRigId,
        },
        bmPreferredSlot
      );
      nextLd = bmEnforced.loadout;
      const finalBmIds = bmEnforced.ids;
      setRodInstanceId(finalBmIds.rodInstanceId);
      setReelInstanceId(finalBmIds.reelInstanceId);
      setBraidInstanceId(finalBmIds.braidInstanceId);
      setLeaderInstanceId(finalBmIds.leaderInstanceId);
      setRigInstanceId(finalBmIds.rigInstanceId);
      swappedRig = bmEnforced.swappedSlots.includes('rig');
      swappedLeader = bmEnforced.swappedSlots.includes('leader');
      const swappedOther = bmEnforced.swappedSlots.some(
        (sl) => sl === 'rod' || sl === 'reel' || sl === 'braid'
      );

      setLoadout(nextLd);
      const cleared = clearKey ? clearNewItemKeys(profile, [clearKey]) : profile;
      updateProfile({
        ...cleared,
        lastLoadout: extractLoadoutIds(nextLd, {
          rodInstanceId: finalBmIds.rodInstanceId,
          reelInstanceId: finalBmIds.reelInstanceId,
          braidInstanceId: finalBmIds.braidInstanceId,
          leaderInstanceId: finalBmIds.leaderInstanceId,
          rigInstanceId: finalBmIds.rigInstanceId,
          lureStackKey: nextLureKey,
        }),
        updatedAt: Date.now(),
      });
      if (swappedOther) {
        showToast(t('toast.mythicSwapGeneric'), 'info', 3600);
      } else if (swappedRig) {
        showToast(t('toast.mythicSwapRig'), 'info', 3600);
      } else if (swappedLeader) {
        showToast(t('toast.mythicSwapLeader'), 'info', 3600);
      } else {
        showToast(t('toast.equippedItem', { name: equippedLabel }), 'success', 2000);
      }
    },
    [
      activeBraidInstance?.instanceId,
      activeLeaderInstance,
      activeLureStackObj?.stackKey,
      activeReelInstance?.instanceId,
      activeRigInstance,
      activeRodInstance?.instanceId,
      loadout,
      profile,
      showToast,
      t,
      updateProfile,
    ]
  );

  const handleBuyKeys = useCallback(
    (packId: string): { ok: boolean; error?: string; addedKeys?: number } => {
      if (!profile) return { ok: false, error: 'Profile not loaded.' };
      const res = purchaseLootboxKeys(profile, packId);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      updateProfile(res.profile);
      triggerJigFlickHaptic(0.5, 0.85);
      showToast(
        t('toast.boughtKeys', { count: res.addedKeys }),
        'success',
        2400
      );
      return { ok: true, addedKeys: res.addedKeys };
    },
    [profile, showToast, updateProfile]
  );

  const handleOpenLootbox = useCallback(
    (crateId: LootboxCrateId): { reward?: LootboxReward; error?: string } => {
      if (!profile) return { error: 'Profile not loaded.' };
      const res = openLootbox(profile, crateId);
      if (res.error || !res.reward) {
        return { error: res.error ?? 'Could not open crate.' };
      }
      updateProfile(res.profile);
      triggerBiteHaptic(
        res.reward.rarity === 'unique' || res.reward.rarity === 'set' || Boolean(res.reward.mythicRigDrop)
          ? 'strike'
          : 'nibble',
        0.95
      );
      return { reward: res.reward };
    },
    [profile, updateProfile]
  );

  const handleOpenMultipleLootboxes = useCallback(
    (crateId: LootboxCrateId, count: number): { rewards?: LootboxReward[]; error?: string } => {
      if (!profile) return { error: 'Profile not loaded.' };
      const res = openMultipleLootboxes(profile, crateId, count);
      if (res.error || !res.rewards || res.rewards.length === 0) {
        return { error: res.error ?? 'Could not open crates.' };
      }
      updateProfile(res.profile);
      const hasBigHit = res.rewards.some(
        (r) => r.rarity === 'unique' || r.rarity === 'set' || Boolean(r.mythicRigDrop)
      );
      triggerBiteHaptic(hasBigHit ? 'strike' : 'nibble', 1.0);
      return { rewards: res.rewards };
    },
    [profile, updateProfile]
  );

  const handleEquipLootboxReward = useCallback(
    (
      reward: LootboxReward,
      equipBonusLure = false,
      opts?: { skipPrimary?: boolean; skipBonusLure?: boolean; skipBonusBraid?: boolean }
    ) => {
      if (!profile) return;
      let nextLoadout = loadout;
      let nextRodInstId = rodInstanceId;
      let nextReelInstId = reelInstanceId;
      let nextBraidInstId = braidInstanceId;
      let nextLeaderInstId = leaderInstanceId;
      let nextRigInstId = rigInstanceId;
      let nextLureKey = lureStackKey;
      const equippedNames: string[] = [];

      let lbPreferredSlot: 'rod' | 'reel' | 'braid' | undefined;
      if (!opts?.skipPrimary && reward.kind === 'rod' && reward.instance) {
        const rod = RODS.find((r) => r.id === reward.baseId);
        if (rod) {
          nextLoadout = { ...nextLoadout, rod };
          nextRodInstId = reward.instance.instanceId;
          setRodBroken(false);
          equippedNames.push(rod.name);
          lbPreferredSlot = 'rod';
        }
      } else if (!opts?.skipPrimary && reward.kind === 'reel' && reward.instance) {
        const reel = REELS.find((r) => r.id === reward.baseId);
        if (reel) {
          nextLoadout = { ...nextLoadout, reel };
          nextReelInstId = reward.instance.instanceId;
          equippedNames.push(reel.name);
          lbPreferredSlot = 'reel';
        }
      } else if (!opts?.skipPrimary && reward.kind === 'braid' && reward.braidInstance) {
        const braid = BRAIDS.find((b) => b.id === reward.baseId);
        if (braid) {
          nextLoadout = { ...nextLoadout, braid };
          nextBraidInstId = reward.braidInstance.instanceId;
          equippedNames.push(`${braid.brand} ${braid.label}`);
          lbPreferredSlot = 'braid';
        }
      } else if (!opts?.skipPrimary && reward.kind === 'lure' && reward.lureStackKey && reward.lureColorId) {
        const lure = LURES.find((l) => l.id === reward.baseId);
        if (lure) {
          nextLoadout = { ...nextLoadout, lure, lureColorId: reward.lureColorId };
          nextLureKey = reward.lureStackKey;
          setLureStackKey(nextLureKey);
          if (!lure.supportsRig) {
            nextRigInstId = undefined;
            setRigInstanceId(undefined);
          }
          equippedNames.push(lure.name);
        }
      }

      if (equipBonusLure && !opts?.skipBonusBraid && reward.bonusBraid) {
        const bBraid = BRAIDS.find((b) => b.id === reward.bonusBraid!.baseId);
        if (bBraid) {
          nextLoadout = { ...nextLoadout, braid: bBraid };
          nextBraidInstId = reward.bonusBraid.braidInstance.instanceId;
          setBraidInstanceId(nextBraidInstId);
          equippedNames.push(`${bBraid.brand} ${bBraid.label}`);
        }
      }

      if (equipBonusLure && !opts?.skipBonusLure && reward.bonusLure) {
        const bLure = LURES.find((l) => l.id === reward.bonusLure!.baseId);
        if (bLure) {
          nextLoadout = {
            ...nextLoadout,
            lure: bLure,
            lureColorId: reward.bonusLure.lureColorId,
          };
          nextLureKey = reward.bonusLure.lureStackKey;
          setLureStackKey(nextLureKey);
          if (!bLure.supportsRig) {
            nextRigInstId = undefined;
            setRigInstanceId(undefined);
          }
          equippedNames.push(bLure.name);
        }
      }

      const resolved = resolveOwnedLoadout(profile, nextLoadout, nextLureKey, nextRigInstId);
      if (resolved.lure.supportsRig && resolved.rig.id !== 'direct') {
        const matchedRig =
          (nextRigInstId
            ? profile.rigInstances?.find(
                (i) => i.instanceId === nextRigInstId && i.baseId === resolved.rig.id && i.qty > 0
              )
            : undefined) ??
          profile.rigInstances?.find(
            (i) => i.baseId === resolved.rig.id && i.weightG === resolved.weight.grams && i.qty > 0
          );
        nextRigInstId = matchedRig?.instanceId;
        setRigInstanceId(nextRigInstId);
      } else {
        nextRigInstId = undefined;
        setRigInstanceId(undefined);
      }
      if (resolved.leader.id === 'none') {
        nextLeaderInstId = undefined;
        setLeaderInstanceId(undefined);
      }
      const lbEnforced = enforceSingleMythicLoadout(
        profile,
        resolved,
        {
          rodInstanceId: nextRodInstId,
          reelInstanceId: nextReelInstId,
          braidInstanceId: nextBraidInstId,
          leaderInstanceId: nextLeaderInstId,
          rigInstanceId: nextRigInstId,
        },
        lbPreferredSlot
      );
      const finalLbLoadout = lbEnforced.loadout;
      const finalLbIds = lbEnforced.ids;
      setRodInstanceId(finalLbIds.rodInstanceId);
      setReelInstanceId(finalLbIds.reelInstanceId);
      setBraidInstanceId(finalLbIds.braidInstanceId);
      setLeaderInstanceId(finalLbIds.leaderInstanceId);
      setRigInstanceId(finalLbIds.rigInstanceId);
      setLoadout(finalLbLoadout);
      const seenKeys: string[] = [];
      if (reward.kind === 'rod' && reward.instance) seenKeys.push(makeNewItemKey('rod', reward.instance.instanceId));
      else if (reward.kind === 'reel' && reward.instance) seenKeys.push(makeNewItemKey('reel', reward.instance.instanceId));
      else if (reward.kind === 'braid' && reward.braidInstance) seenKeys.push(makeNewItemKey('braid', reward.braidInstance.instanceId));
      else if (reward.kind === 'lure' && reward.lureStackKey) seenKeys.push(makeNewItemKey('lure', reward.lureStackKey));
      if (equipBonusLure && reward.bonusBraid) seenKeys.push(makeNewItemKey('braid', reward.bonusBraid.braidInstance.instanceId));
      if (equipBonusLure && reward.bonusLure) seenKeys.push(makeNewItemKey('lure', reward.bonusLure.lureStackKey));
      const clearedProfile = clearNewItemKeys(profile, seenKeys);
      updateProfile({
        ...clearedProfile,
        lastLoadout: extractLoadoutIds(finalLbLoadout, {
          rodInstanceId: finalLbIds.rodInstanceId,
          reelInstanceId: finalLbIds.reelInstanceId,
          braidInstanceId: finalLbIds.braidInstanceId,
          leaderInstanceId: finalLbIds.leaderInstanceId,
          rigInstanceId: finalLbIds.rigInstanceId,
          lureStackKey: nextLureKey,
        }),
        updatedAt: Date.now(),
      });
      setScreen('setup');
      showToast(
        lbEnforced.swappedSlots.length > 0
          ? t('toast.mythicSwapGeneric')
          : t('toast.equippedItem', {
              name: equippedNames.length > 0 ? equippedNames.join(' + ') : reward.name,
            }),
        lbEnforced.swappedSlots.length > 0 ? 'info' : 'success',
        lbEnforced.swappedSlots.length > 0 ? 3600 : 2600
      );
    },
    [profile, loadout, rodInstanceId, reelInstanceId, braidInstanceId, leaderInstanceId, rigInstanceId, lureStackKey, updateProfile, showToast]
  );

  const handledShowcaseRef = useRef<CaughtFishDetails | null>(null);

  const handleSellCaughtFish = useCallback(() => {
    clearPendingCatchPayout();
    if (!caughtShowcase || handledShowcaseRef.current === caughtShowcase) return;
    handledShowcaseRef.current = caughtShowcase;
    if (caughtShowcase.challengePotMode) {
      showToast(
        t('toast.savedToPot', {
          species: translateSpeciesName(caughtShowcase.speciesName, lang),
          fc: caughtShowcase.sellPriceFc,
        }),
        'success',
        3200
      );
      setCaughtShowcase(null);
      return;
    }
    if (profile) {
      const earned = caughtShowcase.sellPriceFc;
      showToast(
        caughtShowcase.ambushPrey
          ? t('toast.soldDoubleCatch', {
              p1: translateSpeciesName(caughtShowcase.speciesName, lang),
              p2: translateSpeciesName(caughtShowcase.ambushPrey.speciesName, lang),
              fc: earned,
            })
          : t('toast.soldCatch', {
              species: translateSpeciesName(caughtShowcase.speciesName, lang),
              kg: caughtShowcase.weightKg.toFixed(2),
              fc: earned,
            }),
        'success',
        3400
      );
      const pendingLurePrompt = pendingOutOfLureAfterShowcaseRef.current;
      pendingOutOfLureAfterShowcaseRef.current = null;
      if (pendingLurePrompt) {
        setOutOfLurePrompt(pendingLurePrompt);
      } else if (!hasPlayableLoadout(profile).ready) {
        setScreen('setup');
        setShowShop(true);
      }
    }
    setCaughtShowcase(null);
  }, [caughtShowcase, profile, showToast]);

  // One-time automatic Fishpedia backfill from Firestore `leaderboard` catch history
  useEffect(() => {
    if (!cloudProfileSettled || !profile) return;
    if (profile.fishpedia?.backfilledFromLeaderboardAt) return;
    const targetPlayerId = profile.playerId;
    if (fishpediaBackfillAttemptedRef.current.has(targetPlayerId)) return;
    fishpediaBackfillAttemptedRef.current.add(targetPlayerId);

    let cancelled = false;
    fetchPlayerLeaderboardCatches(targetPlayerId)
      .then((rows) => {
        if (cancelled) return;
        const latest = latestPropsRef.current.profile;
        if (!latest || latest.playerId !== targetPlayerId) return;
        if (latest.fishpedia?.backfilledFromLeaderboardAt) return;
        const res = mergeLeaderboardCatchesIntoFishpedia(latest.fishpedia, rows);
        const updated: PlayerProfile = {
          ...latest,
          fishpedia: res.nextState,
          updatedAt: Date.now(),
        };
        setProfile(updated);
        syncProfileToCloud(updated, { immediate: true });
        if (res.importedCount > 0) {
          showToast(
            t('toast.fishpediaSynced', { count: res.importedCount }),
            'success',
            3800
          );
        }
      })
      .catch((err) => {
        console.warn('[Tevzavi Firebase] Fishpedia leaderboard backfill skipped:', err);
        fishpediaBackfillAttemptedRef.current.delete(targetPlayerId);
      });

    return () => {
      cancelled = true;
    };
  }, [
    cloudProfileSettled,
    profile?.playerId,
    profile?.fishpedia?.backfilledFromLeaderboardAt,
    showToast,
  ]);

  // v1.5 Timed Events tick, live subscription & prize auto-claim
  const timedEventState = useMemo(() => getTimedEventState(timedEventNow), [timedEventNow]);
  useEffect(() => {
    const delay = Math.max(250, Math.min(30000, timedEventState.remainingMs + 60));
    const id = window.setTimeout(() => setTimedEventNow(Date.now()), delay);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        setTimedEventNow(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [timedEventState.remainingMs, timedEventState.current.eventId, timedEventState.inWindow]);

  useEffect(() => {
    const unsub = subscribeTimedEvent(timedEventState.current.eventId, setActiveEventDoc);
    return () => unsub();
  }, [timedEventState.current.eventId]);

  // Auto-join any player into the live timed event when they are present on the lake where it is held
  const autoJoinedEventRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!cloudProfileSettled || !profile?.playerId) return;
    if (screen !== 'fishing') return;
    if (!timedEventState.inWindow) return;
    const def = timedEventState.current;
    if (def.lakeId !== lakeId) return;
    const pid = profile.playerId;
    if (activeEventDoc?.eventId === def.eventId && activeEventDoc.participants?.[pid]) {
      autoJoinedEventRef.current.add(`${def.eventId}:${pid}`);
      return;
    }
    const dedupeKey = `${def.eventId}:${pid}`;
    if (autoJoinedEventRef.current.has(dedupeKey)) return;
    autoJoinedEventRef.current.add(dedupeKey);
    let cancelled = false;
    joinTimedEventAtomic(def, pid, profile.name).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        showToast(
          t('toast.joinedLiveEvent', { count: res.count }),
          'success',
          4200
        );
      } else {
        autoJoinedEventRef.current.delete(dedupeKey);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    cloudProfileSettled,
    profile?.playerId,
    profile?.name,
    screen,
    lakeId,
    timedEventState.inWindow,
    timedEventState.current,
    activeEventDoc,
    showToast,
    t,
  ]);

  const timedEventClaimBusyRef = useRef(false);
  const checkAndClaimTimedEventPrizes = useCallback(
    async (forceRecheck = false) => {
      const pid = profile?.playerId;
      if (!pid || timedEventClaimBusyRef.current) return;
      timedEventClaimBusyRef.current = true;
      try {
        const res = await claimAllPendingTimedEventPrizesAtomic(pid, { forceRecheck });
        if (res.claimed.length > 0 && res.profile) {
          setProfile(res.profile);
          saveLocalProfile(res.profile);
          playCoinsSfx();
          const totalCoins = res.claimed.reduce((s, c) => s + c.coins, 0);
          const totalKeys = res.claimed.reduce((s, c) => s + c.keys, 0);
          if (res.claimed.length === 1) {
            const c = res.claimed[0];
            showToast(
              t('toast.timedEventPrize', {
                rank: c.rank,
                fc: c.coins.toLocaleString(),
                keys: c.keys > 0 ? t('toast.keysSuffix', { count: c.keys }) : '',
              }),
              'success',
              5600
            );
          } else {
            showToast(
              t('toast.timedEventPrizesMulti', {
                count: res.claimed.length,
                fc: totalCoins.toLocaleString(),
                keys: totalKeys > 0 ? t('toast.keysSuffix', { count: totalKeys }) : '',
              }),
              'success',
              5600
            );
          }
        }
      } finally {
        timedEventClaimBusyRef.current = false;
      }
    },
    [profile?.playerId, showToast]
  );

  useEffect(() => {
    if (!cloudProfileSettled || !profile?.playerId) return;
    checkAndClaimTimedEventPrizes(false);
  }, [
    cloudProfileSettled,
    profile?.playerId,
    timedEventState.inWindow,
    timedEventState.current.eventId,
    checkAndClaimTimedEventPrizes,
  ]);

  useEffect(() => {
    if (!cloudProfileSettled || !profile?.playerId) return;
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        checkAndClaimTimedEventPrizes(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [cloudProfileSettled, profile?.playerId, checkAndClaimTimedEventPrizes]);

  useEffect(() => {
    if (showTimedEvents && cloudProfileSettled && profile?.playerId) {
      checkAndClaimTimedEventPrizes(true);
    }
  }, [showTimedEvents, cloudProfileSettled, profile?.playerId, checkAndClaimTimedEventPrizes]);

  // v1.5 Dynamic ambient lake soundscape tied to fishing screen, weather & night
  useEffect(() => {
    if (screen !== 'fishing' || !sfxEnabled) {
      stopAmbientSoundscape();
      return;
    }
    const hr = new Date().getHours();
    const isNight = hr >= 21 || hr < 6;
    startAmbientSoundscape({ weather: scanner.weatherLabel, isNight });
    updateAmbientSoundscape({ weather: scanner.weatherLabel, isNight });
    return () => {
      stopAmbientSoundscape();
    };
  }, [screen, sfxEnabled, scanner.weatherLabel]);

  const handleToggleItemLock = useCallback(
    (kind: MarketplaceItemKind, idOrKey: string) => {
      if (!profile) return;
      const next = toggleItemLock(profile, kind, idOrKey);
      updateProfile(next);
    },
    [profile, updateProfile]
  );

  const handleMarkItemSeen = useCallback(
    (kind: NewItemKind, idOrKey: string) => {
      if (!profile) return;
      const next = clearNewItemKey(profile, kind, idOrKey);
      if (next !== profile) updateProfile(next);
    },
    [profile, updateProfile]
  );

  const handleClaimFishpediaMilestone = useCallback(
    (milestoneId: string) => {
      if (!profile) return;
      const res = claimFishpediaMilestone(profile, milestoneId);
      if (res.error) {
        showToast(res.error, 'warn', 3000);
        return;
      }
      updateProfile(res.profile);
      playCoinsSfx();
      showToast(
        t('toast.fishpediaReward', {
          fc: res.coins.toLocaleString(),
          keys: res.keys > 0 ? t('toast.keysSuffix', { count: res.keys }) : '',
        }),
        'success',
        4200
      );
    },
    [profile, updateProfile, showToast]
  );

  const handleClaimContract = useCallback(
    (targetId: string | 'daily_bonus' | 'grand_slam') => {
      if (!profile) return;
      const res = claimContractReward(profile, targetId);
      if (res.error) {
        showToast(res.error, 'warn', 3000);
        return;
      }
      updateProfile(res.profile);
      playCoinsSfx();
      showToast(
        t('toast.contractClaimed', {
          fc: res.coins > 0 ? ` +${res.coins.toLocaleString()} FC` : '',
          keys: res.keys > 0 ? t('toast.keysSuffix', { count: res.keys }) : '',
        }),
        'success',
        4000
      );
    },
    [profile, updateProfile, showToast]
  );

  const handleRerollContract = useCallback(
    (contractId: string) => {
      if (!profile) return;
      const res = rerollDailyContract(profile, contractId);
      if (res.error) {
        showToast(res.error, 'warn', 3000);
        return;
      }
      updateProfile(res.profile);
      showToast(t('toast.contractRerolled'), 'info', 2500);
    },
    [profile, updateProfile, showToast]
  );

  const handleJoinTimedEvent = useCallback(
    async (def: TimedEventDef) => {
      if (!profile) return;
      if (def.lakeId !== lakeId) {
        handleChangeLake(def.lakeId);
      }
      if (screen !== 'fishing') {
        const playable = hasPlayableLoadout(profile);
        const rigStatus = isLoadoutRiggedToFish(loadout);
        if (playable.ready && rigStatus.ok) {
          gyroRef.current?.recenter();
          simRef.current.gyroPitch = 0;
          simRef.current.gyroRoll = 0;
          simRef.current.gyroYaw = 0;
          setScreen('fishing');
        } else {
          showToast(
            rigStatus.ok ? t('toast.needFullLoadout') : t('toast.needWeightedRig'),
            'warn',
            3200
          );
        }
      }
      const res = await joinTimedEventAtomic(def, profile.playerId, profile.name);
      if (res.ok) {
        showToast(
          t('toast.joinedLiveEvent', { count: res.count }),
          'success',
          4200
        );
      }
    },
    [profile, lakeId, screen, loadout, handleChangeLake, showToast]
  );

  // Marketplace live unclaimed-sales + trade offer listeners + crash/call resume recovery
  const handleClaimMarketplaceSales = useCallback(async () => {
    const pid = profile?.playerId;
    if (!pid) return;
    await awaitPendingProfileSync(2500);
    const res = await claimUnclaimedSalesAtomic(pid);
    if (res.profile && res.claimedListings.length > 0) {
      setProfile(res.profile);
      saveLocalProfile(res.profile);
      setClaimedSalesNotice({
        count: res.claimedListings.length,
        totalCoins: res.totalCoins,
      });
      showToast(
        t('toast.mktSale', {
          fc: res.totalCoins.toLocaleString(),
          count: res.claimedListings.length,
        }),
        'success',
        4600
      );
      playCoinsSfx();
    }
    const trdRes = await claimResolvedTradeOffersAtomic(pid);
    if (trdRes.profile) {
      setProfile(trdRes.profile);
      saveLocalProfile(trdRes.profile);
      if (trdRes.acceptedCount > 0) {
        showToast(
          t('toast.mktTradeReceived', { items: trdRes.receivedNames.join(', ') }),
          'success',
          4800
        );
        playCoinsSfx();
      } else if (trdRes.refundedCount > 0) {
        showToast(
          t('toast.mktTradeClosed', {
            fc: trdRes.refundedCoins > 0 ? ` + ${trdRes.refundedCoins.toLocaleString()} FC` : '',
          }),
          'info',
          4400
        );
      }
    } else if (trdRes.claimErrors.length > 0) {
      showToast(trdRes.claimErrors[0], 'warn', 5000);
    }
  }, [profile?.playerId, showToast]);

  useEffect(() => {
    const pid = profile?.playerId;
    if (!pid) return;
    const unsub = subscribeUnclaimedSalesCount(pid, (count) => {
      setUnclaimedSalesCount(count);
    });
    const unsubOffers = subscribeIncomingTradeOffersCount(pid, (count) => {
      setIncomingTradeOffersCount(count);
    });
    const unsubClaims = subscribeOffererPendingClaims(pid, (count) => {
      setPendingTradeClaimsCount(count);
      if (count > 0) handleClaimMarketplaceSales().catch(() => {});
    });
    handleClaimMarketplaceSales().catch(() => {});
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        handleClaimMarketplaceSales().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      unsub();
      unsubOffers();
      unsubClaims();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [profile?.playerId, handleClaimMarketplaceSales]);

  const handleListOnMarketplace = useCallback(
    async (params: {
      kind: MarketplaceItemKind;
      baseId: string;
      instanceOrStackKey?: string;
      colorId?: string;
      priceFc: number;
      tradeOnly?: boolean;
    }): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        await syncProfileToCloud(profile, { immediate: true });
        const listingId = generateListingId();
        const res = await createMarketplaceListingAtomic({
          listingId,
          sellerId: profile.playerId,
          sellerName: profile.name,
          kind: params.kind,
          baseId: params.baseId,
          instanceOrStackKey: params.instanceOrStackKey,
          colorId: params.colorId,
          priceFc: params.priceFc,
          tradeOnly: params.tradeOnly,
        });
        if (!res.ok || !res.profile) {
          showToast(res.error ?? t('toast.mktListFail'), 'warn', 3800);
          return false;
        }
        const nextProf = res.profile;
        setProfile(nextProf);
        saveLocalProfile(nextProf);
        setLoadout((cur) => {
          const resolved = resolveOwnedLoadout(nextProf, cur);
          if (resolved.leader.id === 'none') {
            setLeaderInstanceId(undefined);
          } else {
            const curLdId = latestPropsRef.current.activeLeaderInstance?.instanceId;
            const stillThere = curLdId
              ? nextProf.leaderInstances?.find(
                  (i) => i.instanceId === curLdId && i.baseId === resolved.leader.id && i.qty > 0
                )
              : undefined;
            if (!stillThere) {
              setLeaderInstanceId(getLeaderInstanceById(nextProf, undefined, resolved.leader.id)?.instanceId);
            }
          }
          if (!resolved.lure.supportsRig || resolved.rig.id === 'direct') {
            setRigInstanceId(undefined);
          } else {
            const curRgId = latestPropsRef.current.activeRigInstance?.instanceId;
            const stillThere = curRgId
              ? nextProf.rigInstances?.find(
                  (i) => i.instanceId === curRgId && i.baseId === resolved.rig.id && i.qty > 0
                )
              : undefined;
            if (!stillThere) {
              setRigInstanceId(
                nextProf.rigInstances?.find(
                  (i) => i.baseId === resolved.rig.id && i.weightG === resolved.weight.grams && i.qty > 0
                )?.instanceId ?? getRigInstanceById(nextProf, undefined, resolved.rig.id)?.instanceId
              );
            }
          }
          return resolved;
        });
        showToast(
          params.tradeOnly
            ? t('toast.mktListedTradeOnly')
            : t('toast.mktListedForFc', {
                fc: Math.round(params.priceFc).toLocaleString(),
                fee: (res.feeFc ?? 0).toLocaleString(),
              }),
          'success',
          4200
        );
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  const handleBuyMarketplaceListing = useCallback(
    async (listing: MarketplaceListing): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        await syncProfileToCloud(profile, { immediate: true });
        const res = await buyMarketplaceListingAtomic({
          listingId: listing.id,
          buyerId: profile.playerId,
          buyerName: profile.name,
        });
        if (!res.ok || !res.profile) {
          playErrorSfx();
          showToast(res.error ?? t('toast.mktBuyFail'), 'warn', 4000);
          return false;
        }
        setProfile(res.profile);
        saveLocalProfile(res.profile);
        playPurchaseSfx();
        showToast(
          t('toast.mktBought', {
            item: listing.itemName,
            fc: listing.priceFc.toLocaleString(),
          }),
          'success',
          4200
        );
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  const handleCancelMarketplaceListing = useCallback(
    async (listing: MarketplaceListing): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        const res = await cancelMarketplaceListingAtomic({
          listingId: listing.id,
          sellerId: profile.playerId,
        });
        if (!res.ok || !res.profile) {
          if (res.alreadySold) {
            await handleClaimMarketplaceSales();
          }
          showToast(res.error ?? t('toast.mktRemoveFail'), 'warn', 3800);
          return false;
        }
        setProfile(res.profile);
        saveLocalProfile(res.profile);
        showToast(t('toast.mktReturned', { item: listing.itemName }), 'success', 3400);
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast, handleClaimMarketplaceSales]
  );

  const handleCreateTradeOffer = useCallback(
    async (params: {
      listing: MarketplaceListing;
      items: TradeOfferItemPick[];
      offeredFc: number;
    }): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        await syncProfileToCloud(profile, { immediate: true });
        const offerId = generateTradeOfferId();
        const res = await createTradeOfferAtomic({
          offerId,
          listingId: params.listing.id,
          offererId: profile.playerId,
          offererName: profile.name,
          items: params.items,
          offeredFc: params.offeredFc,
        });
        if (!res.ok || !res.profile) {
          playErrorSfx();
          showToast(res.error ?? t('toast.mktOfferFail'), 'warn', 4000);
          return false;
        }
        setProfile(res.profile);
        saveLocalProfile(res.profile);
        setLoadout((cur) => resolveOwnedLoadout(res.profile!, cur));
        showToast(t('toast.mktOfferSent', { item: params.listing.itemName }), 'success', 3800);
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  const handleAcceptTradeOffer = useCallback(
    async (offer: MarketplaceTradeOffer): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        await syncProfileToCloud(profile, { immediate: true });
        const res = await acceptTradeOfferAtomic({
          offerId: offer.id,
          listingId: offer.listingId,
          sellerId: profile.playerId,
        });
        if (!res.ok || !res.profile) {
          playErrorSfx();
          showToast(res.error ?? t('toast.mktAcceptFail'), 'warn', 4200);
          return false;
        }
        setProfile(res.profile);
        saveLocalProfile(res.profile);
        playCoinsSfx();
        showToast(
          t('toast.mktTradeAccepted', {
            count: offer.offeredItems.length,
            fc: offer.offeredFc > 0 ? ` + ${offer.offeredFc.toLocaleString()} FC` : '',
          }),
          'success',
          4600
        );
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  const handleDeclineTradeOffer = useCallback(
    async (offer: MarketplaceTradeOffer): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        const res = await declineTradeOfferAtomic({
          offerId: offer.id,
          sellerId: profile.playerId,
        });
        if (!res.ok) {
          showToast(res.error ?? t('toast.mktDeclineFail'), 'warn', 3600);
          return false;
        }
        showToast(t('toast.mktOfferDeclined'), 'info', 2800);
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  const handleCancelTradeOffer = useCallback(
    async (offer: MarketplaceTradeOffer): Promise<boolean> => {
      if (!profile || marketplaceBusyRef.current) return false;
      marketplaceBusyRef.current = true;
      setMarketplaceBusy(true);
      try {
        await awaitPendingProfileSync(3500);
        const res = await cancelTradeOfferAtomic({
          offerId: offer.id,
          offererId: profile.playerId,
        });
        if (!res.ok || !res.profile) {
          showToast(res.error ?? t('toast.mktWithdrawFail'), 'warn', 3800);
          return false;
        }
        setProfile(res.profile);
        saveLocalProfile(res.profile);
        showToast(t('toast.mktOfferWithdrawn'), 'success', 3400);
        return true;
      } finally {
        marketplaceBusyRef.current = false;
        setMarketplaceBusy(false);
      }
    },
    [profile, showToast]
  );

  // Auto-sell fish on screen lock / app background / tab close so nothing is lost
  useEffect(() => {
    if (!caughtShowcase) return;
    const autoSellNow = () => {
      handleSellCaughtFish();
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        autoSellNow();
      }
    };
    const onPageHide = () => {
      autoSellNow();
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [caughtShowcase, handleSellCaughtFish]);

  // Mandatory App / Web Update Gate — defer during active bite/fight/snag or unsold catch showcase!
  const isProtectedFishingMoment =
    Boolean(caughtShowcase) ||
    (screen === 'fishing' &&
      (hudState.phase === 'bite' ||
        hudState.phase === 'fight' ||
        hudState.phase === 'snagged'));
  if (updateReq && !isProtectedFishingMoment) {
    return <ForceUpdateModal requirement={updateReq} />;
  }

  // Mandatory Gyroscope & Haptics Access Gate — game cannot be played if declined
  if (gyroGate !== 'granted') {
    return (
      <div className="gyro-gate-screen">
        <div className="gyro-gate-card">
          <div className="eclipse-emblem">
            <div className="eclipse-ring" />
            <div className="eclipse-core">
              {gyroGate === 'denied' ? (
                <ShieldAlert size={28} strokeWidth={1.9} className="text-rose-400" />
              ) : (
                <Smartphone size={28} strokeWidth={1.9} className="text-cyan" />
              )}
            </div>
          </div>

          <h1 className="display-brand">Tevzavi</h1>
          <p className="brand-motto">{t('gyro.motto')}</p>

          <div className="gyro-lang-switcher" role="group" aria-label={t('common.language')}>
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                className={`lang-pill-btn ${lang === opt.code ? 'active' : ''}`}
                onClick={() => setLang(opt.code)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="gyro-gate-sub">
            {gyroGate === 'denied' ? t('gyro.titleDenied') : t('gyro.title')}
          </p>

          <p className="gyro-gate-desc">{t('gyro.desc')}</p>

          <div className="gyro-feature-pills">
            <span>
              <Smartphone size={13} strokeWidth={1.6} /> {t('gyro.pillFlick')}
            </span>
            <span>
              <Vibrate size={13} strokeWidth={1.6} /> {t('gyro.pillHaptics')}
            </span>
          </div>

          {gyroGate === 'denied' && gyroError && (
            <div className="gyro-error-box">
              {gyroError.includes('No live gyroscope')
                ? t('gyro.errNoReadings')
                : gyroError.includes('declined') || gyroError.includes('denied')
                ? t('gyro.errDeclined')
                : gyroError}
            </div>
          )}

          <button
            className="btn-gold-pill full"
            disabled={gyroGate === 'checking'}
            onClick={handleRequestGyroAccess}
          >
            <Smartphone size={16} strokeWidth={1.6} />
            {gyroGate === 'checking'
              ? t('gyro.btnChecking')
              : gyroGate === 'denied'
              ? t('gyro.btnRetry')
              : t('gyro.btnAllow')}
          </button>

          {!installPlatform.isNativeApp && !installPlatform.isIos && (
            <div className="app-install-block">
              <a
                href={ANDROID_APK_DOWNLOAD_URL}
                download="Tevzavi-Android.apk"
                className="btn-download-app"
              >
                <Download size={15} strokeWidth={1.7} />
                {t('gyro.downloadApk')}
              </a>
              <span className="app-install-meta">
                {t('gyro.installMeta')}
              </span>
              {canPromptPwa && !installPlatform.isStandalonePwa && (
                <button
                  type="button"
                  className="btn-pwa-install"
                  onClick={() => {
                    promptPwaInstall().catch(() => {});
                  }}
                >
                  {t('gyro.addPwa')}
                </button>
              )}
            </div>
          )}

          <p className="gyro-gate-foot">
            {t('gyro.footNote')}
          </p>

          <button
            type="button"
            className="gyro-patch-btn"
            onClick={() => setShowPatchNotes(true)}
          >
            v{APP_VERSION} · {t('gyro.patchNotes')}
          </button>
        </div>

        {showPatchNotes && (
          <div className="modal-backdrop" onClick={() => setShowPatchNotes(false)}>
            <div className="modal-card patch-notes-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <h2>Tevzavi v{APP_VERSION} · {t('gyro.patchNotes')}</h2>
                  <span className="modal-sub">{t('gyro.patchSub')}</span>
                </div>
                <button
                  type="button"
                  className="btn-icon-sm"
                  onClick={() => setShowPatchNotes(false)}
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <div className="patch-notes-scroll">
                {PATCH_NOTES.map((note) => (
                  <div key={note.version} className="patch-note-entry">
                    <div className="patch-note-head">
                      <strong>v{note.version} — {note.title}</strong>
                      <span>{note.date}</span>
                    </div>
                    <ul>
                      {note.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handleConfirmPlayerName = async (enteredName: string) => {
    setNameSubmitBusy(true);
    setNameSubmitError(null);
    try {
      const deviceId = deviceIdRef.current ?? (await getOrCreateDeviceId());
      deviceIdRef.current = deviceId;
      const nameLower = enteredName.trim().toLowerCase();

      if (!profile) {
        const existing = await findProfileByUsername(enteredName);
        if (existing) {
          const restored = ensureWeightStockMigrated({
            ...existing,
            deviceId,
            nameLower: existing.name.trim().toLowerCase(),
            updatedAt: Date.now(),
          }).profile;
          setProfile(restored);
          setRodInstanceId(restored.lastLoadout?.rodInstanceId ?? restored.rodInstances?.[0]?.instanceId);
          setReelInstanceId(restored.lastLoadout?.reelInstanceId ?? restored.reelInstances?.[0]?.instanceId);
          setBraidInstanceId(restored.lastLoadout?.braidInstanceId ?? restored.braidInstances?.[0]?.instanceId);
          setLeaderInstanceId(restored.lastLoadout?.leaderInstanceId);
          setRigInstanceId(restored.lastLoadout?.rigInstanceId);
          setLureStackKey(restored.lastLoadout?.lureStackKey);
          const restoredLake = resolveValidLakeId(restored.lastLakeId);
          const restoredSpot = getLakeConfig(restoredLake).presetSpots[0];
          setLakeId(restoredLake);
          spotAnchorRef.current = { x: restoredSpot.x, z: restoredSpot.z };
          setSpot(restoredSpot);
          setLoadout((cur) => applySavedLoadoutIds(restored, cur, restored.lastLoadout));
          syncProfileToCloud(restored);
          fetchPlayerBestRecordRank(restored.playerId, restoredLake).then((rank) => {
            setRecordRank(rank);
          });
          setShowNameModal(false);
          if (!hasPlayableLoadout(restored).ready) {
            setShowShop(true);
          }
          showToast(
            t('toast.accountRestored', { name: restored.name }),
            'success',
            3800
          );
          return;
        }

        const starter: PlayerProfile = {
          ...createStarterProfile(enteredName),
          deviceId,
          nameLower,
        };
        updateProfile(starter);
        setShowNameModal(false);
        setShowShop(true);
      } else {
        const existing = await findProfileByUsername(enteredName);
        if (existing && existing.playerId !== profile.playerId) {
          setNameSubmitError('That username is already used by another angler.');
          return;
        }
        updateProfile({
          ...profile,
          name: enteredName,
          nameLower,
          deviceId,
          updatedAt: Date.now(),
        });
        setShowNameModal(false);
      }
    } catch {
      setNameSubmitError('Could not verify account. Check your connection and try again.');
    } finally {
      setNameSubmitBusy(false);
    }
  };

  // First-time player name entry (shown right after gyro gate)
  if (!profile || showNameModal) {
    return (
      <PlayerNameModal
        initialName={profile?.name ?? ''}
        isFirstTime={!profile}
        busy={nameSubmitBusy}
        checkingDevice={checkingDeviceAccount}
        errorMessage={nameSubmitError}
        onConfirm={handleConfirmPlayerName}
        onClose={
          profile
            ? () => {
                setNameSubmitError(null);
                setShowNameModal(false);
              }
            : undefined
        }
      />
    );
  }

  const activeLureStack = activeLureStackObj;

  const nyFireworksNode = nyFireworksActive ? (
    <NewYearFireworksOverlay onDone={() => setNyFireworksActive(false)} />
  ) : null;

  const globalToastNode = toast
    ? createPortal(
        <div
          className={`hud-toast global-toast ${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>,
        document.body
      )
    : null;

  if (screen === 'customize') {
    return (
      <>
        <Suspense fallback={null}>
          <CustomizePage
            profile={profile}
            initialKind={customizeInitialKind}
            equippedRodInstanceId={activeRodInstance?.instanceId}
            equippedReelInstanceId={activeReelInstance?.instanceId}
            equippedBraidInstanceId={activeBraidInstance?.instanceId}
            equippedLeaderInstanceId={activeLeaderInstance?.instanceId}
            equippedRigInstanceId={activeRigInstance?.instanceId}
            equippedLureStackKey={activeLureStackObj?.stackKey}
            onUpgrade={handleUpgradeGear}
            onRerollStat={handleRerollGearStat}
            onFuseDuplicate={handleFuseGearDuplicate}
            onBlackMarketExchange={handleBlackMarketExchange}
            onEquipBlackMarketResult={handleEquipBlackMarketResult}
            onEquipInstance={(kind, instanceId) => {
              if (kind === 'rod') {
                const inst = profile.rodInstances?.find((i) => i.instanceId === instanceId);
                const rod = inst && RODS.find((r) => r.id === inst.baseId);
                if (rod) {
                  const nextLd = { ...loadout, rod };
                  setRodInstanceId(instanceId);
                  setRodBroken(false);
                  setLoadout(nextLd);
                  const cleared = clearNewItemKeys(profile, [makeNewItemKey('rod', instanceId)]);
                  updateProfile({
                    ...cleared,
                    lastLoadout: extractLoadoutIds(nextLd, {
                      rodInstanceId: instanceId,
                      reelInstanceId: activeReelInstance?.instanceId,
                      braidInstanceId: activeBraidInstance?.instanceId,
                      leaderInstanceId: activeLeaderInstance?.instanceId,
                      rigInstanceId: activeRigInstance?.instanceId,
                      lureStackKey: activeLureStackObj?.stackKey,
                    }),
                    updatedAt: Date.now(),
                  });
                  showToast(t('toast.equippedItem', { name: rod.name }), 'success', 2000);
                }
              } else {
                const inst = profile.reelInstances?.find((i) => i.instanceId === instanceId);
                const reel = inst && REELS.find((r) => r.id === inst.baseId);
                if (reel) {
                  const nextLd = { ...loadout, reel };
                  setReelInstanceId(instanceId);
                  setLoadout(nextLd);
                  const cleared = clearNewItemKeys(profile, [makeNewItemKey('reel', instanceId)]);
                  updateProfile({
                    ...cleared,
                    lastLoadout: extractLoadoutIds(nextLd, {
                      rodInstanceId: activeRodInstance?.instanceId,
                      reelInstanceId: instanceId,
                      braidInstanceId: activeBraidInstance?.instanceId,
                      leaderInstanceId: activeLeaderInstance?.instanceId,
                      rigInstanceId: activeRigInstance?.instanceId,
                      lureStackKey: activeLureStackObj?.stackKey,
                    }),
                    updatedAt: Date.now(),
                  });
                  showToast(t('toast.equippedItem', { name: reel.name }), 'success', 2000);
                }
              }
            }}
            onMarkItemSeen={handleMarkItemSeen}
            onBack={() => setScreen('setup')}
          />
        </Suspense>
        {globalToastNode}
        {nyFireworksNode}
      </>
    );
  }

  if (screen === 'lootbox') {
    return (
      <>
        <Suspense fallback={null}>
          <LootboxPage
            profile={profile}
            onOpenBox={handleOpenLootbox}
            onOpenMultipleBoxes={handleOpenMultipleLootboxes}
            onBuyKeys={handleBuyKeys}
            onEquipReward={handleEquipLootboxReward}
            onSellItems={handleSellLootboxItems}
            onBack={() => setScreen('setup')}
          />
        </Suspense>
        {globalToastNode}
        {nyFireworksNode}
      </>
    );
  }

  const ariNaninaOverlayNode = ariNaninaActive ? (
    <div className="ari-nanina-overlay" aria-live="polite">
      <div className="ari-nanina-burst" aria-hidden="true" />
      <div className="ari-nanina-confetti" aria-hidden="true">
        {Array.from({ length: 32 }).map((_, i) => (
          <span
            key={i}
            className="ari-confetti-piece"
            style={
              {
                '--i': i,
                left: `${((i * 19 + 7) % 94) + 3}%`,
                background: ['#fbbf24', '#22d3ee', '#f43f5e', '#a78bfa', '#22c55e', '#fb923c'][
                  i % 6
                ],
                animationDelay: `${(i % 8) * 0.06}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="ari-nanina-sparkles" aria-hidden="true">
        {Array.from({ length: 16 }).map((_, i) => (
          <span
            key={i}
            className="ari-sparkle"
            style={
              {
                left: `${((i * 23 + 11) % 86) + 7}%`,
                top: `${((i * 17 + 13) % 74) + 12}%`,
                animationDelay: `${(i % 6) * 0.12}s`,
              } as React.CSSProperties
            }
          >
            ✦
          </span>
        ))}
      </div>
      <div className="ari-nanina-text">არი ნანინაააა</div>
    </div>
  ) : null;

  const activeIncomingInvite = incomingInvites.find((inv) => inv.partyId !== activePartyId) ?? null;
  const incomingInviteBannerNode = activeIncomingInvite ? (
    <div className="incoming-invite-banner" role="alert" aria-live="assertive">
      <div className="incoming-invite-top">
        <span className="incoming-invite-kicker">{t('party.inviteBannerTitle')}</span>
        <span className="incoming-invite-lake">
          {getLakeConfig(activeIncomingInvite.lakeId).shortName}
        </span>
      </div>
      <div className="incoming-invite-body">
        {t('party.inviteBannerBody', {
          inviter: activeIncomingInvite.inviterName,
          party: activeIncomingInvite.partyName,
        })}
      </div>
      <div className="incoming-invite-actions">
        <button
          type="button"
          className="btn-glass-pill incoming-invite-decline"
          disabled={joiningInviteId === activeIncomingInvite.id}
          onClick={() => handleDeclineInvite(activeIncomingInvite)}
        >
          {t('party.decline')}
        </button>
        <button
          type="button"
          className="btn-white-pill incoming-invite-accept"
          disabled={joiningInviteId === activeIncomingInvite.id}
          onClick={() => handleAcceptInvite(activeIncomingInvite)}
        >
          {joiningInviteId === activeIncomingInvite.id
            ? t('party.joining')
            : t('party.acceptJoin')}
        </button>
      </div>
    </div>
  ) : null;

  if (screen === 'setup') {
    return (
      <>
        <TackleSetup
          initialFolder={initialTackleFolder}
          lakeId={lakeId}
          onChangeLake={handleChangeLake}
          onOpenLakePicker={() => setLakePickerMode('switch')}
          profile={profile}
          loadout={loadout}
          spot={spot}
          activity={activity}
          scanner={scanner}
          scannerLoading={scannerLoading}
          rodBroken={rodBroken}
          reelDurability={reelDurability}
          rodInstanceId={activeRodInstance?.instanceId}
          reelInstanceId={activeReelInstance?.instanceId}
          braidInstanceId={activeBraidInstance?.instanceId}
          leaderInstanceId={activeLeaderInstance?.instanceId}
          rigInstanceId={activeRigInstance?.instanceId}
          lureStackKey={activeLureStackObj?.stackKey}
          rpgBonuses={rpgBonuses}
          remainingLineM={remainingLineM}
          onChangeLoadout={(next, meta) => {
            const rank: Record<string, number> = { basic: 0, uncommon: 1, rare: 2, unique: 3, set: 4 };
            const pickBestGearId = (kind: 'rod' | 'reel', baseId: string) => {
              const list = kind === 'rod' ? profile.rodInstances : profile.reelInstances;
              return (list ?? [])
                .filter((i) => i.baseId === baseId)
                .sort((a, b) => (rank[b.rarity ?? 'basic'] ?? 0) - (rank[a.rarity ?? 'basic'] ?? 0))[0]
                ?.instanceId;
            };
            const nextRodInstId =
              meta?.rodInstanceId ??
              (next.rod.id === loadout.rod.id
                ? activeRodInstance?.instanceId
                : pickBestGearId('rod', next.rod.id));
            const nextReelInstId =
              meta?.reelInstanceId ??
              (next.reel.id === loadout.reel.id
                ? activeReelInstance?.instanceId
                : pickBestGearId('reel', next.reel.id));
            const nextBraidInstId =
              meta?.braidInstanceId ??
              (next.braid.id === loadout.braid.id
                ? activeBraidInstance?.instanceId
                : getBraidInstanceById(profile, undefined, next.braid.id)?.instanceId);
            let nextLeaderInstId =
              next.leader.id === 'none'
                ? undefined
                : meta?.leaderInstanceId ??
                  (next.leader.id === loadout.leader.id
                    ? activeLeaderInstance?.instanceId
                    : getLeaderInstanceById(profile, undefined, next.leader.id)?.instanceId);
            let nextRigInstId =
              !next.lure.supportsRig || next.rig.id === 'direct'
                ? undefined
                : meta?.rigInstanceId ??
                  (next.rig.id === loadout.rig.id
                    ? activeRigInstance?.instanceId
                    : getRigInstanceById(profile, undefined, next.rig.id)?.instanceId);
            let nextRigInst = nextRigInstId
              ? getRigInstanceById(profile, nextRigInstId, next.rig.id)
              : undefined;
            const nextLeaderInst = nextLeaderInstId
              ? getLeaderInstanceById(profile, nextLeaderInstId, next.leader.id)
              : undefined;
            let resolvedLeader = next.leader;
            let resolvedRig = next.rig;
            let resolvedWeightOverride = undefined as (typeof WEIGHTS)[number] | undefined;

            // Enforce 1 Mythic terminal item (Rig or Leader) equipped at a time
            if (
              next.lure.supportsRig &&
              isMythicTerminalInstance(nextLeaderInst) &&
              isMythicTerminalInstance(nextRigInst)
            ) {
              const userPickedLeader =
                Boolean(meta?.leaderInstanceId && meta.leaderInstanceId !== activeLeaderInstance?.instanceId) ||
                next.leader.id !== loadout.leader.id;
              const userPickedRig =
                Boolean(meta?.rigInstanceId && meta.rigInstanceId !== activeRigInstance?.instanceId) ||
                next.rig.id !== loadout.rig.id;
              if (userPickedLeader || !userPickedRig) {
                const safeRigInst = profile.rigInstances?.find(
                  (i) =>
                    i.qty > 0 &&
                    !isMythicTerminalInstance(i) &&
                    RIGS.some((r) => r.id === i.baseId && r.requiresSoftbait)
                );
                nextRigInstId = safeRigInst?.instanceId;
                nextRigInst = safeRigInst;
                resolvedRig =
                  (safeRigInst && RIGS.find((r) => r.id === safeRigInst.baseId)) || RIGS[0];
                if (safeRigInst?.weightId) {
                  resolvedWeightOverride = WEIGHTS.find((w) => w.id === safeRigInst.weightId);
                } else {
                  resolvedWeightOverride = WEIGHTS[0];
                }
                if (userPickedLeader) {
                  showToast(t('toast.mythicSwapRig'), 'info', 3600);
                }
              } else {
                const safeLeaderInst = profile.leaderInstances?.find(
                  (i) => i.qty > 0 && !isMythicTerminalInstance(i)
                );
                nextLeaderInstId = safeLeaderInst?.instanceId;
                resolvedLeader =
                  (safeLeaderInst && LEADERS.find((l) => l.id === safeLeaderInst.baseId)) ||
                  LEADERS[0];
                showToast(t('toast.mythicSwapLeader'), 'info', 3600);
              }
            }

            const builtInRigW =
              next.lure.supportsRig && nextRigInst?.weightId
                ? WEIGHTS.find((w) => w.id === nextRigInst.weightId)
                : undefined;
            const resolvedBase = {
              ...next,
              leader: resolvedLeader,
              rig: resolvedRig,
            };
            const baseNext = !next.lure.supportsRig
              ? { ...resolvedBase, rig: RIGS[0], weight: WEIGHTS[0] }
              : resolvedWeightOverride
              ? { ...resolvedBase, weight: resolvedWeightOverride }
              : builtInRigW
              ? { ...resolvedBase, weight: builtInRigW }
              : resolvedBase;
            const preferredSlot: 'rod' | 'reel' | 'braid' | 'leader' | 'rig' | undefined =
              meta?.rodInstanceId && meta.rodInstanceId !== rodInstanceId
                ? 'rod'
                : meta?.reelInstanceId && meta.reelInstanceId !== reelInstanceId
                ? 'reel'
                : meta?.braidInstanceId && meta.braidInstanceId !== braidInstanceId
                ? 'braid'
                : meta?.leaderInstanceId && meta.leaderInstanceId !== leaderInstanceId
                ? 'leader'
                : meta?.rigInstanceId && meta.rigInstanceId !== rigInstanceId
                ? 'rig'
                : next.rod.id !== loadout.rod.id
                ? 'rod'
                : next.reel.id !== loadout.reel.id
                ? 'reel'
                : next.braid.id !== loadout.braid.id
                ? 'braid'
                : next.leader.id !== loadout.leader.id
                ? 'leader'
                : next.rig.id !== loadout.rig.id
                ? 'rig'
                : undefined;
            const enforcedAll = enforceSingleMythicLoadout(
              profile,
              baseNext,
              {
                rodInstanceId: nextRodInstId,
                reelInstanceId: nextReelInstId,
                braidInstanceId: nextBraidInstId,
                leaderInstanceId: nextLeaderInstId,
                rigInstanceId: nextRigInstId,
              },
              preferredSlot
            );
            const resolvedNext = enforcedAll.loadout;
            const finalNextRodInstId = enforcedAll.ids.rodInstanceId;
            const finalNextReelInstId = enforcedAll.ids.reelInstanceId;
            const finalNextBraidInstId = enforcedAll.ids.braidInstanceId;
            nextLeaderInstId = enforcedAll.ids.leaderInstanceId;
            nextRigInstId = enforcedAll.ids.rigInstanceId;
            if (enforcedAll.swappedSlots.length > 0) {
              showToast(t('toast.mythicSwapGeneric'), 'info', 3600);
            }
            const nextLureKey = meta?.lureStackKey ?? activeLureStackObj?.stackKey;
            if (finalNextRodInstId !== rodInstanceId) setRodInstanceId(finalNextRodInstId);
            if (finalNextReelInstId !== reelInstanceId) setReelInstanceId(finalNextReelInstId);
            if (finalNextBraidInstId !== braidInstanceId) setBraidInstanceId(finalNextBraidInstId);
            if (nextLeaderInstId !== leaderInstanceId) setLeaderInstanceId(nextLeaderInstId);
            if (nextRigInstId !== rigInstanceId) setRigInstanceId(nextRigInstId);
            if (meta?.lureStackKey) setLureStackKey(meta.lureStackKey);
            setLoadout(resolvedNext);
            if (resolvedNext.rod.id !== loadout.rod.id) setRodBroken(false);
            const seenKeys: string[] = [];
            if (finalNextRodInstId) seenKeys.push(makeNewItemKey('rod', finalNextRodInstId));
            if (finalNextReelInstId) seenKeys.push(makeNewItemKey('reel', finalNextReelInstId));
            if (finalNextBraidInstId) seenKeys.push(makeNewItemKey('braid', finalNextBraidInstId));
            if (nextLeaderInstId) seenKeys.push(makeNewItemKey('leader', nextLeaderInstId));
            if (nextRigInstId) seenKeys.push(makeNewItemKey('rig', nextRigInstId));
            if (nextLureKey) seenKeys.push(makeNewItemKey('lure', nextLureKey));
            if (resolvedNext.weight.id !== loadout.weight.id) seenKeys.push(makeNewItemKey('weight', resolvedNext.weight.id));
            const clearedProfile = clearNewItemKeys(profile, seenKeys);
            updateProfile({
              ...clearedProfile,
              lastLoadout: extractLoadoutIds(resolvedNext, {
                rodInstanceId: finalNextRodInstId,
                reelInstanceId: finalNextReelInstId,
                braidInstanceId: finalNextBraidInstId,
                leaderInstanceId: nextLeaderInstId,
                rigInstanceId: nextRigInstId,
                lureStackKey: nextLureKey,
              }),
              updatedAt: Date.now(),
            });
          }}
          onChangeSpot={(nextSpot) => {
            spotAnchorRef.current = { x: nextSpot.x, z: nextSpot.z };
            setSpot(nextSpot);
            if (activeParty && profile) {
              updatePartyMemberSpot(activeParty.id, profile.playerId, nextSpot);
            }
          }}
          onSavePreset={handleSavePreset}
          onDeletePreset={handleDeletePreset}
          onApplyPreset={handleApplyPreset}
          onRefreshScanner={refreshLiveScanner}
          onRepairGear={handleRepairGear}
          onOpenShop={() => setShowShop(true)}
          onOpenMarketplace={() => setShowMarketplace(true)}
          unclaimedSalesCount={marketActivityCount}
          onListOnMarketplace={handleListOnMarketplace}
          marketplaceBusy={marketplaceBusy}
          onOpenCustomize={(kind) => {
            setCustomizeInitialKind(kind ?? 'rod');
            setScreen('customize');
          }}
          onOpenLootbox={() => setScreen('lootbox')}
          onOpenFishpedia={() => setShowFishpedia(true)}
          fishpediaBadge={(() => {
            const s = getFishpediaSummary(profile.fishpedia);
            return `${s.earnedStamps}/${s.totalStamps}`;
          })()}
          fishpediaClaimable={getFishpediaSummary(profile.fishpedia).claimableCount}
          onOpenContracts={() => setShowContracts(true)}
          contractsBadge={(() => {
            const c = ensureFreshContracts(profile.contracts);
            const done = c.daily.filter((x) => x.progress >= x.goal).length;
            return `${done}/3 Daily`;
          })()}
          contractsClaimable={countClaimableContracts(profile.contracts)}
          onOpenTimedEvents={() => setShowTimedEvents(true)}
          timedEventBanner={(() => {
            const displayEv = timedEventState.inWindow
              ? timedEventState.current
              : timedEventState.next;
            return {
              title: formatTimedEventTitle(displayEv, t, lang),
              lakeName: translateLakeName(displayEv.lakeId, lang, true),
              inWindow: timedEventState.inWindow,
              activated: timedEventState.inWindow,
              participantCount: Object.keys(activeEventDoc?.participants ?? {}).length,
              remainingLabel: formatCountdownMs(timedEventState.remainingMs),
              targetMs: timedEventState.inWindow
                ? timedEventState.current.endAt
                : timedEventState.next.startAt,
            };
          })()}
          onToggleItemLock={handleToggleItemLock}
          onMarkItemSeen={handleMarkItemSeen}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          activeParty={activeParty}
          onOpenPartyLobby={() => setShowPartyModal(true)}
          onEditName={() => setShowNameModal(true)}
          onBuyStarterBundle={handleBuyStarterBundle}
          onSellItem={handleSellItem}
          graphicsQuality={graphicsQuality}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          musicEnabled={musicEnabled}
          sfxEnabled={sfxEnabled}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          canReturnToGame={inGameReturnReady || activeParty?.status === 'in_game'}
          onReturnToGame={handleReturnToGame}
          onStartFishing={() => {
            if (inGameReturnReady || activeParty?.status === 'in_game') {
              handleReturnToGame();
            } else {
              gyroRef.current?.recenter();
              simRef.current.gyroPitch = 0;
              simRef.current.gyroRoll = 0;
              simRef.current.gyroYaw = 0;
              setScreen('fishing');
            }
          }}
        />
        {lakePickerMode && (
          <LakePickerModal
            currentLakeId={lakeId}
            mode={lakePickerMode}
            onSelectLake={(chosenLakeId) => {
              if (chosenLakeId !== lakeId) {
                handleChangeLake(chosenLakeId);
              }
              if (lakePickerMode === 'launch') {
                gyroRef.current?.recenter();
                simRef.current.gyroPitch = 0;
                simRef.current.gyroRoll = 0;
                simRef.current.gyroYaw = 0;
                setScreen('fishing');
              }
              setLakePickerMode(null);
            }}
            onClose={() => setLakePickerMode(null)}
          />
        )}
        {showShop && (
          <Suspense fallback={null}>
            <ShopModal
              profile={profile}
              onUpdateProfile={updateProfile}
              onBuyStarterBundle={handleBuyStarterBundle}
              onClose={() => setShowShop(false)}
            />
          </Suspense>
        )}
        {showLeaderboard && (
          <Suspense fallback={null}>
            <LeaderboardModal
              currentPlayerId={profile.playerId}
              lakeId={lakeId}
              onClose={() => setShowLeaderboard(false)}
            />
          </Suspense>
        )}
        {showMarketplace && (
          <Suspense fallback={null}>
            <MarketplaceModal
              profile={profile}
              busy={marketplaceBusy}
              claimedNotice={claimedSalesNotice}
              onDismissClaimedNotice={() => setClaimedSalesNotice(null)}
              onBuyListing={handleBuyMarketplaceListing}
              onCancelListing={handleCancelMarketplaceListing}
              onListOnMarketplace={handleListOnMarketplace}
              incomingOffersCount={incomingTradeOffersCount}
              onCreateTradeOffer={handleCreateTradeOffer}
              onAcceptTradeOffer={handleAcceptTradeOffer}
              onDeclineTradeOffer={handleDeclineTradeOffer}
              onCancelTradeOffer={handleCancelTradeOffer}
              onClaimSales={handleClaimMarketplaceSales}
              onClose={() => setShowMarketplace(false)}
            />
          </Suspense>
        )}
        {showFishpedia && (
          <Suspense fallback={null}>
            <FishpediaModal
              fishpedia={profile.fishpedia}
              onClaimMilestone={handleClaimFishpediaMilestone}
              onClose={() => setShowFishpedia(false)}
            />
          </Suspense>
        )}
        {showContracts && (
          <Suspense fallback={null}>
            <ContractsModal
              contracts={profile.contracts}
              onClaim={handleClaimContract}
              onReroll={handleRerollContract}
              onClose={() => setShowContracts(false)}
            />
          </Suspense>
        )}
        {showTimedEvents && (
          <Suspense fallback={null}>
            <TimedEventsModal
              eventDoc={activeEventDoc}
              myPlayerId={profile.playerId}
              currentLakeId={lakeId}
              isInGame={false}
              onJoinAndGo={handleJoinTimedEvent}
              onClaimPrizes={() => checkAndClaimTimedEventPrizes(true)}
              onClose={() => setShowTimedEvents(false)}
            />
          </Suspense>
        )}
        {showPartyModal && (
          <Suspense fallback={null}>
            <PartyLobbyModal
              profile={profile}
              activeParty={activeParty}
              openParties={openParties}
              currentLakeId={lakeId}
              onCreateParty={handleCreateParty}
              onJoinParty={handleJoinParty}
              onJoinByCode={handleJoinPartyByCode}
              onLeaveParty={handleLeaveParty}
              onDisbandParty={handleDisbandParty}
              onKickMember={handleKickPartyMember}
              onChangePartyLake={handleChangePartyLake}
              onStartSession={handleStartPartySession}
              onOpenChallengeCreator={() => setShowChallengeCreate(true)}
              isInSetupScreen={true}
              onReturnToGame={handleReturnToGame}
              onSendInvite={handleSendPartyInvite}
              inviteCooldowns={inviteCooldowns}
              notifPermission={notifPermission}
              onEnableNotifications={handleEnableNotifications}
              onClose={() => setShowPartyModal(false)}
            />
          </Suspense>
        )}
        {incomingInviteBannerNode}
        {activeParty?.challenge?.status === 'pending' && (
          <PartyChallengeModal
            mode="prompt"
            profile={profile}
            party={activeParty}
            onRespond={handleRespondChallenge}
            onClose={() => {}}
          />
        )}
        {activeParty?.challenge?.status === 'rolling' &&
          isLootEscrowChallenge(activeParty.challenge) &&
          Boolean(activeParty.challenge.hardcoreRoll) &&
          activeParty.challenge.participantIds.includes(profile.playerId) &&
          !(activeParty.challenge.forfeitedIds ?? []).includes(profile.playerId) && (
            <PartyChallengeModal
              mode="rolling"
              profile={profile}
              party={activeParty}
              nowMs={nowTickMs}
              onSubmitRoll={handleSubmitHardcoreRoll}
              onForfeitRoll={handleForfeitHardcoreRoll}
              onClose={() => {}}
            />
          )}
        {activeParty?.challenge?.status === 'settled' &&
          dismissedResultId !== activeParty.challenge.id && (
            <PartyChallengeModal
              mode="result"
              profile={profile}
              party={activeParty}
              onDismissResult={() => {
                const cid = activeParty.challenge?.id ?? null;
                setDismissedResultId(cid);
                if (activeParty.leaderId === profile.playerId) {
                  clearSettledChallenge(activeParty.id, profile.playerId);
                }
              }}
              onClose={() => setDismissedResultId(activeParty.challenge?.id ?? null)}
            />
          )}
        {ariNaninaOverlayNode}
        {globalToastNode}
        {nyFireworksNode}
      </>
    );
  }

  const hasPlayBlockingOverlay =
    showShop ||
    showMarketplace ||
    showPartyModal ||
    showTimedEvents ||
    showLeaderboard ||
    showChallengeCreate ||
    Boolean(caughtShowcase) ||
    Boolean(lowLinePrompt) ||
    Boolean(outOfLurePrompt) ||
    Boolean(mapLoading.active) ||
    activeParty?.challenge?.status === 'pending' ||
    activeParty?.challenge?.status === 'rolling' ||
    (activeParty?.challenge?.status === 'settled' &&
      dismissedResultId !== activeParty.challenge.id);

  return (
    <div
      className="fishing-viewport"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={sceneContainerRef}
        className="three-canvas-host"
        style={{ touchAction: 'none' }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
      />
      <FishingHUD
        lakeId={lakeId}
        onChangeLake={handleChangeLake}
        loadout={loadout}
        spot={spot}
        spotX={hudState.spotX}
        spotZ={hudState.spotZ}
        sampleDepthAt={sampleHudDepthAt}
        castYawRad={hudState.castYawRad}
        physics={physics}
        scanner={scanner}
        phase={hudState.phase}
        coins={profile.coins}
        lureQty={activeLureStack?.qty ?? 0}
        lureDurabilityPct={activeLureStack?.durability ?? 100}
        sinkerQty={
          loadout.lure.supportsRig && loadout.rig.id !== 'direct'
            ? activeRigInstance?.qty ?? getRigStockQty(profile, loadout.rig.id)
            : 0
        }
        crosshairDistanceM={hudState.crosshairDistanceM}
        lureDistanceM={hudState.lureDistanceM}
        lureDepthM={hudState.lureDepthM}
        bottomDepthM={hudState.bottomDepthM}
        onBottom={hudState.onBottom}
        tensionKg={hudState.tensionKg}
        dragPercent={dragPercent}
        retrieveSpeed={retrieveSpeed}
        reelDurabilityPct={reelDurability[loadout.reel.id] ?? 100}
        rodBroken={rodBroken}
        hookedFish={hudState.hookedFish}
        isPumpingRod={hudState.isPumpingRod}
        isPumpAndReelDanger={hudState.isPumpAndReelDanger}
        biteSpeciesHint={hudState.biteSpeciesHint}
        musicEnabled={musicEnabled}
        sfxEnabled={sfxEnabled}
        toastMessage={hasPlayBlockingOverlay ? null : toast}
        catches={catches}
        onOpenSetup={() => {
          setInGameReturnReady(true);
          resetToIdle();
          setScreen('setup');
        }}
        onOpenShop={() => {
          resetToIdle();
          setShowShop(true);
        }}
        onOpenLeaderboard={() => setShowLeaderboard(true)}
        graphicsQuality={graphicsQuality}
        onChangeGraphicsQuality={handleChangeGraphicsQuality}
        snagProgress={hudState.snagProgress}
        snagOverloadPct={hudState.snagOverloadPct}
        snagSeverity={hudState.snagSeverity}
        onCutSnag={handleCutSnag}
        onTeleportSpot={handleTeleportSpot}
        onRecenterGyro={handleRecenterGyro}
        onShowScannerTip={() => {
          showToast(
            t('toast.scannerSummary', {
              lake: translateLakeName(lakeId, lang),
              weather: translateWeatherCondition(scanner.weatherLabel, lang),
              temp: scanner.waterTempC,
              score: scanner.overallActivityScore,
              tip:
                activity === 'active'
                  ? t('tactic.active')
                  : activity === 'passive'
                  ? t('tactic.passive')
                  : t('tactic.neutral'),
            }),
            'info',
            4500
          );
        }}
        onToggleMusic={handleToggleMusic}
        onToggleSfx={handleToggleSfx}
        onDragChange={setDragPercent}
        onRetrieveSpeedChange={setRetrieveSpeed}
        onMoveInput={handleMoveInput}
        onPrimaryDown={handlePrimaryDown}
        onPrimaryUp={handlePrimaryUp}
        onCancelCast={handleCancelCast}
        onFightReelBoostChange={handleFightReelBoostChange}
        onRepairGear={handleRepairGear}
        activeParty={activeParty}
        myPlayerId={profile.playerId}
        onOpenPartyModal={() => setShowPartyModal(true)}
        onOpenMarketplace={() => setShowMarketplace(true)}
        unclaimedSalesCount={marketActivityCount}
        presets={profile.presets ?? []}
        activePresetId={activePreset?.id ?? null}
        onSelectPreset={handleApplyPreset}
        rpgBonuses={rpgBonuses}
        activeRodInstance={activeRodInstance}
        activeReelInstance={activeReelInstance}
        activeBraidInstance={activeBraidInstance}
        activeLeaderInstance={activeLeaderInstance}
        activeRigInstance={loadout.lure.supportsRig ? activeRigInstance : null}
        activeLureStack={activeLureStackObj}
        lockedSpeciesId={lockedSpeciesId}
        onChangeLockedSpecies={setLockedSpeciesId}
        depthLockM={depthLockM}
        onChangeDepthLock={setDepthLockM}
        momentumStacks={hudState.momentumStacks}
        echoBuoyHud={hudState.echoBuoyHud}
        onOpenPresetsPage={() => {
          setInGameReturnReady(true);
          setInitialTackleFolder('presets');
          resetToIdle();
          setScreen('setup');
        }}
        partyCatchToast={partyCatchToast}
        challengeCountdownSec={challengeCountdownSec}
        challengeRemainingMs={challengeRemainingMs}
        eventBannerInfo={
          timedEventState.inWindow
            ? {
                title: formatTimedEventTitle(timedEventState.current, t, lang),
                activated: timedEventState.inWindow,
                count: Object.keys(activeEventDoc?.participants ?? {}).length,
                remainingLabel: formatCountdownMs(timedEventState.remainingMs),
                targetMs: timedEventState.current.endAt,
              }
            : null
        }
        onOpenTimedEvents={() => setShowTimedEvents(true)}
        techniqueCue={techniqueCue}
        activeTechnique={hudState.activeTechnique}
        goldenRingStatus={
          timedEventState.inWindow &&
          timedEventState.current.kind === 'bonus' &&
          timedEventState.current.bonusType === 'golden_ring' &&
          timedEventState.current.lakeId === lakeId
            ? {
                catches: Math.min(
                  EVENT_GOLDEN_RING_TARGET_CATCHES,
                  hudState.eventGoldenRingCatches
                ),
                target: EVENT_GOLDEN_RING_TARGET_CATCHES,
                live: hudState.goldenRingLive,
                timeLeftS: hudState.goldenRingTimeLeftS,
                castActive: hudState.goldenCastActive,
              }
            : rpgBonuses.mythicGoldenRing
            ? {
                catches: Math.min(
                  MYTHIC_GOLDEN_RING_TARGET_CATCHES,
                  profile.mythicGoldenRingCatches ?? 0
                ),
                target: MYTHIC_GOLDEN_RING_TARGET_CATCHES,
                live: hudState.goldenRingLive,
                timeLeftS: hudState.goldenRingTimeLeftS,
                castActive: hudState.goldenCastActive,
              }
            : null
        }
        sceneRef={sceneRef}
      />
      {showPartyModal && (
        <Suspense fallback={null}>
          <PartyLobbyModal
            profile={profile}
            activeParty={activeParty}
            openParties={openParties}
            currentLakeId={lakeId}
            onCreateParty={handleCreateParty}
            onJoinParty={handleJoinParty}
            onJoinByCode={handleJoinPartyByCode}
            onLeaveParty={handleLeaveParty}
            onDisbandParty={handleDisbandParty}
            onKickMember={handleKickPartyMember}
            onChangePartyLake={handleChangePartyLake}
            onStartSession={handleStartPartySession}
            onOpenChallengeCreator={() => setShowChallengeCreate(true)}
            isInSetupScreen={false}
            onReturnToGame={handleReturnToGame}
            onSendInvite={handleSendPartyInvite}
            inviteCooldowns={inviteCooldowns}
            notifPermission={notifPermission}
            onEnableNotifications={handleEnableNotifications}
            onClose={() => setShowPartyModal(false)}
          />
        </Suspense>
      )}
      {incomingInviteBannerNode}
      {lowLinePrompt && (
        <div className="modal-backdrop out-of-lure-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card out-of-lure-card">
            <h3 className="display-modal-title">Low Braided Line!</h3>
            <p className="out-of-lure-body">
              Only <strong>{lowLinePrompt.remainingM}m</strong> / {lowLinePrompt.maxM}m left on your{' '}
              <strong>{lowLinePrompt.braidName}</strong> (under {LOW_LINE_THRESHOLD_M}m). Refill your
              spool or buy a new line before casting!
            </p>
            <div className="out-of-lure-actions">
              <button
                type="button"
                className="btn-white-pill full"
                disabled={!profile || profile.coins < lowLinePrompt.refillCostFc}
                onClick={() => {
                  if (!profile) return;
                  const res = refillBraidInstance(profile, lowLinePrompt.instanceId);
                  if (res.error) {
                    showToast(res.error, 'warn', 3200);
                    return;
                  }
                  updateProfile(res.profile);
                  setLowLinePrompt(null);
                  showToast(
                    t('toast.refilledBraid', {
                      braid: lowLinePrompt.braidName,
                      m: res.refilledM,
                      fc: res.costFc.toLocaleString(),
                    }),
                    'success',
                    3600
                  );
                }}
              >
                Refill Spool ({lowLinePrompt.refillCostFc.toLocaleString()} FC)
              </button>
              <button
                type="button"
                className="btn-glass-pill full"
                onClick={() => {
                  setLowLinePrompt(null);
                  setInGameReturnReady(true);
                  resetToIdle();
                  setScreen('setup');
                  setShowShop(true);
                }}
              >
                Buy New Line (Shop)
              </button>
              <button
                type="button"
                className="btn-glass-pill full"
                onClick={() => setLowLinePrompt(null)}
              >
                {t('lureLost.stay')}
              </button>
            </div>
          </div>
        </div>
      )}
      {outOfLurePrompt && (
        <div className="modal-backdrop out-of-lure-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card out-of-lure-card">
            <h3 className="display-modal-title">{t('lureLost.title')}</h3>
            <p className="out-of-lure-body">
              {outOfLurePrompt.hasOtherLures
                ? t('lureLost.body', { lure: outOfLurePrompt.lureName })
                : t('lureLost.bodyEmpty', { lure: outOfLurePrompt.lureName })}
            </p>
            <div className="out-of-lure-actions">
              <button
                type="button"
                className="btn-white-pill full"
                onClick={() => {
                  const hasOthers = outOfLurePrompt.hasOtherLures;
                  setOutOfLurePrompt(null);
                  setInGameReturnReady(true);
                  setInitialTackleFolder('lures');
                  resetToIdle();
                  setScreen('setup');
                  if (!hasOthers) {
                    setShowShop(true);
                  }
                }}
              >
                {outOfLurePrompt.hasOtherLures ? t('lureLost.goTackle') : t('lureLost.goShop')}
              </button>
              <button
                type="button"
                className="btn-glass-pill full"
                onClick={() => setOutOfLurePrompt(null)}
              >
                {t('lureLost.stay')}
              </button>
            </div>
          </div>
        </div>
      )}
      {ariNaninaOverlayNode}
      {activeParty && showChallengeCreate && (
        <PartyChallengeModal
          mode="create"
          profile={profile}
          party={activeParty}
          onPropose={handleProposeChallenge}
          onClose={() => setShowChallengeCreate(false)}
        />
      )}
      {activeParty?.challenge?.status === 'pending' && (
        <PartyChallengeModal
          mode="prompt"
          profile={profile}
          party={activeParty}
          onRespond={handleRespondChallenge}
          onClose={() => {}}
        />
      )}
      {activeParty?.challenge?.status === 'rolling' &&
        isLootEscrowChallenge(activeParty.challenge) &&
        Boolean(activeParty.challenge.hardcoreRoll) &&
        activeParty.challenge.participantIds.includes(profile.playerId) &&
        !(activeParty.challenge.forfeitedIds ?? []).includes(profile.playerId) && (
          <PartyChallengeModal
            mode="rolling"
            profile={profile}
            party={activeParty}
            nowMs={nowTickMs}
            onSubmitRoll={handleSubmitHardcoreRoll}
            onForfeitRoll={handleForfeitHardcoreRoll}
            onClose={() => {}}
          />
        )}
      {activeParty?.challenge?.status === 'settled' &&
        dismissedResultId !== activeParty.challenge.id && (
          <PartyChallengeModal
            mode="result"
            profile={profile}
            party={activeParty}
            onDismissResult={() => {
              const cid = activeParty.challenge?.id ?? null;
              setDismissedResultId(cid);
              if (activeParty.leaderId === profile.playerId) {
                clearSettledChallenge(activeParty.id, profile.playerId);
              }
            }}
            onClose={() => setDismissedResultId(activeParty.challenge?.id ?? null)}
          />
        )}
      {caughtShowcase && (
        <CatchShowcaseModal
          fish={caughtShowcase}
          sceneRef={sceneRef}
          onSell={handleSellCaughtFish}
        />
      )}
      {showShop && (
        <Suspense fallback={null}>
          <ShopModal
            profile={profile}
            onUpdateProfile={updateProfile}
            onBuyStarterBundle={handleBuyStarterBundle}
            onClose={() => setShowShop(false)}
          />
        </Suspense>
      )}
      {showLeaderboard && (
        <Suspense fallback={null}>
          <LeaderboardModal
            currentPlayerId={profile.playerId}
            lakeId={lakeId}
            onClose={() => setShowLeaderboard(false)}
          />
        </Suspense>
      )}
      {showMarketplace && (
        <Suspense fallback={null}>
          <MarketplaceModal
            profile={profile}
            busy={marketplaceBusy}
            claimedNotice={claimedSalesNotice}
            onDismissClaimedNotice={() => setClaimedSalesNotice(null)}
            onBuyListing={handleBuyMarketplaceListing}
            onCancelListing={handleCancelMarketplaceListing}
            onClaimSales={handleClaimMarketplaceSales}
            onListOnMarketplace={handleListOnMarketplace}
            incomingOffersCount={incomingTradeOffersCount}
            onCreateTradeOffer={handleCreateTradeOffer}
            onAcceptTradeOffer={handleAcceptTradeOffer}
            onDeclineTradeOffer={handleDeclineTradeOffer}
            onCancelTradeOffer={handleCancelTradeOffer}
            onClose={() => setShowMarketplace(false)}
          />
        </Suspense>
      )}
      {showTimedEvents && (
        <Suspense fallback={null}>
          <TimedEventsModal
            eventDoc={activeEventDoc}
            myPlayerId={profile.playerId}
            currentLakeId={lakeId}
            isInGame={true}
            onJoinAndGo={handleJoinTimedEvent}
            onClaimPrizes={() => checkAndClaimTimedEventPrizes(true)}
            onClose={() => setShowTimedEvents(false)}
          />
        </Suspense>
      )}
      {mapLoading.active && (() => {
        const loadingCfg = getLakeConfig(lakeId);
        return (
          <div className="map-loading-overlay" role="status" aria-live="polite">
            <img
              src={loadingCfg.thumbnailUrl}
              alt=""
              className="map-loading-bg"
              aria-hidden="true"
            />
            <div className="map-loading-scrim" />
            <div className="map-loading-card">
              <div className="map-loading-eclipse">
                <div className="map-loading-spinner" />
              </div>
              <div className="map-loading-kicker">{t('hud.loadingWater')}</div>
              <h3 className="map-loading-title">{translateLakeName(lakeId, lang)}</h3>
              <p className="map-loading-sub">{loadingCfg.subtitle}</p>
              <div className="map-loading-bar-track">
                <div
                  className="map-loading-bar-fill"
                  style={{ width: `${Math.max(6, Math.min(100, mapLoading.progressPct))}%` }}
                />
              </div>
              <span className="map-loading-pct">{Math.round(mapLoading.progressPct)}%</span>
            </div>
          </div>
        );
      })()}
      {hasPlayBlockingOverlay ? globalToastNode : null}
      {nyFireworksNode}
    </div>
  );
}
