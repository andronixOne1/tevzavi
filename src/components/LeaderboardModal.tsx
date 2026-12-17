import React, { useEffect, useState } from 'react';
import { Award, RefreshCw, Trophy, X } from 'lucide-react';
import { fetchSpeciesLeaderboard, type LeaderboardEntry } from '../services/firebaseDb';

interface LeaderboardModalProps {
  currentPlayerId: string;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  currentPlayerId,
  onClose,
}) => {
  const [tab, setTab] = useState<'perch' | 'pike'>('perch');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (species: 'perch' | 'pike') => {
    setLoading(true);
    const data = await fetchSpeciesLeaderboard(species, 25);
    setEntries(data);
    setLoading(false);
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card leaderboard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Trophy size={18} className="text-amber-400" />
            <h3>Lisi Lake Leaderboard</h3>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              className="btn-icon-sm"
              onClick={() => load(tab)}
              title="Refresh Leaderboard"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
            </button>
            <button className="btn-icon-sm" onClick={onClose} title="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="lb-tabs">
          <button
            className={`lb-tab ${tab === 'perch' ? 'active' : ''}`}
            onClick={() => setTab('perch')}
          >
            🐟 Perch Records
          </button>
          <button
            className={`lb-tab ${tab === 'pike' ? 'active' : ''}`}
            onClick={() => setTab('pike')}
          >
            🐊 Pike Records
          </button>
        </div>

        <div className="lb-list">
          {loading ? (
            <div className="lb-empty">Loading Lisi Lake records...</div>
          ) : entries.length === 0 ? (
            <div className="lb-empty">
              No {tab === 'perch' ? 'Perch' : 'Pike'} caught yet! Be the first on the board.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const isMe = entry.playerId === currentPlayerId;
              const rank = idx + 1;
              return (
                <div key={entry.id ?? `${entry.playerId}_${idx}`} className={`lb-row ${isMe ? 'me' : ''}`}>
                  <div className={`lb-rank rank-${rank <= 3 ? rank : 'other'}`}>
                    {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
                  </div>
                  <div className="lb-info">
                    <div className="lb-name-line">
                      <strong>{entry.playerName}</strong>
                      {isMe && <span className="lb-you-pill">YOU</span>}
                      {rank === 1 && <Award size={12} className="text-amber-400" />}
                    </div>
                    <span className="lb-sub">
                      {entry.lureName} ({entry.colorName}) · {entry.spotLabel}
                    </span>
                  </div>
                  <div className="lb-stats">
                    <strong>{entry.weightKg.toFixed(2)} kg</strong>
                    <span>{entry.lengthCm} cm</span>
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
