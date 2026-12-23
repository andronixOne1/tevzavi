import React, { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { runAutoUpdate, type UpdateRequirement } from '../engine/appVersion';

interface ForceUpdateModalProps {
  requirement: UpdateRequirement;
}

export const ForceUpdateModal: React.FC<ForceUpdateModalProps> = ({ requirement }) => {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isApk = requirement.kind === 'android_apk';

  const handleUpdate = async () => {
    setBusy(true);
    setStatusMessage(null);

    const res = await runAutoUpdate(requirement);
    if (res.status === 'opened_browser') {
      setStatusMessage(
        'APK download opened in your browser. Open the downloaded file to install it.'
      );
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 200 }}>
      <div className="modal-card name-modal-card" style={{ textAlign: 'center' }}>
        <div className="name-modal-hero">
          <div className="eclipse-emblem sm">
            <div className="eclipse-ring" />
            <div className="eclipse-core">
              {isApk ? (
                <Download size={24} strokeWidth={1.7} className="text-gold" />
              ) : (
                <RefreshCw size={22} strokeWidth={1.7} className="text-gold" />
              )}
            </div>
          </div>
          <h2 className="display-brand sm">NEW VERSION AVAILABLE</h2>
          <p className="brand-motto">
            {isApk
              ? `ANDROID APP v${requirement.latestVersion} REQUIRED`
              : `LIVE UPDATE v${requirement.latestVersion} READY`}
          </p>
        </div>

        <p
          style={{
            fontSize: '0.84rem',
            color: 'var(--text-muted, #cbd5e1)',
            lineHeight: 1.5,
            margin: '10px 0 12px',
          }}
        >
          {isApk
            ? 'A required update is available with improved Android vibration & account sync. Please update to continue playing.'
            : 'A newer version of Tevzavi has been released. Tap below to update and continue fishing.'}
        </p>

        {isApk && (
          <div
            style={{
              fontSize: '0.76rem',
              lineHeight: 1.45,
              color: '#fde68a',
              background: 'rgba(212, 168, 83, 0.12)',
              border: '1px solid rgba(212, 168, 83, 0.35)',
              borderRadius: 10,
              padding: '9px 11px',
              marginBottom: 12,
              textAlign: 'left',
            }}
          >
            <strong>Updating from an old version?</strong> If Android shows &ldquo;App not installed&rdquo;, uninstall the old Tevzavi app first, install this APK, then enter your old username to restore your full account automatically.
          </div>
        )}

        {statusMessage && (
          <div
            style={{
              fontSize: '0.76rem',
              lineHeight: 1.45,
              color: '#bbf7d0',
              background: 'rgba(34, 197, 94, 0.14)',
              border: '1px solid rgba(34, 197, 94, 0.38)',
              borderRadius: 10,
              padding: '9px 11px',
              marginBottom: 12,
              textAlign: 'left',
            }}
          >
            {statusMessage}
          </div>
        )}

        <div className="name-modal-actions">
          <button
            type="button"
            className="btn-gold-pill full"
            disabled={busy}
            onClick={handleUpdate}
          >
            {isApk ? <Download size={16} /> : <RefreshCw size={16} className={busy ? 'spin' : ''} />}
            {busy ? 'UPDATING...' : 'UPDATE NOW'}
          </button>
        </div>
      </div>
    </div>
  );
};
