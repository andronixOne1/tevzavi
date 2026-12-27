import * as THREE from 'three';
import {
  areTackleAssetsReady,
  onTackleAssetsReady,
  preloadTackleModels,
} from './tackleAssetLoader';
import {
  buildItem3DGroup,
  clearThreeGroup,
  type Item3DVisualSpec,
} from './itemModelBuilder';

const thumbCache = new Map<string, string>();
const listeners = new Map<string, Set<(url: string) => void>>();
const queue: Array<{ key: string; item: Item3DVisualSpec; accentColor: string }> = [];
const queuedKeys = new Set<string>();

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let stageGroup: THREE.Group | null = null;
let rafId: number | null = null;
let disposeTimer: number | null = null;
let webglBlocked = false;
let waitUnsub: (() => void) | null = null;

export function getItemThumbnailKey(item: Item3DVisualSpec, accentColor: string): string {
  switch (item.kind) {
    case 'rod':
      return `rod:${item.spec.id}:${accentColor}`;
    case 'reel':
      return `reel:${item.spec.id}:${accentColor}`;
    case 'lure':
      return `lure:${item.spec.id}:${item.colorId ?? item.spec.defaultColorId}:${accentColor}`;
    case 'braid':
      return `braid:${item.spec.id}:${accentColor}`;
    case 'leader':
      return `leader:${item.spec.id}:${accentColor}`;
    case 'rig':
      return `rig:${item.spec.id}:${accentColor}`;
    case 'weight':
      return `weight:${item.spec.id}:${accentColor}`;
  }
}

export function getCachedItemThumbnail(key: string): string | null {
  return thumbCache.get(key) ?? null;
}

function ensureOffscreenContext(): boolean {
  if (webglBlocked) return false;
  if (renderer && scene && camera && stageGroup) return true;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(128, 128, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
    camera.position.set(0, 0.14, 2.38);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#e0ebff', '#1e2438', 1.25);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.1);
    keyLight.position.set(2.4, 3.0, 3.6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#22d3ee', 1.15);
    rimLight.position.set(-2.6, 1.3, -2.4);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight('#a78bfa', 0.68);
    fillLight.position.set(0, -1.7, 2.0);
    scene.add(fillLight);

    stageGroup = new THREE.Group();
    scene.add(stageGroup);
    return true;
  } catch {
    webglBlocked = true;
    return false;
  }
}

function scheduleIdleDispose(): void {
  if (disposeTimer !== null) window.clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => {
    disposeTimer = null;
    if (queue.length > 0) return;
    if (stageGroup) clearThreeGroup(stageGroup);
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    scene = null;
    camera = null;
    stageGroup = null;
  }, 1200);
}

function pumpQueue(): void {
  rafId = null;
  if (queue.length === 0) {
    scheduleIdleDispose();
    return;
  }

  const hasGlbWaiter = queue.some(
    (entry) =>
      (entry.item.kind === 'rod' ||
        entry.item.kind === 'reel' ||
        entry.item.kind === 'lure') &&
      !areTackleAssetsReady()
  );
  if (hasGlbWaiter) {
    preloadTackleModels();
    if (!waitUnsub) {
      waitUnsub = onTackleAssetsReady(() => {
        waitUnsub?.();
        waitUnsub = null;
        if (rafId === null && queue.length > 0) {
          rafId = requestAnimationFrame(pumpQueue);
        }
      });
    }
    // Render non-GLB items immediately while GLB packs finish downloading
    const readyIdx = queue.findIndex(
      (e) => e.item.kind !== 'rod' && e.item.kind !== 'reel' && e.item.kind !== 'lure'
    );
    if (readyIdx < 0) return;
  }

  if (disposeTimer !== null) {
    window.clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  if (!ensureOffscreenContext() || !renderer || !scene || !camera || !stageGroup) {
    queue.length = 0;
    queuedKeys.clear();
    return;
  }

  let processed = 0;
  while (processed < 2 && queue.length > 0) {
    const idx = queue.findIndex(
      (e) =>
        areTackleAssetsReady() ||
        (e.item.kind !== 'rod' && e.item.kind !== 'reel' && e.item.kind !== 'lure')
    );
    if (idx < 0) break;
    const job = queue.splice(idx, 1)[0];
    queuedKeys.delete(job.key);

    if (thumbCache.has(job.key)) {
      const cached = thumbCache.get(job.key)!;
      const set = listeners.get(job.key);
      if (set) {
        listeners.delete(job.key);
        set.forEach((cb) => cb(cached));
      }
      continue;
    }

    try {
      clearThreeGroup(stageGroup);
      const model = buildItem3DGroup(job.item, job.accentColor, areTackleAssetsReady());
      stageGroup.add(model);
      renderer.clear();
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      clearThreeGroup(stageGroup);
      thumbCache.set(job.key, url);
      const set = listeners.get(job.key);
      if (set) {
        listeners.delete(job.key);
        set.forEach((cb) => cb(url));
      }
    } catch {
      listeners.delete(job.key);
    }
    processed++;
  }

  if (queue.length > 0) {
    rafId = requestAnimationFrame(pumpQueue);
  } else {
    scheduleIdleDispose();
  }
}

export function requestItemThumbnail(
  key: string,
  item: Item3DVisualSpec,
  accentColor: string,
  onReady: (dataUrl: string) => void
): () => void {
  const cached = thumbCache.get(key);
  if (cached) {
    onReady(cached);
    return () => {};
  }

  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(onReady);

  if (!queuedKeys.has(key)) {
    queuedKeys.add(key);
    queue.push({ key, item, accentColor });
    if (rafId === null) {
      rafId = requestAnimationFrame(pumpQueue);
    }
  }

  return () => {
    const s = listeners.get(key);
    if (!s) return;
    s.delete(onReady);
    if (s.size === 0) listeners.delete(key);
  };
}
