import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  toggleBraidSort,
  toggleLureSort,
  toggleReelSort,
  toggleRigSort,
  toggleRodSort,
  type BraidSortBy,
  type BraidSortState,
  type LureSortBy,
  type LureSortState,
  type ReelSortBy,
  type ReelSortState,
  type RigSortBy,
  type RigSortState,
  type RodSortBy,
  type RodSortState,
} from '../data/lureSort';
import { useI18n } from '../i18n/I18nContext';

interface LureSortBarProps {
  value: LureSortState;
  onChange: (next: LureSortState) => void;
  compact?: boolean;
  showRarity?: boolean;
}

export const LureSortBar: React.FC<LureSortBarProps> = ({
  value,
  onChange,
  compact = false,
  showRarity = true,
}) => {
  const { t } = useI18n();
  const options: LureSortBy[] = showRarity
    ? ['name', 'size', 'weight', 'rarity']
    : ['name', 'size', 'weight'];

  const labelFor = (by: LureSortBy) =>
    by === 'rarity'
      ? t('sort.rarity')
      : by === 'name'
      ? t('lureSort.name')
      : by === 'size'
      ? t('lureSort.size')
      : t('lureSort.weight');

  return (
    <div
      className={`lure-sort-bar ${compact ? 'compact' : ''}`}
      role="group"
      aria-label={t('lureSort.label')}
    >
      <span className="lure-sort-label">{t('lureSort.label')}</span>
      <div className="lure-sort-pills">
        {options.map((opt) => {
          const active = value.by === opt;
          return (
            <button
              key={opt}
              type="button"
              className={`lure-sort-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(toggleLureSort(value, opt))}
            >
              <span>{labelFor(opt)}</span>
              {active && (
                <span className="lure-sort-arrow" aria-hidden="true">
                  {value.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface BraidSortBarProps {
  value: BraidSortState;
  onChange: (next: BraidSortState) => void;
  compact?: boolean;
  showRarity?: boolean;
}

export const BraidSortBar: React.FC<BraidSortBarProps> = ({
  value,
  onChange,
  compact = false,
  showRarity = true,
}) => {
  const { t } = useI18n();
  const options: BraidSortBy[] = showRarity
    ? ['pe', 'rarity', 'name', 'price']
    : ['pe', 'name', 'price'];

  const labelFor = (by: BraidSortBy) =>
    by === 'rarity'
      ? t('sort.rarity')
      : by === 'pe'
      ? t('braidSort.pe')
      : by === 'name'
      ? t('lureSort.name')
      : t('braidSort.price');

  return (
    <div
      className={`lure-sort-bar ${compact ? 'compact' : ''}`}
      role="group"
      aria-label={t('lureSort.label')}
    >
      <span className="lure-sort-label">{t('lureSort.label')}</span>
      <div className="lure-sort-pills">
        {options.map((opt) => {
          const active = value.by === opt;
          return (
            <button
              key={opt}
              type="button"
              className={`lure-sort-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(toggleBraidSort(value, opt))}
            >
              <span>{labelFor(opt)}</span>
              {active && (
                <span className="lure-sort-arrow" aria-hidden="true">
                  {value.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface ReelSortBarProps {
  value: ReelSortState;
  onChange: (next: ReelSortState) => void;
  compact?: boolean;
  showRarity?: boolean;
}

export const ReelSortBar: React.FC<ReelSortBarProps> = ({
  value,
  onChange,
  compact = false,
  showRarity = true,
}) => {
  const { t } = useI18n();
  const options: ReelSortBy[] = showRarity
    ? ['size', 'rarity', 'name', 'price']
    : ['size', 'name', 'price'];

  const labelFor = (by: ReelSortBy) =>
    by === 'rarity'
      ? t('sort.rarity')
      : by === 'size'
      ? t('lureSort.size')
      : by === 'name'
      ? t('lureSort.name')
      : t('braidSort.price');

  return (
    <div
      className={`lure-sort-bar ${compact ? 'compact' : ''}`}
      role="group"
      aria-label={t('lureSort.label')}
    >
      <span className="lure-sort-label">{t('lureSort.label')}</span>
      <div className="lure-sort-pills">
        {options.map((opt) => {
          const active = value.by === opt;
          return (
            <button
              key={opt}
              type="button"
              className={`lure-sort-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(toggleReelSort(value, opt))}
            >
              <span>{labelFor(opt)}</span>
              {active && (
                <span className="lure-sort-arrow" aria-hidden="true">
                  {value.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface RodSortBarProps {
  value: RodSortState;
  onChange: (next: RodSortState) => void;
  compact?: boolean;
  showRarity?: boolean;
}

export const RodSortBar: React.FC<RodSortBarProps> = ({
  value,
  onChange,
  compact = false,
  showRarity = true,
}) => {
  const { t } = useI18n();
  const options: RodSortBy[] = showRarity
    ? ['rarity', 'test', 'name', 'price']
    : ['test', 'name', 'price'];

  const labelFor = (by: RodSortBy) =>
    by === 'rarity'
      ? t('sort.rarity')
      : by === 'test'
      ? t('sort.test')
      : by === 'name'
      ? t('lureSort.name')
      : t('braidSort.price');

  return (
    <div
      className={`lure-sort-bar ${compact ? 'compact' : ''}`}
      role="group"
      aria-label={t('lureSort.label')}
    >
      <span className="lure-sort-label">{t('lureSort.label')}</span>
      <div className="lure-sort-pills">
        {options.map((opt) => {
          const active = value.by === opt;
          return (
            <button
              key={opt}
              type="button"
              className={`lure-sort-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(toggleRodSort(value, opt))}
            >
              <span>{labelFor(opt)}</span>
              {active && (
                <span className="lure-sort-arrow" aria-hidden="true">
                  {value.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface RigSortBarProps {
  value: RigSortState;
  onChange: (next: RigSortState) => void;
  compact?: boolean;
}

export const RigSortBar: React.FC<RigSortBarProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { t } = useI18n();
  const options: RigSortBy[] = ['weight', 'rarity', 'name'];
  const labelFor = (by: RigSortBy) =>
    by === 'weight'
      ? t('lureSort.weight')
      : by === 'rarity'
      ? t('sort.rarity')
      : t('lureSort.name');

  return (
    <div
      className={`lure-sort-bar ${compact ? 'compact' : ''}`}
      role="group"
      aria-label={t('lureSort.label')}
    >
      <span className="lure-sort-label">{t('lureSort.label')}</span>
      <div className="lure-sort-pills">
        {options.map((opt) => {
          const active = value.by === opt;
          return (
            <button
              key={opt}
              type="button"
              className={`lure-sort-pill ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(toggleRigSort(value, opt))}
            >
              <span>{labelFor(opt)}</span>
              {active && (
                <span className="lure-sort-arrow" aria-hidden="true">
                  {value.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
