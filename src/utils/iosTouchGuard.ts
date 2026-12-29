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

  let activeTouchId: number | null = null;
  let activeStartMs = 0;
  let activeStartX = 0;
  let activeStartY = 0;
  let activeMoved = false;

  let lastTapStartMs = 0;
  let lastTapEndMs = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let lastTapTarget: HTMLElement | null = null;
  let lastTapWasStationary = false;

  let suppressedTarget: HTMLElement | null = null;

  const findInteractive = (el: HTMLElement | null): HTMLElement | null =>
    el ? (el.closest('button, a, [role="button"], [role="tab"], label') as HTMLElement | null) : null;

  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || isEditable(e.target)) {
        activeTouchId = null;
        suppressedTarget = null;
        return;
      }

      const t = e.touches[0];
      const now = Date.now();
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      const dist = Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY);
      const curInteractive = findInteractive(targetEl);
      const prevInteractive = findInteractive(lastTapTarget);
      const sameTarget =
        Boolean(targetEl && lastTapTarget) &&
        ((curInteractive !== null && curInteractive === prevInteractive) ||
          (curInteractive === null && prevInteractive === null && targetEl === lastTapTarget));

      if (
        lastTapWasStationary &&
        sameTarget &&
        (now - lastTapEndMs < 320 || now - lastTapStartMs < 460) &&
        dist < 36
      ) {
        e.preventDefault();
        suppressedTarget = targetEl;
      } else {
        suppressedTarget = null;
      }

      activeTouchId = t.identifier;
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
      if (activeTouchId === null || e.touches.length !== 1 || activeMoved) return;
      const t = Array.from(e.touches).find((tc) => tc.identifier === activeTouchId);
      if (!t) return;
      if (Math.hypot(t.clientX - activeStartX, t.clientY - activeStartY) > 10) {
        activeMoved = true;
      }
    },
    { passive: true, capture: true }
  );

  document.addEventListener(
    'touchend',
    (e) => {
      if (activeTouchId === null || isEditable(e.target) || e.touches.length > 0) {
        if (e.touches.length > 0) {
          activeTouchId = null;
          suppressedTarget = null;
          lastTapWasStationary = false;
        }
        return;
      }
      const endT = Array.from(e.changedTouches).find((tc) => tc.identifier === activeTouchId);
      if (!endT) return;
      activeTouchId = null;

      const now = Date.now();
      const wasStationary = !activeMoved && now - activeStartMs < 550;

      lastTapStartMs = activeStartMs;
      lastTapEndMs = now;
      lastTapX = endT.clientX;
      lastTapY = endT.clientY;
      lastTapTarget = e.target instanceof HTMLElement ? e.target : null;
      lastTapWasStationary = wasStationary;

      if (suppressedTarget && !activeMoved && now - activeStartMs < 450 && suppressedTarget.isConnected) {
        const clickable = findInteractive(suppressedTarget) ?? suppressedTarget;
        const isPointerDriven =
          clickable.hasAttribute('data-pointer-action') ||
          Boolean(clickable.closest('[data-pointer-action="true"]'));
        if (!isPointerDriven && !(clickable as HTMLButtonElement).disabled) {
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
      activeTouchId = null;
      suppressedTarget = null;
      lastTapTarget = null;
      lastTapWasStationary = false;
    },
    { passive: true, capture: true }
  );
}
