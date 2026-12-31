import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { getReelVisualProfile, getRodVisualProfile, type ReelSpec, type RodSpec } from '../data/tackle';
import type { OwnedGearInstance } from '../data/rpgItems';
import {
  areTackleAssetsReady,
  cloneReelModel,
  cloneRodHandleModel,
  onTackleAssetsReady,
  preloadTackleModels,
} from '../scene/tackleAssetLoader';
import { useI18n } from '../i18n/I18nContext';

interface Workshop3DPreviewProps {
  kind: 'rod' | 'reel';
  rodSpec?: RodSpec;
  reelSpec?: ReelSpec;
  instance?: OwnedGearInstance | null;
  rarityColor: string;
}

/**
 * Lightweight single-WebGL-context 3D preview for the Workshop (mounted only while
 * CustomizePage is open and LakeScene is unmounted, keeping <= 1 active WebGL context).
 */
export function Workshop3DPreview({
  kind,
  rodSpec,
  reelSpec,
  instance,
  rarityColor,
}: Workshop3DPreviewProps) {
  const { t } = useI18n();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const dragYawRef = useRef(0);
  const dragPitchRef = useRef(0);
  const draggingRef = useRef<number | null>(null);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [assetsReady, setAssetsReady] = useState<boolean>(() => areTackleAssetsReady());
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    preloadTackleModels();
    return onTackleAssetsReady(() => setAssetsReady(true));
  }, []);

  // Initialize Three.js WebGL context once per mount and dispose cleanly on unmount
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(240, host.clientWidth || 320);
    const height = Math.max(150, host.clientHeight || 190);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.className = 'workshop-3d-canvas';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 50);
    camera.position.set(0, 0.16, 2.4);
    camera.lookAt(0, 0, 0);

    // Studio three-point lighting
    const hemi = new THREE.HemisphereLight('#d8e4ff', '#1a1f33', 1.15);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(2.5, 3.2, 3.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#22d3ee', 1.1);
    rim.position.set(-2.8, 1.4, -2.5);
    scene.add(rim);
    const fill = new THREE.DirectionalLight('#a78bfa', 0.65);
    fill.position.set(0, -1.8, 2.0);
    scene.add(fill);

    const group = new THREE.Group();
    scene.add(group);
    modelGroupRef.current = group;

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(200, host.clientWidth);
      const h = Math.max(140, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(host);

    let rafId = 0;
    let lastT = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      elapsed += dt;
      if (draggingRef.current === null) {
        group.rotation.y = Math.sin(elapsed * 0.55) * 0.34 + dragYawRef.current;
        group.rotation.x = Math.sin(elapsed * 0.4) * 0.05 + dragPitchRef.current;
      } else {
        group.rotation.y = dragYawRef.current;
        group.rotation.x = dragPitchRef.current;
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      clearGroup(group);
      modelGroupRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild real 3D rod or reel mesh whenever item / rarity / assetsReady changes
  useEffect(() => {
    const group = modelGroupRef.current;
    if (!group || webglFailed) return;
    clearGroup(group);
    dragYawRef.current = 0;
    dragPitchRef.current = 0;

    const content = new THREE.Group();
    const rarityColorObj = new THREE.Color(rarityColor || '#7c5cfc');

    if (kind === 'rod' && rodSpec) {
      const vis = getRodVisualProfile(rodSpec, instance);

      // Handle from exported Blender GLB (with graceful fallback cylinder if not ready yet)
      const handleObj = assetsReady ? cloneRodHandleModel(rodSpec) : null;
      if (handleObj) {
        content.add(handleObj);
      } else {
        const fbHandle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.017, 0.42, 12),
          new THREE.MeshStandardMaterial({ color: vis.gripHex, roughness: 0.78 })
        );
        fbHandle.rotation.x = Math.PI / 2;
        fbHandle.position.set(0, 0, 0.22);
        content.add(fbHandle);
      }

      // Collinear tapered carbon blank running straight forward along -Z
      const blankLen = 1.68;
      const blank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0028, 0.0105, blankLen, 10),
        new THREE.MeshStandardMaterial({
          color: vis.blankHex,
          metalness: 0.42,
          roughness: 0.28,
        })
      );
      blank.rotation.x = Math.PI / 2;
      blank.position.set(0, 0, -blankLen / 2);
      content.add(blank);

      // Painted high-vis tip accent
      const tipLen = 0.24;
      const tip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0025, 0.004, tipLen, 8),
        new THREE.MeshStandardMaterial({
          color: vis.accentHex,
          emissive: vis.accentHex,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.set(0, 0, -blankLen + tipLen / 2);
      content.add(tip);

      // Reel seat collar & rarity accent ring
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0165, 0.0165, 0.09, 14),
        new THREE.MeshStandardMaterial({
          color: vis.seatHex,
          metalness: 0.68,
          roughness: 0.32,
        })
      );
      seat.rotation.x = Math.PI / 2;
      seat.position.set(0, 0, 0.04);
      content.add(seat);

      const rarityBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.0175, 0.003, 8, 22),
        new THREE.MeshStandardMaterial({
          color: rarityColorObj,
          emissive: rarityColorObj,
          emissiveIntensity: 0.7,
          metalness: 0.75,
          roughness: 0.22,
        })
      );
      rarityBand.position.set(0, 0, -0.015);
      content.add(rarityBand);

      // 6 angled K-frame guides with SiC ceramic inserts & thread-wrap binding collars
      const guideMat = new THREE.MeshStandardMaterial({
        color: vis.guideHex,
        metalness: 0.9,
        roughness: 0.18,
      });
      const sicMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.35,
        roughness: 0.14,
      });
      const wrapMat = new THREE.MeshStandardMaterial({
        color: vis.accentHex,
        metalness: 0.25,
        roughness: 0.42,
      });
      const guideZ = [-0.28, -0.58, -0.88, -1.18, -1.44, -1.67];
      guideZ.forEach((gz, i) => {
        const r = Math.max(0.006, 0.02 - i * 0.0026);
        const legH = Math.max(0.008, 0.032 - i * 0.0044);
        const ringCenterY = -legH - r * 0.55;
        const blankR = 0.0105 - (0.0105 - 0.0028) * Math.min(1, Math.abs(gz) / blankLen);
        const wrapLen = Math.max(0.014, 0.036 - i * 0.0038);

        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(blankR * 1.18, blankR * 1.18, wrapLen, 10),
          wrapMat
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0, gz + wrapLen * 0.28);
        content.add(collar);

        const legSpread = Math.max(0.003, r * 0.52);
        const legLen = Math.hypot(legH + r * 0.3, wrapLen * 0.42);
        const legTilt = Math.atan2(wrapLen * 0.42, legH + r * 0.3);
        for (const side of [-1, 1]) {
          const strut = new THREE.Mesh(
            new THREE.BoxGeometry(0.002, legLen, 0.003),
            guideMat
          );
          strut.position.set(side * legSpread * 0.55, -legH * 0.48 - blankR * 0.4, gz + wrapLen * 0.14);
          strut.rotation.x = legTilt;
          strut.rotation.z = side * -0.22;
          content.add(strut);
        }

        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0019, 8, 20), guideMat);
        ring.position.set(0, ringCenterY, gz);
        content.add(ring);

        const sic = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(0.0035, r * 0.78), 0.0012, 8, 20),
          sicMat
        );
        sic.position.set(0, ringCenterY, gz);
        content.add(sic);
      });

      // Slight hero angle so handle, seat, blank, and guides read clearly in frame
      content.rotation.set(0.08, 1.18, -0.22);
      normalizeAndCenter(content, 2.05);
    } else if (kind === 'reel' && reelSpec) {
      const vis = getReelVisualProfile(reelSpec, 'std', instance);
      const reelObj = assetsReady ? cloneReelModel(reelSpec) : null;
      if (reelObj) {
        content.add(reelObj);
      } else {
        // Fallback silhouette while GLB loads
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.16, 0.2, 16),
          new THREE.MeshStandardMaterial({ color: vis.bodyHex, metalness: 0.55, roughness: 0.35 })
        );
        body.rotation.z = Math.PI / 2;
        content.add(body);
        const spool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.18, 20),
          new THREE.MeshStandardMaterial({ color: vis.spoolHex, metalness: 0.8, roughness: 0.22 })
        );
        spool.position.set(0, 0.06, 0.2);
        spool.rotation.x = Math.PI / 2;
        content.add(spool);
      }

      // Subtle glowing rarity halo ring behind the reel
      const boxPre = new THREE.Box3().setFromObject(content);
      const sizePre = new THREE.Vector3();
      const centerPre = new THREE.Vector3();
      boxPre.getSize(sizePre);
      boxPre.getCenter(centerPre);
      const haloR = Math.max(0.1, Math.max(sizePre.x, sizePre.y, sizePre.z) * 0.62);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(haloR, haloR * 0.018, 10, 48),
        new THREE.MeshStandardMaterial({
          color: rarityColorObj,
          emissive: rarityColorObj,
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0.55,
          roughness: 0.25,
          metalness: 0.7,
        })
      );
      halo.position.copy(centerPre);
      content.add(halo);

      content.rotation.set(0.12, -0.58, 0);
      normalizeAndCenter(content, 1.38);
    }

    group.add(content);
  }, [kind, rodSpec, reelSpec, instance, rarityColor, assetsReady, webglFailed]);

  if (webglFailed) {
    return (
      <div className="workshop-3d-fallback">
        <span>3D Preview Unavailable</span>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="workshop-3d-host"
      onPointerDown={(e) => {
        draggingRef.current = e.pointerId;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (draggingRef.current !== e.pointerId) return;
        const dx = e.clientX - lastPosRef.current.x;
        const dy = e.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
        dragYawRef.current += dx * 0.014;
        dragPitchRef.current = Math.max(-0.65, Math.min(0.65, dragPitchRef.current + dy * 0.008));
      }}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
    >
      <span className="workshop-3d-hint">
        {assetsReady ? t('ws.dragRotate') : t('common.loading')}
      </span>
    </div>
  );
}

function normalizeAndCenter(obj: THREE.Object3D, targetMaxDim: number): void {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;
  obj.scale.multiplyScalar(scale);
  obj.position.sub(center.multiplyScalar(scale));
}

function clearGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry?.dispose();
        if (Array.isArray(node.material)) {
          node.material.forEach((m) => m.dispose());
        } else {
          node.material?.dispose();
        }
      }
    });
  }
}
