import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { LootboxTierId } from '../data/rpgItems';

interface LootboxViewer3DProps {
  tierId: LootboxTierId;
  /** Increment to trigger the full Blender opening animation with anticipation delay */
  openTrigger: number;
  /** Fired right after the lid bursts open & glow erupts */
  onBurstReveal?: () => void;
}

const TIER_GLB_FILE: Record<LootboxTierId, string> = {
  basic: 'lootbox_basic.glb',
  uncommon: 'lootbox_uncommon.glb',
  rare: 'lootbox_rare.glb',
  unique: 'lootbox_unique.glb',
  mythic: 'lootbox_mythic.glb',
};

const TIER_LIGHT_HEX: Record<LootboxTierId, number> = {
  basic: 0x38bdf8,
  uncommon: 0xa78bfa,
  rare: 0x2dd4bf,
  unique: 0xf59e0b,
  mythic: 0xf43f5e,
};

// Exact moment (seconds at 24fps) when the lid bursts open + items rocket out
const TIER_REVEAL_SEC: Record<LootboxTierId, number> = {
  basic: 1.45,
  uncommon: 2.25,
  rare: 3.15,
  unique: 4.10,
  mythic: 4.35,
};

const LOOTBOX_ASSET_VERSION = 'v2';
const gltfCache = new Map<LootboxTierId, Promise<GLTF>>();

