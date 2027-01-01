import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Coins, KeyRound, Radio, Timer, Trophy, Users, X } from 'lucide-react';
import {
  EVENT_COMP_PRIZES,
  formatCountdownMs,
  formatTimedEventDesc,
  formatTimedEventTitle,
  getTimedEventForHourSlot,
  getTimedEventState,
  type TimedEventDef,
} from '../data/timedEvents';
import {
  sortTimedEventEntries,
  type TimedEventDoc,
  type TimedEventEntry,
} from '../services/timedEventService';
import type { LakeId } from '../data/lakesRegistry';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName } from '../i18n/translations';

interface TimedEventsModalProps {
  eventDoc: TimedEventDoc | null;
  myPlayerId: string;
  currentLakeId: LakeId;
  isInGame?: boolean;
  onJoinAndGo: (def: TimedEventDef) => void;
  onClaimPrizes?: () => void;
  onClose: () => void;
}

export const TimedEventsModal: React.FC<TimedEventsModalProps> = ({
  eventDoc,
  myPlayerId,
  currentLakeId,
  isInGame = false,
  onJoinAndGo,
  onClaimPrizes,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { current, next, inWindow, remainingMs } = getTimedEventState(nowMs);
  const afterNext = getTimedEventForHourSlot(next.hourSlot + 1);
  const upcoming = inWindow ? next : afterNext;
  const participants = Object.values(eventDoc?.participants ?? {});
  const pCount = participants.length;
  const activated = inWindow;
  const joined = Boolean(eventDoc?.participants?.[myPlayerId]);
  const compType = current.competitionType ?? 'biggest_species';
  const sortedEntries = sortTimedEventEntries(
    Object.values(eventDoc?.entries ?? {}),
    compType
  );

  const eventTitle = (def: TimedEventDef) => formatTimedEventTitle(def, t, lang);
  const eventDesc = (def: TimedEventDef) => formatTimedEventDesc(def, t);

  const formatEntryMetric = (e: TimedEventEntry) => {
    if (compType === 'most_fish') {
      return `${e.catchCount ?? 0} ${t('ev.unitFish')} · ${(e.totalLengthCm ?? e.lengthCm).toFixed(0)} cm`;
    }
    if (compType === 'total_weight') {
      return `${(e.totalWeightKg ?? e.weightKg).toFixed(2)} kg · ${e.catchCount ?? 0} ${t('ev.unitFish')}`;
    }
    if (compType === 'species_hunter') {
      return `${e.speciesCaught?.length ?? 0} ${t('ev.unitSpecies')} · ${(e.totalLengthCm ?? e.lengthCm).toFixed(0)} cm`;
    }
    return `${e.lengthCm.toFixed(1)} cm · ${e.weightKg.toFixed(2)} kg`;
  };

  const eventCatLabel = (def: TimedEventDef) => {
    if (def.kind !== 'competition' || !def.eventCategory) return null;
    if (def.eventCategory === 'open_cup') return t('ev.catOpenCup');
    if (def.eventCategory === 'whitefish_finesse') return t('ev.catWhitefish');
    if (def.eventCategory === 'twilight') return t('ev.catTwilight');
    if (def.eventCategory === 'nocturnal') return t('ev.catNocturnal');
    return t('ev.catPredator');
  };

  return createPortal(
    <div className="modal-backdrop v15-modal-backdrop" onClick={onClose}>
      <div className="modal-card v15-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="map-modal-title">
            <Radio size={17} strokeWidth={2.1} className={activated && inWindow ? 'text-emerald-400' : 'text-cyan'} />
            <div>
              <h2>{t('ev.title')}</h2>
              <span>{t('ev.subtitle')}</span>
            </div>
          </div>
          <button type="button" className="btn-icon-sm" onClick={onClose} aria-label={t('common.close')}>
            <X size={15} />
          </button>
        </div>

        <div className="v15-modal-scroll">
          {inWindow ? (
            <div className={`ev-hero-card ${activated ? 'is-live' : ''}`}>
              <div className="ct-eyebrow-row">
                <span className="ct-diff medium">
                  {eventCatLabel(current) ?? (current.kind === 'competition' ? t('ev.competition') : t('ev.bonusWindow'))}
                </span>
                <span className="meta-pill">
                  <Timer size={11} /> {formatCountdownMs(remainingMs)}
                </span>
              </div>
              <h3 className="ev-title">{eventTitle(current)}</h3>
              <p className="ev-desc">
                {translateLakeName(current.lakeId, lang, true)} · {eventDesc(current)}
              </p>

              {/* Live Participants */}
              <div className="ev-activation-box">
                <div className="ev-act-head">
                  <span>
                    <Users size={12} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
                    {t('ev.activationTitle')}
                  </span>
                  <span style={{ color: '#4ade80' }}>
                    {t('ev.activeCount', { n: pCount })}
                  </span>
                </div>
                {participants.length > 0 && (
                  <div className="ev-participants">
                    {participants.slice(0, 6).map((p, idx) => (
                      <span key={idx} className="ev-participant-chip">
                        {p.name}
                      </span>
                    ))}
                    {participants.length > 6 && (
                      <span className="ev-participant-chip">+{participants.length - 6}</span>
                    )}
                  </div>
                )}
              </div>

              {joined && currentLakeId === current.lakeId && isInGame ? (
                <div
                  className="v15-prot-pill equipped"
                  style={{ width: '100%', justifyContent: 'center', minHeight: 38, fontSize: '0.72rem' }}
                >
                  <Check size={14} />{' '}
                  {`${translateLakeName(current.lakeId, lang, true)} · ${t('ev.liveNow')}`}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-gold-pill"
                  style={{ width: '100%', justifyContent: 'center', minHeight: 40 }}
                  onClick={() => {
                    onJoinAndGo(current);
                    onClose();
                  }}
                >
                  {t('ev.goAndJoin', { lake: translateLakeName(current.lakeId, lang, true) })}
                </button>
              )}
            </div>
          ) : (
            <div className="ev-hero-card">
              <div className="ct-eyebrow-row">
                <span className="ct-diff easy">{eventCatLabel(next) ?? t('ev.cooldown')}</span>
                <span className="meta-pill">
                  <Timer size={11} /> {formatCountdownMs(remainingMs)}
                </span>
              </div>
              <h3 className="ev-title">{eventTitle(next)}</h3>
              <p className="ev-desc">
                {t('ev.startsSoon', { lake: translateLakeName(next.lakeId, lang, true) })}
              </p>
            </div>
          )}

          {((inWindow && current.kind === 'competition') ||
            (!inWindow && current.kind === 'competition' && sortedEntries.length > 0)) && (() => {
            const myRankIdx = sortedEntries.findIndex((e) => e.playerId === myPlayerId);
            const myPlacedTop3 = !inWindow && myRankIdx >= 0 && myRankIdx < 3;
            const myClaimed = Boolean(eventDoc?.claimedBy?.[myPlayerId]);
            return (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="buffs-section-kicker gold">
                  <Trophy size={11} />{' '}
                  {inWindow
                    ? t('ev.top3')
                    : `${t('ev.top3')} · ${eventTitle(current)}`}
                </span>
                {myPlacedTop3 &&
                  (myClaimed ? (
                    <span className="v15-prot-pill equipped">
                      <Check size={10} /> {t('fp.claimed')}
                    </span>
                  ) : onClaimPrizes ? (
                    <button
                      type="button"
                      className="btn-gold-pill ct-claim-btn"
                      onClick={onClaimPrizes}
                    >
                      {t('fp.claim')}
                    </button>
                  ) : null)}
              </div>
              {sortedEntries.length === 0 ? (
                <div className="ev-next-card">{t('ev.noCatchesYet')}</div>
              ) : (
                sortedEntries.slice(0, 5).map((e, idx) => {
                  const prize = EVENT_COMP_PRIZES[idx];
                  return (
                    <div
                      key={e.playerId}
                      className={`ev-lb-row ${e.playerId === myPlayerId ? 'me' : ''}`}
                    >
                      <span className={`lb-rank rank-${idx + 1}`}>#{idx + 1}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ fontSize: '0.78rem', color: '#fff' }}>{e.playerName}</strong>
                        <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                          {formatEntryMetric(e)}
                        </div>
                      </div>
                      {prize && (
                        <div className="ct-rewards">
                          <span className="ct-reward-pill">
                            <Coins size={10} /> {prize.fc}
                          </span>
                          {prize.keys > 0 && (
                            <span className="ct-reward-pill">
                              <KeyRound size={10} /> {prize.keys}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
            );
          })()}

          <div className="ev-next-card">
            <span>
              <Timer size={12} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
              {inWindow ? t('ev.nextEvent') : t('ev.thenEvent')}: <strong>{eventTitle(upcoming)}</strong> ({translateLakeName(upcoming.lakeId, lang, true)})
            </span>
            <strong>{formatCountdownMs(Math.max(0, upcoming.startAt - nowMs))}</strong>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
