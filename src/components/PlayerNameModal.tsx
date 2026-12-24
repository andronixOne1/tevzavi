import React, { useRef, useState } from 'react';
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 32;

  const submitCurrentValue = () => {
    const liveVal = (inputRef.current?.value ?? name).trim();
    setName(liveVal);
    if (liveVal.length < 2 || liveVal.length > 32 || busy) return;
    onConfirm(liveVal);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const wasComposing = isComposingRef.current;
    // Blur flushes any uncommitted Android IME / Georgian composing characters into input.value
    inputRef.current?.blur();
    if (wasComposing) {
      window.setTimeout(() => {
        isComposingRef.current = false;
        submitCurrentValue();
      }, 20);
    } else {
      submitCurrentValue();
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card name-modal-card">
        <div className="name-modal-hero">
          <div className="eclipse-emblem sm">
            <div className="eclipse-ring" />
            <div className="eclipse-core">
              <Fish size={24} strokeWidth={1.8} className="text-cyan" />
            </div>
          </div>
          <h2 className="display-brand sm">
            {isFirstTime ? 'Tevzavi' : 'Angler Profile'}
          </h2>
          <p className="brand-motto">
            {isFirstTime ? 'Lisi Lake · Tbilisi, Georgia' : 'Update your display name'}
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
          <div className="modal-notice-info">
            Checking for an account linked to this phone...
          </div>
        )}

        <form onSubmit={handleSubmit} className="name-modal-form">
          <label className="field-label">
            <User size={12} strokeWidth={1.6} /> ANGLER NAME
          </label>
          <input
            ref={inputRef}
            type="text"
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              setName(e.currentTarget.value);
            }}
            placeholder="e.g. LisiSpinner"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={32}
            disabled={busy}
            autoFocus
          />
          {errorMessage && (
            <div className="modal-notice-err">{errorMessage}</div>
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
