import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Copy,
  Check,
  Crown,
  Lock,
  LogOut,
  MapPin,
  Play,
  Plus,
  Search,
  Swords,
  Trash2,
  UserPlus,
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
  fetchRegisteredPlayersForSearch,
  isChallengeBlockingJoin,
  subscribeOnlinePlayers,
  type OnlinePlayerPresence,
  type PartyDoc,
  type SearchablePlayerEntry,
} from '../services/partyService';
import type { NotifPermissionState } from '../services/notifications';

interface PartyLobbyModalProps {
  profile: PlayerProfile;
  activeParty: PartyDoc | null;
  openParties: PartyDoc[];
  currentLakeId: LakeId;
  onCreateParty: (opts: { name: string; password: string; lakeId: LakeId }) => Promise<string | null>;
  onJoinParty: (partyId: string, password: string) => Promise<string | null>;
  onJoinByCode: (code: string, password: string) => Promise<string | null>;
  onLeaveParty: () => Promise<void>;
  onDisbandParty: () => Promise<void>;
  onChangePartyLake: (lakeId: LakeId) => Promise<void>;
  onStartSession: (lakeId: LakeId) => Promise<void>;
  onOpenChallengeCreator: () => void;
  isInSetupScreen?: boolean;
  onReturnToGame?: () => void;
  onSendInvite: (invitee: {
    playerId: string;
    name: string;
  }) => Promise<{ ok: boolean; cooldownRemainingSec?: number; error?: string }>;
  inviteCooldowns: Record<string, number>;
  notifPermission: NotifPermissionState;
  onEnableNotifications: () => Promise<void>;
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
  onDisbandParty,
  onChangePartyLake,
  onStartSession,
  onOpenChallengeCreator,
  isInSetupScreen,
  onReturnToGame,
  onSendInvite,
  inviteCooldowns,
  notifPermission,
  onEnableNotifications,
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
  const [confirmDisband, setConfirmDisband] = useState(false);

