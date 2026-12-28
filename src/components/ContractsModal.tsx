import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Check, Coins, Crown, Gift, KeyRound, RefreshCw, ScrollText, X } from 'lucide-react';
import {
  GRAND_SLAM_GOAL,
  GRAND_SLAM_REWARD_FC,
  GRAND_SLAM_REWARD_KEYS,
  ensureFreshContracts,
  getDailyResetMs,
  getWeeklyResetMs,
  type ContractSpec,
  type ContractsState,
} from '../data/contracts';
import { formatCountdownMs } from '../data/timedEvents';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName, translateSpeciesName } from '../i18n/translations';

interface ContractsModalProps {
  contracts?: ContractsState;
  onClaim: (targetId: string | 'daily_bonus' | 'grand_slam') => void;
  onReroll: (contractId: string) => void;
  onClose: () => void;
}

export const ContractsModal: React.FC<ContractsModalProps> = ({
  contracts,
  onClaim,
  onReroll,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const state = useMemo(() => ensureFreshContracts(contracts), [contracts]);
  const dailyDoneCount = state.daily.filter((c) => c.progress >= c.goal).length;
  const bonusReady = dailyDoneCount >= 3 && !state.dailyBonusClaimed;

  const describeContract = (c: ContractSpec): string => {
    switch (c.metric) {
      case 'catch_any':
        return t('ct.objCatchAny', { n: c.goal });
      case 'catch_species':
        return t('ct.objCatchSpecies', {
          n: c.goal,
          sp: translateSpeciesName(c.targetSpecies ?? 'perch', lang),
        });
      case 'catch_lake':
        return t('ct.objCatchLake', {
          n: c.goal,
          lake: translateLakeName(c.targetLakeId ?? 'lisi_lake', lang, true),
        });
      case 'catch_big_plus':
        return t('ct.objBigPlus', { n: c.goal });
      case 'catch_trophy':
        return t('ct.objTrophy', { n: c.goal });
      case 'catch_topwater':
        return t('ct.objTopwater', { n: c.goal });
      case 'catch_night':
        return t('ct.objNight', { n: c.goal });
      case 'catch_mormysh':
        return t('ct.objMormysh', { n: c.goal });
      case 'catch_ul_big_plus':
        return t('ct.objUlBigPlus', { n: c.goal });
      case 'earn_fc':
        return t('ct.objEarnFc', { n: c.goal.toLocaleString() });
    }
  };

  const wPct = Math.min(100, Math.round((state.weekly.progress / Math.max(1, state.weekly.goal)) * 100));
  const wReady = !state.weekly.claimed && state.weekly.progress >= state.weekly.goal;

  return createPortal(
    <div className="modal-backdrop v15-modal-backdrop" onClick={onClose}>
      <div className="modal-card v15-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="map-modal-title">
            <ScrollText size={17} strokeWidth={2.1} className="text-gold" />
            <div>
              <h2>{t('ct.title')}</h2>
              <span>
                {t('ct.dailyReset')}: {formatCountdownMs(getDailyResetMs())}
              </span>
            </div>
          </div>
          <button type="button" className="btn-icon-sm" onClick={onClose} aria-label={t('common.close')}>
            <X size={15} />
          </button>
        </div>

        <div className="v15-modal-scroll">
          {/* Weekly Trophy Contract */}
          <div className="ct-weekly-card">
            <div className="ct-eyebrow-row">
              <span className="ct-weekly-kicker">
                <Crown size={13} /> {t('ct.weeklyTrophy')}
              </span>
              <span className="meta-pill">{formatCountdownMs(getWeeklyResetMs())}</span>
            </div>
            <div className="ct-obj-row">
              <strong>{describeContract(state.weekly)}</strong>
              <span>
                {state.weekly.progress}/{state.weekly.goal}
              </span>
            </div>
            <div className="v15-progress-track">
              <div className="v15-progress-fill gold" style={{ width: `${wPct}%` }} />
            </div>
            <div className="ct-foot">
              <div className="ct-rewards">
                <span className="ct-reward-pill">
                  <Coins size={11} /> +{state.weekly.rewardFc.toLocaleString()}
                </span>
                <span className="ct-reward-pill">
                  <KeyRound size={11} /> +{state.weekly.rewardKeys}
                </span>
              </div>
              {state.weekly.claimed ? (
                <span className="v15-prot-pill equipped">
                  <Check size={10} /> {t('fp.claimed')}
                </span>
              ) : (
                <button
                  type="button"
                  className="btn-gold-pill ct-claim-btn"
                  disabled={!wReady}
                  onClick={() => onClaim(state.weekly.id)}
                >
                  {t('fp.claim')}
                </button>
              )}
            </div>
          </div>

          {/* Daily Bonus Chest */}
          <div className="ct-bonus-chest">
            <div className="ct-chest-left">
              <div className="ct-chest-icon">
                <Gift size={16} />
              </div>
              <div className="ct-chest-text">
                <strong>{t('ct.bonusChest')}</strong>
                <span>
                  {dailyDoneCount}/3 · {t('ct.bonusChestDesc')}
                </span>
              </div>
            </div>
            {state.dailyBonusClaimed ? (
              <span className="v15-prot-pill equipped">
                <Check size={10} /> {t('fp.claimed')}
              </span>
            ) : (
              <button
                type="button"
                className="btn-gold-pill ct-claim-btn"
                disabled={!bonusReady}
                onClick={() => onClaim('daily_bonus')}
              >
                <KeyRound size={11} /> +1
              </button>
            )}
          </div>

          {/* Daily Lake Grand Slam (4 Unique Species Today) */}
          {(() => {
            const slamCount = state.dailySpeciesCaught?.length ?? 0;
            const slamReady = slamCount >= GRAND_SLAM_GOAL && !state.grandSlamClaimed;
            return (
              <div className="ct-bonus-chest ct-grand-slam">
                <div className="ct-chest-left">
                  <div className="ct-chest-icon slam">
                    <Crown size={15} />
                  </div>
                  <div className="ct-chest-text">
                    <strong>{t('ct.grandSlam')}</strong>
                    <span>
                      {Math.min(slamCount, GRAND_SLAM_GOAL)}/{GRAND_SLAM_GOAL} · {t('ct.grandSlamDesc')}
                    </span>
                  </div>
                </div>
                {state.grandSlamClaimed ? (
                  <span className="v15-prot-pill equipped">
                    <Check size={10} /> {t('fp.claimed')}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-gold-pill ct-claim-btn"
                    disabled={!slamReady}
                    onClick={() => onClaim('grand_slam')}
                  >
                    <Coins size={10} /> +{GRAND_SLAM_REWARD_FC} <KeyRound size={10} /> +{GRAND_SLAM_REWARD_KEYS}
                  </button>
                )}
              </div>
            );
          })()}

          {/* 3 Daily Contracts */}
          <div className="ct-eyebrow-row" style={{ marginTop: 2 }}>
            <span className="buffs-section-kicker">{t('ct.dailySection')}</span>
            <span
              className="meta-pill"
              style={
                !state.freeRerollUsed
                  ? { color: '#67e8f9', borderColor: 'rgba(34,211,238,0.4)' }
                  : undefined
              }
            >
              {!state.freeRerollUsed ? t('ct.rerollReady') : t('ct.rerollUsed')}
            </span>
          </div>

          {state.daily.map((c) => {
            const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.goal)) * 100));
            const ready = !c.claimed && c.progress >= c.goal;
            const canReroll = !state.freeRerollUsed && !c.claimed && c.progress < c.goal;
            return (
              <div
                key={c.id}
                className={`ct-card ${ready ? 'ready' : ''} ${c.claimed ? 'claimed' : ''}`}
              >
                <div className="ct-eyebrow-row">
                  <span className={`ct-diff ${c.difficulty}`}>{c.difficulty}</span>
                  {canReroll && (
                    <button
                      type="button"
                      className="btn-icon-sm"
                      style={{ width: 26, height: 26 }}
                      onClick={() => onReroll(c.id)}
                      title={t('ct.rerollReady')}
                    >
                      <RefreshCw size={12} />
                    </button>
                  )}
                </div>
                <div className="ct-obj-row">
                  <strong>{describeContract(c)}</strong>
                  <span>
                    {c.progress}/{c.goal}
                  </span>
                </div>
                <div className="v15-progress-track">
                  <div
                    className={`v15-progress-fill ${ready || c.claimed ? 'ok' : ''}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="ct-foot">
                  <div className="ct-rewards">
                    {c.rewardFc > 0 && (
                      <span className="ct-reward-pill">
                        <Coins size={11} /> +{c.rewardFc.toLocaleString()}
                      </span>
                    )}
                    {c.rewardKeys > 0 && (
                      <span className="ct-reward-pill">
                        <KeyRound size={11} /> +{c.rewardKeys}
                      </span>
                    )}
                  </div>
                  {c.claimed ? (
                    <span className="v15-prot-pill equipped">
                      <Check size={10} /> {t('fp.claimed')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-gold-pill ct-claim-btn"
                      disabled={!ready}
                      onClick={() => onClaim(c.id)}
                    >
                      {t('fp.claim')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
};
