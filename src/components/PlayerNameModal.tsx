import React, { useState } from 'react';
import { Coins, Fish, User } from 'lucide-react';
import { STARTING_FISHCOINS } from '../engine/economy';

interface PlayerNameModalProps {
  initialName?: string;
  isFirstTime: boolean;
  onConfirm: (name: string) => void;
  onClose?: () => void;
}

export const PlayerNameModal: React.FC<PlayerNameModalProps> = ({
  initialName = '',
  isFirstTime,
  onConfirm,
  onClose,
}) => {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 24;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onConfirm(trimmed);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card name-modal-card">
        <div className="name-modal-hero">
          <div className="eclipse-emblem sm">
            <div className="eclipse-ring" />
            <div className="eclipse-core">
              <Fish size={24} strokeWidth={1.6} className="text-gold" />
            </div>
          </div>
          <h2 className="display-brand sm">
            {isFirstTime ? 'TEVZAVI' : 'ANGLER PROFILE'}
          </h2>
          <p className="brand-motto">
            {isFirstTime ? 'LISI LAKE · TBILISI, GEORGIA' : 'UPDATE YOUR DISPLAY NAME'}
          </p>
        </div>

        {isFirstTime && (
          <div className="starter-budget-banner">
            <Coins size={16} strokeWidth={1.6} className="text-gold" />
            <div>
              <strong>Starting Balance · {STARTING_FISHCOINS.toLocaleString()} FC</strong>
              <span>
                Equip your rod, reel, PE line &amp; lures from Meteori.ge, Ebisu.ge &amp; Digitaka.
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="name-modal-form">
          <label className="field-label">
            <User size={12} strokeWidth={1.6} /> ANGLER NAME
          </label>
          <input
            type="text"
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. LisiSpinner"
            maxLength={24}
            autoFocus
          />
          <div className="name-modal-actions">
            <button type="submit" className="btn-gold-pill full" disabled={!valid}>
              {isFirstTime ? 'ENTER LISI LAKE & SHOP' : 'SAVE NAME'}
            </button>
            {!isFirstTime && onClose && (
              <button type="button" className="btn-ghost full" onClick={onClose}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