function loadLootboxGltf(tierId: LootboxTierId): Promise<GLTF> {
  const cached = gltfCache.get(tierId);
  if (cached) return cached;
  const loader = new GLTFLoader();
  const url = `${import.meta.env.BASE_URL}models/${TIER_GLB_FILE[tierId]}?${LOOTBOX_ASSET_VERSION}`;
  const p = new Promise<GLTF>((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
  gltfCache.set(tierId, p);
  return p;
}

// Preload all 5 animated lootbox GLBs once
export function preloadLootboxModels(): void {
  (['basic', 'uncommon', 'rare', 'unique', 'mythic'] as LootboxTierId[]).forEach((id) => {
    loadLootboxGltf(id).catch(() => {});
  });
}

export function LootboxViewer3D({ tierId, openTrigger, onBurstReveal }: LootboxViewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onBurstRef = useRef(onBurstReveal);
  onBurstRef.current = onBurstReveal;

  const stateRef = useRef<{
    scene: THREE.Scene | null;
    stageGroup: THREE.Group | null;
    pedestalRingMat: THREE.MeshStandardMaterial | null;
    innerLight: THREE.PointLight | null;
    mixer: THREE.AnimationMixer | null;
    actions: THREE.AnimationAction[];
    currentTier: LootboxTierId | null;
    isPlayingOpen: boolean;
    openElapsed: number;
    revealFired: boolean;
    loadSeq: number;
  }>({
    scene: null,
    stageGroup: null,
    pedestalRingMat: null,
    innerLight: null,
    mixer: null,
    actions: [],
    currentTier: null,
    isPlayingOpen: false,
    openElapsed: 0,
    revealFired: false,
    loadSeq: 0,
  });

  // 1. Initialize single lightweight Three.js WebGL stage
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    preloadLootboxModels();

    const scene = new THREE.Scene();
    const width = Math.max(1, el.clientWidth);
    const height = Math.max(1, el.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(0, 1.54, 3.55);
    camera.lookAt(0, 0.58, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Clean studio 3-point lighting matching tevzavi dark aesthetic
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.05);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.4, 4.2, 3.6);
    scene.add(key);

    const rimL = new THREE.DirectionalLight(0x7dd3fc, 1.35);
    rimL.position.set(-3.4, 2.5, -2.5);
    scene.add(rimL);

    const rimR = new THREE.DirectionalLight(0xfde68a, 1.15);
    rimR.position.set(3.2, 2.2, -2.2);
    scene.add(rimR);

    // Sleek glowing circular display pedestal
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.09, 24),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.72, roughness: 0.34 })
    );
    pedBase.position.y = -0.05;
    stageGroup.add(pedBase);

    const pedestalRingMat = new THREE.MeshStandardMaterial({
      color: TIER_LIGHT_HEX[tierId],
      emissive: TIER_LIGHT_HEX[tierId],
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 8, 32), pedestalRingMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.0;
    stageGroup.add(pedRing);

    const innerLight = new THREE.PointLight(TIER_LIGHT_HEX[tierId], 1.2, 6.5, 1.6);
    innerLight.position.set(0, 0.55, 0.2);
    stageGroup.add(innerLight);

    const st = stateRef.current;
    st.scene = scene;
    st.stageGroup = stageGroup;
    st.pedestalRingMat = pedestalRingMat;
    st.innerLight = innerLight;

    const handleResize = () => {
      if (!el) return;
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(el);

    const clock = new THREE.Clock();
    let rafId = 0;
    let idleTime = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      idleTime += dt;

      if (st.isPlayingOpen && st.mixer) {
        st.mixer.update(dt);
        st.openElapsed += dt;
        // Smoothly align front-facing during opening drama
        stageGroup.rotation.y += (0 - stageGroup.rotation.y) * Math.min(1, dt * 8);

        const revealSec = TIER_REVEAL_SEC[st.currentTier ?? 'basic'];
        const progress = Math.min(1, st.openElapsed / revealSec);
        if (st.innerLight) {
          // Swell light during anticipation, then flash brightly on lid burst!
          st.innerLight.intensity = progress < 0.72 ? 1.2 + progress * 2.8 : 4.5 + Math.sin(idleTime * 14) * 0.6;
        }
        if (!st.revealFired && st.openElapsed >= revealSec) {
          st.revealFired = true;
          onBurstRef.current?.();
        }
      } else {
        // Gentle inviting 3D showcase turntable sway when browsing carousel
        stageGroup.rotation.y = Math.sin(idleTime * 0.75) * 0.34;
        if (st.innerLight) {
          st.innerLight.intensity = 1.05 + Math.sin(idleTime * 2.4) * 0.25;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      st.mixer?.stopAllAction();
      st.mixer = null;
      st.actions = [];
      st.scene = null;
      st.stageGroup = null;
      renderer.dispose();
    };
  }, []);

  // 2. Swap active 3D lootbox model whenever tierId changes
  useEffect(() => {
    const st = stateRef.current;
    if (!st.stageGroup) return;

    const seq = ++st.loadSeq;
    st.currentTier = tierId;
    st.isPlayingOpen = false;
    st.openElapsed = 0;
    st.revealFired = false;

    const accentHex = TIER_LIGHT_HEX[tierId];
    if (st.pedestalRingMat) {
      st.pedestalRingMat.color.setHex(accentHex);
      st.pedestalRingMat.emissive.setHex(accentHex);
    }
    if (st.innerLight) {
      st.innerLight.color.setHex(accentHex);
      st.innerLight.intensity = 1.15;
    }

    loadLootboxGltf(tierId)
      .then((gltf) => {
        if (seq !== st.loadSeq || !st.stageGroup) return;

        // Remove previous lootbox model (keep pedestal base, ring, and innerLight at indices 0..2)
        while (st.stageGroup.children.length > 3) {
          st.stageGroup.remove(st.stageGroup.children[3]);
        }
        st.mixer?.stopAllAction();

        // Clone scene cleanly so repeated opens always start crisp at frame 1
        const model = gltf.scene.clone(true);
        model.position.set(0, 0, 0);
        // Scale slightly up for big, heroic carousel presence
        model.scale.setScalar(1.08);
        st.stageGroup.add(model);

        const mixer = new THREE.AnimationMixer(model);
        st.mixer = mixer;
        const actions: THREE.AnimationAction[] = [];
        if (gltf.animations && gltf.animations.length > 0) {
          for (const clip of gltf.animations) {
            const action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
            action.reset();
            action.paused = true;
            action.play();
            actions.push(action);
          }
          mixer.setTime(0);
        }
        st.actions = actions;
      })
      .catch((err) => {
        console.error('[LootboxViewer3D] Failed to load model:', err);
      });
  }, [tierId]);

  // 3. Play all synced Blender opening animations (anticipation -> lid burst + shine + shooting items)
  useEffect(() => {
    if (openTrigger <= 0) return;
    const st = stateRef.current;
    if (!st.mixer || st.actions.length === 0) return;

    st.isPlayingOpen = true;
    st.openElapsed = 0;
    st.revealFired = false;
    for (const action of st.actions) {
      action.reset();
      action.paused = false;
      action.play();
    }
  }, [openTrigger]);

  return <div ref={mountRef} className="loot-3d-canvas" />;
}
