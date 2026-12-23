import React, { useState } from 'react';
import { Download, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { runAutoUpdate, type UpdateRequirement } from '../engine/appVersion';
import type { ApkDownloadProgress } from '../engine/haptics';

interface ForceUpdateModalProps {
  requirement: UpdateRequirement;
}

export const ForceUpdateModal: React.FC<ForceUpdateModalProps> = ({ requirement }) => {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ApkDownloadProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isApk = requirement.kind === 'android_apk';

  const handleUpdate = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setProgress(null);

    const res = await runAutoUpdate(requirement, (p) => {
      setProgress(p);
    });

    if (res.status === 'needs_permission') {
      setStatusMessage(
        'Allow "Install unknown apps" for Tevzavi in the screen that opened, then come back and tap UPDATE NOW again.'
      );
      setBusy(false);
    } else if (res.status === 'installer_launched') {
      setStatusMessage('Installer opened — tap Install / Update to finish updating Tevzavi.');
      setBusy(false);
    } else if (res.status === 'opened_browser') {
      setStatusMessage(
        'APK download started in your browser. Open the downloaded file to install the update. Your account can be restored automatically by entering your old username!'
      );
      setBusy(false);
    } else if (res.status === 'error') {
      setErrorMessage(res.error ?? 'Update failed. Try downloading the APK in your browser.');
      setBusy(false);
    }
  };

  const pct = progress && progress.percent >= 0 ? progress.percent : null;
  const mbDone = progress ? (progress.downloadedBytes / (1024 * 1024)).toFixed(1) : null;
  const mbTotal =
    progress && progress.totalBytes > 0
      ? (progress.totalBytes / (1024 * 1024)).toFixed(1)
      : null;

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
            margin: '10px 0 14px',
          }}
        >
          {isApk
            ? 'A required update is available with improved Android vibration & account sync. Please update to continue playing.'
            : 'A newer version of Tevzavi has been released. Tap below to update and continue fishing.'}
        </p>

        {busy && isApk && requirement.canNativeAutoInstall && (
          <div style={{ marginBottom: 12 }}>
            <div
              style={{
                width: '100%',
                height: 8,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.08)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct !== null ? pct : 25}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #d4a853, #f5d061)',
                  transition: 'width 0.16s ease',
                }}
              />
            </div>
            <div style={{ fontSize: '0.72rem', color: '#cbd5e1', marginTop: 6 }}>
              {pct !== null
                ? `Downloading update... ${pct}% (${mbDone} / ${mbTotal} MB)`
                : 'Starting download...'}
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            style={{
              fontSize: '0.78rem',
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
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              fontSize: '0.76rem',
              lineHeight: 1.4,
              color: '#fecaca',
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: 10,
              padding: '9px 11px',
              marginBottom: 12,
              textAlign: 'left',
            }}
          >
            <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{errorMessage}</span>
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

          {isApk && errorMessage && (
            <a
              href={requirement.apkUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost full"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={14} /> Download APK in Browser
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
