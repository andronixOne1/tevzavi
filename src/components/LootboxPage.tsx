import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, KeyRound, Package, Sparkles } from 'lucide-react';
import {
  LOOTBOX_TIERS,
  RARITY_META,
  RARITY_ORDER,
  formatLureStatLabel,
  formatStatLabel,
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

interface LootboxPageProps {
  profile: PlayerProfile;
  onOpenBox: (tierId: LootboxTierId) => { reward?: LootboxReward; error?: string };
  onBuyKeys: (packId: string) => { ok: boolean; error?: string; addedKeys?: number };
  onEquipReward: (reward: LootboxReward, equipBonusLure?: boolean) => void;
  onBack: () => void;
}

const ROULETTE_COLORS = ['#94a3b8', '#4ade80', '#38bdf8', '#f59e0b'];

export function LootboxPage({
  profile,
  onOpenBox,
  onBuyKeys,
  onEquipReward,
  onBack,
}: LootboxPageProps) {
  const { lang, t } = useI18n();
  const [openingTier, setOpeningTier] = useState<LootboxTierId | null>(null);
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [reward, setReward] = useState<LootboxReward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buyNotice, setBuyNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const keys = profile.lootboxKeys ?? 0;

  const triggerOpen = (tierId: LootboxTierId) => {
    if (openingTier) return;
    setError(null);
    setReward(null);
    const res = onOpenBox(tierId);
    if (!res.reward) {
      setError(res.error ?? 'Could not open crate.');
      return;
    }

    setOpeningTier(tierId);
    let ticks = 0;
    const totalTicks = 14;
    const step = () => {
      ticks += 1;
      setRouletteIdx(ticks % ROULETTE_COLORS.length);
      if (ticks < totalTicks) {
        const delay = 55 + ticks * 16;
        timerRef.current = window.setTimeout(step, delay);
      } else {
        setOpeningTier(null);
        setReward(res.reward!);
      }
    };
    step();
  };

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
        <div className="rpg-info-banner">{t('lb.infoBanner')}</div>

        {error && <div className="rpg-feedback err">{error}</div>}
        {buyNotice && <div className="rpg-feedback ok">{buyNotice}</div>}

        {/* Buy Keys Strip */}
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
                      setError(res.error ?? 'Could not buy keys.');
                      setBuyNotice(null);
                    } else {
                      setBuyNotice(`Bought ${pack.label}! (+${pack.qty} 🔑)`);
                      window.setTimeout(() => setBuyNotice(null), 2400);
                    }
                  }}
                >
                  {pack.badge && <span className="key-pack-badge">{pack.badge}</span>}
                  <span className="key-pack-qty">
                    <KeyRound size={12} strokeWidth={1.9} /> {pack.label}
                  </span>
                  <span className="key-pack-price">{pack.priceFc.toLocaleString()} FC</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Reveal / Roulette */}
        {(openingTier || reward) && (
          <div
            className={`loot-reveal-stage ${reward ? `revealed rarity-${reward.rarity}` : 'spinning'}`}
            style={{
              borderColor: reward
                ? RARITY_META[reward.rarity].color
                : ROULETTE_COLORS[rouletteIdx],
              boxShadow: reward ? RARITY_META[reward.rarity].glow : 'none',
            }}
          >
            {openingTier ? (
              <div className="loot-spinning-box">
                <div
                  className="loot-spinner-orb"
                  style={{
                    borderColor: ROULETTE_COLORS[rouletteIdx],
                    boxShadow: `0 0 28px ${ROULETTE_COLORS[rouletteIdx]}66`,
                  }}
                >
                  <Package size={28} strokeWidth={1.6} />
                </div>
                <div className="loot-spin-label">{t('lb.unlocking')}</div>
              </div>
            ) : (
              reward && (
                <div className="loot-reward-card">
                  <div className="loot-reward-top">
                    <span
                      className="rarity-pill"
                      style={{
                        color: RARITY_META[reward.rarity].color,
                        borderColor: RARITY_META[reward.rarity].borderColor,
                        background: RARITY_META[reward.rarity].bgTint,
                      }}
                    >
                      {translateRarity(reward.rarity, lang)}{' '}
                      {reward.kind === 'rod'
                        ? t('lb.kindRod')
                        : reward.kind === 'reel'
                        ? t('lb.kindReel')
                        : t('lb.kindLure')}
                    </span>
                    {reward.qty > 1 && <span className="loot-qty-badge">×{reward.qty} {t('catch.pack')}</span>}
                  </div>
                  <h3>{reward.name}</h3>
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
                            {formatStatLabel(st)}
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
                            {formatLureStatLabel(ls)}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {reward.rarity === 'basic' && (
                    <div className="rpg-muted">{t('lb.standardNote')}</div>
                  )}

                  {reward.bonusLure && (
                    <div
                      className="loot-bonus-lure-box"
                      style={{ borderColor: RARITY_META[reward.bonusLure.rarity].borderColor }}
                    >
                      <div className="loot-bonus-lure-head">
                        <span className="loot-bonus-label">
                          <Sparkles size={10} strokeWidth={2} /> {t('lb.complimentaryLure')}
                        </span>
                        <span
                          className="rarity-pill"
                          style={{
                            color: RARITY_META[reward.bonusLure.rarity].color,
                            borderColor: RARITY_META[reward.bonusLure.rarity].borderColor,
                            background: RARITY_META[reward.bonusLure.rarity].bgTint,
                          }}
                        >
                          {translateRarity(reward.bonusLure.rarity, lang)}
                        </span>
                        {reward.bonusLure.qty > 1 && (
                          <span className="loot-qty-badge">×{reward.bonusLure.qty} {t('catch.pack')}</span>
                        )}
                      </div>
                      <div className="loot-bonus-name">{reward.bonusLure.name}</div>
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
                                {formatLureStatLabel(ls)}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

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
                    <button
                      className="rpg-secondary-btn"
                      onClick={() => setReward(null)}
                    >
                      {t('lb.keep')}
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* 4 Tier Cards */}
        <div className="loot-tier-grid">
          {LOOTBOX_TIERS.map((tier) => {
            const affordable = keys >= tier.keyCost && !openingTier;
            return (
              <div
                key={tier.id}
                className={`loot-tier-card tier-${tier.id}`}
                style={{ borderColor: `${tier.accent}66` }}
              >
                <div className="loot-tier-head">
                  <div>
                    <h3 style={{ color: tier.accent }}>
                      {tier.id === 'basic'
                        ? t('lb.tierBasicName')
                        : tier.id === 'uncommon'
                        ? t('lb.tierUncommonName')
                        : tier.id === 'rare'
                        ? t('lb.tierRareName')
                        : t('lb.tierUniqueName')}
                    </h3>
                    <p>
                      {tier.id === 'basic'
                        ? t('lb.tierBasicSub')
                        : tier.id === 'uncommon'
                        ? t('lb.tierUncommonSub')
                        : tier.id === 'rare'
                        ? t('lb.tierRareSub')
                        : t('lb.tierUniqueSub')}
                    </p>
                  </div>
                  <div className="loot-key-cost">
                    <KeyRound size={12} strokeWidth={1.9} /> {tier.keyCost}
                  </div>
                </div>

                <div className="loot-rates-row">
                  {RARITY_ORDER.filter((r) => tier.rates[r] > 0).map((r) => (
                    <span
                      key={r}
                      className="loot-rate-chip"
                      style={{ color: RARITY_META[r].color, borderColor: RARITY_META[r].borderColor }}
                    >
                      {translateRarity(r, lang)} {(tier.rates[r] * 100).toFixed(tier.rates[r] < 0.01 ? 1 : 0)}%
                    </span>
                  ))}
                </div>

                <button
                  className="loot-open-btn"
                  disabled={!affordable}
                  style={affordable ? { background: tier.accent, color: '#090d16' } : undefined}
                  onClick={() => triggerOpen(tier.id)}
                >
                  {openingTier === tier.id
                    ? t('lb.opening')
                    : keys < tier.keyCost
                    ? t('lb.needKeys', { n: tier.keyCost })
                    : t('lb.openCost', { n: tier.keyCost })}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
