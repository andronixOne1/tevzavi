import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Cloud,
  CloudRain,
  Compass,
  Fish,
  Folder,
  Gauge,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  BRAIDS,
  FISH_SPECIES,
  LAKE_HALF_M,
  LEADERS,
  LURES,
  PRESET_SPOTS,
  REEL_GEAR_RATIOS,
  REELS,
  RIGS,
  RODS,
  WEIGHTS,
} from '../data/tackle';
import type {
  FishActivityLevel,
  FishingSpot,
  GearTier,
  LureCategory,
  TackleLoadout,
} from '../data/tackle';
import { evaluateSetup } from '../engine/physics';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';

type InventoryFolder = 'rods' | 'reels' | 'lines' | 'leaders' | 'lures' | 'lake';

interface TackleSetupProps {
  loadout: TackleLoadout;
  spot: FishingSpot;
  activity: FishActivityLevel;
  scanner: LisiScannerSnapshot;
  scannerLoading: boolean;
  rodBroken: boolean;
  reelDurability: Record<string, number>;
  catchesCount: number;
  onChangeLoadout: (next: TackleLoadout) => void;
  onChangeSpot: (spot: FishingSpot) => void;
  onRefreshScanner: () => void;
  onRepairGear: () => void;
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
  budget: { label: 'Budget (Entry JDM)', badge: 'tier-budget' },
  mid: { label: 'Mid-Range (Performance)', badge: 'tier-mid' },
  flagship: { label: 'Flagship (Max Haptics)', badge: 'tier-flagship' },
};

function formatJpy(jpy: number): string {
  return `¥${jpy.toLocaleString()}`;
}

