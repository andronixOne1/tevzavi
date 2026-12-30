import React, { useEffect, useState } from 'react';
import { formatCountdownMs } from '../data/timedEvents';

interface LiveCountdownProps {
  targetMs: number;
}

export const LiveCountdown: React.FC<LiveCountdownProps> = React.memo(({ targetMs }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let timeoutId: number | null = null;
    const scheduleNext = () => {
      const now = Date.now();
      setNowMs(now);
      const rem = targetMs - now;
      if (rem <= 0) return;
      const msToNextSec = (rem % 1000) || 1000;
      timeoutId = window.setTimeout(scheduleNext, Math.max(40, msToNextSec + 16));
    };
    scheduleNext();

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [targetMs]);

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {formatCountdownMs(Math.max(0, targetMs - nowMs))}
    </span>
  );
});
