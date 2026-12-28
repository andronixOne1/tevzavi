import React, { useMemo, useState } from 'react';
import { Check, Clock, Coins, Fish, Swords, Trophy, X } from 'lucide-react';
import type { PlayerProfile } from '../engine/economy';
import { getLakeConfig } from '../data/lakesRegistry';
import { FISH_SPECIES, type BaseSpeciesId } from '../data/tackle';
import {
  CHALLENGE_DURATIONS_MIN,
  PARTY_COLOR_SCHEMES,
  rankChallengeContenders,
  type ChallengeDurationMin,
  type ChallengeRuleMode,
  type PartyDoc,
} from '../services/partyService';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName, translateSpeciesName } from '../i18n/translations';

interface PartyChallengeModalProps {
  mode: 'create' | 'prompt' | 'result';
  profile: PlayerProfile;
  party: PartyDoc;
  onPropose?: (opts: {
    betFc: number;
    durationMin: ChallengeDurationMin;
    ruleMode: ChallengeRuleMode;
    targetSpecies: BaseSpeciesId | null;
    targetSpeciesLabel: string | null;
  }) => Promise<string | null>;
  onRespond?: (accept: boolean) => Promise<void>;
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
};

const QUICK_BETS = [100, 250, 500, 1000, 2500];

export const PartyChallengeModal: React.FC<PartyChallengeModalProps> = ({
  mode,
  profile,
  party,
  onPropose,
  onRespond,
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ch = party.challenge;

  // ==================== CREATE CHALLENGE ====================
  if (mode === 'create') {
    const memberCount = party.memberIds.length;
    const potFc = Math.max(0, betFc) * memberCount;
    const canAfford = profile.coins >= betFc && betFc >= 10;

    const handleSend = async () => {
      if (!onPropose) return;
      setBusy(true);
      setError(null);
      const spObj = availableSpecies.find((x) => x.id === targetSpecies);
      const err = await onPropose({
        betFc,
        durationMin,
        ruleMode,
        targetSpecies: ruleMode === 'species' ? targetSpecies : null,
        targetSpeciesLabel: ruleMode === 'species' ? spObj?.label ?? targetSpecies : null,
      });
      setBusy(false);
      if (err) setError(err);
      else onClose();
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-card challenge-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title-row">
              <Swords size={17} className="text-amber" />
              <h3 className="display-modal-title">{t('ch.createTitle')}</h3>
            </div>
            <button className="btn-icon-sm" onClick={onClose}>
              <X size={15} />
            </button>
          </div>

          {error && <div className="party-error-box">{error}</div>}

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
              <span>{t('ch.targetSpecies')} ({translateLakeName(party.lakeId, lang, true)})</span>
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
              <Coins size={12} /> Bet per Player (You have {profile.coins.toLocaleString()} FC)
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

          <div className="challenge-pot-summary">
            <span>
              Total Pot ({memberCount} anglers × {betFc.toLocaleString()} FC)
            </span>
            <strong>
              <Coins size={14} className="text-gold" /> {potFc.toLocaleString()} FC
            </strong>
          </div>

          <p className="party-static-note">
            Tiebreaker: biggest landed fish, then 2nd biggest, and so on. Exact ties split the pot.
            Only landed fish before 0:00 count.
          </p>

          <button
            type="button"
            className="btn-white-pill full"
            disabled={busy || !canAfford || memberCount < 2}
            onClick={handleSend}
          >
            <Swords size={14} /> {t('ch.sendChallenge')}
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

    return (
      <div className="modal-backdrop">
        <div className="modal-card challenge-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title-row">
              <Swords size={17} className="text-amber" />
              <h3 className="display-modal-title">{t('ch.inviteTitle')}</h3>
            </div>
            <span className="party-count-pill">{ch.durationMin} min</span>
          </div>

          <div className="challenge-summary-grid">
            <div className="stat-box">
              <span className="stat-label">{t('ch.ruleMode')}</span>
              <strong className="stat-val">
                {ch.ruleMode === 'species'
                  ? translateSpeciesName(ch.targetSpecies ?? ch.targetSpeciesLabel ?? '', lang)
                  : t('hud.totalCm')}
              </strong>
            </div>
            <div className="stat-box">
              <span className="stat-label">{t('ch.bet')}</span>
              <strong className="stat-val">{ch.betFc.toLocaleString()} FC</strong>
            </div>
            <div className="stat-box">
              <span className="stat-label">{t('ch.pot')}</span>
              <strong className="stat-val text-gold">{ch.potFc.toLocaleString()} FC</strong>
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
                        <Check size={12} /> Ready
                      </>
                    ) : (
                      'Waiting...'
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
                  Insufficient FC ({profile.coins.toLocaleString()} / {ch.betFc.toLocaleString()} FC).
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
                  Decline
                </button>
                <button
                  type="button"
                  className="btn-white-pill"
                  style={{ flex: 1 }}
                  disabled={busy || !canAfford}
                  onClick={async () => {
                    setBusy(true);
                    await onRespond?.(true);
                    setBusy(false);
                  }}
                >
                  Accept &amp; Bet {ch.betFc.toLocaleString()} FC
                </button>
              </div>
            </>
          ) : (
            <div className="party-footer-row">
              <div className="party-waiting-box" style={{ flex: 1 }}>
                Waiting for all players to accept...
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
                {isLeader ? 'Cancel' : 'Decline'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== RESULTS ====================
  if (mode === 'result' && ch) {
    const ranked = rankChallengeContenders(ch, party.members);
    const iWon = ch.winnerIds.includes(profile.playerId);

    return (
      <div className="modal-backdrop" onClick={onDismissResult ?? onClose}>
        <div className="modal-card challenge-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title-row">
              <Trophy size={18} className="text-gold" />
              <h3 className="display-modal-title">Challenge Results</h3>
            </div>
            <button className="btn-icon-sm" onClick={onDismissResult ?? onClose}>
              <X size={15} />
            </button>
          </div>

          <div className={`challenge-result-banner ${ch.refundedAll ? 'refund' : iWon ? 'win' : 'lose'}`}>
            <strong>{ch.summaryText ?? ranked.summaryText}</strong>
            <span>
              {ch.refundedAll
                ? `Refunded ${ch.betFc.toLocaleString()} FC each.`
                : iWon
                ? `You won +${ch.payoutPerWinnerFc.toLocaleString()} FC!`
                : `Better luck next cast!`}
            </span>
          </div>

          <div className="challenge-standings-list">
            {ranked.standings.map((s, idx) => {
              const scheme = PARTY_COLOR_SCHEMES[s.colorSlot] ?? PARTY_COLOR_SCHEMES[0];
              return (
                <div
                  key={s.playerId}
                  className={`challenge-standing-row ${s.isWinner ? 'winner' : ''} ${
                    s.forfeited ? 'forfeited' : ''
                  }`}
                >
                  <span className="standing-rank">#{idx + 1}</span>
                  <span
                    className="party-slot-dot sm"
                    style={{ background: scheme.jacketHex, borderColor: scheme.capHex }}
                  />
                  <div className="standing-info">
                    <strong>
                      {s.name}
                      {s.playerId === profile.playerId ? ' (You)' : ''}
                    </strong>
                    <span>
                      {s.forfeited
                        ? 'Left early · Bet forfeited'
                        : `${s.catchCount} fish · Best ${s.biggestCm.toFixed(1)} cm`}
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

          <button
            type="button"
            className="btn-white-pill full"
            onClick={onDismissResult ?? onClose}
          >
            Back to Lake
          </button>
        </div>
      </div>
    );
  }

  return null;
};
