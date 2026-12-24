import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Coins, Disc, Sliders, Sparkles } from 'lucide-react';
import { REELS, RODS, getReelVisualProfile, getRodVisualProfile } from '../data/tackle';
import {
  MAX_ITEM_UPGRADES,
  RARITY_META,
  UPGRADE_RARITY_PROMOTE_CHANCE,
  formatStatLabel,
  getGearStatDef,
  getUpgradeCostFc,
  getUpgradeCount,
  getUpgradeSlotsForKind,
  type ItemRarity,
  type OwnedGearInstance,
  type RolledStat,
} from '../data/rpgItems';
import type { PlayerProfile } from '../engine/economy';

interface CustomizePageProps {
  profile: PlayerProfile;
  initialKind?: 'rod' | 'reel';
  equippedRodInstanceId?: string;
  equippedReelInstanceId?: string;
  onUpgrade: (
    kind: 'rod' | 'reel',
    instanceId: string,
    slotId: string,
    optionId: string
  ) => {
    ok: boolean;
    promoted?: boolean;
    newRarity?: ItemRarity;
    newStat?: RolledStat;
    error?: string;
  };
  onEquipInstance: (kind: 'rod' | 'reel', instanceId: string) => void;
  onBack: () => void;
}

export function CustomizePage({
  profile,
  initialKind = 'rod',
  equippedRodInstanceId,
  equippedReelInstanceId,
  onUpgrade,
  onEquipInstance,
  onBack,
}: CustomizePageProps) {
  const [kind, setKind] = useState<'rod' | 'reel'>(initialKind);
  const instances = useMemo<OwnedGearInstance[]>(
    () => (kind === 'rod' ? profile.rodInstances ?? [] : profile.reelInstances ?? []),
    [kind, profile.rodInstances, profile.reelInstances]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (kind === 'rod' && equippedRodInstanceId) return equippedRodInstanceId;
    if (kind === 'reel' && equippedReelInstanceId) return equippedReelInstanceId;
    return instances[0]?.instanceId ?? '';
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() =>
    getUpgradeSlotsForKind(initialKind)[0].id
  );
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'ok' | 'promote' | 'err';
  } | null>(null);

  const activeInst =
    instances.find((i) => i.instanceId === selectedId) ?? instances[0] ?? null;
  const slots = getUpgradeSlotsForKind(kind);
  const activeSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];

  const baseRod =
    kind === 'rod' && activeInst ? RODS.find((r) => r.id === activeInst.baseId) : undefined;
  const baseReel =
    kind === 'reel' && activeInst ? REELS.find((r) => r.id === activeInst.baseId) : undefined;
  const basePriceFc = baseRod?.priceFc ?? baseReel?.priceFc ?? 200;
  const baseName = baseRod?.name ?? baseReel?.name ?? 'Gear';
  const baseSub = baseRod
    ? `${baseRod.brand} · ${baseRod.variantLabel} · ${baseRod.shopSource}`
    : baseReel
    ? `${baseReel.brand} · Size ${baseReel.size} · ${baseReel.shopSource}`
    : '';

  const curUpgrades = activeInst ? getUpgradeCount(activeInst) : 0;
  const nextCostFc = getUpgradeCostFc(basePriceFc, curUpgrades);
  const rarity = activeInst?.rarity ?? 'basic';
  const meta = RARITY_META[rarity];
  const slotInstalledOptId = activeInst?.upgrades?.[activeSlot.id];
  const canUpgradeMore = curUpgrades < MAX_ITEM_UPGRADES && !slotInstalledOptId;

  const rodVis = baseRod ? getRodVisualProfile(baseRod, activeInst) : null;
  const reelVis = baseReel ? getReelVisualProfile(baseReel, 'std', activeInst) : null;

  const switchKind = (next: 'rod' | 'reel') => {
    setKind(next);
    const list = next === 'rod' ? profile.rodInstances ?? [] : profile.reelInstances ?? [];
    const pref = next === 'rod' ? equippedRodInstanceId : equippedReelInstanceId;
    setSelectedId((pref && list.some((i) => i.instanceId === pref) ? pref : list[0]?.instanceId) ?? '');
    setSelectedSlotId(getUpgradeSlotsForKind(next)[0].id);
    setFeedback(null);
  };

  const handleInstall = (optionId: string) => {
    if (!activeInst) return;
    const res = onUpgrade(kind, activeInst.instanceId, activeSlot.id, optionId);
    if (!res.ok) {
      setFeedback({ text: res.error ?? 'Upgrade failed.', tone: 'err' });
      return;
    }
    if (res.promoted && res.newRarity && res.newStat) {
      setFeedback({
        text: `PROMOTED TO ${RARITY_META[res.newRarity].label.toUpperCase()}! Rolled ${formatStatLabel(res.newStat)}`,
        tone: 'promote',
      });
    } else {
      setFeedback({
        text: `Installed ${activeSlot.label} upgrade (${curUpgrades + 1}/${MAX_ITEM_UPGRADES}).`,
        tone: 'ok',
      });
    }
  };

  const isEquipped =
    activeInst &&
    ((kind === 'rod' && activeInst.instanceId === equippedRodInstanceId) ||
      (kind === 'reel' && activeInst.instanceId === equippedReelInstanceId));

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button className="rpg-back-btn" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} /> Back
        </button>
        <div className="rpg-header-title">
          <h2>Workshop</h2>
          <span>Rod &amp; Reel Customization</span>
        </div>
        <div className="rpg-header-currencies">
          <span className="coin-pill">
            <Coins size={12} strokeWidth={1.8} /> {profile.coins.toLocaleString()} FC
          </span>
        </div>
      </div>

      <div className="rpg-tab-row">
        <button
          className={`rpg-tab-btn ${kind === 'rod' ? 'active' : ''}`}
          onClick={() => switchKind('rod')}
        >
          <Sliders size={14} strokeWidth={1.7} /> Rods ({profile.rodInstances?.length ?? 0})
        </button>
        <button
          className={`rpg-tab-btn ${kind === 'reel' ? 'active' : ''}`}
          onClick={() => switchKind('reel')}
        >
          <Disc size={14} strokeWidth={1.7} /> Reels ({profile.reelInstances?.length ?? 0})
        </button>
      </div>

      <div className="rpg-page-scroll">
        {instances.length === 0 ? (
          <div className="rpg-empty-card">
            <p>You don&apos;t own any {kind}s yet. Visit the Shop or open a Lootbox!</p>
          </div>
        ) : (
          <>
            {/* Horizontal instance selector */}
            <div className="rpg-instance-strip">
              {instances.map((inst) => {
                const spec =
                  kind === 'rod'
                    ? RODS.find((r) => r.id === inst.baseId)
                    : REELS.find((r) => r.id === inst.baseId);
                if (!spec) return null;
                const rm = RARITY_META[inst.rarity ?? 'basic'];
                const upCount = getUpgradeCount(inst);
                const eq =
                  (kind === 'rod' && inst.instanceId === equippedRodInstanceId) ||
                  (kind === 'reel' && inst.instanceId === equippedReelInstanceId);
                return (
                  <button
                    key={inst.instanceId}
                    className={`rpg-inst-card ${activeInst?.instanceId === inst.instanceId ? 'selected' : ''} rarity-${inst.rarity ?? 'basic'}`}
                    style={{ borderColor: activeInst?.instanceId === inst.instanceId ? rm.color : rm.borderColor }}
                    onClick={() => {
                      setSelectedId(inst.instanceId);
                      setFeedback(null);
                    }}
                  >
                    <div className="rpg-inst-top">
                      <span className="rarity-pill" style={{ color: rm.color, borderColor: rm.borderColor }}>
                        {rm.label}
                      </span>
                      {eq && <span className="rpg-eq-tag">EQ</span>}
                    </div>
                    <div className="rpg-inst-name">{spec.name}</div>
                    <div className="rpg-inst-pips">
                      {Array.from({ length: MAX_ITEM_UPGRADES }).map((_, idx) => (
                        <span key={idx} className={`upg-pip ${idx < upCount ? 'filled' : ''}`} />
                      ))}
                      <span className="upg-count">{upCount}/5</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeInst && (
              <div
                className={`rpg-blueprint-card rarity-${rarity}`}
                style={{ borderColor: meta.borderColor, boxShadow: meta.glow }}
              >
                <div className="rpg-bp-head">
                  <div>
                    <div className="rpg-bp-title-row">
                      <span className="rarity-pill" style={{ color: meta.color, borderColor: meta.borderColor, background: meta.bgTint }}>
                        {meta.label}
                      </span>
                      <h3>{baseName}</h3>
                    </div>
                    <p className="rpg-bp-sub">{baseSub}</p>
                  </div>
                  {!isEquipped && (
                    <button
                      className="rpg-equip-btn"
                      onClick={() => onEquipInstance(kind, activeInst.instanceId)}
                    >
                      Equip
                    </button>
                  )}
                </div>

                {/* Battlefield-style SVG blueprint with 5 clickable slots */}
                <div className="rpg-svg-stage">
                  <svg viewBox="0 0 100 72" className="rpg-blueprint-svg">
                    <defs>
                      <linearGradient id="bpGlow" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={meta.color} stopOpacity="0.1" />
                        <stop offset="100%" stopColor={meta.color} stopOpacity="0.35" />
                      </linearGradient>
                    </defs>
                    {kind === 'rod' ? (
                      <>
                        {/* Handle */}
                        <line
                          x1="6" y1="65" x2="21" y2="56"
                          stroke={rodVis?.gripHex ?? '#a87643'}
                          strokeWidth="4.2"
                          strokeLinecap="round"
                        />
                        {/* Reel Seat */}
                        <line
                          x1="21" y1="56" x2="29" y2="51.5"
                          stroke={rodVis?.seatHex ?? '#64748b'}
                          strokeWidth="3.6"
                          strokeLinecap="round"
                        />
                        {/* Carbon Blank */}
                        <path
                          d="M 29 51.5 Q 58 37 94 17"
                          fill="none"
                          stroke={rodVis?.blankHex ?? '#cbd5e1'}
                          strokeWidth="2.3"
                        />
                        {/* Painted tip accent */}
                        <path
                          d="M 78 26 Q 86 21.5 94 17"
                          fill="none"
                          stroke={rodVis?.accentHex ?? '#f59e0b'}
                          strokeWidth="2.0"
                        />
                        {/* Guide rings */}
                        {[
                          [42, 44.5], [56, 37.5], [70, 30], [82, 23.5], [92, 18],
                        ].map(([gx, gy], idx) => (
                          <circle
                            key={idx}
                            cx={gx}
                            cy={gy - 2.3}
                            r={2.2 - idx * 0.25}
                            fill="none"
                            stroke={rodVis?.guideHex ?? '#e2e8f0'}
                            strokeWidth="0.9"
                          />
                        ))}
                      </>
                    ) : (
                      <>
                        {/* Reel body */}
                        <ellipse
                          cx="52" cy="42" rx="19" ry="15"
                          fill={reelVis?.bodyHex ?? '#334155'}
                          stroke={reelVis?.accentHex ?? '#cbd5e1'}
                          strokeWidth="1.6"
                        />
                        {/* Spool */}
                        <rect
                          x="68" y="25" width="16" height="22" rx="3"
                          fill={reelVis?.spoolHex ?? '#e2e8f0'}
                          stroke={reelVis?.accentHex ?? '#94a3b8'}
                          strokeWidth="1.4"
                        />
                        {/* Crank arm */}
                        <line
                          x1="44" y1="46" x2="21" y2="57"
                          stroke={reelVis?.spoolHex ?? '#cbd5e1'}
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                        {/* Knob */}
                        <circle
                          cx="15" cy="47" r="6"
                          fill={reelVis?.knobHex ?? '#a87643'}
                          stroke="#e2e8f0"
                          strokeWidth="1.2"
                        />
                        <line x1="21" y1="57" x2="15" y2="47" stroke="#94a3b8" strokeWidth="2.2" />
                        {/* Bearing core */}
                        <circle
                          cx="50" cy="42" r="5"
                          fill="none"
                          stroke={meta.color}
                          strokeWidth="1.4"
                        />
                      </>
                    )}

                    {/* Slot pins */}
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      const isSel = activeSlot.id === slot.id;
                      return (
                        <g
                          key={slot.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {isSel && (
                            <circle
                              cx={slot.svgPos.x}
                              cy={slot.svgPos.y}
                              r="8.4"
                              fill="none"
                              stroke="#22d3ee"
                              strokeWidth="1"
                              className="slot-pin-pulse"
                            />
                          )}
                          <circle
                            cx={slot.svgPos.x}
                            cy={slot.svgPos.y}
                            r={isSel ? 5.4 : 4.1}
                            fill={installed ? '#22c55e' : isSel ? '#7c5cfc' : 'rgba(11,13,20,0.92)'}
                            stroke={isSel ? '#ffffff' : installed ? '#86efac' : '#8b95ad'}
                            strokeWidth="1.2"
                          />
                        </g>
                      );
                    })}
                  </svg>
                  <div className="rpg-slot-pills">
                    {slots.map((slot) => {
                      const installed = Boolean(activeInst.upgrades?.[slot.id]);
                      return (
                        <button
                          key={slot.id}
                          className={`rpg-slot-pill ${activeSlot.id === slot.id ? 'active' : ''} ${installed ? 'installed' : ''}`}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setFeedback(null);
                          }}
                        >
                          {installed ? <Check size={11} strokeWidth={2.2} /> : null}
                          {slot.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rolled Stats */}
                <div className="rpg-stats-box">
                  <div className="rpg-section-label">
                    Rolled Stats ({activeInst.stats.length}/{meta.targetStats})
                    {(rarity === 'basic' || rarity === 'uncommon') && curUpgrades < MAX_ITEM_UPGRADES && (
                      <span className="rpg-promote-hint">
                        {Math.round(UPGRADE_RARITY_PROMOTE_CHANCE * 100)}% promote chance / upgrade
                      </span>
                    )}
                  </div>
                  {activeInst.stats.length === 0 ? (
                    <span className="rpg-muted">No bonus stats yet — upgrade or find higher rarity in Lootboxes!</span>
                  ) : (
                    <div className="rpg-stat-chips">
                      {activeInst.stats.map((st) => {
                        const def = getGearStatDef(st.id);
                        return (
                          <span
                            key={st.id}
                            className={`rpg-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                            title={def?.description}
                          >
                            {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                            {formatStatLabel(st)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Active Slot Upgrade Choices */}
                <div className="rpg-slot-panel">
                  <div className="rpg-slot-head">
                    <div>
                      <h4>{activeSlot.label}</h4>
                      <p>{activeSlot.description}</p>
                    </div>
                    <div className="rpg-cost-badge">
                      {slotInstalledOptId
                        ? 'INSTALLED'
                        : curUpgrades >= MAX_ITEM_UPGRADES
                        ? 'MAXED 5/5'
                        : `${nextCostFc.toLocaleString()} FC`}
                    </div>
                  </div>

                  {feedback && (
                    <div className={`rpg-feedback ${feedback.tone}`}>{feedback.text}</div>
                  )}

                  <div className="rpg-part-grid">
                    {activeSlot.options.map((opt) => {
                      const isInstalled = slotInstalledOptId === opt.id;
                      const disabled = !canUpgradeMore || profile.coins < nextCostFc;
                      return (
                        <div
                          key={opt.id}
                          className={`rpg-part-card ${isInstalled ? 'installed' : ''}`}
                        >
                          <div className="rpg-part-info">
                            <span className="rpg-part-name">{opt.label}</span>
                            <span className="rpg-part-bonus">{opt.bonusLabel}</span>
                          </div>
                          {isInstalled ? (
                            <span className="rpg-installed-tag">
                              Fitted <Check size={12} strokeWidth={2.2} />
                            </span>
                          ) : (
                            <button
                              className="rpg-fit-btn"
                              disabled={disabled}
                              onClick={() => handleInstall(opt.id)}
                            >
                              {curUpgrades >= MAX_ITEM_UPGRADES
                                ? '5/5'
                                : slotInstalledOptId
                                ? 'Filled'
                                : `Fit · ${nextCostFc} FC`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
