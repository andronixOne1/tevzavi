import React, { useEffect, useState } from 'react';
import { Award, Fish, RefreshCw, Ruler, Trophy, X } from 'lucide-react';
import {
  ALL_LAKE_IDS,
  getLakeConfig,
  type LakeId,
  type LeaderboardSpeciesBucket,
} from '../data/lakesRegistry';
import {
  DEFAULT_LAKE_ID,
  LEADERBOARD_TOP_CAP,
  fetchLakeLengthLeaderboard,
  fetchSpeciesLeaderboard,
  flushPendingLeaderboardQueue,
  type LakeLeaderboardEntry,
  type LeaderboardEntry,
} from '../services/firebaseDb';

interface LeaderboardModalProps {
  currentPlayerId: string;
  lakeId?: LakeId;
  onClose: () => void;
}

type LeaderboardTab = 'total_length' | LeaderboardSpeciesBucket;

const BUCKET_META: Record<LeaderboardSpeciesBucket, { label: string; empty: string }> = {
  perch: { label: 'Perch', empty: 'No Perch caught on this lake yet.' },
  pike: { label: 'Pike', empty: 'No Pike caught on this lake yet.' },
  zander: { label: 'Zander', empty: 'No Zander caught on this lake yet.' },
  catfish: { label: 'Catfish', empty: 'No Wels Catfish landed on this lake yet.' },
  other: { label: 'Other Fish', empty: 'No Carp / Roach / Chub caught on this lake yet.' },
};

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  currentPlayerId,
  lakeId = DEFAULT_LAKE_ID as LakeId,
  onClose,
}) => {
  const [selectedLake, setSelectedLake] = useState<LakeId>(lakeId);
  const [tab, setTab] = useState<LeaderboardTab>('total_length');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [lakeEntries, setLakeEntries] = useState<LakeLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedLake(lakeId);
  }, [lakeId]);

  const lakeCfg = getLakeConfig(selectedLake);

  useEffect(() => {
    if (tab !== 'total_length' && !lakeCfg.leaderboardBuckets.includes(tab)) {
      setTab('total_length');
    }
  }, [selectedLake, lakeCfg, tab]);

  const load = async (activeLake: LakeId, activeTab: LeaderboardTab) => {
    setLoading(true);
    await flushPendingLeaderboardQueue().catch(() => {});
    if (activeTab === 'total_length') {
      const data = await fetchLakeLengthLeaderboard(activeLake, LEADERBOARD_TOP_CAP);
      setLakeEntries(data);
    } else {
      const data = await fetchSpeciesLeaderboard(activeTab, activeLake, LEADERBOARD_TOP_CAP);
      setEntries(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    load(selectedLake, tab);
  }, [selectedLake, tab]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card leaderboard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Trophy size={17} strokeWidth={1.6} className="text-gold" />
            <h3 className="display-modal-title">{lakeCfg.shortName} Records</h3>
            <span className="meta-pill">Top {LEADERBOARD_TOP_CAP}</span>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              className="btn-icon-sm"
              onClick={() => load(selectedLake, tab)}
              title="Refresh Leaderboard"
            >
              <RefreshCw size={14} strokeWidth={1.6} className={loading ? 'spin' : ''} />
            </button>
            <button className="btn-icon-sm" onClick={onClose} title="Close">
              <X size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="lb-tabs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 6 }}>
          {ALL_LAKE_IDS.map((id) => {
            const cfg = getLakeConfig(id);
            return (
              <button
                key={id}
                className={`lb-tab ${selectedLake === id ? 'active' : ''}`}
                style={{ fontSize: '0.68rem', padding: '6px 6px' }}
                onClick={() => setSelectedLake(id)}
              >
                {cfg.shortName}
              </button>
            );
          })}
        </div>

        <div className="lb-tabs" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(86px, 1fr))', gap: 6 }}>
          <button
            className={`lb-tab ${tab === 'total_length' ? 'active' : ''}`}
            style={{ fontSize: '0.68rem', padding: '7px 6px' }}
            onClick={() => setTab('total_length')}
          >
            <Ruler size={13} strokeWidth={1.6} /> Total Length
          </button>
          {lakeCfg.leaderboardBuckets.map((bucket) => (
            <button
              key={bucket}
              className={`lb-tab ${tab === bucket ? 'active' : ''}`}
              style={{ fontSize: '0.68rem', padding: '7px 6px' }}
              onClick={() => setTab(bucket)}
            >
              {bucket === 'pike' || bucket === 'zander' || bucket === 'catfish' ? (
                <Award size={13} strokeWidth={1.6} />
              ) : (
                <Fish size={13} strokeWidth={1.6} />
              )}{' '}
              {BUCKET_META[bucket].label}
            </button>
          ))}
        </div>

        <div className="lb-bonus-strip">
          Top 3 Record Sell Bonus (this lake only) &nbsp;·&nbsp; <strong>01 +20%</strong> &nbsp;·&nbsp;{' '}
          <strong>02 +10%</strong> &nbsp;·&nbsp; <strong>03 +5%</strong>
        </div>

        <div className="lb-list">
          {loading ? (
            <div className="lb-empty">Loading {lakeCfg.name} records...</div>
          ) : tab === 'total_length' ? (
            lakeEntries.length === 0 ? (
              <div className="lb-empty">
                No cumulative length records for {lakeCfg.name} yet. Land a fish to claim 01.
              </div>
            ) : (
              lakeEntries.map((entry, idx) => {
                const isMe = entry.playerId === currentPlayerId;
                const rank = idx + 1;
                return (
                  <div key={entry.id ?? `${entry.playerId}_${idx}`} className={`lb-row ${isMe ? 'me' : ''}`}>
                    <div className={`lb-rank rank-${rank <= 3 ? rank : 'other'}`}>
                      {rank < 10 ? `0${rank}` : `${rank}`}
                    </div>
                    <div className="lb-info">
                      <div className="lb-name-line">
                        <strong>{entry.playerName}</strong>
                        {isMe && <span className="lb-you-pill">YOU</span>}
                        {rank <= 3 && (
                          <span className="lb-bonus-pill">
                            +{rank === 1 ? 20 : rank === 2 ? 10 : 5}% FC
                          </span>
                        )}
                      </div>
                      <span className="lb-sub">
                        {lakeCfg.name} · {entry.catchCount} fish landed
                      </span>
                    </div>
                    <div className="lb-stats">
                      <strong>{Number(entry.totalLengthCm).toFixed(1)} cm</strong>
                      <span>TOTAL</span>
                    </div>
                  </div>
                );
              })
            )
          ) : entries.length === 0 ? (
            <div className="lb-empty">{BUCKET_META[tab].empty}</div>
          ) : (
            entries.map((entry, idx) => {
              const isMe = entry.playerId === currentPlayerId;
              const rank = idx + 1;
              return (
                <div key={entry.id ?? `${entry.playerId}_${idx}`} className={`lb-row ${isMe ? 'me' : ''}`}>
                  <div className={`lb-rank rank-${rank <= 3 ? rank : 'other'}`}>
                    {rank < 10 ? `0${rank}` : `${rank}`}
                  </div>
                  <div className="lb-info">
                    <div className="lb-name-line">
                      <strong>{entry.playerName}</strong>
                      {isMe && <span className="lb-you-pill">YOU</span>}
                      {rank <= 3 && (
                        <span className="lb-bonus-pill">
                          +{rank === 1 ? 20 : rank === 2 ? 10 : 5}% FC
                        </span>
                      )}
                    </div>
                    <span className="lb-sub">
                      {tab === 'other' && entry.speciesLabel
                        ? `${entry.speciesLabel} · ${entry.lureName} (${entry.colorName}) · ${entry.spotLabel}`
                        : `${entry.lureName} (${entry.colorName}) · ${entry.spotLabel}`}
                    </span>
                  </div>
                  <div className="lb-stats">
                    <strong>{entry.weightKg.toFixed(2)} kg</strong>
                    <span>{Number(entry.lengthCm).toFixed(1)} cm</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
