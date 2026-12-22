import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Cloud,
  CloudRain,
  Coins,
  Compass,
  Fish,
  Folder,
  Gauge,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Trophy,
  User,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  BRAIDS,
  FISH_SPECIES,
  LEADERS,
  LURES,
  PRESET_SPOTS,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
} from '../data/tackle';
import {
  LISI_SHORELINE_PTS,
  LISI_UNFISHABLE_NW_REEDS,
  snapToLisiShore,
} from '../data/lisiMap';
import {
  evaluateLureColorMultiplier,
  getLureColorById,
} from '../data/lureColors';
import type {
  FishActivityLevel,
  FishingSpot,
  GearTier,
  LureCategory,
  TackleLoadout,
} from '../data/tackle';
import { evaluateSetup } from '../engine/physics';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';
import {
  STARTER_BUNDLES,
  computeBundleRemainingCost,
  getOwnedLureStacks,
  getSellRefundFc,
  getWeightStockQty,
  hasPlayableLoadout,
  isLoadoutRiggedToFish,
  makeLureStackKey,
  type PlayerProfile,
  type SellableGearKind,
  type StarterBundleId,
} from '../engine/economy';

type InventoryFolder = 'rods' | 'reels' | 'lines' | 'leaders' | 'lures' | 'sinkers' | 'lake';

interface TackleSetupProps {
  profile: PlayerProfile;
  loadout: TackleLoadout;
  spot: FishingSpot;
  activity: FishActivityLevel;
  scanner: LisiScannerSnapshot;
  scannerLoading: boolean;
  rodBroken: boolean;
  reelDurability: Record<string, number>;
  onChangeLoadout: (next: TackleLoadout) => void;
  onChangeSpot: (spot: FishingSpot) => void;
  onRefreshScanner: () => void;
  onRepairGear: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  onEditName: () => void;
  onBuyStarterBundle: (bundleId: StarterBundleId) => void;
  onSellItem: (kind: SellableGearKind, id: string, colorId?: string) => void;
  onStartFishing: () => void;
}

