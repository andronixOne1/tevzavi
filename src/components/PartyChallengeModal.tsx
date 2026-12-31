import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Coins,
  Dices,
  Fish,
  Flame,
  Gift,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  countHardcoreLootItems,
  type PlayerProfile,
} from '../engine/economy';
import { RARITY_META, type ItemRarity } from '../data/rpgItems';
import { getLakeConfig } from '../data/lakesRegistry';
import { FISH_SPECIES, type BaseSpeciesId } from '../data/tackle';
import {
  CHALLENGE_DURATIONS_MIN,
  PARTY_COLOR_SCHEMES,
  getChallengeFormat,
  isLootEscrowChallenge,
  rankChallengeContenders,
  type ChallengeDurationMin,
  type ChallengeFormat,
  type ChallengeRuleMode,
  type PartyDoc,
} from '../services/partyService';
import { playReelTickSfx, playCoinsSfx } from '../engine/soundEffects';
import { triggerCatchHaptic, triggerDragMicroFeedback } from '../engine/haptics';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName, translateSpeciesName } from '../i18n/translations';

interface PartyChallengeModalProps {
  mode: 'create' | 'prompt' | 'rolling' | 'result';
  profile: PlayerProfile;
  party: PartyDoc;
  nowMs?: number;
  onPropose?: (opts: {
    betFc: number;
    durationMin: ChallengeDurationMin;
    ruleMode: ChallengeRuleMode;
    targetSpecies: BaseSpeciesId | null;
    targetSpeciesLabel: string | null;
    format?: ChallengeFormat;
    hardcore?: boolean;
  }) => Promise<string | null>;
  onRespond?: (accept: boolean) => Promise<void>;
  onSubmitRoll?: () => Promise<{ ok: boolean; roll?: number; round?: number; error?: string }>;
  onForfeitRoll?: () => Promise<void>;
  onDismissResult?: () => void;
  onClose: () => void;
}

const SPECIES_LABEL_MAP: Record<BaseSpeciesId, string> = {
  perch: 'Perch',
  pike: 'Pike',
  zander: 'Zander',
  common_carp: 'Common Carp',
  crucian_carp: 'Crucian Carp',
  grass_carp: 'Grass Carp',
  european_chub: 'European Chub',
  common_roach: 'Common Roach',
  wels_catfish: 'Wels Catfish',
  tench: 'Tench',
  brown_trout: 'Brown Trout',
  asp: 'Asp',
  goldfish: 'Goldfish',
  santa_carpussy: 'Santa Carpussy',
};

const QUICK_BETS = [100, 250, 500, 1000, 2500];

