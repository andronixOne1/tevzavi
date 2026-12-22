import React, { useEffect, useMemo, useState } from 'react';
import {
  probeHapticsCapabilities,
  runRawDiagnosticTest,
  type HapticsCapabilityProbe,
  type HapticsDiagnosticTestId,
} from '../engine/haptics';
import {
  loadLocalProfile,
  submitHapticsDiagnostic,
  type HapticsDiagnosticReport,
  type HapticsDiagnosticTestRecord,
} from '../services/firebaseDb';

interface TestSpec {
  id: HapticsDiagnosticTestId;
  title: string;
  desc: string;
  nativeOnly: boolean;
}

const TEST_SPECS: TestSpec[] = [
  {
    id: 'web_vibrate_long',
    title: '1. Browser Vibrate (250 ms)',
    desc: 'Standard Web Vibration API solid pulse.',
    nativeOnly: false,
  },
  {
    id: 'web_vibrate_pattern',
    title: '2. Browser Pattern',
    desc: '3-pulse pattern [80, 50, 80, 50, 120 ms].',
    nativeOnly: false,
  },
  {
    id: 'cap_vibrate_250',
    title: '3. Native Capacitor Vibrate (250 ms)',
    desc: '@capacitor/haptics fallback motor buzz.',
    nativeOnly: true,
  },
  {
    id: 'cap_impact_heavy',
    title: '4. Native Capacitor Impact (Heavy)',
    desc: 'OS haptic feedback channel (ImpactStyle.Heavy).',
    nativeOnly: true,
  },
  {
    id: 'core_continuous_max',
    title: '5. Tevzavi Max Continuous (250 ms, amp 255)',
    desc: 'Full power 250 ms — checks OS suppression vs motor spin-up.',
    nativeOnly: true,
  },
  {
    id: 'core_transient_strong',
    title: '6. Tevzavi Strong Tap (28 ms, amp 255)',
    desc: 'Full power short tap (sharpness 0.0).',
    nativeOnly: true,
  },
  {
    id: 'core_transient_nibble',
    title: '7. Tevzavi Soft Nibble (14 ms, amp 64)',
    desc: 'Simulates an actual perch nibble on light tackle.',
    nativeOnly: true,
  },
  {
    id: 'core_pattern_bite',
    title: '8. Tevzavi Bite Waveform (3-pulse)',
    desc: 'Tests VibrationEffect.createWaveform / amplitude control.',
    nativeOnly: true,
  },
];

function detectInAppBrowser(ua: string): string | undefined {
  if (/Telegram/i.test(ua)) return 'Telegram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook/Messenger';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  if (/TikTok|BytedanceWebview/i.test(ua)) return 'TikTok';
  if (/; wv\)/i.test(ua)) return 'Android WebView';
  return undefined;
}

