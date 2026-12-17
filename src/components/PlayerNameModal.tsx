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
          <div className="name-modal-icon">
            <Fish size={28} />
          </div>
          <h2>{isFirstTime ? 'Welcome to Tevzavi' : 'Change Angler Name'}</h2>
          <p className="muted-sm">
            Lisi Lake Spinning Simulator · Tbilisi, Georgia
          </p>
        </div>

        {isFirstTime && (
          <div className="starter-budget-banner">
            <Coins size={18} />
            <div>
              <strong>Starting Budget: {STARTING_FISHCOINS.toLocaleString()} FC</strong>
              <span>
                Visit the Tackle Shop to buy your first rod, reel, PE line &amp; lures from
                Meteori.ge, Ebisu.ge &amp; Digitaka!
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="name-modal-form">
          <label className="field-label">
            <User size={13} /> Your Angler Name (for Leaderboard)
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
            <button type="submit" className="btn-primary full" disabled={!valid}>
              {isFirstTime ? 'Enter Lisi Lake & Open Shop' : 'Save Name'}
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