function fmtTpl(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

function getRarityColor(rarity?: ItemRarity): string {
  if (!rarity || rarity === 'basic') return '#cbd5e1';
  return RARITY_META[rarity]?.color ?? '#cbd5e1';
}

export const PartyChallengeModal: React.FC<PartyChallengeModalProps> = ({
  mode,
  profile,
  party,
  nowMs,
  onPropose,
  onRespond,
  onSubmitRoll,
  onForfeitRoll,
  onDismissResult,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const lakeCfg = getLakeConfig(party.lakeId);
  const availableSpecies = useMemo(() => {
    const seen = new Set<BaseSpeciesId>();
    const list: Array<{ id: BaseSpeciesId; label: string }> = [];
    for (const spId of lakeCfg.allowedSpecies) {
      const base = FISH_SPECIES[spId]?.baseSpecies;
      if (base && !seen.has(base)) {
        seen.add(base);
        list.push({ id: base, label: SPECIES_LABEL_MAP[base] ?? base });
      }
    }
    return list;
  }, [lakeCfg.allowedSpecies]);

  const [ruleMode, setRuleMode] = useState<ChallengeRuleMode>('total_cm');
  const [targetSpecies, setTargetSpecies] = useState<BaseSpeciesId>(
    availableSpecies[0]?.id ?? 'perch'
  );
  const [durationMin, setDurationMin] = useState<ChallengeDurationMin>(5);
  const [betFc, setBetFc] = useState<number>(Math.min(250, Math.max(10, profile.coins)));
  const [format, setFormat] = useState<ChallengeFormat>('standard');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Rolling showdown state (hooks must run unconditionally)
  const [animating, setAnimating] = useState(false);
  const [displayDie, setDisplayDie] = useState<number | null>(null);
  const [revealedRound, setRevealedRound] = useState<number>(0);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [rollError, setRollError] = useState<string | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const lastRoundRef = useRef<number>(0);

  const ch = party.challenge;
  const activeRollRound = ch?.hardcoreRoll?.round ?? 0;

  useEffect(() => {
    if (mode !== 'rolling') {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      setConfirmForfeit(false);
      setRollError(null);
      setAnimating(false);
      return;
    }
    if (activeRollRound && activeRollRound !== lastRoundRef.current) {
      lastRoundRef.current = activeRollRound;
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      setAnimating(false);
      setDisplayDie(null);
      setConfirmForfeit(false);
      setRollError(null);
    }
  }, [mode, activeRollRound]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
    };
  }, []);

  const runDiceRevealAnimation = (targetValue: number, roundNum: number) => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    setAnimating(true);
    const durationMs = 2050;
    const startTs = performance.now();
    let lastTickTs = 0;

    const step = (ts: number) => {
      const elapsed = ts - startTs;
      const p = Math.min(1, elapsed / durationMs);
      if (p >= 1) {
        setDisplayDie(targetValue);
        setAnimating(false);
        setRevealedRound(roundNum);
        triggerCatchHaptic();
        playCoinsSfx();
        animTimerRef.current = null;
        return;
      }
      // Cubic ease-out deceleration: fast spin early, tense slow hops near the end
      const eased = 1 - Math.pow(1 - p, 3);
      const tickInterval = 42 + eased * 255;
      if (ts - lastTickTs >= tickInterval) {
        lastTickTs = ts;
        const fakeVal = Math.floor(Math.random() * 100) + 1;
        setDisplayDie(fakeVal);
        const tickSpeed: 1 | 2 | 3 = p < 0.35 ? 3 : p < 0.72 ? 2 : 1;
        playReelTickSfx(tickSpeed);
        if (p > 0.72) {
          triggerDragMicroFeedback(0.9, 0.8, 0.55);
        }
      }
      const nextDelay = Math.max(24, Math.min(90, Math.round(tickInterval * 0.55)));
      animTimerRef.current = window.setTimeout(() => step(performance.now()), nextDelay);
    };
    step(startTs);
  };

  // ==================== CREATE CHALLENGE ====================
  if (mode === 'create') {
    const memberCount = party.memberIds.length;
    const potFc = Math.max(0, betFc) * memberCount;
    const canAfford = profile.coins >= betFc && betFc >= 10;
    const isHc = format === 'hardcore';
    const isRl = format === 'roulette';
    const escrowsLoot = isHc || isRl;

    const handleSend = async () => {
      if (!onPropose) return;
      setBusy(true);
      setError(null);
      const spObj = availableSpecies.find((x) => x.id === targetSpecies);
      const err = await onPropose({
        betFc,
        durationMin,
        ruleMode,
        targetSpecies: !isRl && ruleMode === 'species' ? targetSpecies : null,
        targetSpeciesLabel: !isRl && ruleMode === 'species' ? spObj?.label ?? targetSpecies : null,
        format,
        hardcore: escrowsLoot,
      });
      setBusy(false);
      if (err) setError(err);
      else onClose();
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div
          className={`modal-card challenge-modal-card ${
            isHc ? 'hardcore-theme' : isRl ? 'roulette-theme' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div className="modal-title-row">
              {isHc ? (
                <Flame size={17} className="text-crimson" />
              ) : isRl ? (
                <Dices size={17} className="text-roulette" />
              ) : (
                <Swords size={17} className="text-amber" />
              )}
              <h3 className="display-modal-title">{t('ch.createTitle')}</h3>
            </div>
            <button className="btn-icon-sm" onClick={onClose} aria-label={t('ch.hcClose')}>
              <X size={15} />
            </button>
          </div>

          {error && <div className="party-error-box">{error}</div>}

          {/* 3-Way Challenge Mode Selector: Standard | Hardcore | Roulette */}
          <div className="party-field">
            <span>{t('ch.formatLabel')}</span>
            <div className="ch-format-grid" role="radiogroup" aria-label={t('ch.formatLabel')}>
              <button
                type="button"
                role="radio"
                aria-checked={format === 'standard'}
                className={`ch-format-btn standard ${format === 'standard' ? 'active' : ''}`}
                onClick={() => {
                  triggerDragMicroFeedback(0.8, 0.7, 0.45);
                  setFormat('standard');
                }}
              >
                <Swords size={15} />
                <span>{t('ch.formatStandard')}</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isHc}
                className={`ch-format-btn hardcore ${isHc ? 'active' : ''}`}
                onClick={() => {
                  triggerDragMicroFeedback(0.95, 0.8, 0.55);
                  setFormat('hardcore');
                }}
              >
                <Flame size={15} />
                <span>{t('ch.formatHardcore')}</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isRl}
                className={`ch-format-btn roulette ${isRl ? 'active' : ''}`}
                onClick={() => {
                  triggerDragMicroFeedback(0.95, 0.8, 0.55);
                  setFormat('roulette');
                }}
              >
                <Dices size={15} />
                <span>{t('ch.formatRoulette')}</span>
              </button>
            </div>
          </div>

          {(isHc || isRl) && (
            <div className={`ch-mode-desc-banner ${isHc ? 'hardcore' : 'roulette'}`}>
              {isHc ? <Flame size={14} /> : <Dices size={14} />}
              <span>{isHc ? t('ch.hardcoreModeDesc') : t('ch.rouletteModeDesc')}</span>
            </div>
          )}

          {!isRl && (
            <>
              <div className="party-field">
                <span>{t('ch.ruleMode')}</span>
                <div className="party-tabs">
                  <button
                    type="button"
                    className={`lb-tab ${ruleMode === 'total_cm' ? 'active' : ''}`}
                    onClick={() => setRuleMode('total_cm')}
                  >
                    {t('hud.totalCm')}
                  </button>
                  <button
                    type="button"
                    className={`lb-tab ${ruleMode === 'species' ? 'active' : ''}`}
                    onClick={() => setRuleMode('species')}
                  >
                    <Fish size={12} /> {t('ch.targetSpecies')}
                  </button>
                </div>
              </div>

              {ruleMode === 'species' && (
                <div className="party-field">
                  <span>
                    {t('ch.targetSpecies')} ({translateLakeName(party.lakeId, lang, true)})
                  </span>
                  <div className="challenge-chip-grid">
                    {availableSpecies.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        className={`challenge-opt-chip ${targetSpecies === sp.id ? 'active' : ''}`}
                        onClick={() => setTargetSpecies(sp.id)}
                      >
                        {translateSpeciesName(sp.id, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="party-field">
            <span>
              <Clock size={12} /> {t('ch.duration')}
            </span>
            <div className="challenge-chip-grid five">
              {CHALLENGE_DURATIONS_MIN.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`challenge-opt-chip ${durationMin === m ? 'active' : ''}`}
                  onClick={() => setDurationMin(m)}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="party-field">
            <span>
              <Coins size={12} /> {fmtTpl(t('ch.hcBetPrompt'), { fc: profile.coins.toLocaleString() })}
            </span>
            <div className="challenge-chip-grid five">
              {QUICK_BETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`challenge-opt-chip ${betFc === b ? 'active' : ''}`}
                  onClick={() => setBetFc(b)}
                >
                  {b}
                </button>
              ))}
            </div>
            <input
              type="number"
              className="party-input"
              min={10}
              max={Math.max(10, profile.coins)}
              step={10}
              value={betFc}
              onChange={(e) => setBetFc(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            />
          </div>

          <div className={`challenge-pot-summary ${isHc ? 'hardcore' : isRl ? 'roulette' : ''}`}>
            <span>
              {fmtTpl(t('ch.hcTotalPot'), {
                count: memberCount,
                fc: betFc.toLocaleString(),
              })}
            </span>
            <strong>
              <Coins size={14} className="text-gold" /> {potFc.toLocaleString()} FC
              {escrowsLoot ? ` + ${t('ch.hcDropsLabel')}` : ''}
            </strong>
          </div>

          <p className="party-static-note">
            {isHc
              ? t('ch.hardcoreCreateNote')
              : isRl
              ? t('ch.rouletteCreateNote')
              : t('ch.tiebreakerNote')}
          </p>

          <button
            type="button"
            className={`btn-white-pill full ${
              isHc ? 'btn-hardcore-cta' : isRl ? 'btn-roulette-cta' : ''
            }`}
            disabled={busy || !canAfford || memberCount < 2}
            onClick={handleSend}
          >
            {isHc ? (
              <Flame size={14} />
            ) : isRl ? (
              <Dices size={14} />
            ) : (
              <Swords size={14} />
            )}{' '}
            {t('ch.sendChallenge')}
          </button>
        </div>
      </div>
    );
  }

  // ==================== ACCEPT / WAITING PROMPT ====================
  if (mode === 'prompt' && ch) {
    const acceptedSet = new Set(ch.acceptedIds ?? []);
    const iAccepted = acceptedSet.has(profile.playerId);
    const isLeader = ch.leaderId === profile.playerId;
    const canAfford = profile.coins >= ch.betFc;
    const chFmt = getChallengeFormat(ch);
    const isHc = chFmt === 'hardcore';
    const isRl = chFmt === 'roulette';
    const escrowsLoot = isHc || isRl;

    return (
      <div className="modal-backdrop">
        <div
          className={`modal-card challenge-modal-card ${
            isHc ? 'hardcore-theme' : isRl ? 'roulette-theme' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div className="modal-title-row">
              {isHc ? (
                <Flame size={17} className="text-crimson" />
              ) : isRl ? (
                <Dices size={17} className="text-roulette" />
              ) : (
                <Swords size={17} className="text-amber" />
              )}
              <h3 className="display-modal-title">{t('ch.inviteTitle')}</h3>
            </div>
            <span className="party-count-pill">{ch.durationMin} min</span>
          </div>

          {isHc && (
            <div className="hardcore-prompt-banner">
              <Flame size={15} className="hc-banner-icon" />
              <span>{t('ch.hardcorePromptWarn')}</span>
            </div>
          )}
          {isRl && (
            <div className="roulette-prompt-banner">
              <Dices size={15} className="hc-banner-icon" />
              <span>{t('ch.roulettePromptWarn')}</span>
            </div>
          )}

          <div className="challenge-summary-grid">
            <div className="stat-box">
              <span className="stat-label">{t('ch.ruleMode')}</span>
              <strong className="stat-val">
                {isRl
                  ? t('ch.hcRuleDice')
                  : ch.ruleMode === 'species'
                  ? translateSpeciesName(ch.targetSpecies ?? ch.targetSpeciesLabel ?? '', lang)
                  : t('hud.totalCm')}
              </strong>
            </div>
            <div className="stat-box">
              <span className="stat-label">{t('ch.betEach')}</span>
              <strong className="stat-val">{ch.betFc.toLocaleString()} FC</strong>
            </div>
            <div className="stat-box">
              <span className="stat-label">{t('ch.pot')}</span>
              <strong className="stat-val text-gold">
                {ch.potFc.toLocaleString()} FC
                {escrowsLoot ? ` + ${t('ch.hcDropsLabel')}` : ''}
              </strong>
            </div>
          </div>

          <div className="challenge-ready-list">
            {ch.participantIds.map((pid) => {
              const m = party.members[pid];
              const ready = acceptedSet.has(pid);
              const scheme = PARTY_COLOR_SCHEMES[m?.colorSlot ?? 0];
              return (
                <div key={pid} className={`challenge-ready-row ${ready ? 'ready' : ''}`}>
                  <span
                    className="party-slot-dot sm"
                    style={{ background: scheme.jacketHex, borderColor: scheme.capHex }}
                  />
                  <strong>{m?.name ?? 'Angler'}</strong>
                  <span className="ready-status">
                    {ready ? (
                      <>
                        <Check size={12} /> {t('ch.hcReady')}
                      </>
                    ) : (
                      t('ch.hcWaiting')
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {!iAccepted ? (
            <>
              {!canAfford && (
                <div className="party-error-box">
                  {fmtTpl(t('ch.hcInsufficientFc'), {
                    have: profile.coins.toLocaleString(),
                    need: ch.betFc.toLocaleString(),
                  })}
                </div>
              )}
              <div className="party-footer-row">
                <button
                  type="button"
                  className="btn-ghost-danger"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onRespond?.(false);
                    setBusy(false);
                  }}
                >
                  {t('ch.hcDecline')}
                </button>
                <button
                  type="button"
                  className={`btn-white-pill ${
                    isHc ? 'btn-hardcore-cta' : isRl ? 'btn-roulette-cta' : ''
                  }`}
                  style={{ flex: 1 }}
                  disabled={busy || !canAfford}
                  onClick={async () => {
                    setBusy(true);
                    await onRespond?.(true);
                    setBusy(false);
                  }}
                >
                  {fmtTpl(t('ch.hcAcceptBet'), { fc: ch.betFc.toLocaleString() })}
                </button>
              </div>
            </>
          ) : (
            <div className="party-footer-row">
              <div className="party-waiting-box" style={{ flex: 1 }}>
                {t('ch.acceptWait')}
              </div>
              <button
                type="button"
                className="btn-ghost-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onRespond?.(false);
                  setBusy(false);
                }}
              >
                {isLeader ? t('ch.hcCancel') : t('ch.hcDecline')}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== ROULETTE / HARDCORE TIEBREAK DICE SHOWDOWN ====================
  if (mode === 'rolling' && ch && isLootEscrowChallenge(ch) && ch.hardcoreRoll) {
    const chFmt = getChallengeFormat(ch);
    const isRl = chFmt === 'roulette';
    const rs = ch.hardcoreRoll;
    const pool = ch.hardcoreLootPool;
    const dropCount = countHardcoreLootItems(pool);
    const summaryLines = pool?.summaryLines ?? [];
    const forfeitedSet = new Set([...(ch.forfeitedIds ?? []), ...(rs.forfeitedIds ?? [])]);
    const amEligible = rs.eligibleIds.includes(profile.playerId) && !forfeitedSet.has(profile.playerId);
    const myServerRoll = rs.rolls[profile.playerId];
    const hasRolledThisRound = typeof myServerRoll === 'number';
    const isRevealPending = animating && revealedRound !== rs.round;
    const showMyFinalRoll = hasRolledThisRound && !isRevealPending;
    const remainingSec = Math.max(
      0,
      Math.ceil((rs.roundDeadlineAt - (nowMs ?? Date.now())) / 1000)
    );
    const isUrgent = remainingSec <= 10;

    const handleRollClick = async () => {
      if (!onSubmitRoll || busy || animating || hasRolledThisRound || !amEligible) return;
      setBusy(true);
      setRollError(null);
      triggerDragMicroFeedback(1.1, 0.85, 0.6);
      const res = await onSubmitRoll();
      setBusy(false);
      if (!res.ok || typeof res.roll !== 'number') {
        setRollError(res.error ?? 'Could not submit roll.');
        return;
      }
      runDiceRevealAnimation(res.roll, res.round ?? rs.round);
    };

    return (
      <div className="modal-backdrop">
        <div
          className={`modal-card challenge-modal-card ${
            isRl ? 'roulette-theme' : 'hardcore-theme'
          } hc-rolling-card`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div className="modal-title-row">
              <Dices size={18} className={isRl ? 'text-roulette' : 'text-crimson'} />
              <h3 className="display-modal-title">
                {isRl ? t('ch.rollTitle') : t('ch.rollTitleTiebreak')}
              </h3>
            </div>
            <div className="hc-header-right">
              <span className={`hc-timer-pill ${isUrgent ? 'urgent' : ''}`}>
                <Clock size={11} /> {remainingSec}s
              </span>
              <button
                type="button"
                className="btn-icon-sm hc-forfeit-x"
                aria-label={t('ch.confirmForfeit')}
                onClick={() => setConfirmForfeit(true)}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Round / Tiebreaker indicator */}
          <div className={`hc-round-pill ${rs.round > 1 ? 'tie' : ''}`}>
            {isRl ? <Dices size={12} /> : <Flame size={12} />}
            <span>
              {rs.round > 1
                ? `${t('ch.rollTiebreaker')} ${rs.round}`
                : `${t('ch.rollRound')} ${rs.round}`}
            </span>
          </div>
          {rs.round > 1 && rs.lastTieRoll !== null && (
            <div className="hc-tie-sub">
              {fmtTpl(t('ch.rollTieSub'), { val: rs.lastTieRoll })}
            </div>
          )}

          {/* Inline Close / Cancel Forfeit Guard */}
          {confirmForfeit && (
            <div className="hc-forfeit-confirm-bar" role="alert">
              <div className="hc-forfeit-msg">
                <AlertTriangle size={14} />
                <span>{t('ch.forfeitPrompt')}</span>
              </div>
              <div className="hc-forfeit-actions">
                <button
                  type="button"
                  className="btn-glass-pill hc-act-btn"
                  onClick={() => setConfirmForfeit(false)}
                >
                  {t('ch.stayAndRoll')}
                </button>
                <button
                  type="button"
                  className="btn-ghost-danger hc-act-btn"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onForfeitRoll?.();
                    setBusy(false);
                  }}
                >
                  {t('ch.confirmForfeit')}
                </button>
              </div>
            </div>
          )}

          {/* Scrollable Winner-Takes-All Pool Showcase */}
          <div className="hc-pool-box">
            <div className="hc-pool-head">
              <span className="hc-pool-title">
                <Gift size={12} /> {t('ch.poolTitle')}
              </span>
              <span className="hc-pool-badges">
                <strong className="text-gold">{ch.potFc.toLocaleString()} FC</strong>
                {dropCount > 0 && (
                  <span className="hc-drop-chip">
                    {fmtTpl(t('ch.poolDropsCount'), { count: dropCount })}
                  </span>
                )}
              </span>
            </div>
            {summaryLines.length > 0 ? (
              <div className="hc-pool-scroll">
                {summaryLines.map((line, idx) => (
                  <div key={`${line.label}_${idx}`} className="hc-pool-row">
                    <span
                      className="hc-pool-dot"
                      style={{ background: getRarityColor(line.rarity) }}
                    />
                    <span
                      className="hc-pool-item-name"
                      style={{ color: getRarityColor(line.rarity) }}
                    >
                      {line.qty && line.qty > 1 ? `${line.qty}× ` : ''}
                      {line.label}
                    </span>
                    {line.catcherName && (
                      <span className="hc-pool-catcher">{line.catcherName}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="hc-pool-empty">{t('ch.poolNoDrops')}</div>
            )}
          </div>

          {/* High-Anticipation D100 Roller */}
          <div className="hc-dice-stage">
            <div
              className={`hc-dice-orb ${animating ? 'spinning' : ''} ${
                showMyFinalRoll ? 'revealed' : ''
              }`}
            >
              <span className="hc-dice-label">D100</span>
              <strong className="hc-dice-num">
                {animating
                  ? displayDie ?? '??'
                  : showMyFinalRoll
                  ? myServerRoll
                  : amEligible
                  ? '1–100'
                  : '—'}
              </strong>
            </div>

            {rollError && <div className="party-error-box">{rollError}</div>}

            {amEligible && !hasRolledThisRound ? (
              <button
                type="button"
                className={`btn-white-pill full ${
                  isRl ? 'btn-roulette-cta' : 'btn-hardcore-cta'
                } hc-roll-btn`}
                disabled={busy || animating}
                onClick={handleRollClick}
              >
                <Dices size={16} /> {busy ? t('ch.rolling') : t('ch.rollBtn')}
              </button>
            ) : amEligible ? (
              <div className="hc-wait-pill">
                {animating ? t('ch.rolling') : t('ch.waitingForOthers')}
              </div>
            ) : (
              <div className="hc-wait-pill">{t('ch.spectatingTie')}</div>
            )}
          </div>

          {/* Live Contender Board */}
          <div className="hc-contenders-wrap">
            <span className="hc-section-label">{t('ch.contenders')}</span>
            <div className="challenge-ready-list hc-contender-scroll">
              {rs.eligibleIds.map((pid) => {
                const m = party.members[pid];
                const scheme = PARTY_COLOR_SCHEMES[m?.colorSlot ?? 0];
                const isForfeited = forfeitedSet.has(pid);
                const rawRoll = rs.rolls[pid];
                const isMe = pid === profile.playerId;
                // Mask own roll value in the list until the anticipation animation finishes
                const rolledVisible =
                  typeof rawRoll === 'number' && !(isMe && isRevealPending);
                return (
                  <div
                    key={pid}
                    className={`challenge-ready-row ${
                      isForfeited ? 'forfeited' : rolledVisible ? 'ready' : ''
                    }`}
                  >
                    <span
                      className="party-slot-dot sm"
                      style={{ background: scheme.jacketHex, borderColor: scheme.capHex }}
                    />
                    <strong className="hc-contender-name">
                      {m?.name ?? 'Angler'}
                      {isMe ? ` (${t('ch.hcYou')})` : ''}
                    </strong>
                    <span className="hc-contender-val">
                      {isForfeited
                        ? t('ch.statusForfeited')
                        : rolledVisible
                        ? rawRoll
                        : isMe && isRevealPending
                        ? '•••'
                        : t('ch.statusWaiting')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== RESULTS ====================
  if (mode === 'result' && ch) {
    const chFmt = getChallengeFormat(ch);
    const isHc = chFmt === 'hardcore';
    const isRl = chFmt === 'roulette';
    const escrowsLoot = isHc || isRl;
    const ranked = rankChallengeContenders(ch, party.members);
    const iWon = ch.winnerIds.includes(profile.playerId);
    const iForfeited = (ch.forfeitedIds ?? []).includes(profile.playerId);
    const hcDropCount = countHardcoreLootItems(ch.hardcoreLootPool);
    const hcSummaryLines = ch.hardcoreLootPool?.summaryLines ?? [];
    const lastRound =
      ch.hardcoreRoll?.history?.length
        ? ch.hardcoreRoll.history[ch.hardcoreRoll.history.length - 1]
        : null;
    const finalRollsMap = lastRound?.rolls ?? ch.hardcoreRoll?.rolls ?? {};
    const winnerRoll =
      ch.winnerIds.length > 0 ? finalRollsMap[ch.winnerIds[0]] : undefined;
    const hadDiceRoll = Boolean(isRl || (isHc && typeof winnerRoll === 'number'));

    return (
      <div className="modal-backdrop" onClick={onDismissResult ?? onClose}>
        <div
          className={`modal-card challenge-modal-card ${
            isHc ? 'hardcore-theme' : isRl ? 'roulette-theme' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div className="modal-title-row">
              {isHc ? (
                <Flame size={18} className="text-crimson" />
              ) : isRl ? (
                <Dices size={18} className="text-roulette" />
              ) : (
                <Trophy size={18} className="text-gold" />
              )}
              <h3 className="display-modal-title">{t('ch.hcResultsTitle')}</h3>
            </div>
            <button
              className="btn-icon-sm"
              onClick={onDismissResult ?? onClose}
              aria-label={t('ch.hcClose')}
            >
              <X size={15} />
            </button>
          </div>

          <div
            className={`challenge-result-banner ${
              ch.refundedAll ? 'refund' : iWon ? 'win' : 'lose'
            }`}
          >
            <strong>{ch.summaryText ?? ranked.summaryText}</strong>
            <span>
              {escrowsLoot
                ? iWon
                  ? hcDropCount > 0
                    ? fmtTpl(t('ch.hcResultWin'), {
                        fc: ch.payoutPerWinnerFc.toLocaleString(),
                        count: hcDropCount,
                      })
                    : fmtTpl(t('ch.hcResultWinNoDrops'), {
                        fc: ch.payoutPerWinnerFc.toLocaleString(),
                      })
                  : iForfeited
                  ? t('ch.hcResultForfeit')
                  : t('ch.hcResultLose')
                : ch.refundedAll
                ? fmtTpl(t('ch.hcRefundedEach'), { fc: ch.betFc.toLocaleString() })
                : iWon
                ? fmtTpl(t('ch.hcYouWonFc'), { fc: ch.payoutPerWinnerFc.toLocaleString() })
                : t('ch.hcBetterLuck')}
            </span>
            {hadDiceRoll && typeof winnerRoll === 'number' && (
              <span className="hc-winning-roll-tag">
                <Dices size={12} /> {fmtTpl(t('ch.hcWonRoll'), { roll: winnerRoll })}
              </span>
            )}
          </div>

          <div className="challenge-standings-list">
            {isRl
              ? ch.participantIds.map((pid, idx) => {
                  const m = party.members[pid];
                  const scheme = PARTY_COLOR_SCHEMES[m?.colorSlot ?? 0] ?? PARTY_COLOR_SCHEMES[0];
                  const forfeited = (ch.forfeitedIds ?? []).includes(pid);
                  const won = ch.winnerIds.includes(pid);
                  const rollVal = finalRollsMap[pid];
                  const catches = (ch.catches?.[pid] ?? []).length;
                  return (
                    <div
                      key={pid}
                      className={`challenge-standing-row ${won ? 'winner' : ''} ${
                        forfeited ? 'forfeited' : ''
                      }`}
                    >
                      <span className="standing-rank">{won ? '👑' : `#${idx + 1}`}</span>
                      <span
                        className="party-slot-dot sm"
                        style={{ background: scheme.jacketHex, borderColor: scheme.capHex }}
                      />
                      <div className="standing-info">
                        <strong>
                          {m?.name ?? 'Angler'}
                          {pid === profile.playerId ? ` (${t('ch.hcYou')})` : ''}
                        </strong>
                        <span>
                          {forfeited
                            ? t('ch.hcLeftEarly')
                            : `${catches} ${t('rec.catches')}`}
                        </span>
                      </div>
                      <strong className="standing-score">
                        {forfeited
                          ? '—'
                          : typeof rollVal === 'number'
                          ? `🎲 ${rollVal}`
                          : '—'}
                      </strong>
                    </div>
                  );
                })
              : ranked.standings.map((s, idx) => {
                  const scheme = PARTY_COLOR_SCHEMES[s.colorSlot] ?? PARTY_COLOR_SCHEMES[0];
                  const tbRoll = isHc ? finalRollsMap[s.playerId] : undefined;
                  return (
                    <div
                      key={s.playerId}
                      className={`challenge-standing-row ${s.isWinner ? 'winner' : ''} ${
                        s.forfeited ? 'forfeited' : ''
                      }`}
                    >
                      <span className="standing-rank">{s.isWinner && isHc ? '👑' : `#${idx + 1}`}</span>
                      <span
                        className="party-slot-dot sm"
                        style={{ background: scheme.jacketHex, borderColor: scheme.capHex }}
                      />
                      <div className="standing-info">
                        <strong>
                          {s.name}
                          {s.playerId === profile.playerId ? ` (${t('ch.hcYou')})` : ''}
                        </strong>
                        <span>
                          {s.forfeited
                            ? t('ch.hcLeftEarly')
                            : fmtTpl(t('ch.hcCatchSummary'), {
                                count: s.catchCount,
                                cm: s.biggestCm.toFixed(1),
                              })}
                          {typeof tbRoll === 'number' && !s.forfeited ? ` · 🎲 ${tbRoll}` : ''}
                        </span>
                      </div>
                      <strong className="standing-score">
                        {ch.ruleMode === 'species'
                          ? `${s.biggestCm.toFixed(1)} cm`
                          : `${s.totalCm.toFixed(1)} cm`}
                      </strong>
                    </div>
                  );
                })}
          </div>

          {escrowsLoot && hcSummaryLines.length > 0 && (
            <div className="hc-pool-box">
              <div className="hc-pool-head">
                <span className="hc-pool-title">
                  <Gift size={12} /> {t('ch.hcWinningDrops')}
                </span>
                <span className="hc-drop-chip">
                  {fmtTpl(t('ch.poolDropsCount'), { count: hcDropCount })}
                </span>
              </div>
              <div className="hc-pool-scroll">
                {hcSummaryLines.map((line, idx) => (
                  <div key={`${line.label}_${idx}`} className="hc-pool-row">
                    <span
                      className="hc-pool-dot"
                      style={{ background: getRarityColor(line.rarity) }}
                    />
                    <span
                      className="hc-pool-item-name"
                      style={{ color: getRarityColor(line.rarity) }}
                    >
                      {line.qty && line.qty > 1 ? `${line.qty}× ` : ''}
                      {line.label}
                    </span>
                    {line.catcherName && (
                      <span className="hc-pool-catcher">{line.catcherName}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-white-pill full"
            onClick={onDismissResult ?? onClose}
          >
            {t('ch.hcBackToLake')}
          </button>
        </div>
      </div>
    );
  }

  return null;
};
