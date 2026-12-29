let installed = false;

const isEditable = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

/**
 * Blocks the iOS Safari / WKWebView double-tap and double-tap-and-hold
 * magnifying glass (loupe) and stray text selections outside form inputs,
 * while preserving scrolling, single taps, and rapid button clicks.
 */
export function installIosMagnifierGuard(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return;
  installed = true;

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  document.addEventListener(
    'dblclick',
    (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false, capture: true }
  );

  document.addEventListener('selectionchange', () => {
    if (!isEditable(document.activeElement)) {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        sel.removeAllRanges();
      }
    }
  });

  if (!isIOS) return;

  document.addEventListener(
    'gesturestart',
    (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  let activeStartMs = 0;
  let activeStartX = 0;
  let activeStartY = 0;
  let activeMoved = false;

  let lastTapStartMs = 0;
  let lastTapEndMs = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let lastTapWasStationary = false;

  let suppressedTarget: HTMLElement | null = null;

  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || isEditable(e.target)) {
        suppressedTarget = null;
        return;
      }

      const t = e.touches[0];
      const now = Date.now();
      const dist = Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY);

      if (
        lastTapWasStationary &&
        (now - lastTapEndMs < 420 || now - lastTapStartMs < 550) &&
        dist < 80
      ) {
        e.preventDefault();
        suppressedTarget = e.target instanceof HTMLElement ? e.target : null;
      } else {
        suppressedTarget = null;
      }

      activeStartMs = now;
      activeStartX = t.clientX;
      activeStartY = t.clientY;
      activeMoved = false;
    },
    { passive: false, capture: true }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 1 || activeMoved) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - activeStartX, t.clientY - activeStartY) > 10) {
        activeMoved = true;
      }
    },
    { passive: true, capture: true }
  );

  document.addEventListener(
    'touchend',
    (e) => {
      const endT = e.changedTouches[0];
      const now = Date.now();
      const wasStationary = !activeMoved && now - activeStartMs < 550;

      lastTapStartMs = activeStartMs;
      lastTapEndMs = now;
      lastTapX = endT?.clientX ?? activeStartX;
      lastTapY = endT?.clientY ?? activeStartY;
      lastTapWasStationary = wasStationary;

      if (suppressedTarget && !activeMoved && now - activeStartMs < 450) {
        const clickable = suppressedTarget.closest(
          'button, a, [role="button"], [role="tab"], label'
        ) as HTMLElement | null;
        if (clickable && !(clickable as HTMLButtonElement).disabled) {
          clickable.click();
        }
      }
      suppressedTarget = null;
    },
    { passive: true, capture: true }
  );

  document.addEventListener(
    'touchcancel',
    () => {
      suppressedTarget = null;
      lastTapWasStationary = false;
    },
    { passive: true, capture: true }
  );
}
