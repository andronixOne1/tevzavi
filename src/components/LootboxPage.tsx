import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Coins,
  KeyRound,
  Sparkles,
} from 'lucide-react';
import {
  GEAR_SETS,
  LOOTBOX_TIERS,
  RARITY_META,
  RARITY_ORDER,
  formatBraidStatLabel,
  formatLureStatLabel,
  formatStatLabel,
  getBraidStatDef,
  getGearStatDef,
  getLureStatDef,
  type LootboxTierId,
} from '../data/rpgItems';
import {
  LOOTBOX_KEY_PACKS,
  type LootboxReward,
  type PlayerProfile,
} from '../engine/economy';
import { useI18n } from '../i18n/I18nContext';
import { translateRarity } from '../i18n/translations';
import { LootboxViewer3D } from './LootboxViewer3D';
import {
  playErrorSfx,
  playLootboxRevealSfx,
  playLootboxShakeSfx,
  playPurchaseSfx,
} from '../engine/soundEffects';

interface LootboxPageProps {
  profile: PlayerProfile;
  onOpenBox: (tierId: LootboxTierId) => { reward?: LootboxReward; error?: string };
  onBuyKeys: (packId: string) => { ok: boolean; error?: string; addedKeys?: number };
  onEquipReward: (reward: LootboxReward, equipBonusLure?: boolean) => void;
  onBack: () => void;
}

