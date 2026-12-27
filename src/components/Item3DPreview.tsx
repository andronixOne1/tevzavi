import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  areTackleAssetsReady,
  onTackleAssetsReady,
  preloadTackleModels,
} from '../scene/tackleAssetLoader';
import {
  buildItem3DGroup,
  clearThreeGroup,
  type Item3DVisualSpec,
} from '../scene/itemModelBuilder';

interface Item3DPreviewProps {
  item: Item3DVisualSpec;
  accentColor: string;
}

export function Item3DPreview({ item, accentColor }: Item3DPreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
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

    const width = Math.max(220, host.clientWidth || 320);
    const height = Math.max(150, host.clientHeight || 184);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 50);
    camera.position.set(0, 0.14, 2.35);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight('#dce8ff', '#1a2034', 1.2));
    const key = new THREE.DirectionalLight('#ffffff', 2.05);
    key.position.set(2.5, 3.2, 3.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#22d3ee', 1.15);
    rim.position.set(-2.8, 1.4, -2.5);
    scene.add(rim);
    const fill = new THREE.DirectionalLight('#a78bfa', 0.65);
    fill.position.set(0, -1.8, 2.0);
    scene.add(fill);

    const group = new THREE.Group();
    scene.add(group);
    groupRef.current = group;

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(180, host.clientWidth);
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
        group.rotation.y = Math.sin(elapsed * 0.65) * 0.42 + dragYawRef.current;
        group.rotation.x = Math.sin(elapsed * 0.42) * 0.05 + dragPitchRef.current;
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
      clearThreeGroup(group);
      groupRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const group = groupRef.current;
    if (!group || webglFailed) return;
    clearThreeGroup(group);
    dragYawRef.current = 0;
    dragPitchRef.current = 0;
    group.add(buildItem3DGroup(item, accentColor, assetsReady));
  }, [item, accentColor, assetsReady, webglFailed]);

  if (webglFailed) {
    return null;
  }

  return (
    <div
      ref={hostRef}
      style={{ width: '100%', height: '100%', position: 'relative', zIndex: 2 }}
      onPointerDown={(e) => {
        draggingRef.current = e.pointerId;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerMove={(e) => {
        if (draggingRef.current !== e.pointerId) return;
        const dx = e.clientX - lastPosRef.current.x;
        const dy = e.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
        dragYawRef.current += dx * 0.014;
        dragPitchRef.current = Math.max(-0.85, Math.min(0.85, dragPitchRef.current + dy * 0.01));
      }}
      onPointerUp={(e) => {
        if (draggingRef.current === e.pointerId) draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
    />
  );
}
