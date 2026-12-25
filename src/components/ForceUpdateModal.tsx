import React, { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { runAutoUpdate, type UpdateRequirement } from '../engine/appVersion';
import {
  awaitPendingProfileSync,
  flushPendingLeaderboardQueue,
} from '../services/firebaseDb';
import { useI18n } from '../i18n/I18nContext';

interface ForceUpdateModalProps {
  requirement: UpdateRequirement;
}

export const ForceUpdateModal: React.FC<ForceUpdateModalProps> = ({ requirement }) => {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isApk = requirement.kind === 'android_apk';

  const handleUpdate = async () => {
    setBusy(true);
    setStatusMessage(null);

    await Promise.allSettled([
      awaitPendingProfileSync(3500),
      flushPendingLeaderboardQueue(),
    ]);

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
                <Download size={24} strokeWidth={1.8} className="text-cyan" />
              ) : (
                <RefreshCw size={22} strokeWidth={1.8} className="text-cyan" />
              )}
            </div>
          </div>
          <h2 className="display-brand sm">{t('update.title')}</h2>
          <p className="brand-motto">
            {isApk
              ? `Android App v${requirement.latestVersion}`
              : requirement.currentVersion &&
                requirement.currentVersion !== requirement.latestVersion
              ? `v${requirement.currentVersion} → v${requirement.latestVersion}`
              : `v${requirement.latestVersion}`}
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
          {t('update.desc')}
        </p>

        {isApk && (
          <div className="modal-notice-warn">
            <strong>Updating from an old version?</strong> If Android shows &ldquo;App not installed&rdquo;, uninstall the old Tevzavi app first, install this APK, then enter your old username to restore your full account automatically.
          </div>
        )}

        {statusMessage && (
          <div className="modal-notice-ok">{statusMessage}</div>
        )}

        <div className="name-modal-actions">
          <button
            type="button"
            className="btn-gold-pill full"
            disabled={busy}
            onClick={handleUpdate}
          >
            {isApk ? <Download size={16} /> : <RefreshCw size={16} className={busy ? 'spin' : ''} />}
            {busy ? t('update.updating') : t('update.btn')}
          </button>
        </div>
      </div>
    </div>
  );
};