export function LootboxPage({
  profile,
  onOpenBox,
  onBuyKeys,
  onEquipReward,
  onBack,
}: LootboxPageProps) {
  const { lang, t } = useI18n();
  const [activeIdx, setActiveIdx] = useState(0);
  const [openingTier, setOpeningTier] = useState<LootboxTierId | null>(null);
  const [openTrigger, setOpenTrigger] = useState(0);
  const [pendingReward, setPendingReward] = useState<LootboxReward | null>(null);
  const [reward, setReward] = useState<LootboxReward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buyNotice, setBuyNotice] = useState<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const keys = profile.lootboxKeys ?? 0;
  const activeTier = LOOTBOX_TIERS[activeIdx] ?? LOOTBOX_TIERS[0];

  const selectTier = (nextIdx: number) => {
    if (openingTier) return;
    const wrapped = (nextIdx + LOOTBOX_TIERS.length) % LOOTBOX_TIERS.length;
    setActiveIdx(wrapped);
    setReward(null);
    setPendingReward(null);
    setError(null);
    setOpenTrigger(0);
  };

  const triggerOpen = (tierId: LootboxTierId) => {
    if (openingTier) return;
    setError(null);
    setReward(null);
    const res = onOpenBox(tierId);
    if (!res.reward) {
      playErrorSfx();
      setError(res.error ?? 'Could not open crate.');
      return;
    }

    playLootboxShakeSfx();
    setOpeningTier(tierId);
    setPendingReward(res.reward);
    setOpenTrigger((n) => n + 1);
  };

  const handleBurstReveal = () => {
    setOpeningTier(null);
    if (pendingReward) {
      playLootboxRevealSfx(pendingReward.rarity);
      setReward(pendingReward);
      setPendingReward(null);
    }
  };

  const getTierName = (id: LootboxTierId) =>
    id === 'basic'
      ? t('lb.tierBasicName')
      : id === 'uncommon'
      ? t('lb.tierUncommonName')
      : id === 'rare'
      ? t('lb.tierRareName')
      : t('lb.tierUniqueName');

  const getTierSub = (id: LootboxTierId) =>
    id === 'basic'
      ? t('lb.tierBasicSub')
      : id === 'uncommon'
      ? t('lb.tierUncommonSub')
      : id === 'rare'
      ? t('lb.tierRareSub')
      : t('lb.tierUniqueSub');

  const affordable = keys >= activeTier.keyCost && !openingTier;

  return (
    <div className="rpg-page-screen">
      <div className="rpg-page-header">
        <button className="rpg-back-btn" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} /> {t('common.back')}
        </button>
        <div className="rpg-header-title">
          <h2>{t('lb.title')}</h2>
          <span>{t('lb.sub')}</span>
        </div>
        <div className="rpg-header-currencies">
          <span className="coin-pill">
            <Coins size={12} strokeWidth={1.8} /> {profile.coins.toLocaleString()}
          </span>
          <span className="key-pill">
            <KeyRound size={12} strokeWidth={1.8} /> {keys}
          </span>
        </div>
      </div>

      <div className="rpg-page-scroll">
        {error && <div className="rpg-feedback err">{error}</div>}
        {buyNotice && <div className="rpg-feedback ok">{buyNotice}</div>}

        {/* HORIZONTAL CAROUSEL WITH BIG 3D LOOTBOX PREVIEW */}
        <div
          className={`loot-carousel-shell tier-${activeTier.id}`}
          style={{
            borderColor: `${activeTier.accent}66`,
            boxShadow: `0 18px 46px rgba(0, 0, 0, 0.45), 0 0 28px ${activeTier.accent}1f`,
          }}
        >
          {/* Tier Pill Strip (Horizontal Selector) */}
          <div className="loot-carousel-pills" role="tablist" aria-label="Lootbox tiers">
            {LOOTBOX_TIERS.map((tier, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={Boolean(openingTier)}
                  className={`loot-carousel-pill ${isSelected ? 'active' : ''}`}
                  style={
                    isSelected
                      ? {
                          borderColor: tier.accent,
                          color: tier.accent,
                          background: `${tier.accent}1f`,
                        }
                      : undefined
                  }
                  onClick={() => selectTier(idx)}
                >
                  <span className="loot-pill-dot" style={{ background: tier.accent }} />
                  <span>{translateRarity(tier.id, lang)}</span>
                </button>
              );
            })}
          </div>

          {/* Big 3D Showcase Viewport with Left/Right Carousel Chevrons & Touch Swipe */}
          <div
            className="loot-carousel-stage"
            style={{
              background: `radial-gradient(circle at 50% 56%, ${activeTier.accent}28, rgba(9, 13, 22, 0.88) 72%)`,
            }}
            onTouchStart={(e) => {
              if (openingTier) return;
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (openingTier || touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const dx = endX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (Math.abs(dx) > 42) {
                selectTier(dx < 0 ? activeIdx + 1 : activeIdx - 1);
              }
            }}
          >
            <button
              type="button"
              className="loot-nav-btn prev"
              aria-label="Previous lootbox"
              disabled={Boolean(openingTier)}
              onClick={() => selectTier(activeIdx - 1)}
            >
              <ChevronLeft size={20} strokeWidth={2.2} />
            </button>

            <LootboxViewer3D
              tierId={activeTier.id}
              openTrigger={openTrigger}
              onBurstReveal={handleBurstReveal}
            />

            <button
              type="button"
              className="loot-nav-btn next"
              aria-label="Next lootbox"
              disabled={Boolean(openingTier)}
              onClick={() => selectTier(activeIdx + 1)}
            >
              <ChevronRight size={20} strokeWidth={2.2} />
            </button>

            {openingTier && (
              <div
                className="loot-opening-badge"
                style={{ borderColor: activeTier.accent, color: activeTier.accent }}
              >
                <Sparkles size={12} strokeWidth={2} /> {t('lb.unlocking')}
              </div>
            )}

            <div className="loot-carousel-dots" aria-hidden="true">
              {LOOTBOX_TIERS.map((tier, idx) => (
                <span
                  key={tier.id}
                  className={`loot-dot ${idx === activeIdx ? 'active' : ''}`}
                  style={idx === activeIdx ? { background: tier.accent } : undefined}
                />
              ))}
            </div>
          </div>

          {/* Active Crate Info, Drop Rates & Open CTA */}
          <div className="loot-carousel-details">
            <div className="loot-tier-head">
              <div>
                <h3 style={{ color: activeTier.accent }}>{getTierName(activeTier.id)}</h3>
                <p>{getTierSub(activeTier.id)}</p>
              </div>
              <div className="loot-key-cost">
                <KeyRound size={12} strokeWidth={1.9} /> {activeTier.keyCost}
              </div>
            </div>

            <div className="loot-rates-row">
              {RARITY_ORDER.filter((r) => activeTier.rates[r] > 0).map((r) => (
                <span
                  key={r}
                  className="loot-rate-chip"
                  style={{
                    color: RARITY_META[r].color,
                    borderColor: RARITY_META[r].borderColor,
                  }}
                >
                  {translateRarity(r, lang)}{' '}
                  {(activeTier.rates[r] * 100).toFixed(activeTier.rates[r] < 0.01 ? 1 : 0)}%
                </span>
              ))}
            </div>

            <button
              className="loot-open-btn"
              disabled={!affordable}
              style={affordable ? { background: activeTier.accent, color: '#090d16' } : undefined}
              onClick={() => triggerOpen(activeTier.id)}
            >
              {openingTier === activeTier.id
                ? t('lb.opening')
                : keys < activeTier.keyCost
                ? t('lb.needKeys', { n: activeTier.keyCost })
                : t('lb.openCost', { n: activeTier.keyCost })}
            </button>
          </div>
        </div>

        {/* Revealed Reward Card (pops right after the 3D lootbox bursts open!) */}
        {reward && (
          <div
            className={`loot-reveal-stage revealed rarity-${reward.rarity}`}
            style={
              reward.rarity === 'set'
                ? undefined
                : {
                    borderColor: RARITY_META[reward.rarity].color,
                    boxShadow: RARITY_META[reward.rarity].glow,
                  }
            }
          >
            <div className="loot-reward-card">
              {(() => {
                const primarySetId =
                  reward.setId ?? reward.instance?.setId ?? reward.braidInstance?.setId;
                const primarySet = primarySetId ? GEAR_SETS[primarySetId] : undefined;
                return (
              <div className="loot-reward-top">
                <span
                  className={`rarity-pill rarity-${reward.rarity}`}
                  style={
                    reward.rarity === 'set'
                      ? undefined
                      : {
                          color: RARITY_META[reward.rarity].color,
                          borderColor: RARITY_META[reward.rarity].borderColor,
                          background: RARITY_META[reward.rarity].bgTint,
                        }
                  }
                >
                  {translateRarity(reward.rarity, lang)}{' '}
                  {reward.kind === 'rod'
                    ? t('lb.kindRod')
                    : reward.kind === 'reel'
                    ? t('lb.kindReel')
                    : reward.kind === 'braid'
                    ? t('setup.lines')
                    : t('lb.kindLure')}
                </span>
                {primarySet && (
                  <span className="set-name-pill iridescent">{primarySet.name}</span>
                )}
                {reward.qty > 1 && (
                  <span className="loot-qty-badge">
                    ×{reward.qty} {t('catch.pack')}
                  </span>
                )}
              </div>
                );
              })()}
              <h3 className={reward.rarity === 'set' ? 'irid-text' : undefined}>{reward.name}</h3>
              <p className="loot-reward-sub">{reward.subtitle}</p>

              {reward.instance && reward.instance.stats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.instance.stats.map((st) => {
                    const def = getGearStatDef(st.id);
                    return (
                      <span
                        key={st.id}
                        className={`rpg-stat-chip ${def?.tier === 'extra_rare' ? 'extra-rare' : ''}`}
                      >
                        {def?.tier === 'extra_rare' ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatStatLabel(st, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.braidStats && reward.braidStats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.braidStats.map((bs) => {
                    const def = getBraidStatDef(bs.id);
                    return (
                      <span
                        key={bs.id}
                        className={`rpg-stat-chip ${def?.tier !== 'standard' ? 'extra-rare' : ''}`}
                      >
                        {def?.tier !== 'standard' ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatBraidStatLabel(bs, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.lureStats && reward.lureStats.length > 0 && (
                <div className="rpg-stat-chips center">
                  {reward.lureStats.map((ls) => {
                    const def = getLureStatDef(ls.id);
                    return (
                      <span
                        key={ls.id}
                        className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                      >
                        {def?.isChase ? <Sparkles size={10} strokeWidth={2} /> : null}
                        {formatLureStatLabel(ls, lang)}
                      </span>
                    );
                  })}
                </div>
              )}

              {reward.rarity === 'basic' && (
                <div className="rpg-muted">{t('lb.standardNote')}</div>
              )}

              {reward.bonusLure && (() => {
                const bonusLureSet = reward.bonusLure.setId
                  ? GEAR_SETS[reward.bonusLure.setId]
                  : undefined;
                return (
                <div
                  className={`loot-bonus-lure-box rarity-${reward.bonusLure.rarity}`}
                  style={
                    reward.bonusLure.rarity === 'set'
                      ? undefined
                      : { borderColor: RARITY_META[reward.bonusLure.rarity].borderColor }
                  }
                >
                  <div className="loot-bonus-lure-head">
                    <span className="loot-bonus-label">
                      <Sparkles size={10} strokeWidth={2} /> {t('lb.complimentaryLure')}
                    </span>
                    <span
                      className={`rarity-pill rarity-${reward.bonusLure.rarity}`}
                      style={
                        reward.bonusLure.rarity === 'set'
                          ? undefined
                          : {
                              color: RARITY_META[reward.bonusLure.rarity].color,
                              borderColor: RARITY_META[reward.bonusLure.rarity].borderColor,
                              background: RARITY_META[reward.bonusLure.rarity].bgTint,
                            }
                      }
                    >
                      {translateRarity(reward.bonusLure.rarity, lang)}
                    </span>
                    {bonusLureSet && (
                      <span className="set-name-pill iridescent">{bonusLureSet.name}</span>
                    )}
                    {reward.bonusLure.qty > 1 && (
                      <span className="loot-qty-badge">
                        ×{reward.bonusLure.qty} {t('catch.pack')}
                      </span>
                    )}
                  </div>
                  <div
                    className={
                      reward.bonusLure.rarity === 'set'
                        ? 'loot-bonus-name irid-text'
                        : 'loot-bonus-name'
                    }
                  >
                    {reward.bonusLure.name}
                  </div>
                  <div className="loot-reward-sub">{reward.bonusLure.subtitle}</div>
                  {reward.bonusLure.lureStats.length > 0 && (
                    <div className="rpg-stat-chips center" style={{ marginTop: 4 }}>
                      {reward.bonusLure.lureStats.map((ls) => {
                        const def = getLureStatDef(ls.id);
                        return (
                          <span
                            key={ls.id}
                            className={`rpg-stat-chip ${def?.isChase ? 'extra-rare' : ''}`}
                          >
                            {def?.isChase ? '✦ ' : ''}
                            {formatLureStatLabel(ls, lang)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })()}

              {reward.bonusBraid && (() => {
                const bonusBraidSetId =
                  reward.bonusBraid.setId ?? reward.bonusBraid.braidInstance?.setId;
                const bonusBraidSet = bonusBraidSetId
                  ? GEAR_SETS[bonusBraidSetId]
                  : undefined;
                return (
                <div
                  className={`loot-bonus-lure-box rarity-${reward.bonusBraid.rarity}`}
                  style={
                    reward.bonusBraid.rarity === 'set'
                      ? undefined
                      : { borderColor: RARITY_META[reward.bonusBraid.rarity].borderColor }
                  }
                >
                  <div className="loot-bonus-lure-head">
                    <span className="loot-bonus-label">
                      <Sparkles size={10} strokeWidth={2} /> {t('lb.complimentaryLine')}
                    </span>
                    <span
                      className={`rarity-pill rarity-${reward.bonusBraid.rarity}`}
                      style={
                        reward.bonusBraid.rarity === 'set'
                          ? undefined
                          : {
                              color: RARITY_META[reward.bonusBraid.rarity].color,
                              borderColor: RARITY_META[reward.bonusBraid.rarity].borderColor,
                              background: RARITY_META[reward.bonusBraid.rarity].bgTint,
                            }
                      }
                    >
                      {translateRarity(reward.bonusBraid.rarity, lang)}
                    </span>
                    {bonusBraidSet && (
                      <span className="set-name-pill iridescent">{bonusBraidSet.name}</span>
                    )}
                  </div>
                  <div
                    className={
                      reward.bonusBraid.rarity === 'set'
                        ? 'loot-bonus-name irid-text'
                        : 'loot-bonus-name'
                    }
                  >
                    {reward.bonusBraid.name}
                  </div>
                  <div className="loot-reward-sub">{reward.bonusBraid.subtitle}</div>
                  {reward.bonusBraid.braidStats.length > 0 && (
                    <div className="rpg-stat-chips center" style={{ marginTop: 4 }}>
                      {reward.bonusBraid.braidStats.map((bs) => {
                        const def = getBraidStatDef(bs.id);
                        return (
                          <span
                            key={bs.id}
                            className={`rpg-stat-chip ${def?.tier !== 'standard' ? 'extra-rare' : ''}`}
                          >
                            {def?.tier !== 'standard' ? '✦ ' : ''}
                            {formatBraidStatLabel(bs, lang)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })()}

              <div className="loot-reward-actions">
                <button
                  className="rpg-equip-btn"
                  onClick={() => {
                    onEquipReward(reward, Boolean(reward.bonusLure));
                    setReward(null);
                  }}
                >
                  {reward.bonusLure ? t('lb.equipBoth') : t('lb.equipNow')}
                </button>
                {reward.bonusLure && (
                  <button
                    className="rpg-secondary-btn"
                    onClick={() => {
                      onEquipReward(reward, false);
                      setReward(null);
                    }}
                  >
                    {t('lb.equipGear')}
                  </button>
                )}
                <button className="rpg-secondary-btn" onClick={() => setReward(null)}>
                  {t('lb.keep')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Compact Buy Keys Strip */}
        <div className="loot-key-shop-strip">
          <div className="loot-key-shop-head">
            <span>{t('shop.buyKeys')}</span>
            <span className="rpg-muted">{t('lb.packsSave')}</span>
          </div>
          <div className="loot-key-pack-grid">
            {LOOTBOX_KEY_PACKS.map((pack) => {
              const canAfford = profile.coins >= pack.priceFc;
              return (
                <button
                  key={pack.id}
                  type="button"
                  className="loot-key-pack-btn"
                  disabled={!canAfford}
                  onClick={() => {
                    setError(null);
                    const res = onBuyKeys(pack.id);
                    if (!res.ok) {
                      playErrorSfx();
                      setError(res.error ?? 'Could not buy keys.');
                      setBuyNotice(null);
                    } else {
                      playPurchaseSfx();
                      setBuyNotice(
                        t('lb.boughtKeys', {
                          label: `${pack.qty} ${pack.qty === 1 ? t('lb.keySingle') : t('lb.keysPlural')}`,
                          qty: pack.qty,
                        })
                      );
                      window.setTimeout(() => setBuyNotice(null), 2400);
                    }
                  }}
                >
                  {pack.badge && (
                    <span className="key-pack-badge">
                      {/best/i.test(pack.badge)
                        ? t('lb.bestValue')
                        : /pop/i.test(pack.badge)
                        ? t('lb.popular')
                        : pack.badge}
                    </span>
                  )}
                  <span className="key-pack-qty">
                    <KeyRound size={12} strokeWidth={1.9} /> {pack.qty}{' '}
                    {pack.qty === 1 ? t('lb.keySingle') : t('lb.keysPlural')}
                  </span>
                  <span className="key-pack-price">{pack.priceFc.toLocaleString()} FC</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
