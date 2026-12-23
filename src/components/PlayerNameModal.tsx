import React, { useState } from 'react';
import { Coins, Fish, User } from 'lucide-react';
import { STARTING_FISHCOINS } from '../engine/economy';

interface PlayerNameModalProps {
  initialName?: string;
  isFirstTime: boolean;
  busy?: boolean;
  checkingDevice?: boolean;
  errorMessage?: string | null;
  onConfirm: (name: string) => void;
  onClose?: () => void;
}

export const PlayerNameModal: React.FC<PlayerNameModalProps> = ({
  initialName = '',
  isFirstTime,
  busy = false,
  checkingDevice = false,
  errorMessage = null,
  onConfirm,
  onClose,
}) => {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 24;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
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
                New angler? Pick a name. Returning? Enter your old username to restore your account on this phone.
              </span>
            </div>
          </div>
        )}

        {checkingDevice && (
          <div
            style={{
              fontSize: '0.76rem',
              color: '#cbd5e1',
              textAlign: 'center',
              marginBottom: 8,
            }}
          >
            Checking for an account linked to this phone...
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
            disabled={busy}
            autoFocus
          />
          {errorMessage && (
            <div
              style={{
                fontSize: '0.76rem',
                color: '#fecaca',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: 8,
                padding: '7px 10px',
              }}
            >
              {errorMessage}
            </div>
          )}
          <div className="name-modal-actions">
            <button type="submit" className="btn-gold-pill full" disabled={!valid || busy}>
              {busy
                ? 'CHECKING ACCOUNT...'
                : isFirstTime
                ? 'ENTER / RESTORE ACCOUNT'
                : 'SAVE NAME'}
            </button>
            {!isFirstTime && onClose && (
              <button type="button" className="btn-ghost full" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
