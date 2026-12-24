import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Lock,
  LogOut,
  MapPin,
  Play,
  Plus,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { PlayerProfile } from '../engine/economy';
import {
  ALL_LAKE_IDS,
  getLakeConfig,
  type LakeId,
} from '../data/lakesRegistry';
import {
  PARTY_COLOR_SCHEMES,
  PARTY_MAX_MEMBERS,
  isChallengeBlockingJoin,
  type PartyDoc,
} from '../services/partyService';

interface PartyLobbyModalProps {
  profile: PlayerProfile;
  activeParty: PartyDoc | null;
  openParties: PartyDoc[];
  currentLakeId: LakeId;
  onCreateParty: (opts: { name: string; password: string; lakeId: LakeId }) => Promise<string | null>;
  onJoinParty: (partyId: string, password: string) => Promise<string | null>;
  onJoinByCode: (code: string, password: string) => Promise<string | null>;
  onLeaveParty: () => Promise<void>;
  onChangePartyLake: (lakeId: LakeId) => Promise<void>;
  onStartSession: (lakeId: LakeId) => Promise<void>;
  onOpenChallengeCreator: () => void;
  onClose: () => void;
}

export const PartyLobbyModal: React.FC<PartyLobbyModalProps> = ({
  profile,
  activeParty,
  openParties,
  currentLakeId,
  onCreateParty,
  onJoinParty,
  onJoinByCode,
  onLeaveParty,
  onChangePartyLake,
  onStartSession,
  onOpenChallengeCreator,
  onClose,
}) => {
  const [tab, setTab] = useState<'browse' | 'create'>('browse');
  const [partyName, setPartyName] = useState(`${profile.name.slice(0, 20)}'s Party`);
  const [createLakeId, setCreateLakeId] = useState<LakeId>(currentLakeId);
  const [usePassword, setUsePassword] = useState(false);
  const [createPassword, setCreatePassword] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [codePassword, setCodePassword] = useState('');
  const [pendingLockedPartyId, setPendingLockedPartyId] = useState<string | null>(null);
  const [pendingPassword, setPendingPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmLeaveForfeit, setConfirmLeaveForfeit] = useState(false);

  const handleCreate = async () => {
    setBusy(true);
    setError(null);
    const err = await onCreateParty({
      name: partyName.trim() || `${profile.name}'s Party`,
      password: usePassword ? createPassword.trim() : '',
      lakeId: createLakeId,
    });
    setBusy(false);
    if (err) setError(err);
  };

  const handleJoin = async (party: PartyDoc, pw: string) => {
    setBusy(true);
    setError(null);
    const err = await onJoinParty(party.id, pw);
    setBusy(false);
    if (err) {
      setError(err);
    } else {
      setPendingLockedPartyId(null);
      setPendingPassword('');
    }
  };

  const handleJoinCode = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    setError(null);
    const err = await onJoinByCode(joinCode.trim(), codePassword.trim());
    setBusy(false);
    if (err) setError(err);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // clipboard unavailable in some webviews
    }
  };

  // ==================== VIEW B: IN ACTIVE PARTY ====================
  if (activeParty) {
    const isLeader = activeParty.leaderId === profile.playerId;
    const lakeCfg = getLakeConfig(activeParty.lakeId);
    const ch = activeParty.challenge;
    const isChallengeRunning = Boolean(
      ch && (ch.status === 'countdown' || ch.status === 'active')
    );
    const isChallengeBlocking = isChallengeBlockingJoin(activeParty);
    const slots = [0, 1, 2, 3].map((slotIdx) => {
      const m = Object.values(activeParty.members).find((x) => x.colorSlot === slotIdx);
      return { slotIdx: slotIdx as 0 | 1 | 2 | 3, member: m ?? null };
    });

    const handleLeaveClick = async () => {
      if (isChallengeRunning && !confirmLeaveForfeit) {
        setConfirmLeaveForfeit(true);
        return;
      }
      setBusy(true);
      await onLeaveParty();
      setBusy(false);
      setConfirmLeaveForfeit(false);
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-card party-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title-row">
              <Users size={17} strokeWidth={1.8} className="text-cyan" />
              <h3 className="display-modal-title">{activeParty.name}</h3>
              {activeParty.hasPassword && (
                <span className="party-lock-pill" title="Password protected">
                  <Lock size={10} /> Protected
                </span>
              )}
            </div>
            <button className="btn-icon-sm" onClick={onClose} title="Close">
              <X size={15} strokeWidth={1.8} />
            </button>
          </div>

          <div className="party-meta-strip">
            <button
              type="button"
              className="party-code-pill"
              onClick={() => handleCopyCode(activeParty.code)}
              title="Tap to copy party code"
            >
              <span>CODE: {activeParty.code}</span>
              {copiedCode ? <Check size={12} /> : <Copy size={12} />}
            </button>
            <span className="party-status-pill">
              {activeParty.status === 'in_game' ? 'Fishing Live' : 'In Lobby'}
            </span>
            <span className="party-lake-badge">
              <MapPin size={11} /> {lakeCfg.shortName}
            </span>
          </div>

          <div className="party-roster-grid">
            {slots.map(({ slotIdx, member }) => {
              const scheme = PARTY_COLOR_SCHEMES[slotIdx];
              if (!member) {
                return (
                  <div key={slotIdx} className="party-slot-card empty">
                    <span
                      className="party-slot-dot"
                      style={{ borderColor: scheme.badgeColor, background: 'transparent' }}
                    />
                    <div className="party-slot-info">
                      <strong>Open Slot</strong>
                      <span>{scheme.name} fisherman</span>
                    </div>
                  </div>
                );
              }
              const isMe = member.playerId === profile.playerId;
              const isSlotLeader = member.playerId === activeParty.leaderId;
              return (
                <div
                  key={member.playerId}
                  className={`party-slot-card filled ${isMe ? 'is-me' : ''}`}
                  style={{ borderColor: isMe ? scheme.badgeColor : undefined }}
                >
                  <span
                    className="party-slot-dot"
                    style={{
                      background: scheme.jacketHex,
                      borderColor: scheme.capHex,
                    }}
                  />
                  <div className="party-slot-info">
                    <div className="party-slot-name-row">
                      <strong>
                        {member.name}
                        {isMe ? ' (You)' : ''}
                      </strong>
                      {isSlotLeader && (
                        <span className="party-leader-chip">
                          <Crown size={9} /> Leader
                        </span>
                      )}
                    </div>
                    <span>
                      {scheme.name} · {member.spotLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {activeParty.status === 'lobby' && (
            <div className="party-lobby-lake-section">
              <div className="party-section-label">
                {isLeader ? 'Choose Lake to Fish' : `Selected Lake: ${lakeCfg.name}`}
              </div>
              {isLeader ? (
                <>
                  <div className="modal-pill-strip">
                    {ALL_LAKE_IDS.map((id) => {
                      const c = getLakeConfig(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`lb-tab ${activeParty.lakeId === id ? 'active' : ''}`}
                          onClick={() => onChangePartyLake(id)}
                        >
                          {c.shortName}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn-white-pill full"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onStartSession(activeParty.lakeId);
                      setBusy(false);
                    }}
                  >
                    <Play size={14} fill="currentColor" /> Start Fishing on {lakeCfg.shortName}
                  </button>
                </>
              ) : (
                <div className="party-waiting-box">
                  Waiting for <strong>{activeParty.leaderName}</strong> to start fishing on{' '}
                  <strong>{lakeCfg.name}</strong>...
                </div>
              )}
            </div>
          )}

          {activeParty.status === 'in_game' && (
            <div className="party-ingame-actions">
              {isLeader && (
                <button
                  type="button"
                  className="btn-white-pill full"
                  disabled={busy || activeParty.memberIds.length < 2 || isChallengeBlocking}
                  onClick={() => {
                    onClose();
                    onOpenChallengeCreator();
                  }}
                >
                  <Swords size={15} />
                  {isChallengeBlocking
                    ? 'Challenge In Progress'
                    : activeParty.memberIds.length < 2
                    ? 'Need 2+ Players for Challenge'
                    : 'Start Challenge'}
                </button>
              )}
              <p className="party-static-note">
                Teammates appear as static fishermen on their chosen fishing spot. Pick any spot on
                the map — zero movement lag or data waste.
              </p>
            </div>
          )}

          {confirmLeaveForfeit && ch && (
            <div className="party-forfeit-warning">
              <strong>Challenge Active!</strong>
              <span>
                Leaving now will forfeit your <strong>{ch.betFc.toLocaleString()} FC</strong> bet
                into the pot.
              </span>
            </div>
          )}

          <div className="party-footer-row">
            {confirmLeaveForfeit ? (
              <>
                <button
                  type="button"
                  className="btn-glass-pill"
                  onClick={() => setConfirmLeaveForfeit(false)}
                >
                  Stay in Party
                </button>
                <button
                  type="button"
                  className="btn-danger-pill"
                  disabled={busy}
                  onClick={handleLeaveClick}
                >
                  <LogOut size={13} /> Leave &amp; Forfeit
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-ghost-danger full"
                disabled={busy}
                onClick={handleLeaveClick}
              >
                <LogOut size={14} /> Leave Party
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== VIEW A: BROWSE / CREATE ====================
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card party-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Users size={17} strokeWidth={1.8} className="text-cyan" />
            <h3 className="display-modal-title">Party Lobby</h3>
            <span className="meta-pill">Max 4</span>
          </div>
          <button className="btn-icon-sm" onClick={onClose} title="Close">
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>

        <div className="party-tabs">
          <button
            type="button"
            className={`lb-tab ${tab === 'browse' ? 'active' : ''}`}
            onClick={() => {
              setTab('browse');
              setError(null);
            }}
          >
            Browse Parties ({openParties.length})
          </button>
          <button
            type="button"
            className={`lb-tab ${tab === 'create' ? 'active' : ''}`}
            onClick={() => {
              setTab('create');
              setError(null);
            }}
          >
            <Plus size={12} /> Create Party
          </button>
        </div>

        {error && <div className="party-error-box">{error}</div>}

        {tab === 'browse' ? (
          <div className="party-browse-body">
            <div className="party-code-join-row">
              <input
                type="text"
                className="party-input code"
                placeholder="Enter 5-char code"
                maxLength={5}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
              <input
                type="password"
                className="party-input pw"
                placeholder="Password (if any)"
                value={codePassword}
                onChange={(e) => setCodePassword(e.target.value)}
              />
              <button
                type="button"
                className="btn-glass-pill"
                disabled={busy || joinCode.trim().length < 4}
                onClick={handleJoinCode}
              >
                Join
              </button>
            </div>

            <div className="party-list">
              {openParties.length === 0 ? (
                <div className="party-empty-box">
                  <Users size={24} className="text-muted" />
                  <strong>No open parties right now</strong>
                  <span>Create a party and share the code with up to 3 friends.</span>
                </div>
              ) : (
                openParties.map((p) => {
                  const lakeCfg = getLakeConfig(p.lakeId);
                  const isFull = p.memberIds.length >= PARTY_MAX_MEMBERS;
                  const isChallengeLocked = isChallengeBlockingJoin(p);
                  const blocked = isFull || isChallengeLocked;
                  const showPwInput = pendingLockedPartyId === p.id;
                  return (
                    <div key={p.id} className="party-card">
                      <div className="party-card-top">
                        <div className="party-card-info">
                          <div className="party-card-title-row">
                            <strong>{p.name}</strong>
                            {p.hasPassword && <Lock size={12} className="text-amber" />}
                          </div>
                          <span className="party-card-meta">
                            {lakeCfg.shortName} · Host: {p.leaderName} · Code: {p.code}
                          </span>
                        </div>
                        <div className="party-card-right">
                          <span
                            className={`party-state-chip ${
                              isChallengeLocked
                                ? 'locked'
                                : p.status === 'in_game'
                                ? 'live'
                                : 'lobby'
                            }`}
                          >
                            {isChallengeLocked
                              ? 'Challenge'
                              : p.status === 'in_game'
                              ? 'In Game'
                              : 'Lobby'}
                          </span>
                          <span className="party-count-pill">
                            {p.memberIds.length}/{PARTY_MAX_MEMBERS}
                          </span>
                        </div>
                      </div>

                      {showPwInput ? (
                        <div className="party-pw-prompt">
                          <input
                            type="password"
                            className="party-input"
                            placeholder="Party password"
                            value={pendingPassword}
                            onChange={(e) => setPendingPassword(e.target.value)}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn-white-pill sm"
                            disabled={busy}
                            onClick={() => handleJoin(p, pendingPassword)}
                          >
                            Enter
                          </button>
                          <button
                            type="button"
                            className="btn-icon-sm"
                            onClick={() => {
                              setPendingLockedPartyId(null);
                              setPendingPassword('');
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn-glass-pill full sm"
                          disabled={busy || blocked}
                          onClick={() => {
                            if (p.hasPassword) {
                              setPendingLockedPartyId(p.id);
                              setPendingPassword('');
                              setError(null);
                            } else {
                              handleJoin(p, '');
                            }
                          }}
                        >
                          {isChallengeLocked
                            ? 'Challenge in Progress — Locked'
                            : isFull
                            ? 'Party Full (4/4)'
                            : p.status === 'in_game'
                            ? `Join Live on ${lakeCfg.shortName}`
                            : 'Join Lobby'}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="party-create-body">
            <label className="party-field">
              <span>Party Name</span>
              <input
                type="text"
                className="party-input"
                maxLength={40}
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Night Zander Squad"
              />
            </label>

            <div className="party-field">
              <span>Starting Lake</span>
              <div className="modal-pill-strip">
                {ALL_LAKE_IDS.map((id) => {
                  const c = getLakeConfig(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`lb-tab ${createLakeId === id ? 'active' : ''}`}
                      onClick={() => setCreateLakeId(id)}
                    >
                      {c.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="party-field">
              <label className="party-toggle-row">
                <input
                  type="checkbox"
                  checked={usePassword}
                  onChange={(e) => setUsePassword(e.target.checked)}
                />
                <span>
                  <Lock size={12} /> Password protect party
                </span>
              </label>
              {usePassword && (
                <input
                  type="password"
                  className="party-input"
                  placeholder="Enter party password"
                  maxLength={32}
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                />
              )}
            </div>

            <button
              type="button"
              className="btn-white-pill full"
              disabled={busy || (usePassword && createPassword.trim().length === 0)}
              onClick={handleCreate}
            >
              <Plus size={15} /> Create Party
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
