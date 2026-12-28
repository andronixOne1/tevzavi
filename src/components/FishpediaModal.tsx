import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, Coins, Fish, KeyRound, Trophy, X } from 'lucide-react';
import { ALL_LAKE_IDS, type LakeId } from '../data/lakesRegistry';
import {
  FISHPEDIA_LAKE_PROMOTE_BONUS_PCT,
  FISHPEDIA_SPECIES_PERKS,
  getAllFishpediaSpecies,
  getFishpediaMilestones,
  getFishpediaSummary,
  getLakeBaseSpecies,
  getMergedSpeciesEntry,
  type FishpediaState,
} from '../data/fishpedia';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName, translateSpeciesName } from '../i18n/translations';

interface FishpediaModalProps {
  fishpedia?: FishpediaState;
  onClaimMilestone: (milestoneId: string) => void;
  onClose: () => void;
}

export const FishpediaModal: React.FC<FishpediaModalProps> = ({
  fishpedia,
  onClaimMilestone,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [lakeFilter, setLakeFilter] = useState<'all' | LakeId>('all');

  const summary = useMemo(() => getFishpediaSummary(fishpedia), [fishpedia]);
  const milestones = useMemo(() => getFishpediaMilestones(fishpedia), [fishpedia]);

  const speciesList = useMemo(
    () => (lakeFilter === 'all' ? getAllFishpediaSpecies() : getLakeBaseSpecies(lakeFilter)),
    [lakeFilter]
  );

  const lakeMilestone =
    lakeFilter !== 'all'
      ? milestones.find((m) => m.kind === 'lake_all' && m.lakeId === lakeFilter) ?? null
      : null;

  return createPortal(
    <div className="modal-backdrop v15-modal-backdrop" onClick={onClose}>
      <div className="modal-card v15-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="map-modal-title">
            <BookOpen size={17} strokeWidth={2.1} className="text-cyan" />
            <div>
              <h2>{t('fp.title')}</h2>
              <span>
                {summary.earnedStamps}/{summary.totalStamps} {t('fp.stamps')} · {summary.masteryPct}%
              </span>
            </div>
          </div>
          <button type="button" className="btn-icon-sm" onClick={onClose} aria-label={t('common.close')}>
            <X size={15} />
          </button>
        </div>

        <div className="v15-mastery-bar">
          <div className="v15-mastery-row">
            <span>{t('fp.overallMastery')}</span>
            <strong>{summary.masteryPct}%</strong>
          </div>
          <div className="v15-progress-track">
            <div className="v15-progress-fill gold" style={{ width: `${summary.masteryPct}%` }} />
          </div>
        </div>

        <div className="v15-pill-strip" role="tablist">
          <button
            type="button"
            className={`v15-pill-tab ${lakeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setLakeFilter('all')}
          >
            {t('fp.allLakes')}
          </button>
          {ALL_LAKE_IDS.map((lid) => {
            const lm = milestones.find((m) => m.kind === 'lake_all' && m.lakeId === lid);
            return (
              <button
                key={lid}
                type="button"
                className={`v15-pill-tab ${lakeFilter === lid ? 'active' : ''}`}
                onClick={() => setLakeFilter(lid)}
              >
                {translateLakeName(lid, lang, true)}
                {lm?.ready && <span className="v15-pill-dot" />}
              </button>
            );
          })}
        </div>

        <div className="v15-modal-scroll">
          {lakeMilestone && (
            <div className="fp-milestone-card">
              <div className="fp-milestone-info">
                <strong>
                  <Trophy size={12} style={{ display: 'inline', verticalAlign: -1, marginRight: 4 }} />
                  {translateLakeName(lakeMilestone.lakeId!, lang, true)} · {lakeMilestone.progress}/{lakeMilestone.goal}
                </strong>
                <span>
                  {t('fp.lakeBonusHint')} (+{lakeMilestone.rewardFc.toLocaleString()} FC · +{lakeMilestone.rewardKeys} {t('fp.key')} · +{FISHPEDIA_LAKE_PROMOTE_BONUS_PCT}% {t('fp.lakePerkHint')})
                </span>
              </div>
              {lakeMilestone.claimed ? (
                <span className="v15-prot-pill equipped">
                  <Check size={10} /> {t('fp.claimed')}
                </span>
              ) : lakeMilestone.ready ? (
                <button
                  type="button"
                  className="btn-gold-pill ct-claim-btn"
                  onClick={() => onClaimMilestone(lakeMilestone.id)}
                >
                  {t('fp.claim')}
                </button>
              ) : null}
            </div>
          )}

          <div className="fp-grid">
            {speciesList.map((sp) => {
              const entry = getMergedSpeciesEntry(fishpedia, sp, lakeFilter);
              const spMs = milestones.find((m) => m.kind === 'species_mastery' && m.baseSpecies === sp);
              const reg = Boolean(entry?.stamps.regular);
              const big = Boolean(entry?.stamps.big);
              const trophy = Boolean(entry?.stamps.trophy);
              const mastered = reg && big && trophy;
              return (
                <div
                  key={sp}
                  className={`fp-card ${entry ? 'caught' : 'uncaught'} ${mastered ? 'mastered' : ''}`}
                >
                  <div className="fp-card-top">
                    <div className="fp-fish-badge">
                      <Fish size={17} strokeWidth={1.9} />
                    </div>
                    <div className="fp-stamps">
                      <span className={`fp-stamp ${reg ? 'reg' : ''}`} title="Regular">R</span>
                      <span className={`fp-stamp ${big ? 'big' : ''}`} title="Big">B</span>
                      <span className={`fp-stamp ${trophy ? 'trophy' : ''}`} title="Trophy">T</span>
                    </div>
                  </div>
                  <strong className="fp-name">{translateSpeciesName(sp, lang)}</strong>
                  {entry ? (
                    <div className="fp-stats">
                      <span>
                        PB: <strong>{entry.bestCm.toFixed(1)} cm · {entry.bestKg.toFixed(2)} kg</strong>
                      </span>
                      <span>
                        {t('fp.caughtCount')}: <strong>{entry.catches}×</strong>
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.bestLure}
                      </span>
                    </div>
                  ) : (
                    <div className="fp-stats">
                      <span>{t('fp.notCaughtYet')}</span>
                    </div>
                  )}
                  {(() => {
                    const perk = FISHPEDIA_SPECIES_PERKS[sp];
                    if (!perk) return null;
                    return (
                      <div className={`fp-perk-badge ${mastered ? 'unlocked' : ''}`}>
                        <span>+{perk.value}% {t(perk.labelKey)}</span>
                      </div>
                    );
                  })()}
                  {lakeFilter === 'all' && spMs && spMs.ready && (
                    <button
                      type="button"
                      className="btn-gold-pill fp-claim-btn"
                      onClick={() => onClaimMilestone(spMs.id)}
                    >
                      <Coins size={10} /> +{spMs.rewardFc} <KeyRound size={10} /> +{spMs.rewardKeys}
                    </button>
                  )}
                  {lakeFilter === 'all' && spMs && spMs.claimed && (
                    <span className="v15-prot-pill equipped" style={{ alignSelf: 'flex-start' }}>
                      <Check size={9} /> {t('fp.claimed')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