export const HapticsDiagnosticPage: React.FC = () => {
  const localProfile = useMemo(() => loadLocalProfile(), []);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
  const inAppBrowser = useMemo(() => detectInAppBrowser(ua), [ua]);
  const prefersReducedMotion = useMemo(() => {
    try {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    } catch {
      return false;
    }
  }, []);

  const [caps, setCaps] = useState<HapticsCapabilityProbe | null>(null);
  const [battery, setBattery] = useState<Record<string, unknown> | undefined>(undefined);
  const [label, setLabel] = useState(localProfile?.name ?? '');
  const [silentOrDnd, setSilentOrDnd] = useState<'no' | 'yes' | 'unsure'>('unsure');
  const [batterySaver, setBatterySaver] = useState<'no' | 'yes' | 'unsure'>('unsure');
  const [keyboardVibrates, setKeyboardVibrates] = useState<'yes' | 'no' | 'unsure'>('unsure');
  const [tests, setTests] = useState<Record<string, HapticsDiagnosticTestRecord>>({});
  const [runningId, setRunningId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    probeHapticsCapabilities().then(setCaps);
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        chargingTime: number;
        dischargingTime: number;
      }>;
    };
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((b) => {
          setBattery({
            levelPct: Math.round(b.level * 100),
            charging: b.charging,
          });
        })
        .catch(() => {});
    }
  }, []);

  const isNative = caps?.isNative ?? false;

  const summaryHints = useMemo(() => {
    const hints: string[] = [];
    if (caps && !caps.isNative && inAppBrowser && inAppBrowser !== 'Android WebView') {
      hints.push(`Opened inside ${inAppBrowser} in-app browser — these often block vibration.`);
    }
    if (caps && !caps.hasNavigatorVibrate && !caps.isNative) {
      hints.push('Browser does not support navigator.vibrate (e.g. iOS Safari or blocked WebView).');
    }
    if (caps && caps.isNative && caps.coreSupported === false) {
      hints.push('Native CoreHaptics reported hasVibrator() = false or plugin unavailable.');
    }
    if (batterySaver === 'yes') {
      hints.push('Battery Saver is ON — Android suppresses app vibrations while Battery Saver is active.');
    }
    if (silentOrDnd === 'yes') {
      hints.push('Silent / Do Not Disturb is ON — many Android phones block game vibrations.');
    }
    if (keyboardVibrates === 'no') {
      hints.push('System keyboard/notification vibration is OFF — enable Vibration & Haptics in Android Settings.');
    }
    const tWeb = tests['web_vibrate_long'];
    if (tWeb?.ran && !tWeb.ok && caps && !caps.isNative) {
      hints.push(`Web Vibration API returned false (${tWeb.result}).`);
    }
    const tMax = tests['core_continuous_max'];
    const tNib = tests['core_transient_nibble'];
    if (
      tMax?.ran &&
      (tMax.feedback === 'felt' || tMax.feedback === 'weak') &&
      tNib?.ran &&
      tNib.feedback === 'nothing'
    ) {
      hints.push('Motor works on 250ms max power but misses 14ms/amp-64 nibble — needs longer duration & higher amplitude floor.');
    }
    if (tMax?.ran && tMax.ok && tMax.feedback === 'nothing' && keyboardVibrates === 'yes') {
      hints.push('App plugin succeeded but phone did not vibrate even at max power — likely missing VibrationAttributes (USAGE_MEDIA) on Android 13+.');
    }
    return hints;
  }, [caps, inAppBrowser, batterySaver, silentOrDnd, keyboardVibrates, tests]);

  const handleRunTest = async (id: HapticsDiagnosticTestId) => {
    setRunningId(id);
    const res = await runRawDiagnosticTest(id);
    setTests((prev) => ({
      ...prev,
      [id]: {
        ran: true,
        ok: res.ok,
        result: res.result,
        error: res.error,
        durationMs: res.durationMs,
        feedback: prev[id]?.feedback,
        ranAt: Date.now(),
      },
    }));
    setRunningId(null);
  };

  const handleFeedback = (id: HapticsDiagnosticTestId, feedback: 'felt' | 'weak' | 'nothing') => {
    setTests((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      return {
        ...prev,
        [id]: { ...existing, feedback },
      };
    });
  };

  const buildReport = (): HapticsDiagnosticReport => ({
    createdAt: Date.now(),
    userAgent: ua.slice(0, 1000),
    ...(label.trim() ? { label: label.trim().slice(0, 80) } : {}),
    ...(localProfile?.playerId ? { playerId: localProfile.playerId } : {}),
    ...(localProfile?.name ? { playerName: localProfile.name } : {}),
    ...(localProfile?.lastLoadout?.rodId ? { equippedRodId: localProfile.lastLoadout.rodId } : {}),
    platform: caps?.platform ?? 'unknown',
    isNative: Boolean(caps?.isNative),
    ...(inAppBrowser ? { inAppBrowser } : {}),
    capabilities: caps ? (caps as unknown as Record<string, unknown>) : {},
    ...(battery ? { battery } : {}),
    prefersReducedMotion,
    userAnswers: { silentOrDnd, batterySaver, keyboardVibrates },
    tests,
    summaryHints,
  });

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const id = await submitHapticsDiagnostic(buildReport());
      setSubmittedId(id);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    const json = JSON.stringify(buildReport(), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy report JSON:', json);
    }
  };

  const cardStyle: React.CSSProperties = {
    background: 'rgba(18, 22, 28, 0.94)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 14,
    padding: '14px 16px',
    marginBottom: 12,
  };

  const pillBtn = (active: boolean, activeColor = '#d4af37'): React.CSSProperties => ({
    padding: '8px 12px',
    borderRadius: 999,
    border: `1px solid ${active ? activeColor : 'rgba(255,255,255,0.16)'}`,
    background: active ? `${activeColor}28` : 'rgba(255,255,255,0.05)',
    color: active ? '#fff' : '#cbd5e1',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    flex: 1,
    minWidth: 0,
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        background: '#0a0d12',
        color: '#f1f5f9',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding:
          'max(16px, env(safe-area-inset-top)) 14px max(36px, env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        userSelect: 'text',
        WebkitUserSelect: 'text',
      }}
    >
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 19, color: '#f5d061' }}>
              Tevzavi Haptics Diagnostics
            </h1>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              Tap each test, mark what you feel, then send the report.
            </div>
          </div>
          <a
            href="/"
            style={{
              padding: '7px 11px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.16)',
              color: '#e2e8f0',
              textDecoration: 'none',
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            ← Back
          </a>
        </div>

        {/* Auto-detected environment */}
        <div style={cardStyle}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>
            DETECTED ENVIRONMENT
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.55, color: '#e2e8f0' }}>
            <div>
              <b>Mode:</b>{' '}
              {caps
                ? caps.isNative
                  ? `Native App (${caps.platform})`
                  : `Web Browser (${caps.platform})`
                : 'Checking...'}
              {inAppBrowser ? (
                <span style={{ color: '#fbbf24' }}> • Inside {inAppBrowser}</span>
              ) : null}
            </div>
            <div>
              <b>navigator.vibrate:</b> {caps ? (caps.hasNavigatorVibrate ? 'Yes' : 'No') : '...'}
              {'  •  '}
              <b>CoreHaptics:</b>{' '}
              {caps
                ? caps.isNative
                  ? caps.coreSupported
                    ? caps.corePrepared
                      ? 'Ready'
                      : 'Supported (not ready)'
                    : 'Not supported'
                  : 'App only'
                : '...'}
            </div>
            {battery && (
              <div>
                <b>Battery:</b> {String(battery.levelPct)}%
                {battery.charging ? ' (Charging)' : ''}
              </div>
            )}
            {localProfile && (
              <div>
                <b>Player:</b> {localProfile.name}{' '}
                <span style={{ color: '#94a3b8', fontSize: 11 }}>
                  (rod: {localProfile.lastLoadout?.rodId ?? 'none'})
                </span>
              </div>
            )}
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, wordBreak: 'break-word' }}>
              {ua}
            </div>
          </div>
        </div>

        {/* Quick Questions */}
        <div style={cardStyle}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>
            QUICK CHECKS
          </div>
          <label style={{ display: 'block', fontSize: 12, color: '#cbd5e1', marginBottom: 4 }}>
            Your Name / Phone Model
          </label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Gio - Samsung A54"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.16)',
              background: '#0d1117',
              color: '#fff',
              fontSize: 14,
              marginBottom: 12,
            }}
          />

          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 5 }}>
            Silent Mode or Do Not Disturb ON?
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(silentOrDnd === v, v === 'yes' ? '#f59e0b' : '#22c55e')}
                onClick={() => setSilentOrDnd(v)}
              >
                {v === 'no' ? 'No' : v === 'yes' ? 'Yes' : 'Unsure'}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 5 }}>
            Battery Saver / Power Saving ON?
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(batterySaver === v, v === 'yes' ? '#f59e0b' : '#22c55e')}
                onClick={() => setBatterySaver(v)}
              >
                {v === 'no' ? 'No' : v === 'yes' ? 'Yes' : 'Unsure'}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 5 }}>
            Do keyboard taps / notifications vibrate right now?
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['yes', 'no', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(keyboardVibrates === v, v === 'no' ? '#ef4444' : '#22c55e')}
                onClick={() => setKeyboardVibrates(v)}
              >
                {v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Unsure'}
              </button>
            ))}
          </div>
        </div>

        {/* Vibration tests */}
        <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', margin: '14px 2px 8px' }}>
          VIBRATION TESTS ({isNative ? 'Native App — all 8 active' : 'Browser — run tests 1 & 2'})
        </div>

        {TEST_SPECS.map((spec) => {
          const disabled = spec.nativeOnly && !isNative;
          const rec = tests[spec.id];
          return (
            <div
              key={spec.id}
              style={{
                ...cardStyle,
                opacity: disabled ? 0.48 : 1,
                borderColor:
                  rec?.feedback === 'felt'
                    ? 'rgba(34,197,94,0.45)'
                    : rec?.feedback === 'nothing'
                      ? 'rgba(239,68,68,0.45)'
                      : 'rgba(255,255,255,0.1)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>
                    {spec.title}
                    {disabled && (
                      <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
                        {' '}
                        (App only)
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{spec.desc}</div>
                </div>
                <button
                  type="button"
                  disabled={disabled || runningId === spec.id}
                  onClick={() => handleRunTest(spec.id)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: disabled
                      ? 'rgba(255,255,255,0.08)'
                      : 'linear-gradient(135deg, #d4af37, #b5891b)',
                    color: disabled ? '#64748b' : '#0a0d12',
                    fontWeight: 700,
                    fontSize: 13,
                    whiteSpace: 'nowrap',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                  }}
                >
                  {runningId === spec.id ? '...' : 'Tap to Test'}
                </button>
              </div>

              {rec && (
                <div style={{ marginTop: 10 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      color: rec.ok ? '#86efac' : '#fca5a5',
                      background: 'rgba(0,0,0,0.35)',
                      padding: '6px 8px',
                      borderRadius: 8,
                      wordBreak: 'break-word',
                    }}
                  >
                    {rec.result}
                    {rec.error ? ` | ERR: ${rec.error}` : ''} ({rec.durationMs}ms)
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button
                      type="button"
                      style={pillBtn(rec.feedback === 'felt', '#22c55e')}
                      onClick={() => handleFeedback(spec.id, 'felt')}
                    >
                      Felt it
                    </button>
                    <button
                      type="button"
                      style={pillBtn(rec.feedback === 'weak', '#f59e0b')}
                      onClick={() => handleFeedback(spec.id, 'weak')}
                    >
                      Very Weak
                    </button>
                    <button
                      type="button"
                      style={pillBtn(rec.feedback === 'nothing', '#ef4444')}
                      onClick={() => handleFeedback(spec.id, 'nothing')}
                    >
                      Nothing
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Auto-hints */}
        {summaryHints.length > 0 && (
          <div
            style={{
              ...cardStyle,
              borderColor: 'rgba(245, 158, 11, 0.45)',
              background: 'rgba(42, 30, 10, 0.55)',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: '#fbbf24', marginBottom: 6 }}>
              LIKELY CAUSES DETECTED
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
              {summaryHints.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Submit / Copy */}
        <div style={cardStyle}>
          {submittedId ? (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(34, 197, 94, 0.16)',
                border: '1px solid rgba(34, 197, 94, 0.45)',
                color: '#bbf7d0',
                fontSize: 14,
                marginBottom: 10,
              }}
            >
              <b>Report Sent!</b>
              <div style={{ fontSize: 12, marginTop: 4 }}>
                Report ID: <code>{submittedId}</code>
                <br />
                You can tell the developer you sent it.
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              style={{
                width: '100%',
                padding: '14px 16px',
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #f5d061, #c79a20)',
                color: '#0a0d12',
                fontWeight: 800,
                fontSize: 15,
                cursor: submitting ? 'wait' : 'pointer',
                marginBottom: 8,
              }}
            >
              {submitting ? 'Sending Report...' : 'Send Diagnostic Report'}
            </button>
          )}
          {submitErr && (
            <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 8 }}>
              Send failed: {submitErr}
            </div>
          )}
          <button
            type="button"
            onClick={handleCopy}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.16)',
              background: 'rgba(255,255,255,0.05)',
              color: '#e2e8f0',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {copied ? 'Copied JSON!' : 'Copy Report JSON'}
          </button>
        </div>
      </div>
    </div>
  );
};
