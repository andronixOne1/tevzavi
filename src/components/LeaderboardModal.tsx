import React, { useEffect, useState } from 'react';
import { Award, Fish, RefreshCw, Ruler, Trophy, X } from 'lucide-react';
import {
  DEFAULT_LAKE_ID,
  LEADERBOARD_TOP_CAP,
  fetchLakeLengthLeaderboard,
  fetchSpeciesLeaderboard,
  type LakeLeaderboardEntry,
  type LeaderboardEntry,
} from '../services/firebaseDb';

interface LeaderboardModalProps {
  currentPlayerId: string;
  lakeId?: string;
  onClose: () => void;
}

type LeaderboardTab = 'total_length' | 'perch' | 'pike' | 'other';

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  currentPlayerId,
  lakeId = DEFAULT_LAKE_ID,
  onClose,
}) => {
  const [tab, setTab] = useState<LeaderboardTab>('total_length');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [lakeEntries, setLakeEntries] = useState<LakeLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (activeTab: LeaderboardTab) => {
    setLoading(true);
    if (activeTab === 'total_length') {
      const data = await fetchLakeLengthLeaderboard(lakeId, LEADERBOARD_TOP_CAP);
      setLakeEntries(data);
    } else {
      const data = await fetchSpeciesLeaderboard(activeTab, LEADERBOARD_TOP_CAP);
      setEntries(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    load(tab);
  }, [tab, lakeId]);

  const lakeLabel = lakeId === 'lisi_lake' ? 'Lisi Lake' : lakeId.replace(/_/g, ' ');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card leaderboard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Trophy size={17} strokeWidth={1.6} className="text-gold" />
            <h3 className="display-modal-title">{lakeLabel} Records</h3>
            <span className="meta-pill">Top {LEADERBOARD_TOP_CAP}</span>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              className="btn-icon-sm"
              onClick={() => load(tab)}
              title="Refresh Leaderboard"
            >
              <RefreshCw size={14} strokeWidth={1.6} className={loading ? 'spin' : ''} />
            </button>
            <button className="btn-icon-sm" onClick={onClose} title="Close">
              <X size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="lb-tabs">
          <button
            className={`lb-tab ${tab === 'total_length' ? 'active' : ''}`}
            onClick={() => setTab('total_length')}
          >
            <Ruler size={13} strokeWidth={1.6} /> Total Length
          </button>
          <button
            className={`lb-tab ${tab === 'perch' ? 'active' : ''}`}
            onClick={() => setTab('perch')}
          >
            <Fish size={13} strokeWidth={1.6} /> Perch
          </button>
          <button
            className={`lb-tab ${tab === 'pike' ? 'active' : ''}`}
            onClick={() => setTab('pike')}
          >
            <Award size={13} strokeWidth={1.6} /> Pike
          </button>
          <button
            className={`lb-tab ${tab === 'other' ? 'active' : ''}`}
            onClick={() => setTab('other')}
          >
            <Fish size={13} strokeWidth={1.6} /> Other Fish
          </button>
        </div>

        <div className="lb-bonus-strip">
          Top 3 Record Sell Bonus &nbsp;·&nbsp; <strong>01 +20%</strong> &nbsp;·&nbsp;{' '}
          <strong>02 +10%</strong> &nbsp;·&nbsp; <strong>03 +5%</strong>
        </div>

        <div className="lb-list">
          {loading ? (
            <div className="lb-empty">Loading {lakeLabel} records...</div>
          ) : tab === 'total_length' ? (
            lakeEntries.length === 0 ? (
              <div className="lb-empty">
                No cumulative length records for {lakeLabel} yet. Land a fish to claim 01.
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
                        {lakeLabel} · {entry.catchCount} fish landed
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
            <div className="lb-empty">
              {tab === 'other'
                ? 'No Other Fish (Carp / Chub) caught yet. Be the first on the board.'
                : `No ${tab === 'perch' ? 'Perch' : 'Pike'} caught yet. Be the first on the board.`}
            </div>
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
