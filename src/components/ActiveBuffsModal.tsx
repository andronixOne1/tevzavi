import React from 'react';
import {
  Check,
  Coins,
  Crown,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import {
  getGearSetDef,
  RARITY_META,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  formatTerminalStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  getTerminalStatDef,
  getUpgradeSlotsForKind,
  type AggregatedRpgBonuses,
  type BraidStatId,
  type GearSetId,
  type GearStatId,
  type ItemRarity,
  type LureStatId,
  type OwnedBraidInstance,
  type OwnedGearInstance,
  type OwnedTerminalInstance,
} from '../data/rpgItems';
import type { TackleLoadout } from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import type { OwnedLureStack } from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import {
  formatLeaderBonuses,
  formatRigBonuses,
  translateRarity,
} from '../i18n/translations';
import {
  formatSetPieceLabel,
  formatUpgradePartBonus,
  getLocalizedBraidStat,
  getLocalizedGearStat,
  getLocalizedLureStat,
  getLocalizedMythicPerk,
  getLocalizedSetBonus,
  getLocalizedTerminalStat,
  getLocalizedUpgradeSlot,
} from '../i18n/bonusTranslations';

export interface ActiveBuffsSummary {
  totalBuffCount: number;
  activeSetCount: number;
  traitCount: number;
  statCount: number;
  hasActiveSet: boolean;
  hasUniqueTrait: boolean;
}

function getCombinedBuffTotals(b: AggregatedRpgBonuses, loadout?: TackleLoadout) {
  const ld = loadout?.leader;
  const rg = loadout?.lure.supportsRig && loadout.rig.id !== 'direct' ? loadout.rig : undefined;
  return {
    castDist: b.castDistPct + b.lureCastDistPct + (ld?.castBonusPct ?? 0),
    shockAbs: b.shockAbsPct + Math.round((ld?.shockCushionBonus ?? 0) * 100),
    hookset: b.hooksetPct + (ld?.hooksetBonusPct ?? 0) + (rg?.hooksetBonusPct ?? 0),
    hookHold: b.hookHoldPct + (rg?.hookHoldBonusPct ?? 0),
    snagResist:
      b.snagResistPct +
      b.lureSnagGuardPct +
      (ld?.snagResistPct ?? 0) +
      (rg?.snagResistPct ?? 0),
    biteSens:
      b.biteSensPct +
      Math.round(((ld?.sensitivityBonus ?? 0) + (rg?.sensitivityBonus ?? 0)) * 100),
    lureAttract: b.lureAttractPct + (rg?.biteBonusPct ?? 0),
  };
}

function getNumericStatPresence(
  b: AggregatedRpgBonuses,
  loadout?: TackleLoadout
): {
  statCount: number;
  hasRareStat: boolean;
} {
  let statCount = 0;
  let hasRareStat = false;
  const totals = getCombinedBuffTotals(b, loadout);

  const check = (val: number, rare = false) => {
    if (val > 0) {
      statCount++;
      if (rare) hasRareStat = true;
    }
  };

  // Cast & Handling
  check(totals.castDist);
  if (b.braidCastDistMult > 1.001) statCount++;
  check(b.braidCastWeightPct);
  check(b.lightCastPct);
  check(b.heavyTolPct);
  check(b.finessePct);
  check(b.jigCrispPct);
  check(b.lureDeepRunnerPct);
  check(b.allWeatherEdgePct, true);

  // Fight & Durability
  check(b.durabilityPct);
  check(totals.shockAbs);
  check(b.dragSmoothPct);
  check(b.fatiguePct);
  check(totals.hookset);
  check(totals.hookHold);
  check(totals.snagResist);
  check(b.snagFreePct);
  check(b.razorGuardPct, true);
  check(b.softbaitSavePct);
  check(b.braidKnotStrengthPct);
  if (!b.braidInfiniteSpool) check(b.braidSpoolCapacityPct);

  // Bite & Loot (do not double-count braidActivityPct/braidHooksetPct/braidAbrasionPct)
  check(totals.biteSens);
  check(b.fishActivityPct);
  check(totals.lureAttract);
  check(b.lurePredatorStrikePct);
  check(b.biggerFishPct + b.lureBiggerFishPct, true);
  check(b.stealthRigPct, true);
  check(b.pikeHunterPct, true);
  check(b.bigPerchPct, true);
  check(b.secondChanceStrikePct, true);
  check(b.doubleFishPricePct, true);
  check(b.trophyPayoutPct, true);
  check(b.setFishCoinPct, true);
  check(b.keyFinderPct, true);
  check(b.treasureMagnetPct, true);
  check(b.luckySalvagePct, true);
  check(b.goldfishEncounterPct, true);
  check(b.workshopPromotePct, true);

  return { statCount, hasRareStat };
}

function countActiveTraits(b: AggregatedRpgBonuses): number {
  let n = 0;
  if (b.braidUnbreakable) n++;
  if (b.braidInfiniteSpool) n++;
  if (b.braidIgnoreRodLimit) n++;
  if (b.braidStealthFinesse) n++;
  if (b.braidHydroGlide) n++;
  if (b.braidTrophyMagnet) n++;
  if (b.braidDragOverdrive) n++;
  if (b.lureChameleon) n++;
  if (b.lureCannotLose) n++;
  if (b.lurePerch2x) n++;
  if (b.lureWhitefish2x) n++;
  if (b.lureBigZander2x) n++;
  if (b.lureBigPike2x) n++;
  if (b.lureBigPerch2x) n++;
  if (b.lureBigCatfish2x) n++;
  if (b.lureTroutAsp2x) n++;
  if (b.setAllWeatherTopwater) n++;
  if (b.setDeepNocturnalEdge) n++;
  if (b.setCarp25x) n++;
  if (b.setMarshSpecies25x) n++;
  if (b.setBrownTrout25x) n++;
  if (b.setAsp25x) n++;
  if (b.setCandleAnchor) n++;
  if (b.setTopwaterMastery) n++;
  if (b.setAmbushMaster) n++;
  if (b.setAmbushApex) n++;
  if (b.setAmbushDoublePayout) n++;
  if (b.setMythicSeeker2x) n++;
  if (b.setExtraSpecimenDrop) n++;
  if (b.setZeroMissStrike) n++;
  if (b.setStormBreaker) n++;
  if (b.leaderCannotLose) n++;
  if (b.rigCannotLose) n++;
  return n;
}

export function summarizeActiveBuffs(
  b: AggregatedRpgBonuses,
  loadout?: TackleLoadout
): ActiveBuffsSummary {
  const activeSetCount = b.activeSets.filter((s) => s.count >= 2).length;
  const traitCount = countActiveTraits(b);
  const { statCount, hasRareStat } = getNumericStatPresence(b, loadout);
  const hasActiveSet = activeSetCount > 0;
  const hasUniqueTrait = traitCount > 0 || hasRareStat;
  return {
    totalBuffCount: activeSetCount + traitCount + statCount,
    activeSetCount,
    traitCount,
    statCount,
    hasActiveSet,
    hasUniqueTrait,
  };
}

export interface ActiveBuffsModalProps {
  rpgBonuses: AggregatedRpgBonuses;
  loadout: TackleLoadout;
  rodInstance?: OwnedGearInstance | null;
  reelInstance?: OwnedGearInstance | null;
  braidInstance?: OwnedBraidInstance | null;
  leaderInstance?: OwnedTerminalInstance | null;
  rigInstance?: OwnedTerminalInstance | null;
  lureStack?: OwnedLureStack | null;
  onClose: () => void;
}

interface TraitRow {
  key: string;
  title: string;
  desc: string;
  srcLabel: string;
}

interface StatCell {
  key: string;
  label: string;
  value: string;
  rare?: boolean;
}

export const ActiveBuffsModal: React.FC<ActiveBuffsModalProps> = ({
  rpgBonuses,
  loadout,
  rodInstance,
  reelInstance,
  braidInstance,
  leaderInstance,
  rigInstance,
  lureStack,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = React.useState<'summary' | 'gear'>('summary');

  const summary = React.useMemo(
    () => summarizeActiveBuffs(rpgBonuses, loadout),
    [rpgBonuses, loadout]
  );

  const sortedSets = React.useMemo(
    () =>
      [...rpgBonuses.activeSets]
        .filter((s) => Boolean(getGearSetDef(s.setId)))
        .sort((a, b) => b.count - a.count),
    [rpgBonuses.activeSets]
  );

  const braidHas = React.useCallback(
    (id: BraidStatId) => Boolean(braidInstance?.stats.some((s) => s.id === id)),
    [braidInstance]
  );
  const lureHas = React.useCallback(
    (id: LureStatId) => Boolean(lureStack?.stats?.some((s) => s.id === id)),
    [lureStack]
  );

  const traits = React.useMemo<TraitRow[]>(() => {
    const out: TraitRow[] = [];
    const srcBraidOrSet = (id: BraidStatId) =>
      braidHas(id) ? t('buffs.srcBraid') : t('buffs.srcSet');
    const srcLureOrSet = (id: LureStatId) =>
      lureHas(id) ? t('buffs.srcLure') : t('buffs.srcSet');

    const pushBraid = (active: boolean, id: BraidStatId) => {
      if (!active) return;
      const loc = getLocalizedBraidStat(id, lang);
      out.push({ key: id, title: loc.label, desc: loc.desc, srcLabel: srcBraidOrSet(id) });
    };
    const pushLure = (active: boolean, id: LureStatId) => {
      if (!active) return;
      const loc = getLocalizedLureStat(id, lang);
      out.push({ key: id, title: loc.label, desc: loc.desc, srcLabel: srcLureOrSet(id) });
    };

    pushBraid(rpgBonuses.braidUnbreakable, 'braid_unbreakable');
    pushBraid(rpgBonuses.braidInfiniteSpool, 'braid_infinite_spool');
    pushBraid(rpgBonuses.braidIgnoreRodLimit, 'braid_ignore_rod_limit');
    pushBraid(rpgBonuses.braidStealthFinesse, 'braid_stealth');
    pushBraid(rpgBonuses.braidHydroGlide, 'braid_hydro_glide');
    pushBraid(rpgBonuses.braidTrophyMagnet, 'braid_trophy_magnet');
    pushBraid(rpgBonuses.braidDragOverdrive, 'braid_drag_overdrive');

    pushLure(rpgBonuses.lureChameleon, 'lure_chameleon');
    pushLure(rpgBonuses.lureCannotLose, 'lure_cannot_lose');
    pushLure(rpgBonuses.lurePerch2x, 'lure_perch_2x');
    pushLure(rpgBonuses.lureWhitefish2x, 'lure_whitefish_2x');
    pushLure(rpgBonuses.lureBigZander2x, 'lure_big_zander_2x');
    pushLure(rpgBonuses.lureBigPike2x, 'lure_big_pike_2x');
    pushLure(rpgBonuses.lureBigPerch2x, 'lure_big_perch_2x');
    pushLure(rpgBonuses.lureBigCatfish2x, 'lure_big_catfish_2x');
    pushLure(rpgBonuses.lureTroutAsp2x, 'lure_trout_asp_2x');

    if (rpgBonuses.setAllWeatherTopwater) {
      out.push({
        key: 'set_topwater',
        title: t('buffs.setTopwaterTitle'),
        desc: t('buffs.setTopwaterDesc'),
        srcLabel: t('buffs.srcSet'),
      });
    }
    if (rpgBonuses.setDeepNocturnalEdge) {
      out.push({
        key: 'set_nocturnal',
        title: t('buffs.setNocturnalTitle'),
        desc: t('buffs.setNocturnalDesc'),
        srcLabel: t('buffs.srcSet'),
      });
    }
    const pushSetTrait = (active: boolean, key: string, titleKey: string, descKey: string) => {
      if (!active) return;
      out.push({
        key,
        title: t(titleKey),
        desc: t(descKey),
        srcLabel: t('buffs.srcSet'),
      });
    };
    pushSetTrait(rpgBonuses.setCarp25x, 'set_carp_25x', 'buffs.setCarp25xTitle', 'buffs.setCarp25xDesc');
    pushSetTrait(rpgBonuses.setMarshSpecies25x, 'set_marsh_25x', 'buffs.setMarshSpecies25xTitle', 'buffs.setMarshSpecies25xDesc');
    pushSetTrait(rpgBonuses.setBrownTrout25x, 'set_btrout_25x', 'buffs.setBrownTrout25xTitle', 'buffs.setBrownTrout25xDesc');
    pushSetTrait(rpgBonuses.setAsp25x, 'set_asp_25x', 'buffs.setAsp25xTitle', 'buffs.setAsp25xDesc');
    pushSetTrait(rpgBonuses.setCandleAnchor, 'set_candle_anchor', 'buffs.setCandleAnchorTitle', 'buffs.setCandleAnchorDesc');
    pushSetTrait(rpgBonuses.setTopwaterMastery, 'set_tw_mastery', 'buffs.setTopwaterMasteryTitle', 'buffs.setTopwaterMasteryDesc');
    pushSetTrait(rpgBonuses.setAmbushMaster, 'set_ambush_master', 'buffs.setAmbushMasterTitle', 'buffs.setAmbushMasterDesc');
    pushSetTrait(rpgBonuses.setAmbushApex, 'set_ambush_apex', 'buffs.setAmbushApexTitle', 'buffs.setAmbushApexDesc');
    pushSetTrait(rpgBonuses.setAmbushDoublePayout, 'set_ambush_2x', 'buffs.setAmbushDoublePayoutTitle', 'buffs.setAmbushDoublePayoutDesc');
    pushSetTrait(rpgBonuses.setMythicSeeker2x, 'set_mythic_2x', 'buffs.setMythicSeeker2xTitle', 'buffs.setMythicSeeker2xDesc');
    pushSetTrait(rpgBonuses.setExtraSpecimenDrop, 'set_extra_spec', 'buffs.setExtraSpecimenDropTitle', 'buffs.setExtraSpecimenDropDesc');
    pushSetTrait(rpgBonuses.setZeroMissStrike, 'set_zero_miss', 'buffs.setZeroMissStrikeTitle', 'buffs.setZeroMissStrikeDesc');
    pushSetTrait(rpgBonuses.setStormBreaker, 'set_storm_break', 'buffs.setStormBreakerTitle', 'buffs.setStormBreakerDesc');
    if (rpgBonuses.leaderCannotLose) {
      const loc = getLocalizedTerminalStat('term_indestructible', lang);
      out.push({
        key: 'leader_indestructible',
        title: loc.label,
        desc: loc.desc,
        srcLabel: t('buffs.srcLeader'),
      });
    }
    if (rpgBonuses.rigCannotLose) {
      const loc = getLocalizedTerminalStat('term_indestructible', lang);
      out.push({
        key: 'rig_indestructible',
        title: loc.label,
        desc: loc.desc,
        srcLabel: t('buffs.srcRig'),
      });
    }
    if (rpgBonuses.mythicPerkId) {
      const loc = getLocalizedMythicPerk(rpgBonuses.mythicPerkId, lang);
      out.unshift({
        key: `mythic_${rpgBonuses.mythicPerkId}`,
        title: loc.label,
        desc: loc.desc,
        srcLabel:
          rpgBonuses.mythicSourceKind === 'rod'
            ? t('buffs.srcMythicRod')
            : rpgBonuses.mythicSourceKind === 'reel'
            ? t('buffs.srcMythicReel')
            : rpgBonuses.mythicSourceKind === 'braid'
            ? t('buffs.srcMythicBraid')
            : rpgBonuses.mythicSourceKind === 'leader'
            ? t('buffs.srcMythicLeader')
            : t('buffs.srcMythic'),
      });
    }

    return out;
  }, [rpgBonuses, braidHas, lureHas, lang, t]);

  const statGroups = React.useMemo(() => {
    const gShort = (id: GearStatId) => getLocalizedGearStat(id, lang).short;
    const bLbl = (id: BraidStatId) => getLocalizedBraidStat(id, lang).label;
    const lShort = (id: LureStatId) => getLocalizedLureStat(id, lang).short;

    const add = (arr: StatCell[], key: string, label: string, val: number, rare = false) => {
      if (val > 0) arr.push({ key, label, value: `+${val}%`, rare });
    };
    const totals = getCombinedBuffTotals(rpgBonuses, loadout);

    const castCells: StatCell[] = [];
    add(castCells, 'cast_dist', gShort('cast_distance'), totals.castDist);
    if (rpgBonuses.braidCastDistMult > 1.001) {
      castCells.push({
        key: 'braid_cast_mult',
        label: bLbl('braid_cast_distance'),
        value: `${rpgBonuses.braidCastDistMult.toFixed(2).replace(/0$/, '')}×`,
      });
    }
    add(castCells, 'braid_cast_wt', bLbl('braid_cast_weight'), rpgBonuses.braidCastWeightPct);
    add(castCells, 'light_cast', gShort('light_lure_cast'), rpgBonuses.lightCastPct);
    add(castCells, 'heavy_tol', gShort('heavy_lure_tolerance'), rpgBonuses.heavyTolPct);
    add(castCells, 'finesse', gShort('retrieve_finesse'), rpgBonuses.finessePct);
    add(castCells, 'jig_crisp', gShort('jig_crispness'), rpgBonuses.jigCrispPct);
    add(castCells, 'deep_runner', lShort('lure_deep_runner'), rpgBonuses.lureDeepRunnerPct);
    add(castCells, 'all_weather', gShort('all_weather_edge'), rpgBonuses.allWeatherEdgePct, true);

    const fightCells: StatCell[] = [];
    add(fightCells, 'durability', gShort('durability'), rpgBonuses.durabilityPct);
    add(fightCells, 'shock_abs', gShort('shock_absorption'), totals.shockAbs);
    add(fightCells, 'drag_smooth', gShort('drag_smoothness'), rpgBonuses.dragSmoothPct);
    add(fightCells, 'fatigue', gShort('fish_fatigue'), rpgBonuses.fatiguePct);
    add(fightCells, 'hookset', gShort('hookset_reliability'), totals.hookset);
    add(fightCells, 'hook_hold', gShort('hook_hold'), totals.hookHold);
    add(fightCells, 'snag_resist', gShort('snag_resist'), totals.snagResist);
    add(fightCells, 'snag_free', gShort('snag_free_power'), rpgBonuses.snagFreePct);
    add(fightCells, 'razor_guard', gShort('razor_guard'), rpgBonuses.razorGuardPct, true);
    add(fightCells, 'softbait_save', gShort('softbait_preservation'), rpgBonuses.softbaitSavePct);
    add(fightCells, 'knot_str', bLbl('braid_knot_strength'), rpgBonuses.braidKnotStrengthPct);
    if (!rpgBonuses.braidInfiniteSpool) {
      add(fightCells, 'spool_cap', bLbl('braid_spool_capacity'), rpgBonuses.braidSpoolCapacityPct);
    }

    const biteCells: StatCell[] = [];
    add(biteCells, 'bite_sens', gShort('bite_sensitivity'), totals.biteSens);
    add(biteCells, 'fish_act', gShort('fish_activity'), rpgBonuses.fishActivityPct);
    add(biteCells, 'lure_attract', lShort('lure_attract_more'), totals.lureAttract);
    add(biteCells, 'pred_strike', lShort('lure_predator_strike'), rpgBonuses.lurePredatorStrikePct);
    add(biteCells, 'bigger_fish', gShort('bigger_fish'), rpgBonuses.biggerFishPct + rpgBonuses.lureBiggerFishPct, true);
    add(biteCells, 'stealth_rig', gShort('stealth_rig'), rpgBonuses.stealthRigPct, true);
    add(biteCells, 'pike_hunter', gShort('pike_hunter'), rpgBonuses.pikeHunterPct, true);
    add(biteCells, 'big_perch', gShort('big_perch_specialist'), rpgBonuses.bigPerchPct, true);
    add(biteCells, 'second_chance', gShort('second_chance_strike'), rpgBonuses.secondChanceStrikePct, true);
    add(biteCells, 'double_price', gShort('double_fish_price'), rpgBonuses.doubleFishPricePct, true);
    add(biteCells, 'trophy_pay', gShort('trophy_payout'), rpgBonuses.trophyPayoutPct, true);
    add(biteCells, 'set_fc', t('buffs.setFishCoinLabel'), rpgBonuses.setFishCoinPct, true);
    add(biteCells, 'key_finder', gShort('key_finder'), rpgBonuses.keyFinderPct, true);
    add(biteCells, 'treasure_mag', gShort('treasure_magnet'), rpgBonuses.treasureMagnetPct, true);
    add(biteCells, 'lucky_salvage', gShort('lucky_salvage'), rpgBonuses.luckySalvagePct, true);
    add(biteCells, 'goldfish_enc', gShort('goldfish_sense'), rpgBonuses.goldfishEncounterPct, true);
    add(biteCells, 'ws_promote', t('fp.lakePerkHint'), rpgBonuses.workshopPromotePct, true);

    return [
      { id: 'cast', kicker: t('buffs.secCast'), colorClass: 'cyan', accent: 'var(--cyan)', Icon: Wind, cells: castCells },
      { id: 'fight', kicker: t('buffs.secFight'), colorClass: 'violet', accent: 'var(--accent-bright)', Icon: Shield, cells: fightCells },
      { id: 'bite', kicker: t('buffs.secBite'), colorClass: 'gold', accent: 'var(--amber-bright)', Icon: Coins, cells: biteCells },
    ].filter((g) => g.cells.length > 0);
  }, [rpgBonuses, loadout, lang, t]);

  const gearSlots = React.useMemo(() => {
    const buildUpgrades = (inst?: OwnedGearInstance | null) => {
      if (!inst?.upgrades) return [];
      const slots = getUpgradeSlotsForKind(inst.kind);
      const out: Array<{ key: string; text: string }> = [];
      for (const [slotId, optId] of Object.entries(inst.upgrades)) {
        const opt = slots.find((s) => s.id === slotId)?.options.find((o) => o.id === optId);
        if (!opt) continue;
        const slotLbl = getLocalizedUpgradeSlot(inst.kind, slotId, lang).label;
        const bonusTxt = formatUpgradePartBonus(opt.bonus, lang);
        out.push({
          key: `${slotId}_${optId}`,
          text: bonusTxt ? `${slotLbl} · ${opt.label} (${bonusTxt})` : `${slotLbl} · ${opt.label}`,
        });
      }
      return out;
    };

    const rodRarity: ItemRarity = rodInstance?.rarity ?? 'basic';
    const reelRarity: ItemRarity = reelInstance?.rarity ?? 'basic';
    const braidRarity: ItemRarity = braidInstance?.rarity ?? 'basic';
    const lureRarity: ItemRarity = lureStack?.rarity ?? 'basic';
    const lureColor = lureStack
      ? getLureColorById(lureStack.colorId, loadout.lure.category).shortName
      : '';

    const buildGearChips = (inst?: OwnedGearInstance | null) =>
      (inst?.stats ?? []).map((st) => ({
        key: st.id,
        label: formatStatLabel(st, lang),
        rare: getGearStatDef(st.id)?.tier === 'extra_rare',
      }));

    const slots: Array<{
      key: string;
      kicker: string;
      name: string;
      rarity: ItemRarity;
      setId: GearSetId | undefined;
      chips: Array<{ key: string; label: string; rare: boolean }>;
      upgrades: Array<{ key: string; text: string }>;
      badgeOverride?: string;
    }> = [
      {
        key: 'rod',
        kicker: t('mkt.kindRod'),
        name: `${loadout.rod.brand} ${loadout.rod.name}`,
        rarity: rodRarity,
        setId: rodInstance?.setId as GearSetId | undefined,
        chips: buildGearChips(rodInstance),
        upgrades: buildUpgrades(rodInstance),
        badgeOverride: undefined as string | undefined,
      },
      {
        key: 'reel',
        kicker: t('mkt.kindReel'),
        name: `${loadout.reel.brand} ${loadout.reel.name}`,
        rarity: reelRarity,
        setId: reelInstance?.setId as GearSetId | undefined,
        chips: buildGearChips(reelInstance),
        upgrades: buildUpgrades(reelInstance),
        badgeOverride: undefined as string | undefined,
      },
      {
        key: 'braid',
        kicker: t('mkt.kindBraid'),
        name: `${loadout.braid.brand} ${loadout.braid.label}`,
        rarity: braidRarity,
        setId: braidInstance?.setId as GearSetId | undefined,
        chips: (braidInstance?.stats ?? []).map((st) => {
          const tier = getBraidStatDef(st.id)?.tier;
          return {
            key: st.id,
            label: formatBraidStatLabel(st, lang),
            rare: tier === 'chase' || tier === 'rare',
          };
        }),
        upgrades: [],
        badgeOverride: undefined as string | undefined,
      },
      {
        key: 'lure',
        kicker: t('buffs.srcLure'),
        name: lureColor ? `${loadout.lure.name} · ${lureColor}` : loadout.lure.name,
        rarity: lureRarity,
        setId: lureStack?.setId as GearSetId | undefined,
        chips: (lureStack?.stats ?? []).map((st) => ({
          key: st.id,
          label: formatLureStatLabel(st, lang),
          rare: Boolean(getLureStatDef(st.id)?.isChase),
        })),
        upgrades: [],
        badgeOverride: undefined as string | undefined,
      },
    ];
    if (loadout.leader.id !== 'none') {
      const ldRarity: ItemRarity = leaderInstance?.rarity ?? 'basic';
      const rolledChips = (leaderInstance?.stats ?? []).map((st) => {
        const tier = getTerminalStatDef(st.id)?.tier;
        return {
          key: `ldr_rpg_${st.id}`,
          label: formatTerminalStatLabel(st, lang),
          rare: tier === 'mythic' || tier === 'chase' || tier === 'rare',
        };
      });
      const innateChips = formatLeaderBonuses(loadout.leader, t).map((lbl, i) => ({
        key: `ld_${i}`,
        label: lbl,
        rare: false,
      }));
      slots.push({
        key: 'leader',
        kicker: t('buffs.srcLeader'),
        name: loadout.leader.name,
        rarity: ldRarity,
        setId: undefined,
        chips: [...innateChips, ...rolledChips],
        upgrades: [],
        badgeOverride: ldRarity === 'basic' ? t('buffs.terminalTag') : undefined,
      });
    }
    if (loadout.lure.supportsRig && loadout.rig.id !== 'direct') {
      const rgRarity: ItemRarity = rigInstance?.rarity ?? 'basic';
      const rolledChips = (rigInstance?.stats ?? []).map((st) => {
        const tier = getTerminalStatDef(st.id)?.tier;
        return {
          key: `rig_rpg_${st.id}`,
          label: formatTerminalStatLabel(st, lang),
          rare: tier === 'mythic' || tier === 'chase' || tier === 'rare',
        };
      });
      const innateChips = formatRigBonuses(loadout.rig, t).map((lbl, i) => ({
        key: `rg_${i}`,
        label: lbl,
        rare: false,
      }));
      slots.push({
        key: 'rig',
        kicker: t('buffs.srcRig'),
        name: rigInstance?.weightG && rigInstance.weightG > 0
          ? `${rigInstance.weightG}g ${loadout.rig.name}`
          : loadout.rig.name,
        rarity: rgRarity,
        setId: undefined,
        chips: [...innateChips, ...rolledChips],
        upgrades: [],
        badgeOverride: rgRarity === 'basic' ? t('buffs.terminalTag') : undefined,
      });
    }
    return slots;
  }, [loadout, rodInstance, reelInstance, braidInstance, leaderInstance, rigInstance, lureStack, lang, t]);

  const subtitle =
    summary.totalBuffCount === 0
      ? t('buffs.basicLoadout')
      : t('buffs.summarySub', {
          sets: summary.activeSetCount,
          traits: summary.traitCount,
          stats: summary.statCount,
        });

  return (
    <div className="modal-backdrop buffs-modal-backdrop" onClick={onClose}>
      <div className="modal-card buffs-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="map-modal-title">
            <div className="buffs-head-badge" aria-hidden="true">
              <Sparkles size={16} strokeWidth={2.1} />
            </div>
            <div>
              <h2>{t('buffs.title')}</h2>
              <span>{subtitle}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon-sm"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>

        <div className="buffs-tab-row" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'summary'}
            className={`buffs-tab-btn ${tab === 'summary' ? 'active' : ''}`}
            onClick={() => setTab('summary')}
          >
            <Sparkles size={12} strokeWidth={2.1} />
            {t('buffs.tabSummary')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'gear'}
            className={`buffs-tab-btn ${tab === 'gear' ? 'active' : ''}`}
            onClick={() => setTab('gear')}
          >
            <Layers size={12} strokeWidth={2.1} />
            {t('buffs.tabGear').replace('4', String(gearSlots.length))}
          </button>
        </div>

        <div className="buffs-scroll-body">
          {tab === 'summary' ? (
            summary.totalBuffCount === 0 && sortedSets.length === 0 ? (
              <div className="buffs-empty-box">
                <div className="buffs-empty-icon">
                  <Sparkles size={20} strokeWidth={1.8} />
                </div>
                <strong>{t('buffs.emptyTitle')}</strong>
                <p>{t('buffs.emptyDesc')}</p>
              </div>
            ) : (
              <>
                {sortedSets.length > 0 && (
                  <div className="buffs-section">
                    <span className="buffs-section-kicker emerald">
                      <Layers size={11} strokeWidth={2.1} /> {t('buffs.secSets')}
                    </span>
                    {sortedSets.map(({ setId, count }) => {
                      const def = getGearSetDef(setId);
                      if (!def) return null;
                      const tiers: Array<{ req: 2 | 3 | 4; key: 'two' | 'three' | 'four' }> = [
                        { req: 2, key: 'two' },
                        { req: 3, key: 'three' },
                        { req: 4, key: 'four' },
                      ];
                      return (
                        <div key={setId} className="buff-set-card">
                          <div className="buff-set-top">
                            <strong style={{ color: def.accentColor }}>{def.name}</strong>
                            <div className="buff-set-right">
                              <span className="buff-set-pips" aria-hidden="true">
                                {[1, 2, 3, 4].map((n) => (
                                  <span
                                    key={n}
                                    className="buff-set-pip"
                                    style={
                                      n <= count ? { background: def.accentColor } : undefined
                                    }
                                  />
                                ))}
                              </span>
                              <span className="active-set-count">{count}/4</span>
                            </div>
                          </div>
                          {tiers.map(({ req, key }) => {
                            const unlocked = count >= req;
                            return (
                              <div
                                key={key}
                                className={`buff-set-tier-row ${unlocked ? 'unlocked' : 'locked'}`}
                              >
                                {unlocked ? (
                                  <Check size={11} strokeWidth={2.5} style={{ flexShrink: 0, marginTop: 1, color: '#34d399' }} />
                                ) : (
                                  <Lock size={10} strokeWidth={2.1} style={{ flexShrink: 0, marginTop: 2 }} />
                                )}
                                <span>
                                  {formatSetPieceLabel(req, lang)}: {getLocalizedSetBonus(setId, key, lang)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                {traits.length > 0 && (
                  <div className="buffs-section">
                    <span className="buffs-section-kicker gold">
                      <Crown size={11} strokeWidth={2.1} /> {t('buffs.secTraits')}
                    </span>
                    {traits.map((tr) => (
                      <div
                        key={tr.key}
                        className={`buff-trait-card ${tr.key.startsWith('mythic_') ? 'mythic' : ''}`}
                      >
                        <div className="buff-trait-top">
                          <span className="buff-trait-title">
                            <Sparkles size={12} strokeWidth={2.1} className="text-amber-400" />
                            {tr.title}
                          </span>
                          <span className="buff-trait-src">{tr.srcLabel}</span>
                        </div>
                        {tr.desc && <p className="buff-trait-desc">{tr.desc}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {statGroups.map((grp) => {
                  const Icon = grp.Icon;
                  return (
                    <div key={grp.id} className="buffs-section">
                      <span className={`buffs-section-kicker ${grp.colorClass}`}>
                        <Icon size={11} strokeWidth={2.1} /> {grp.kicker}
                      </span>
                      <div
                        className="buff-stat-grid"
                        style={{ '--cat-accent': grp.accent } as React.CSSProperties}
                      >
                        {grp.cells.map((cell) => (
                          <div
                            key={cell.key}
                            className={`buff-stat-cell ${cell.rare ? 'rare' : ''}`}
                          >
                            <span className="buff-stat-name">{cell.label}</span>
                            <span className="buff-stat-val">{cell.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )
          ) : (
            gearSlots.map((slot) => {
              const effRarity = slot.setId ? 'set' : slot.rarity ?? 'basic';
              const rMeta = RARITY_META[effRarity] ?? RARITY_META.basic;
              const setDef = getGearSetDef(slot.setId);
              const hasAny = slot.chips.length > 0 || slot.upgrades.length > 0;
              return (
                <div
                  key={slot.key}
                  className={`buff-gear-card rarity-${effRarity}`}
                  style={
                    effRarity === 'set'
                      ? undefined
                      : {
                          borderColor: rMeta.borderColor,
                          background: rMeta.bgTint,
                        }
                  }
                >
                  <div className="buff-gear-head">
                    <div style={{ minWidth: 0 }}>
                      <span className="buff-gear-kicker">{slot.kicker}</span>
                      <strong className="buff-gear-name">{slot.name}</strong>
                    </div>
                    <div className="buff-gear-badges">
                      <span
                        className={`rarity-pill rarity-${effRarity}`}
                        style={effRarity === 'set' ? undefined : { color: rMeta.color, borderColor: rMeta.borderColor }}
                      >
                        {slot.badgeOverride
                          ? slot.badgeOverride
                          : setDef
                          ? translateRarity('set', lang)
                          : translateRarity(slot.rarity, lang)}
                      </span>
                      {setDef && (
                        <span className="set-name-pill iridescent">
                          {setDef.shortName}
                        </span>
                      )}
                    </div>
                  </div>
                  {hasAny ? (
                    <div className="rpg-stat-chips">
                      {slot.chips.map((c) => (
                        <span
                          key={c.key}
                          className={`rpg-stat-chip ${c.rare ? 'extra-rare' : ''}`}
                        >
                          {c.rare ? <Sparkles size={9} strokeWidth={2} /> : null}
                          {c.label}
                        </span>
                      ))}
                      {slot.upgrades.map((u) => (
                        <span key={u.key} className="buff-upg-chip">
                          <Wrench size={10} strokeWidth={2} />
                          {u.text}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="buff-trait-desc">{t('buffs.basicPiece')}</span>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="buffs-modal-foot">
          <button
            type="button"
            className="btn-ghost"
            style={{ width: '100%', minHeight: 40, justifyContent: 'center' }}
            onClick={onClose}
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
