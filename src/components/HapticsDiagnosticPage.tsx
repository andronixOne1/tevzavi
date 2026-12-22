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
    title: '1. ბრაუზერის ვიბრაცია (250 მწმ)',
    desc: 'სტანდარტული ძლიერი ვიბრაცია ბრაუზერში.',
    nativeOnly: false,
  },
  {
    id: 'web_vibrate_pattern',
    title: '2. ბრაუზერის რიტმული ვიბრაცია',
    desc: '3-ჯერადი იმპულსი [80, 50, 80, 50, 120 მწმ].',
    nativeOnly: false,
  },
  {
    id: 'cap_vibrate_250',
    title: '3. აპის ვიბრაცია (250 მწმ)',
    desc: 'Capacitor-ის სტანდარტული ვიბრაციის არხი.',
    nativeOnly: true,
  },
  {
    id: 'cap_impact_heavy',
    title: '4. სისტემური დარტყმა (Heavy)',
    desc: 'Android-ის სისტემური შეხების ვიბრაცია.',
    nativeOnly: true,
  },
  {
    id: 'core_continuous_max',
    title: '5. მაქსიმალური უწყვეტი (250 მწმ, ძალა 255)',
    desc: 'სრული სიმძლავრე — ამოწმებს ბლოკავს თუ არა სისტემა.',
    nativeOnly: true,
  },
  {
    id: 'core_transient_strong',
    title: '6. ძლიერი მოკლე დარტყმა (28 მწმ, ძალა 255)',
    desc: 'სრული სიმძლავრის მოკლე ბიძგი.',
    nativeOnly: true,
  },
  {
    id: 'core_transient_nibble',
    title: '7. მსუბუქი ჩაკვრა (14 მწმ, ძალა 64)',
    desc: 'თამაშში ქორჭილას მსუბუქი ჩაკვრის იმიტაცია.',
    nativeOnly: true,
  },
  {
    id: 'core_pattern_bite',
    title: '8. ჩაკვრის 3-იანი ტალღა (Pattern)',
    desc: 'ამოწმებს ამპლიტუდის კონტროლს და ტალღის ეფექტს.',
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
      hints.push(
        `გახსნილია ${inAppBrowser}-ის შიდა ბრაუზერში — ასეთი ბრაუზერები ხშირად ბლოკავენ ვიბრაციას.`
      );
    }
    if (caps && !caps.hasNavigatorVibrate && !caps.isNative) {
      hints.push(
        'ბრაუზერს არ აქვს ვიბრაციის (navigator.vibrate) მხარდაჭერა (მაგ. iOS Safari ან დაბლოკილი WebView).'
      );
    }
    if (caps && caps.isNative && caps.coreSupported === false) {
      hints.push('აპის ვიბრაციის მოდულმა (CoreHaptics) დააბრუნა hasVibrator() = false ან მიუწვდომელია.');
    }
    if (batterySaver === 'yes') {
      hints.push('ბატარეის დაზოგვის რეჟიმი (Battery Saver) ჩართულია — Android თიშავს აპების ვიბრაციას.');
    }
    if (silentOrDnd === 'yes') {
      hints.push('ჩართულია უხმო ან Do Not Disturb რეჟიმი — ბევრ Android ტელეფონზე ეს ბლოკავს თამაშის ვიბრაციას.');
    }
    if (keyboardVibrates === 'no') {
      hints.push(
        'კლავიატურის/შეტყობინებების ვიბრაცია გამორთულია — ჩართე Vibration & Haptics ტელეფონის პარამეტრებში.'
      );
    }
    const tWeb = tests['web_vibrate_long'];
    if (tWeb?.ran && !tWeb.ok && caps && !caps.isNative) {
      hints.push(`ბრაუზერის ვიბრაციამ (navigator.vibrate) დააბრუნა false (${tWeb.result}).`);
    }
    const tMax = tests['core_continuous_max'];
    const tNib = tests['core_transient_nibble'];
    if (
      tMax?.ran &&
      (tMax.feedback === 'felt' || tMax.feedback === 'weak') &&
      tNib?.ran &&
      tNib.feedback === 'nothing'
    ) {
      hints.push(
        'მოტორი მუშაობს 250 მწმ მაქსიმალურ სიმძლავრეზე, მაგრამ ვერ აღიქვამს 14 მწმ / ძალა 64 ჩაკვრას — საჭიროა მეტი ხანგრძლივობა და მინიმალური ძალის გაზრდა.'
      );
    }
    if (tMax?.ran && tMax.ok && tMax.feedback === 'nothing' && keyboardVibrates === 'yes') {
      hints.push(
        'აპის მოდული უშეცდომოდ მუშაობს, მაგრამ მაქსიმალურ სიმძლავრეზეც არ ვიბრირებს — სავარაუდოდ აკლია VibrationAttributes (USAGE_MEDIA) Android 13+-ზე.'
      );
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
        ...(res.error ? { error: res.error } : {}),
        durationMs: res.durationMs,
        ...(prev[id]?.feedback ? { feedback: prev[id].feedback } : {}),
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
      window.prompt('დააკოპირე რეპორტის JSON:', json);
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
              Tevzavi — ვიბრაციის დიაგნოსტიკა
            </h1>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              დააჭირე თითოეულ ტესტს, მონიშნე რა იგრძენი და გამოგზავნე რეპორტი.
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
            ← უკან
          </a>
        </div>

        {/* Auto-detected environment */}
        <div style={cardStyle}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>
            მოწყობილობის ინფორმაცია
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.55, color: '#e2e8f0' }}>
            <div>
              <b>რეჟიმი:</b>{' '}
              {caps
                ? caps.isNative
                  ? caps.platform === 'android'
                    ? 'აპლიკაცია (Android)'
                    : `აპლიკაცია (${caps.platform})`
                  : `ბრაუზერი (${caps.platform})`
                : 'მოწმდება...'}
              {inAppBrowser ? (
                <span style={{ color: '#fbbf24' }}> • გახსნილია {inAppBrowser}-ში</span>
              ) : null}
            </div>
            <div>
              <b>ბრაუზერის ვიბრაცია:</b> {caps ? (caps.hasNavigatorVibrate ? 'კი' : 'არა') : '...'}
              {'  •  '}
              <b>აპის ვიბრაცია (CoreHaptics):</b>{' '}
              {caps
                ? caps.isNative
                  ? caps.coreSupported
                    ? caps.corePrepared
                      ? 'მზადაა'
                      : 'მხარდაჭერილია (არ არის მზად)'
                    : 'არ არის მხარდაჭერილი'
                  : 'მხოლოდ აპში'
                : '...'}
            </div>
            {battery && (
              <div>
                <b>ბატარეა:</b> {String(battery.levelPct)}%
                {battery.charging ? ' (იტენება)' : ''}
              </div>
            )}
            {localProfile && (
              <div>
                <b>მოთამაშე:</b> {localProfile.name}{' '}
                <span style={{ color: '#94a3b8', fontSize: 11 }}>
                  (ანკესი: {localProfile.lastLoadout?.rodId ?? 'არ არის'})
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
            სწრაფი კითხვები
          </div>
          <label style={{ display: 'block', fontSize: 12, color: '#cbd5e1', marginBottom: 4 }}>
            შენი სახელი და ტელეფონის მოდელი
          </label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="მაგ: გიო — Samsung A54 / Redmi Note 12"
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
            ტელეფონი უხმო (Silent) ან Do Not Disturb რეჟიმზეა?
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(silentOrDnd === v, v === 'yes' ? '#f59e0b' : '#22c55e')}
                onClick={() => setSilentOrDnd(v)}
              >
                {v === 'no' ? 'არა' : v === 'yes' ? 'კი' : 'არ ვიცი'}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 5 }}>
            ბატარეის დაზოგვის რეჟიმი (Battery Saver) ჩართულია?
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(batterySaver === v, v === 'yes' ? '#f59e0b' : '#22c55e')}
                onClick={() => setBatterySaver(v)}
              >
                {v === 'no' ? 'არა' : v === 'yes' ? 'კი' : 'არ ვიცი'}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 5 }}>
            კლავიატურაზე აკრეფისას ან შეტყობინებებზე ტელეფონი ვიბრირებს?
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['yes', 'no', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                style={pillBtn(keyboardVibrates === v, v === 'no' ? '#ef4444' : '#22c55e')}
                onClick={() => setKeyboardVibrates(v)}
              >
                {v === 'yes' ? 'კი' : v === 'no' ? 'არა' : 'არ ვიცი'}
              </button>
            ))}
          </div>
        </div>

        {/* Vibration tests */}
        <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', margin: '14px 2px 8px' }}>
          ვიბრაციის ტესტები (
          {isNative ? 'აპლიკაცია — ჩაატარე ყველა 8 ტესტი' : 'ბრაუზერი — ჩაატარე ტესტი 1 და 2'})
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
                        (მხოლოდ აპში)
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
                  {runningId === spec.id ? '...' : 'გატესტე'}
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
                      ვიგრძენი
                    </button>
                    <button
                      type="button"
                      style={pillBtn(rec.feedback === 'weak', '#f59e0b')}
                      onClick={() => handleFeedback(spec.id, 'weak')}
                    >
                      ძალიან სუსტად
                    </button>
                    <button
                      type="button"
                      style={pillBtn(rec.feedback === 'nothing', '#ef4444')}
                      onClick={() => handleFeedback(spec.id, 'nothing')}
                    >
                      საერთოდ არა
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
              შესაძლო მიზეზები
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
              <b>რეპორტი გაიგზავნა!</b>
              <div style={{ fontSize: 12, marginTop: 4 }}>
                კოდი: <code>{submittedId}</code>
                <br />
                შეგიძლია უთხრა დეველოპერს, რომ გაგზავნე.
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
              {submitting ? 'იგზავნება...' : 'რეპორტის გაგზავნა'}
            </button>
          )}
          {submitErr && (
            <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 8 }}>
              გაგზავნა ვერ მოხერხდა: {submitErr}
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
            {copied ? 'დაკოპირდა!' : 'რეპორტის კოპირება (JSON)'}
          </button>
        </div>
      </div>
    </div>
  );
};