  // Invite Player panel state (ALL hooks declared unconditionally before any early return!)
  const [showInvitePanel, setShowInvitePanel] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerPresence[]>([]);
  const [allPlayers, setAllPlayers] = useState<SearchablePlayerEntry[]>([]);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeParty || !showInvitePanel) return;
    const unsub = subscribeOnlinePlayers(setOnlinePlayers);
    let cancelled = false;
    fetchRegisteredPlayersForSearch().then((rows) => {
      if (!cancelled) setAllPlayers(rows);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeParty?.id, showInvitePanel]);

  useEffect(() => {
    if (!showInvitePanel) return;
    setNowMs(Date.now());
    const iv = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(iv);
  }, [showInvitePanel]);

  const onlineListExcludingMe = useMemo(
    () => onlinePlayers.filter((p) => p.playerId !== profile.playerId),
    [onlinePlayers, profile.playerId]
  );

  const mergedInviteCandidates = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    const onlineById = new Map<string, OnlinePlayerPresence>();
    for (const p of onlineListExcludingMe) {
      onlineById.set(p.playerId, p);
    }

    const out: Array<{
      playerId: string;
      name: string;
      online: boolean;
      lakeId?: LakeId;
      status?: 'lobby' | 'fishing';
      inMyParty: boolean;
    }> = [];
    const seen = new Set<string>();
    const memberSet = new Set(activeParty?.memberIds ?? []);

    for (const p of onlineListExcludingMe) {
      if (q && !p.nameLower.includes(q) && !p.name.toLowerCase().includes(q)) continue;
      seen.add(p.playerId);
      out.push({
        playerId: p.playerId,
        name: p.name,
        online: true,
        lakeId: p.lakeId,
        status: p.status,
        inMyParty: memberSet.has(p.playerId),
      });
    }

    if (q.length > 0) {
      for (const reg of allPlayers) {
        if (reg.playerId === profile.playerId || seen.has(reg.playerId)) continue;
        if (!reg.nameLower.includes(q) && !reg.name.toLowerCase().includes(q)) continue;
        seen.add(reg.playerId);
        out.push({
          playerId: reg.playerId,
          name: reg.name,
          online: onlineById.has(reg.playerId),
          lakeId: reg.lastLakeId,
          inMyParty: memberSet.has(reg.playerId),
        });
      }
    }

    return out.slice(0, 40);
  }, [inviteSearch, onlineListExcludingMe, allPlayers, activeParty?.memberIds, profile.playerId]);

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

          {activeParty.memberIds.length < PARTY_MAX_MEMBERS && !isChallengeBlocking && (
            <>
              <button
                type="button"
                className={`party-invite-toggle-btn ${showInvitePanel ? 'open' : ''}`}
                onClick={() => {
                  setShowInvitePanel((v) => !v);
                  setInviteNotice(null);
                }}
              >
                <span className="party-invite-toggle-left">
                  <UserPlus size={15} strokeWidth={1.9} />
                  {showInvitePanel ? 'Hide Invite Panel' : 'Invite Player'}
                </span>
                <span className="party-online-count-pill">
                  <span className="online-status-dot online" />
                  {onlineListExcludingMe.length > 0 ? `${onlineListExcludingMe.length} Online` : 'Search & Online'}
                </span>
              </button>

              {showInvitePanel && (
                <div className="party-invite-panel">
                  <div className="party-invite-head">
                    <span className="party-section-label" style={{ margin: 0 }}>
                      Online Now ({onlineListExcludingMe.length})
                    </span>
                    {notifPermission === 'default' && (
                      <button
                        type="button"
                        className="party-notif-enable-btn"
                        onClick={onEnableNotifications}
                      >
                        <Bell size={11} /> Enable Push Alerts
                      </button>
                    )}
                  </div>

                  <div className="party-invite-search-wrap">
                    <Search size={13} className="party-invite-search-icon" />
                    <input
                      type="text"
                      className="party-invite-search"
                      placeholder="Search online or offline players..."
                      value={inviteSearch}
                      onChange={(e) => setInviteSearch(e.target.value)}
                    />
                    {inviteSearch && (
                      <button
                        type="button"
                        className="party-invite-clear"
                        onClick={() => setInviteSearch('')}
                        aria-label="Clear search"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {inviteNotice && (
                    <div className={`party-invite-notice ${inviteNotice.tone}`}>
                      {inviteNotice.text}
                    </div>
                  )}

                  <div className="party-invite-list">
                    {mergedInviteCandidates.length === 0 ? (
                      <div className="party-invite-empty">
                        {inviteSearch.trim()
                          ? 'No matching players found.'
                          : 'No other players online right now. Search by name to invite anyone.'}
                      </div>
                    ) : (
                      mergedInviteCandidates.map((cand) => {
                        const cdEnd = inviteCooldowns[cand.playerId] ?? 0;
                        const remSec = cdEnd > nowMs ? Math.ceil((cdEnd - nowMs) / 1000) : 0;
                        const isSending = invitingId === cand.playerId;
                        const disabled = cand.inMyParty || remSec > 0 || isSending;
                        const lakeLabel = cand.lakeId
                          ? getLakeConfig(cand.lakeId).shortName
                          : undefined;
                        return (
                          <div key={cand.playerId} className="party-invite-row">
                            <span
                              className={`online-status-dot ${cand.online ? 'online' : 'offline'}`}
                            />
                            <div className="party-invite-info">
                              <strong>{cand.name}</strong>
                              <span>
                                {cand.inMyParty
                                  ? 'Already in party'
                                  : cand.online
                                  ? cand.status === 'fishing' && lakeLabel
                                    ? `Online · ${lakeLabel} (Fishing)`
                                    : 'Online · In Lobby'
                                  : 'Offline'}
                              </span>
                            </div>
                            {cand.inMyParty ? (
                              <span className="party-in-badge">In Party</span>
                            ) : (
                              <button
                                type="button"
                                className="party-invite-send-btn"
                                disabled={disabled}
                                onClick={async () => {
                                  setInvitingId(cand.playerId);
                                  setInviteNotice(null);
                                  const res = await onSendInvite({
                                    playerId: cand.playerId,
                                    name: cand.name,
                                  });
                                  setInvitingId(null);
                                  if (res.ok) {
                                    setInviteNotice({
                                      text: `Invite sent to ${cand.name}!`,
                                      tone: 'ok',
                                    });
                                  } else {
                                    setInviteNotice({
                                      text: res.error ?? 'Could not send invite.',
                                      tone: 'err',
                                    });
                                  }
                                }}
                              >
                                {isSending
                                  ? 'Sending...'
                                  : remSec > 0
                                  ? `${remSec}s`
                                  : 'Invite'}
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}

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
              {isInSetupScreen && onReturnToGame && (
                <button
                  type="button"
                  className="btn-white-pill full"
                  disabled={busy}
                  onClick={() => {
                    onClose();
                    onReturnToGame();
                  }}
                >
                  <Play size={14} fill="currentColor" /> Back to {lakeCfg.shortName}
                </button>
              )}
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

          {confirmDisband && (
            <div className="party-forfeit-warning">
              <strong>Disband Party?</strong>
              <span>
                This will remove all {activeParty.memberIds.length} member
                {activeParty.memberIds.length === 1 ? '' : 's'} and end the party immediately.
              </span>
            </div>
          )}

          {confirmLeaveForfeit && ch && !confirmDisband && (
            <div className="party-forfeit-warning">
              <strong>Challenge Active!</strong>
              <span>
                Leaving now will forfeit your <strong>{ch.betFc.toLocaleString()} FC</strong> bet
                into the pot.
              </span>
            </div>
          )}

          <div className="party-footer-row">
            {confirmDisband ? (
              <>
                <button
                  type="button"
                  className="btn-glass-pill"
                  onClick={() => setConfirmDisband(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-danger-pill"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onDisbandParty();
                    setBusy(false);
                    setConfirmDisband(false);
                  }}
                >
                  <Trash2 size={13} /> Confirm Disband
                </button>
              </>
            ) : confirmLeaveForfeit ? (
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
              <>
                <button
                  type="button"
                  className={`btn-ghost-danger ${isLeader ? '' : 'full'}`}
                  disabled={busy}
                  onClick={handleLeaveClick}
                >
                  <LogOut size={14} /> Leave Party
                </button>
                {isLeader && (
                  <button
                    type="button"
                    className="btn-danger-pill"
                    disabled={busy}
                    onClick={() => {
                      setConfirmLeaveForfeit(false);
                      setConfirmDisband(true);
                    }}
                  >
                    <Trash2 size={13} /> Disband Party
                  </button>
                )}
              </>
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
