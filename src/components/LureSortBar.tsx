import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  toggleLureSort,
  type LureSortBy,
  type LureSortState,
} from '../data/lureSort';
import { useI18n } from '../i18n/I18nContext';

interface LureSortBarProps {
  value: LureSortState;
  onChange: (next: LureSortState) => void;
  compact?: boolean;
}

const SORT_OPTIONS: LureSortBy[] = ['name', 'size', 'weight'];

export const LureSortBar: React.FC<LureSortBarProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { t } = useI18n();

  const labelFor = (by: LureSortBy) =>
    by === 'name'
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
        {SORT_OPTIONS.map((opt) => {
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