export const TackleSetup: React.FC<TackleSetupProps> = ({
  loadout,
  spot,
  activity,
  scanner,
  scannerLoading,
  rodBroken,
  reelDurability,
  catchesCount,
  onChangeLoadout,
  onChangeSpot,
  onRefreshScanner,
  onRepairGear,
  onStartFishing,
}) => {
  const [activeFolder, setActiveFolder] = useState<InventoryFolder>('rods');
  const [lureTab, setLureTab] = useState<LureCategory>(loadout.lure.category);

  const report = useMemo(() => evaluateSetup(loadout, activity), [loadout, activity]);
  const currentReelHp = reelDurability[loadout.reel.id] ?? 100;
  const isReelBroken = currentReelHp <= 0;

  const filteredLures = useMemo(
    () => LURES.filter((l) => l.category === lureTab),
    [lureTab]
  );

  const handleSelectLure = (lureId: string) => {
    const lure = LURES.find((l) => l.id === lureId);
    if (!lure) return;
    if (!lure.supportsRig) {
      const directRig = RIGS.find((r) => r.id === 'direct')!;
      const zeroW = WEIGHTS.find((w) => w.grams === 0)!;
      onChangeLoadout({ ...loadout, lure, rig: directRig, weight: zeroW });
    } else {
      const nextRig =
        loadout.rig.id === 'direct' ? RIGS.find((r) => r.id === 'jighead')! : loadout.rig;
      const nextWeight =
        loadout.weight.grams === 0 ? WEIGHTS.find((w) => w.grams === 2)! : loadout.weight;
      onChangeLoadout({ ...loadout, lure, rig: nextRig, weight: nextWeight });
    }
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const nz = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    let sx = nx * LAKE_HALF_M;
    let sz = nz * LAKE_HALF_M;
    if (Math.abs(nx) > Math.abs(nz)) {
      sx = nx > 0 ? LAKE_HALF_M : -LAKE_HALF_M;
      sz = Math.max(-LAKE_HALF_M * 0.85, Math.min(LAKE_HALF_M * 0.85, sz));
    } else {
      sz = nz > 0 ? LAKE_HALF_M : -LAKE_HALF_M;
      sx = Math.max(-LAKE_HALF_M * 0.85, Math.min(LAKE_HALF_M * 0.85, sx));
    }
    const dx = -sx;
    const dz = -sz;
    const facingYaw = Math.atan2(-dx, -dz);

    onChangeSpot({
      id: 'custom_spot',
      label: `Lisi (${Math.round(sx)}m, ${Math.round(sz)}m)`,
      x: Number(sx.toFixed(1)),
      z: Number(sz.toFixed(1)),
      facingYaw,
    });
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
                <span className="badge-subtle">Lisi Lake · Digitaka JDM</span>
              </div>
              <p className="subtitle">
                All JDM tackle owned in your inventory folders. Live Lisi Lake weather &amp; activity synced from Tbilisi Sea Scanner.
              </p>
            </div>
            <div className="header-actions">
              {catchesCount > 0 && (
                <span className="catch-pill">Caught: {catchesCount}</span>
              )}
              {(rodBroken || isReelBroken) && (
                <button className="btn-repair" onClick={onRepairGear}>
                  <Wrench size={15} /> Repair Gear
                </button>
              )}
              <button
                className="btn-primary"
                disabled={rodBroken || isReelBroken}
                onClick={onStartFishing}
              >
                <Play size={16} /> Fish Lisi Lake
              </button>
            </div>
          </header>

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
                  {scanner.weatherLabel} · {scanner.waterTempC}°C water · <Wind size={11} style={{ margin: '0 2px', verticalAlign: -1 }} />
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
                  {Math.round(report.tackleSensitivity * 100)}%
                  {!report.canFeelBottomTap ? ' (No Floor)' : ''}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Max Cast / Rig</span>
                <span className="stat-val">
                  {report.maxCastDistanceM}m · {report.totalWeightG}g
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

            <p className="card-desc" style={{ marginTop: 8 }}>
              <strong>Scanner Tactic:</strong> {scanner.tacticsSummary}
            </p>

            {report.warnings.length > 0 && (
              <ul className="warning-list">
                {report.warnings.map((w, idx) => (
                  <li key={idx}>
                    <AlertTriangle size={13} /> {w}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="folder-bar" role="tablist" aria-label="Fishing Inventory Folders">
            {(
              [
                { id: 'rods', label: `Rods (${RODS.length})`, sub: loadout.rod.name },
                { id: 'reels', label: `Reels (${REELS.length})`, sub: `${loadout.reel.name} ${loadout.gearRatio.code}` },
                { id: 'lines', label: `Lines (${BRAIDS.length})`, sub: loadout.braid.label },
                { id: 'leaders', label: `Leaders (${LEADERS.length})`, sub: loadout.leader.name },
                { id: 'lures', label: `Lures (${LURES.length})`, sub: `${loadout.lure.name}` },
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

          {activeFolder === 'rods' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 Spinning Rods (Digitaka JDM)</h2>
                <span
                  className={`status-pill ${
                    report.rodStatus === 'optimal'
                      ? 'ok'
                      : report.rodStatus === 'under'
                      ? 'warn'
                      : 'danger'
                  }`}
                >
                  {report.rodStatus === 'optimal' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  {loadout.rod.brand} {loadout.rod.name} · {loadout.rod.minTestG}–{loadout.rod.maxTestG}g
                </span>
              </div>

              {tiers.map((tier) => {
                const items = RODS.filter((r) => r.tier === tier);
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
                        return (
                          <button
                            key={r.id}
                            className={`select-chip ${active ? 'active' : ''}`}
                            style={active ? { borderColor: r.accentColor } : undefined}
                            onClick={() => onChangeLoadout({ ...loadout, rod: r })}
                          >
                            <div className="lure-chip-top">
                              <span className="chip-title">
                                {r.brand} {r.name}
                              </span>
                              <span className="price-tag">{formatJpy(r.priceJpy)}</span>
                            </div>
                            <div className="chip-sub">
                              {r.powerLabel} ({r.minTestG}–{r.maxTestG}g) · {r.lengthM}m · Sens{' '}
                              {Math.round(r.sensitivity * 100)}%
                              {!r.canFeelBottomTap ? ' · No Floor Tap' : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <p className="card-desc">{loadout.rod.description}</p>
            </section>
          )}

          {activeFolder === 'reels' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 Spinning Reels &amp; Gear Ratio (Digitaka JDM)</h2>
                <span className="meta-pill">
                  Drag {loadout.reel.maxDragKg}kg · {report.effectiveRetrieveCmPerTurn}cm/turn · Health{' '}
                  {Math.round(currentReelHp)}%
                </span>
              </div>

              <div className="sub-label">
                <Gauge size={14} /> Gear Ratio ({loadout.gearRatio.name})
              </div>
              <div className="chip-grid-4" style={{ marginBottom: 10 }}>
                {REEL_GEAR_RATIOS.map((gr) => {
                  const active = gr.id === loadout.gearRatio.id;
                  const cmTurn = Math.round(loadout.reel.retrieveCmPerTurn * gr.retrieveMultiplier);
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
                const items = REELS.filter((rl) => rl.tier === tier);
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
                        return (
                          <button
                            key={rl.id}
                            className={`select-chip ${active ? 'active' : ''} ${hp <= 0 ? 'broken' : ''}`}
                            onClick={() => onChangeLoadout({ ...loadout, reel: rl })}
                          >
                            <div className="lure-chip-top">
                              <span className="chip-title">
                                {rl.brand} {rl.name}
                              </span>
                              <span className="price-tag">{formatJpy(rl.priceJpy)}</span>
                            </div>
                            <div className="chip-sub">
                              Size {rl.size} · ≤{rl.optimalMaxWeightG}g · Drag {rl.maxDragKg}kg · Sens{' '}
                              {Math.round(rl.sensitivity * 100)}% · {hp}%
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <p className="card-desc">{loadout.reel.description}</p>
            </section>
          )}

          {activeFolder === 'lines' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 Braided PE Lines (Digitaka JDM)</h2>
                <span className="meta-pill">
                  {loadout.braid.diameterMm}mm · {loadout.braid.breakKg}kg test · Sens{' '}
                  {Math.round(loadout.braid.sensitivity * 100)}%
                </span>
              </div>

              {tiers.map((tier) => {
                const items = BRAIDS.filter((b) => b.tier === tier);
                return (
                  <div key={tier} className="tier-group">
                    <div className="sub-label">
                      <span className={`tier-pill ${TIER_META[tier].badge}`}>
                        {TIER_META[tier].label}
                      </span>
                    </div>
                    <div className="chip-grid-3">
                      {items.map((b) => {
                        const active = b.id === loadout.braid.id;
                        return (
                          <button
                            key={b.id}
                            className={`select-chip ${active ? 'active' : ''}`}
                            onClick={() => onChangeLoadout({ ...loadout, braid: b })}
                          >
                            <div className="lure-chip-top">
                              <span className="chip-title">{b.label}</span>
                              <span className="price-tag">{formatJpy(b.priceJpy)}</span>
                            </div>
                            <div className="chip-sub">
                              {b.brand} · {b.breakKg}kg · {b.diameterMm}mm
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {activeFolder === 'leaders' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 Leaders (Fluoro &amp; Steel String)</h2>
                <span className="meta-pill">
                  {loadout.leader.pikeBiteOffChance === 0 ? 'Pike Bite-Proof' : 'Pike Bite-Off Risk'}
                </span>
              </div>
              <div className="chip-grid-2">
                {LEADERS.map((ld) => {
                  const active = ld.id === loadout.leader.id;
                  return (
                    <button
                      key={ld.id}
                      className={`select-chip ${active ? 'active' : ''}`}
                      onClick={() => onChangeLoadout({ ...loadout, leader: ld })}
                    >
                      <div className="chip-title">{ld.name}</div>
                      <div className="chip-sub">
                        Bites ×{ld.stealthFactor.toFixed(2)} · Pike cut{' '}
                        {Math.round(ld.pikeBiteOffChance * 100)}%
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="card-desc">{loadout.leader.description}</p>
            </section>
          )}

          {activeFolder === 'lures' && (
            <section className="card">
              <div className="card-head">
                <h2>📁 Lures, Rigs &amp; Weights</h2>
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

              <div className="chip-grid-2">
                {filteredLures.map((l) => {
                  const active = l.id === loadout.lure.id;
                  const b = BUOYANCY_BADGE[l.buoyancy];
                  return (
                    <button
                      key={l.id}
                      className={`select-chip ${active ? 'active' : ''}`}
                      onClick={() => handleSelectLure(l.id)}
                    >
                      <div className="lure-chip-top">
                        <span className="chip-title">{l.name}</span>
                        <span className={`buoy-tag ${b.cls}`}>{b.short}</span>
                      </div>
                      <div className="chip-sub">
                        {l.weightG}g · {l.lengthMm}mm
                        {l.targetRunDepthM !== undefined ? ` · Dive ${l.targetRunDepthM}m` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="card-desc">{loadout.lure.description}</p>

              {loadout.lure.supportsRig ? (
                <div className="rig-subsection">
                  <div className="sub-label">
                    <Anchor size={14} /> Rig Type
                  </div>
                  <div className="chip-grid-3">
                    {RIGS.filter((r) => r.requiresSoftbait).map((rg) => {
                      const active = rg.id === loadout.rig.id;
                      return (
                        <button
                          key={rg.id}
                          className={`select-chip compact ${active ? 'active' : ''}`}
                          onClick={() => onChangeLoadout({ ...loadout, rig: rg })}
                        >
                          <div className="chip-title">{rg.name}</div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="card-desc">{loadout.rig.description}</p>

                  <div className="sub-label">Fishing Weight (Sinker)</div>
                  <div className="chip-grid-5">
                    {WEIGHTS.map((w) => {
                      const active = w.id === loadout.weight.id;
                      return (
                        <button
                          key={w.id}
                          className={`select-chip compact ${active ? 'active' : ''}`}
                          onClick={() => onChangeLoadout({ ...loadout, weight: w })}
                        >
                          <div className="chip-title">{w.grams === 0 ? '0g' : w.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="direct-rig-note">
                  Mounted on <strong>Direct Snap</strong> (lure weight{' '}
                  <strong>{loadout.lure.weightG}g</strong>).
                </div>
              )}
            </section>
          )}

          {activeFolder === 'lake' && (
            <section className="card">
              <div className="card-head">
                <h2>
                  <Compass size={15} className="inline-mr" /> Lisi Lake (41.744°N 44.735°E · 624m)
                </h2>
                <span className="meta-pill">{spot.label}</span>
              </div>

              <div className="species-activity-grid" style={{ marginBottom: 14 }}>
                {(
                  ['small_perch', 'big_perch', 'small_pike', 'large_pike', 'zander'] as const
                ).map((spId) => {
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
                  viewBox="0 0 200 200"
                  className="lake-map-svg"
                  onClick={handleMapClick}
                  role="button"
                  aria-label="Select fishing spot on Lisi Lake perimeter"
                >
                  <defs>
                    <radialGradient id="lakeDepthGrad" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#071a33" />
                      <stop offset="55%" stopColor="#123d63" />
                      <stop offset="100%" stopColor="#286d78" />
                    </radialGradient>
                  </defs>
                  <rect x="6" y="6" width="188" height="188" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="2" />
                  <rect x="18" y="18" width="164" height="164" fill="url(#lakeDepthGrad)" />
                  <rect x="42" y="42" width="116" height="116" fill="none" stroke="#7dd3fc" strokeOpacity="0.22" strokeDasharray="3 3" />
                  <circle cx="100" cy="100" r="32" fill="none" stroke="#7dd3fc" strokeOpacity="0.3" strokeDasharray="3 3" />
                  <text x="100" y="98" textAnchor="middle" fill="#bae6fd" fontSize="9" fontWeight="600">
                    LISI LAKE
                  </text>
                  <text x="100" y="109" textAnchor="middle" fill="#7dd3fc" fontSize="7" opacity="0.8">
                    12m BASIN
                  </text>

                  {PRESET_SPOTS.map((p) => {
                    const px = 100 + (p.x / LAKE_HALF_M) * 82;
                    const py = 100 + (p.z / LAKE_HALF_M) * 82;
                    return (
                      <circle
                        key={p.id}
                        cx={px}
                        cy={py}
                        r={4.5}
                        fill="#475569"
                        stroke="#94a3b8"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {(() => {
                    const ax = 100 + (spot.x / LAKE_HALF_M) * 82;
                    const ay = 100 + (spot.z / LAKE_HALF_M) * 82;
                    return (
                      <g>
                        <circle cx={ax} cy={ay} r={8} fill="#38bdf8" fillOpacity="0.28" />
                        <circle cx={ax} cy={ay} r={5} fill="#facc15" stroke="#0f172a" strokeWidth="1.5" />
                      </g>
                    );
                  })()}
                </svg>

                <div className="spot-presets">
                  {PRESET_SPOTS.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      className={`select-chip compact ${spot.id === p.id ? 'active' : ''}`}
                      onClick={() => onChangeSpot(p)}
                    >
                      {p.label}
                    </button>
                  ))}
                  <p className="spot-hint">
                    {scanner.rationale}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="mobile-start-bar">
        <button
          className="btn-primary full"
          disabled={rodBroken || isReelBroken}
          onClick={onStartFishing}
        >
          <Play size={17} /> Fish Lisi Lake ({report.maxCastDistanceM}m cast · {scanner.overallActivityScore}% act)
        </button>
      </div>
    </>
  );
};
