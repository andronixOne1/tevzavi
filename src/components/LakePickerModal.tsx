import React from 'react';
import { ArrowRight, Check, Compass, MapPin, X } from 'lucide-react';
import {
  ALL_LAKE_IDS,
  getLakeConfig,
  getLakeMaxDepthM,
  type LakeId,
} from '../data/lakesRegistry';
import type { FishSpeciesId } from '../data/tackle';

interface LakePickerModalProps {
  currentLakeId: LakeId;
  mode: 'launch' | 'switch';
  onSelectLake: (lakeId: LakeId) => void;
  onClose: () => void;
}

function summarizeSpecies(allowed: FishSpeciesId[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const id of allowed) {
    let label: string;
    if (id === 'small_perch' || id === 'big_perch') label = 'Perch';
    else if (id === 'small_pike' || id === 'large_pike') label = 'Pike';
    else if (id === 'common_carp' || id === 'crucian_carp' || id === 'grass_carp') label = 'Carps';
    else if (id === 'zander') label = 'Zander';
    else if (id === 'wels_catfish') label = 'Catfish';
    else if (id === 'common_roach') label = 'Roach';
    else if (id === 'european_chub') label = 'Chub';
    else label = id;
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}

export const LakePickerModal: React.FC<LakePickerModalProps> = ({
  currentLakeId,
  mode,
  onSelectLake,
  onClose,
}) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card lake-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Compass size={17} strokeWidth={1.6} className="text-gold" />
            <h3 className="display-modal-title">
              {mode === 'launch' ? 'Choose Where to Fish' : 'Select Lake'}
            </h3>
            <span className="meta-pill">{ALL_LAKE_IDS.length} Waters</span>
          </div>
          <button className="btn-icon-sm" onClick={onClose} title="Close">
            <X size={15} strokeWidth={1.6} />
          </button>
        </div>

        <p className="lake-picker-hint">
          {mode === 'launch'
            ? 'Tap a lake below to launch straight onto the shore. Top-3 sell bonuses apply per lake.'
            : 'Switch your active water to check its live activity, spots, and species roster.'}
        </p>

        <div className="lake-picker-grid">
          {ALL_LAKE_IDS.map((id) => {
            const cfg = getLakeConfig(id);
            const isActive = id === currentLakeId;
            const species = summarizeSpecies(cfg.allowedSpecies);
            return (
              <button
                key={id}
                type="button"
                className={`lake-pick-card ${isActive ? 'active' : ''}`}
                onClick={() => onSelectLake(id)}
              >
                <div className="lake-pick-thumb-wrap">
                  <img
                    src={cfg.thumbnailUrl}
                    alt={cfg.name}
                    className="lake-pick-thumb"
                    loading="eager"
                  />
                  <div className="lake-pick-thumb-scrim" />
                  <div className="lake-pick-badges">
                    <span className="lake-pick-pill">0–{getLakeMaxDepthM(id)}m</span>
                    <span className="lake-pick-pill">
                      <MapPin size={10} strokeWidth={2} /> {cfg.presetSpots.length} spots
                    </span>
                  </div>
                  {isActive && (
                    <span className="lake-pick-active-tag">
                      <Check size={10} strokeWidth={2.5} /> ACTIVE
                    </span>
                  )}
                </div>

                <div className="lake-pick-body">
                  <div className="lake-pick-title-row">
                    <strong>{cfg.name}</strong>
                    <span className="lake-pick-cta">
                      {mode === 'launch' ? (
                        <>
                          Fish <ArrowRight size={12} strokeWidth={2.2} />
                        </>
                      ) : isActive ? (
                        'Selected'
                      ) : (
                        'Select'
                      )}
                    </span>
                  </div>
                  <p className="lake-pick-sub">{cfg.subtitle}</p>
                  <div className="lake-pick-species">
                    {species.map((sp) => (
                      <span key={sp} className="lake-species-chip">
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