const BUOYANCY_BADGE: Record<string, { short: string; cls: string }> = {
  floating: { short: 'F', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  slow_floating: { short: 'SF', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  suspending: { short: 'SP', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  slow_sinking: { short: 'SS', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  sinking: { short: 'S', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  fast_sinking: { short: 'FS', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

const TIER_META: Record<GearTier, { label: string; badge: string }> = {
  budget: { label: 'Budget (Entry)', badge: 'tier-budget' },
  mid: { label: 'Mid-Range (Performance)', badge: 'tier-mid' },
  flagship: { label: 'Flagship (Max Haptics)', badge: 'tier-flagship' },
};

export const TackleSetup: React.FC<TackleSetupProps> = ({
  profile,
  loadout,
  spot,
  activity,
  scanner,
  scannerLoading,
  rodBroken,
  reelDurability,
  onChangeLoadout,
  onChangeSpot,
  onRefreshScanner,
  onRepairGear,
  onOpenShop,
  onOpenLeaderboard,
  onEditName,
  onBuyStarterBundle,
  onSellItem,
  onStartFishing,
}) => {
  const [activeFolder, setActiveFolder] = useState<InventoryFolder>('rods');
  const [lureTab, setLureTab] = useState<LureCategory>(loadout.lure.category);
  const [showScannerDetails, setShowScannerDetails] = useState(false);

  const playable = useMemo(() => hasPlayableLoadout(profile), [profile]);
  const rigCheck = useMemo(() => isLoadoutRiggedToFish(loadout), [loadout]);
  const report = useMemo(() => evaluateSetup(loadout, activity), [loadout, activity]);
  const currentReelHp = reelDurability[loadout.reel.id] ?? 100;
  const isReelBroken = currentReelHp <= 0;
  const canStartFishing = playable.ready && rigCheck.ok && !rodBroken && !isReelBroken;

  const ownedRods = useMemo(
    () => RODS.filter((r) => profile.ownedRods.includes(r.id)),
    [profile.ownedRods]
  );
  const ownedReels = useMemo(
    () => REELS.filter((r) => profile.ownedReels.includes(r.id)),
    [profile.ownedReels]
  );
  const ownedBraids = useMemo(
    () => BRAIDS.filter((b) => profile.ownedBraids.includes(b.id)),
    [profile.ownedBraids]
  );
  const ownedLeaders = useMemo(
    () => LEADERS.filter((l) => profile.ownedLeaders.includes(l.id)),
    [profile.ownedLeaders]
  );
  const ownedStacks = useMemo(() => getOwnedLureStacks(profile), [profile]);
  const ownedRigs = useMemo(
    () => RIGS.filter((r) => profile.ownedRigs.includes(r.id)),
    [profile.ownedRigs]
  );
  const ownedWeights = useMemo(
    () => WEIGHTS.filter((w) => w.grams > 0 && getWeightStockQty(profile, w.id) > 0),
    [profile]
  );

  const filteredOwnedStacks = useMemo(
    () =>
      ownedStacks
        .map((st) => ({ stack: st, lure: LURES.find((l) => l.id === st.lureId) }))
        .filter(
          (x): x is { stack: (typeof ownedStacks)[number]; lure: (typeof LURES)[number] } =>
            Boolean(x.lure && x.lure.category === lureTab)
        ),
    [ownedStacks, lureTab]
  );

  const activeColor = useMemo(
    () => getLureColorById(loadout.lureColorId, loadout.lure.category),
    [loadout.lureColorId, loadout.lure.category]
  );
  const colorFitPerch = useMemo(
    () => evaluateLureColorMultiplier(loadout.lureColorId, scanner, activity, 'perch'),
    [loadout.lureColorId, scanner, activity]
  );
  const colorFitPike = useMemo(
    () => evaluateLureColorMultiplier(loadout.lureColorId, scanner, activity, 'pike'),
    [loadout.lureColorId, scanner, activity]
  );

  const activeStack =
    profile.ownedLures[makeLureStackKey(loadout.lure.id, loadout.lureColorId)];

  const handleSelectOwnedLure = (lureId: string, colorId: string) => {
    const lure = LURES.find((l) => l.id === lureId);
    if (!lure) return;
    if (!lure.supportsRig) {
      const directRig = RIGS.find((r) => r.id === 'direct')!;
      const zeroW = WEIGHTS.find((w) => w.grams === 0)!;
      onChangeLoadout({ ...loadout, lure, lureColorId: colorId, rig: directRig, weight: zeroW });
    } else {
      const ownedSoftRigs = ownedRigs.filter((r) => r.requiresSoftbait);
      const nextRig =
        loadout.rig.id === 'direct' || !profile.ownedRigs.includes(loadout.rig.id)
          ? ownedSoftRigs[0] ?? RIGS[0]
          : loadout.rig;
      const nonZeroOwnedW = ownedWeights.filter((w) => w.grams > 0);
      const nextWeight =
        loadout.weight.grams === 0 || !profile.ownedWeights.includes(loadout.weight.id)
          ? nonZeroOwnedW[0] ?? WEIGHTS[0]
          : loadout.weight;
      onChangeLoadout({
        ...loadout,
        lure,
        lureColorId: colorId,
        rig: nextRig,
        weight: nextWeight,
      });
    }
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * 264 - 132;
    const wz = ((e.clientY - rect.top) / rect.height) * 188 - 94;
    const snapped = snapToLisiShore(wx, wz);
    if (snapped) onChangeSpot(snapped);
  };

  const tiers: GearTier[] = ['budget', 'mid', 'flagship'];

  return (
    <>
      <div className="setup-scroll-shell">
        <div className="setup-screen">
          <header className="setup-header">
            <div>
              <div className="brand-row">
                <Fish size={22} className="text-sky-400" />
                <h1>TEVZAVI</h1>
                <button className="angler-name-pill" onClick={onEditName} title="Edit angler name">
                  <User size={12} /> {profile.name}
                </button>
                <span className="fc-balance-pill">
                  <Coins size={13} /> {profile.coins.toLocaleString()} FC
                </span>
              </div>
              <p className="subtitle">
                Lisi Lake · Perch &amp; Rare Pike · Buy tackle from Meteori.ge, Ebisu.ge &amp; Digitaka
              </p>
            </div>
            <div className="header-actions">
              <button className="btn-shop" onClick={onOpenShop}>
                <ShoppingBag size={15} /> Shop
              </button>
              <button className="btn-ghost-sm" onClick={onOpenLeaderboard}>
                <Trophy size={15} /> Board
              </button>
              {(rodBroken || isReelBroken) && (
                <button className="btn-repair" onClick={onRepairGear}>
                  <Wrench size={15} /> Repair
                </button>
              )}
              <button
                className="btn-primary"
                disabled={!canStartFishing}
                onClick={onStartFishing}
              >
                <Play size={16} /> Fish Lisi Lake
              </button>
            </div>
          </header>

          {!playable.ready && (
            <div className="empty-kit-banner stacked">
              <div className="empty-kit-head-row">
                <div>
                  <strong>One-Click Starter Setup</strong>
                  <p>
                    You have <strong>{profile.coins.toLocaleString()} FC</strong>. Missing:{' '}
                    <strong>{playable.missing.join(', ')}</strong>. Pick a starter kit or browse the shop:
                  </p>
                </div>
                <button className="btn-shop" onClick={onOpenShop}>
                  <ShoppingBag size={15} /> Open Shop
                </button>
              </div>
              <div className="starter-bundle-row">
                {STARTER_BUNDLES.map((b) => {
                  const cost = computeBundleRemainingCost(profile, b);
                  const canAfford = profile.coins >= cost;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`starter-bundle-btn ${canAfford ? '' : 'disabled'}`}
                      style={{ borderColor: b.accent }}
                      disabled={!canAfford}
                      onClick={() => onBuyStarterBundle(b.id)}
                    >
                      <strong style={{ color: b.accent }}>{b.title}</strong>
                      <span>{b.subtitle}</span>
                      <span className="starter-bundle-price">
                        <Coins size={12} /> {cost.toLocaleString()} FC
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {playable.ready && !rigCheck.ok && (
            <div className="empty-kit-banner">
              <div>
                <strong>Sinker Required for Jigging!</strong>
                <p>{rigCheck.reason}</p>
              </div>
              <button className="btn-shop" onClick={onOpenShop}>
                <ShoppingBag size={15} /> Buy Sinker
              </button>
            </div>
          )}

          {/* LIVE LISI WEATHER & TELEMETRY STRIP */}
          <section className="card telemetry-card" style={{ marginBottom: 14 }}>
            <div className="card-head">
              <h2>
                <Activity size={15} className="inline-mr" /> Live Lisi Lake Scanner
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="meta-pill">
                  {scanner.weatherCondition === 'rain' || scanner.weatherCondition === 'storm' ? (
                    <CloudRain size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                  ) : scanner.weatherCondition === 'clear' ? (
                    <Sun size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                  ) : (
                    <Cloud size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                  )}
                  {scanner.weatherLabel} · {scanner.waterTempC}°C ·{' '}
                  <Wind size={11} style={{ margin: '0 2px', verticalAlign: -1 }} />
                  {scanner.windSpeedKmh} km/h
                </span>
                <button
                  className="tab-btn active"
                  onClick={onRefreshScanner}
                  disabled={scannerLoading}
                  title="Refresh live Lisi Lake weather & activity"
                >
                  <RefreshCw size={12} /> {scannerLoading ? '...' : 'Sync'}
                </button>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-box">
                <span className="stat-label">Lisi Activity</span>
                <span
                  className={`stat-val ${
                    scanner.overallActivityScore >= 68
                      ? 'text-emerald-400'
                      : scanner.overallActivityScore <= 40
                      ? 'text-sky-400'
                      : 'text-amber-400'
                  }`}
                >
                  {scanner.overallActivityScore}% ({scanner.overallLevel})
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Haptic Sensitivity</span>
                <span className="stat-val text-sky-400">
                  {playable.ready ? `${Math.round(report.tackleSensitivity * 100)}%` : '—'}
                  {playable.ready && !report.canFeelBottomTap ? ' (No Floor)' : ''}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Max Cast / Rig</span>
                <span className="stat-val">
                  {playable.ready ? `${report.maxCastDistanceM}m · ${report.totalWeightG}g` : '—'}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Pike Bite-Off</span>
                <span
                  className={`stat-val ${
                    report.pikeBiteOffRiskLabel === 'Safe' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {report.pikeBiteOffRiskLabel === 'Safe' ? (
                    <span className="inline-icon">
                      <ShieldCheck size={14} /> Safe
                    </span>
                  ) : (
                    <span className="inline-icon">
                      <ShieldAlert size={14} /> {report.pikeBiteOffRiskLabel}
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="scanner-collapse-row">
              <button
                type="button"
                className="scanner-details-toggle"
                onClick={() => setShowScannerDetails((v) => !v)}
              >
                {showScannerDetails ? 'Hide tactics & warnings ▲' : 'Show tactics & warnings ▼'}
                {playable.ready && report.warnings.length > 0 && (
                  <span className="warn-count-pill">{report.warnings.length}</span>
                )}
              </button>
            </div>

            {showScannerDetails && (
              <>
                <p className="card-desc" style={{ marginTop: 8 }}>
                  <strong>Scanner Tactic:</strong> {scanner.tacticsSummary}
                </p>

                {playable.ready && report.warnings.length > 0 && (
                  <ul className="warning-list">
                    {report.warnings.map((w, idx) => (
                      <li key={idx}>
                        <AlertTriangle size={13} /> {w}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          {/* HORIZONTAL SCROLLABLE SEGMENTED FOLDER BAR */}
          <div className="folder-bar sleek" role="tablist" aria-label="Fishing Inventory Folders">
            {(
              [
                {
                  id: 'rods',
                  label: `Rods (${ownedRods.length})`,
                  sub: ownedRods.length ? loadout.rod.name : 'Shop',
                },
                {
                  id: 'reels',
                  label: `Reels (${ownedReels.length})`,
                  sub: ownedReels.length
                    ? `${loadout.reel.name} ${loadout.gearRatio.code}`
                    : 'Shop',
                },
                {
                  id: 'lines',
                  label: `Lines (${ownedBraids.length})`,
                  sub: ownedBraids.length ? loadout.braid.label : 'Shop',
                },
                {
                  id: 'leaders',
                  label: `Leaders (${ownedLeaders.length})`,
                  sub: loadout.leader.name,
                },
                {
                  id: 'lures',
                  label: `Lures (${ownedStacks.length})`,
                  sub: ownedStacks.length
                    ? `${loadout.lure.name} (${activeColor.shortName})`
                    : 'Shop',
                },
                {
                  id: 'sinkers',
                  label: `Sinkers (${ownedWeights.length})`,
                  sub: ownedWeights.length
                    ? `${loadout.weight.grams > 0 ? loadout.weight.label : 'Pick weight'}`
                    : 'Shop',
                },
                { id: 'lake', label: 'Lisi Lake', sub: spot.label },
              ] as Array<{ id: InventoryFolder; label: string; sub: string }>
            ).map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={activeFolder === f.id}
                className={`folder-tab ${activeFolder === f.id ? 'active' : ''}`}
                onClick={() => setActiveFolder(f.id)}
              >
                <span className="folder-tab-top">
                  <Folder size={13} /> {f.label}
                </span>
                <span className="folder-tab-sub">{f.sub}</span>
              </button>
            ))}
          </div>

          {/* OWNED RODS */}
          {activeFolder === 'rods' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Spinning Rods</h2>
                {ownedRods.length > 0 && (
                  <span
                    className={`status-pill ${
                      report.rodStatus === 'optimal'
                        ? 'ok'
                        : report.rodStatus === 'under'
                        ? 'warn'
                        : 'danger'
                    }`}
                  >
                    {report.rodStatus === 'optimal' ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <AlertTriangle size={14} />
                    )}
                    {loadout.rod.brand} {loadout.rod.name} · {loadout.rod.minTestG}–
                    {loadout.rod.maxTestG}g
                  </span>
                )}
              </div>

              {ownedRods.length === 0 ? (
                <div className="empty-folder-box">
                  <p>You don't own a spinning rod yet.</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> Buy a Rod in Shop
                  </button>
                </div>
              ) : (
                <>
                  {tiers.map((tier) => {
                    const items = ownedRods.filter((r) => r.tier === tier);
                    if (items.length === 0) return null;
                    return (
                      <div key={tier} className="tier-group">
                        <div className="sub-label">
                          <span className={`tier-pill ${TIER_META[tier].badge}`}>
                            {TIER_META[tier].label}
                          </span>
                        </div>
                        <div className="chip-grid-2">
                          {items.map((r) => {
                            const active = r.id === loadout.rod.id;
                            const refund = getSellRefundFc('rod', r.id);
                            return (
                              <div key={r.id} className="gear-chip-wrap">
                                <button
                                  className={`select-chip ${active ? 'active' : ''}`}
                                  style={active ? { borderColor: r.accentColor } : undefined}
                                  onClick={() => onChangeLoadout({ ...loadout, rod: r })}
                                >
                                  <div className="lure-chip-top">
                                    <span className="chip-title">
                                      {r.brand} {r.name}
                                    </span>
                                    <span className="price-tag">{r.priceFc.toLocaleString()} FC</span>
                                  </div>
                                  <div className="chip-sub">
                                    {r.powerLabel} ({r.minTestG}–{r.maxTestG} g) · {r.lengthM.toFixed(2)} m · Sens{' '}
                                    {Math.round(r.sensitivity * 100)}%
                                    {!r.canFeelBottomTap ? ' · No Floor Tap' : ''}
                                  </div>
                                </button>
                                {refund > 0 && (
                                  <button
                                    type="button"
                                    className="btn-sell-chip"
                                    onClick={() => onSellItem('rod', r.id)}
                                  >
                                    Sell +{refund} FC
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  <p className="card-desc">{loadout.rod.description}</p>
                </>
              )}
            </section>
          )}

          {/* OWNED REELS */}
          {activeFolder === 'reels' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Spinning Reels &amp; Ratio</h2>
                {ownedReels.length > 0 && (
                  <span className="meta-pill">
                    Drag {loadout.reel.maxDragKg}kg · {report.effectiveRetrieveCmPerTurn}cm/turn ·{' '}
                    {Math.round(currentReelHp)}%
                  </span>
                )}
              </div>

              {ownedReels.length === 0 ? (
                <div className="empty-folder-box">
                  <p>You don't own a spinning reel yet.</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> Buy a Reel in Shop
                  </button>
                </div>
              ) : (
                <>
                  <div className="sub-label">
                    <Gauge size={14} /> Gear Ratio ({loadout.gearRatio.name})
                  </div>
                  <div className="chip-grid-4" style={{ marginBottom: 10 }}>
                    {REEL_GEAR_RATIOS.map((gr) => {
                      const active = gr.id === loadout.gearRatio.id;
                      const cmTurn = Math.round(
                        loadout.reel.retrieveCmPerTurn * gr.retrieveMultiplier
                      );
                      return (
                        <button
                          key={gr.id}
                          className={`select-chip compact ${active ? 'active' : ''}`}
                          onClick={() => onChangeLoadout({ ...loadout, gearRatio: gr })}
                        >
                          <div className="chip-title">
                            {gr.code} {gr.ratio}:1
                          </div>
                          <div className="chip-sub">{cmTurn} cm/turn</div>
                        </button>
                      );
                    })}
                  </div>

                  {tiers.map((tier) => {
                    const items = ownedReels.filter((rl) => rl.tier === tier);
                    if (items.length === 0) return null;
                    return (
                      <div key={tier} className="tier-group">
                        <div className="sub-label">
                          <span className={`tier-pill ${TIER_META[tier].badge}`}>
                            {TIER_META[tier].label}
                          </span>
                        </div>
                        <div className="chip-grid-2">
                          {items.map((rl) => {
                            const active = rl.id === loadout.reel.id;
                            const hp = Math.round(reelDurability[rl.id] ?? 100);
                            const refund = getSellRefundFc('reel', rl.id);
                            return (
                              <div key={rl.id} className="gear-chip-wrap">
                                <button
                                  className={`select-chip ${active ? 'active' : ''} ${hp <= 0 ? 'broken' : ''}`}
                                  onClick={() => onChangeLoadout({ ...loadout, reel: rl })}
                                >
                                  <div className="lure-chip-top">
                                    <span className="chip-title">
                                      {rl.brand} {rl.name}
                                    </span>
                                    <span className="price-tag">{rl.priceFc.toLocaleString()} FC</span>
                                  </div>
                                  <div className="chip-sub">
                                    Size {rl.size} · ≤{rl.optimalMaxWeightG} g · Drag {rl.maxDragKg} kg
                                    · {hp}%
                                  </div>
                                </button>
                                {refund > 0 && (
                                  <button
                                    type="button"
                                    className="btn-sell-chip"
                                    onClick={() => onSellItem('reel', rl.id)}
                                  >
                                    Sell +{refund} FC
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  <p className="card-desc">{loadout.reel.description}</p>
                </>
              )}
            </section>
          )}

          {/* OWNED BRAIDS */}
          {activeFolder === 'lines' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Braided PE Lines</h2>
                {ownedBraids.length > 0 && (
                  <span className="meta-pill">
                    {loadout.braid.diameterMm}mm · {loadout.braid.breakKg}kg test · Sens{' '}
                    {Math.round(loadout.braid.sensitivity * 100)}%
                  </span>
                )}
              </div>

              {ownedBraids.length === 0 ? (
                <div className="empty-folder-box">
                  <p>You don't own any PE braided line yet.</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> Buy PE Braid in Shop
                  </button>
                </div>
              ) : (
                <div className="chip-grid-3">
                  {ownedBraids.map((b) => {
                    const active = b.id === loadout.braid.id;
                    const refund = getSellRefundFc('braid', b.id);
                    return (
                      <div key={b.id} className="gear-chip-wrap">
                        <button
                          className={`select-chip ${active ? 'active' : ''}`}
                          onClick={() => onChangeLoadout({ ...loadout, braid: b })}
                        >
                          <div className="lure-chip-top">
                            <span className="chip-title">{b.label}</span>
                            <span className="price-tag">{b.priceFc} FC</span>
                          </div>
                          <div className="chip-sub">
                            {b.brand} · {b.breakKg} kg · {b.diameterMm} mm
                          </div>
                        </button>
                        {refund > 0 && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() => onSellItem('braid', b.id)}
                          >
                            Sell +{refund} FC
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* OWNED LEADERS */}
          {activeFolder === 'leaders' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Leaders</h2>
                <span className="meta-pill">
                  {loadout.leader.pikeBiteOffChance === 0 ? 'Pike Bite-Proof' : 'Pike Bite-Off Risk'}
                </span>
              </div>
              <div className="chip-grid-2">
                {ownedLeaders.map((ld) => {
                  const active = ld.id === loadout.leader.id;
                  const refund = ld.id === 'none' ? 0 : getSellRefundFc('leader', ld.id);
                  return (
                    <div key={ld.id} className="gear-chip-wrap">
                      <button
                        className={`select-chip ${active ? 'active' : ''}`}
                        onClick={() => onChangeLoadout({ ...loadout, leader: ld })}
                      >
                        <div className="chip-title">{ld.name}</div>
                        <div className="chip-sub">
                          Bites ×{ld.stealthFactor.toFixed(2)} · Pike cut{' '}
                          {Math.round(ld.pikeBiteOffChance * 100)}%
                        </div>
                      </button>
                      {refund > 0 && (
                        <button
                          type="button"
                          className="btn-sell-chip"
                          onClick={() => onSellItem('leader', ld.id)}
                        >
                          Sell +{refund} FC
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="card-desc">{loadout.leader.description}</p>
            </section>
          )}

          {/* OWNED LURES (WITH COLORS, 10-PACK QTY & SOFTBAIT DURABILITY) */}
          {activeFolder === 'lures' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Tackle Box (Lures &amp; Rigs)</h2>
                <div className="tab-row">
                  {(['softbait', 'hardbait', 'spoon'] as LureCategory[]).map((cat) => (
                    <button
                      key={cat}
                      className={`tab-btn ${lureTab === cat ? 'active' : ''}`}
                      onClick={() => setLureTab(cat)}
                    >
                      {cat === 'softbait' ? 'Softbaits' : cat === 'hardbait' ? 'Hardbaits' : 'Spoons'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOwnedStacks.length === 0 ? (
                <div className="empty-folder-box">
                  <p>No owned {lureTab}s in your tackle box yet.</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> Buy {lureTab}s in Shop
                  </button>
                </div>
              ) : (
                <div className="chip-grid-2">
                  {filteredOwnedStacks.map(({ stack, lure }) => {
                    const active =
                      lure.id === loadout.lure.id && stack.colorId === loadout.lureColorId;
                    const col = getLureColorById(stack.colorId, lure.category);
                    const b = BUOYANCY_BADGE[lure.buoyancy];
                    // Softbait lures must NEVER be sellable!
                    const refund =
                      lure.category === 'softbait' ? 0 : getSellRefundFc('lure', lure.id);
                    return (
                      <div key={makeLureStackKey(lure.id, stack.colorId)} className="gear-chip-wrap">
                        <button
                          className={`select-chip ${active ? 'active' : ''}`}
                          onClick={() => handleSelectOwnedLure(lure.id, stack.colorId)}
                        >
                          <div className="lure-chip-top">
                            <span className="chip-title inline-icon">
                              <span
                                className="mini-color-dot"
                                style={{
                                  background: `linear-gradient(135deg, ${col.primaryHex}, ${col.secondaryHex})`,
                                }}
                              />
                              {lure.name}
                            </span>
                            <span className={`buoy-tag ${b.cls}`}>
                              ×{stack.qty} · {b.short}
                            </span>
                          </div>
                          <div className="chip-sub">
                            {col.shortName} · {lure.weightG} g · {lure.lengthMm} mm
                            {lure.category === 'softbait' ? ` · Dur ${stack.durability}%` : ''}
                          </div>
                          {lure.category === 'softbait' && (
                            <div className="softbait-dur-track">
                              <div
                                className="softbait-dur-fill"
                                style={{
                                  width: `${stack.durability}%`,
                                  background:
                                    stack.durability > 50
                                      ? '#22c55e'
                                      : stack.durability > 25
                                      ? '#f59e0b'
                                      : '#ef4444',
                                }}
                              />
                            </div>
                          )}
                        </button>
                        {refund > 0 && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() => onSellItem('lure', lure.id, stack.colorId)}
                          >
                            Sell +{refund} FC
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeStack && (
                <div className="color-match-strip">
                  <span
                    className="mini-color-dot"
                    style={{
                      background: `linear-gradient(135deg, ${activeColor.primaryHex}, ${activeColor.secondaryHex})`,
                    }}
                  />
                  <span>
                    <strong>{activeColor.name}</strong> in {scanner.weatherLabel}: Perch{' '}
                    <strong>×{colorFitPerch.toFixed(2)}</strong> · Pike{' '}
                    <strong>×{colorFitPike.toFixed(2)}</strong> — {activeColor.hint}
                  </span>
                </div>
              )}

              {loadout.lure.supportsRig ? (
                <div className="rig-subsection">
                  <div className="sub-label">
                    <Anchor size={14} /> Rig Type (Owned)
                  </div>
                  {ownedRigs.filter((r) => r.requiresSoftbait).length === 0 ? (
                    <div className="direct-rig-note">
                      Using <strong>Direct Snap</strong>. Buy Jig Head, Cheburashka, Dropshot or
                      Texas Rig in the Shop for softbaits!
                    </div>
                  ) : (
                    <div className="chip-grid-3">
                      {ownedRigs
                        .filter((r) => r.requiresSoftbait)
                        .map((rg) => {
                          const active = rg.id === loadout.rig.id;
                          const refund = getSellRefundFc('rig', rg.id);
                          return (
                            <div key={rg.id} className="gear-chip-wrap">
                              <button
                                className={`select-chip compact ${active ? 'active' : ''}`}
                                onClick={() => onChangeLoadout({ ...loadout, rig: rg })}
                              >
                                <div className="chip-title">{rg.name}</div>
                              </button>
                              {refund > 0 && (
                                <button
                                  type="button"
                                  className="btn-sell-chip"
                                  onClick={() => onSellItem('rig', rg.id)}
                                >
                                  Sell +{refund} FC
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}

                  <div className="sub-label">Fishing Weight (Owned Sinkers — Lost on Snags)</div>
                  {ownedWeights.length === 0 ? (
                    <div className="direct-rig-note">
                      No sinker weights in stock! Open the <strong>Tackle Shop → Rigs &amp; Sinkers</strong>{' '}
                      to replenish your sinkers before jigging.
                    </div>
                  ) : (
                    <div className="chip-grid-5">
                      {ownedWeights.map((w) => {
                        const active = w.id === loadout.weight.id;
                        const qty = getWeightStockQty(profile, w.id);
                        const refund = getSellRefundFc('weight', w.id);
                        return (
                          <div key={w.id} className="gear-chip-wrap">
                            <button
                              className={`select-chip compact ${active ? 'active' : ''}`}
                              onClick={() => onChangeLoadout({ ...loadout, weight: w })}
                            >
                              <div className="chip-title">{w.label}</div>
                              <div className="chip-sub">×{qty}</div>
                            </button>
                            {refund > 0 && (
                              <button
                                type="button"
                                className="btn-sell-chip"
                                onClick={() => onSellItem('weight', w.id)}
                                title={`Sell 1× ${w.label} sinker`}
                              >
                                +{refund}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="direct-rig-note">
                  Mounted on <strong>Direct Snap</strong> (lure weight{' '}
                  <strong>{loadout.lure.weightG}g</strong>).
                </div>
              )}
            </section>
          )}

          {/* DEDICATED SINKER INVENTORY TAB */}
          {activeFolder === 'sinkers' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 My Sinkers &amp; Jig Weights</h2>
                <button className="btn-shop" onClick={onOpenShop}>
                  <ShoppingBag size={13} /> Refill in Shop
                </button>
              </div>
              {ownedWeights.length === 0 ? (
                <div className="empty-folder-box">
                  <p>You are out of sinker weights. Buy a 5-pack in the shop!</p>
                  <button className="btn-shop" onClick={onOpenShop}>
                    <ShoppingBag size={14} /> Buy Sinkers
                  </button>
                </div>
              ) : (
                <div className="chip-grid-4">
                  {ownedWeights.map((w) => {
                    const qty = getWeightStockQty(profile, w.id);
                    const active = loadout.lure.supportsRig && w.id === loadout.weight.id;
                    const refund = getSellRefundFc('weight', w.id);
                    return (
                      <div key={w.id} className="gear-chip-wrap">
                        <button
                          className={`select-chip compact ${active ? 'active' : ''}`}
                          onClick={() => {
                            if (loadout.lure.supportsRig) {
                              onChangeLoadout({ ...loadout, weight: w });
                            }
                          }}
                        >
                          <div className="chip-title">{w.label}</div>
                          <div className="chip-sub">Stock ×{qty}</div>
                        </button>
                        {refund > 0 && (
                          <button
                            type="button"
                            className="btn-sell-chip"
                            onClick={() => onSellItem('weight', w.id)}
                            title={`Sell 1× ${w.label} sinker`}
                          >
                            Sell 1 (+{refund} FC)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="card-desc">
                Sinkers are consumed when snapped on snags, cut lines, or pike bite-offs. Buy
                replenishable 5-packs anytime under <strong>Shop → Rigs &amp; Sinkers</strong>.
              </p>
            </section>
          )}

          {/* LISI LAKE SPOT PICKER (PERCH & RARE PIKE ONLY) */}
          {activeFolder === 'lake' && (
            <section className="card">
              <div className="card-head">
                <h2>
                  <Compass size={15} className="inline-mr" /> Lisi Lake (41.744°N 44.735°E · 624m)
                </h2>
                <span className="meta-pill">{spot.label}</span>
              </div>

              <div className="species-activity-grid" style={{ marginBottom: 14 }}>
                {(['small_perch', 'big_perch', 'small_pike', 'large_pike'] as const).map((spId) => {
                  const sp = FISH_SPECIES[spId];
                  const actPct = scanner.speciesActivity[spId];
                  return (
                    <div key={spId} className="stat-box">
                      <span className="stat-label">
                        {sp.name} ({sp.minLengthCm}–{sp.maxLengthCm}cm)
                      </span>
                      <span className="stat-val text-sky-400">{actPct}% live</span>
                      <span className="chip-sub">{sp.schoolingLabel}</span>
                    </div>
                  );
                })}
              </div>

              <div className="lake-picker-wrap">
                <svg
                  viewBox="0 0 264 188"
                  className="lake-map-svg"
                  onClick={handleMapClick}
                  role="button"
                  aria-label="Select fishing spot on Lisi Lake perimeter"
                >
                  <defs>
                    <radialGradient id="lakeDepthGrad" cx="56%" cy="54%" r="52%">
                      <stop offset="0%" stopColor="#072235" />
                      <stop offset="60%" stopColor="#145368" />
                      <stop offset="100%" stopColor="#2a7d75" />
                    </radialGradient>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    width="264"
                    height="188"
                    rx="10"
                    fill="#223324"
                    stroke="#334155"
                    strokeWidth="2"
                  />
                  <path
                    d={
                      LISI_SHORELINE_PTS.map(
                        ([x, z], idx) =>
                          `${idx === 0 ? 'M' : 'L'} ${(x + 132).toFixed(1)} ${(z + 94).toFixed(1)}`
                      ).join(' ') + ' Z'
                    }
                    fill="url(#lakeDepthGrad)"
                    stroke="#b7a480"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <text
                    x="142"
                    y="96"
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="11"
                    fontWeight="700"
                  >
                    LISI LAKE
                  </text>
                  {LISI_UNFISHABLE_NW_REEDS.map((z, idx) => (
                    <ellipse
                      key={idx}
                      cx={z.x + 132}
                      cy={z.z + 94}
                      rx={z.rx}
                      ry={z.rz}
                      fill="rgba(74, 102, 42, 0.72)"
                      stroke="rgba(163, 198, 92, 0.65)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  ))}

                  {PRESET_SPOTS.map((p) => (
                    <circle
                      key={p.id}
                      cx={p.x + 132}
                      cy={p.z + 94}
                      r={4.2}
                      fill="#1e293b"
                      stroke="#7dd3fc"
                      strokeWidth="1.2"
                    />
                  ))}

                  <g>
                    <circle
                      cx={spot.x + 132}
                      cy={spot.z + 94}
                      r={9}
                      fill="#facc15"
                      fillOpacity="0.28"
                    />
                    <circle
                      cx={spot.x + 132}
                      cy={spot.z + 94}
                      r={5.2}
                      fill="#facc15"
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                  </g>
                </svg>

                <div className="spot-presets">
                  {PRESET_SPOTS.map((p) => (
                    <button
                      key={p.id}
                      className={`select-chip compact ${spot.id === p.id ? 'active' : ''}`}
                      onClick={() => onChangeSpot(p)}
                    >
                      {p.label}
                    </button>
                  ))}
                  <p className="spot-hint">{scanner.rationale}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="mobile-start-bar">
        {playable.ready && rigCheck.ok ? (
          <button
            className="btn-primary full"
            disabled={!canStartFishing}
            onClick={onStartFishing}
          >
            <Play size={17} /> Fish Lisi Lake ({report.maxCastDistanceM}m cast ·{' '}
            {scanner.overallActivityScore}% act)
          </button>
        ) : (
          <button className="btn-primary full" onClick={onOpenShop}>
            <ShoppingBag size={17} />{' '}
            {!rigCheck.ok
              ? 'Buy Sinker Weight to Fish Jig'
              : `Open Tackle Shop (${profile.coins.toLocaleString()} FC)`}
          </button>
        )}
      </div>
    </>
  );
};
