import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Send,
  Smartphone,
  Vibrate,
} from 'lucide-react';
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

  return (
    <div className="diag-shell">
      <div className="diag-container">
        <div className="diag-header">
          <div className="diag-header-title">
            <h1>Tevzavi — ვიბრაციის დიაგნოსტიკა</h1>
            <p>
              დააჭირე თითოეულ ტესტს, მონიშნე რა იგრძენი და გამოგზავნე რეპორტი.
            </p>
          </div>
          <a href="/" className="diag-back-link">
            <ArrowLeft size={13} strokeWidth={1.8} /> უკან
          </a>
        </div>

        {/* Auto-detected environment */}
        <div className="diag-card">
          <div className="diag-card-label">
            <Smartphone size={13} strokeWidth={1.8} /> მოწყობილობის ინფორმაცია
          </div>
          <div className="diag-meta-lines">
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
                <span className="text-gold"> • გახსნილია {inAppBrowser}-ში</span>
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
                <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>
                  (ანკესი: {localProfile.lastLoadout?.rodId ?? 'არ არის'})
                </span>
              </div>
            )}
            <div className="diag-ua">{ua}</div>
          </div>
        </div>

        {/* Quick Questions */}
        <div className="diag-card">
          <div className="diag-card-label">სწრაფი კითხვები</div>
          <label className="diag-q-label">
            შენი სახელი და ტელეფონის მოდელი
          </label>
          <input
            type="text"
            className="text-input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="მაგ: გიო — Samsung A54 / Redmi Note 12"
            style={{ marginBottom: 12 }}
          />

          <div className="diag-q-label">
            ტელეფონი უხმო (Silent) ან Do Not Disturb რეჟიმზეა?
          </div>
          <div className="diag-pill-row">
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={`diag-pill-btn ${
                  silentOrDnd === v ? (v === 'yes' ? 'active-warn' : 'active-ok') : ''
                }`}
                onClick={() => setSilentOrDnd(v)}
              >
                {v === 'no' ? 'არა' : v === 'yes' ? 'კი' : 'არ ვიცი'}
              </button>
            ))}
          </div>

          <div className="diag-q-label">
            ბატარეის დაზოგვის რეჟიმი (Battery Saver) ჩართულია?
          </div>
          <div className="diag-pill-row">
            {(['no', 'yes', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={`diag-pill-btn ${
                  batterySaver === v ? (v === 'yes' ? 'active-warn' : 'active-ok') : ''
                }`}
                onClick={() => setBatterySaver(v)}
              >
                {v === 'no' ? 'არა' : v === 'yes' ? 'კი' : 'არ ვიცი'}
              </button>
            ))}
          </div>

          <div className="diag-q-label">
            კლავიატურაზე აკრეფისას ან შეტყობინებებზე ტელეფონი ვიბრირებს?
          </div>
          <div className="diag-pill-row">
            {(['yes', 'no', 'unsure'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={`diag-pill-btn ${
                  keyboardVibrates === v ? (v === 'no' ? 'active-danger' : 'active-ok') : ''
                }`}
                onClick={() => setKeyboardVibrates(v)}
              >
                {v === 'yes' ? 'კი' : v === 'no' ? 'არა' : 'არ ვიცი'}
              </button>
            ))}
          </div>
        </div>

        {/* Vibration tests */}
        <div className="diag-section-title">
          <Vibrate size={13} strokeWidth={1.8} className="text-gold" />
          ვიბრაციის ტესტები (
          {isNative ? 'აპლიკაცია — ჩაატარე ყველა 8 ტესტი' : 'ბრაუზერი — ჩაატარე ტესტი 1 და 2'})
        </div>

        {TEST_SPECS.map((spec) => {
          const disabled = spec.nativeOnly && !isNative;
          const rec = tests[spec.id];
          return (
            <div
              key={spec.id}
              className={`diag-card ${disabled ? 'is-disabled' : ''} ${
                rec?.feedback === 'felt'
                  ? 'is-felt'
                  : rec?.feedback === 'nothing'
                  ? 'is-nothing'
                  : ''
              }`}
            >
              <div className="diag-test-head">
                <div style={{ minWidth: 0 }}>
                  <div className="diag-test-title">
                    {spec.title}
                    {disabled && (
                      <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        {' '}
                        (მხოლოდ აპში)
                      </span>
                    )}
                  </div>
                  <div className="diag-test-desc">{spec.desc}</div>
                </div>
                <button
                  type="button"
                  className="diag-run-btn"
                  disabled={disabled || runningId === spec.id}
                  onClick={() => handleRunTest(spec.id)}
                >
                  {runningId === spec.id ? '...' : 'გატესტე'}
                </button>
              </div>

              {rec && (
                <div style={{ marginTop: 9 }}>
                  <div className={`diag-log-line ${rec.ok ? 'ok' : 'err'}`}>
                    {rec.result}
                    {rec.error ? ` | ERR: ${rec.error}` : ''} ({rec.durationMs}ms)
                  </div>
                  <div className="diag-pill-row" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className={`diag-pill-btn ${rec.feedback === 'felt' ? 'active-ok' : ''}`}
                      onClick={() => handleFeedback(spec.id, 'felt')}
                    >
                      ვიგრძენი
                    </button>
                    <button
                      type="button"
                      className={`diag-pill-btn ${rec.feedback === 'weak' ? 'active-warn' : ''}`}
                      onClick={() => handleFeedback(spec.id, 'weak')}
                    >
                      ძალიან სუსტად
                    </button>
                    <button
                      type="button"
                      className={`diag-pill-btn ${rec.feedback === 'nothing' ? 'active-danger' : ''}`}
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
          <div className="diag-card is-warn">
            <div className="diag-card-label">
              <AlertTriangle size={13} strokeWidth={1.8} /> შესაძლო მიზეზები
            </div>
            <ul className="diag-hints-list">
              {summaryHints.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Submit / Copy */}
        <div className="diag-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {submittedId ? (
            <div className="modal-notice-ok">
              <b>რეპორტი გაიგზავნა!</b>
              <div style={{ fontSize: '0.7rem', marginTop: 4 }}>
                კოდი: <code>{submittedId}</code>
                <br />
                შეგიძლია უთხრა დეველოპერს, რომ გაგზავნე.
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn-gold-pill full"
              disabled={submitting}
              onClick={handleSubmit}
            >
              <Send size={14} strokeWidth={1.8} />
              {submitting ? 'იგზავნება...' : 'რეპორტის გაგზავნა'}
            </button>
          )}
          {submitErr && (
            <div className="modal-notice-err">
              გაგზავნა ვერ მოხერხდა: {submitErr}
            </div>
          )}
          <button
            type="button"
            className="btn-ghost full"
            onClick={handleCopy}
          >
            {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.7} />}
            {copied ? 'დაკოპირდა!' : 'რეპორტის კოპირება (JSON)'}
          </button>
        </div>
      </div>
    </div>
  );
};
