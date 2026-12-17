import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Award, Check, MapPin, Ruler, Scale, Thermometer, Waves } from 'lucide-react';
import type { BaseSpeciesId } from '../data/tackle';
import { buildShowcaseFishModel } from '../scene/fishModelBuilder';

export interface CaughtFishDetails {
  speciesName: string;
  baseSpecies: BaseSpeciesId;
  lengthCm: number;
  weightKg: number;
  isTrophy: boolean;
  lureName: string;
  rigName: string;
  rodName: string;
  reelName: string;
  braidLabel: string;
  leaderName: string;
  spotLabel: string;
  depthM: number;
  waterTempC: number;
  weatherLabel: string;
  timestamp: string;
}

interface CatchShowcaseModalProps {
  fish: CaughtFishDetails;
  onRelease: () => void;
}

const SCIENTIFIC_NAME: Record<BaseSpeciesId, string> = {
  perch: 'Perca fluviatilis',
  pike: 'Esox lucius',
  zander: 'Sander lucioperca',
};

export const CatchShowcaseModal: React.FC<CatchShowcaseModalProps> = ({ fish, onRelease }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dragYawRef = useRef(0);
  const pointerDownRef = useRef<number | null>(null);
  const lastXRef = useRef(0);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(200, container.clientHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 0.35, 4.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.4);
    keyLight.position.set(3.5, 4.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.5);
    rimLight.position.set(-4.0, 1.5, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#fde68a', 0.75);
    fillLight.position.set(-2.5, -2.0, 2.5);
    scene.add(fillLight);

    const { root: fishModel, tailPivot } = buildShowcaseFishModel(fish.baseSpecies);
    const displayScale = fish.baseSpecies === 'pike' ? 0.92 : fish.baseSpecies === 'zander' ? 1.0 : 1.08;
    fishModel.scale.setScalar(displayScale);
    scene.add(fishModel);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      fishModel.rotation.y = t * 0.65 + dragYawRef.current;
      fishModel.rotation.z = Math.sin(t * 1.4) * 0.05;
      fishModel.position.y = Math.sin(t * 2.1) * 0.06;
      tailPivot.rotation.y = Math.sin(t * 5.2) * 0.2;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fish.baseSpecies]);

  return (
    <div className="catch-modal-backdrop" onClick={onRelease}>
      <div className="catch-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="catch-modal-head">
          <div>
            <div className="catch-title-row">
              <h2>{fish.speciesName}</h2>
              {fish.isTrophy && (
                <span className="trophy-badge">
                  <Award size={12} /> TROPHY
                </span>
              )}
            </div>
            <span className="catch-sci">{SCIENTIFIC_NAME[fish.baseSpecies]}</span>
          </div>
          <span className="catch-time-pill">{fish.timestamp}</span>
        </div>

        <div
          ref={mountRef}
          className="catch-3d-stage"
          onPointerDown={(e) => {
            pointerDownRef.current = e.pointerId;
            lastXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (pointerDownRef.current !== e.pointerId) return;
            dragYawRef.current += (e.clientX - lastXRef.current) * 0.012;
            lastXRef.current = e.clientX;
          }}
          onPointerUp={() => {
            pointerDownRef.current = null;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = null;
          }}
        >
          <span className="catch-3d-hint">Drag to inspect 3D model</span>
        </div>

        <div className="catch-metrics-row">
          <div className="catch-metric-box">
            <span className="stat-label inline-icon">
              <Ruler size={11} /> Length
            </span>
            <strong className="catch-metric-val">{fish.lengthCm} cm</strong>
          </div>
          <div className="catch-metric-box">
            <span className="stat-label inline-icon">
              <Scale size={11} /> Weight
            </span>
            <strong className="catch-metric-val text-emerald-400">
              {fish.weightKg.toFixed(2)} kg
            </strong>
          </div>
          <div className="catch-metric-box">
            <span className="stat-label inline-icon">
              <Waves size={11} /> Depth
            </span>
            <strong className="catch-metric-val">{fish.depthM.toFixed(1)} m</strong>
          </div>
        </div>

        <div className="catch-details-grid">
          <div className="catch-detail-item">
            <span>Lure &amp; Rig</span>
            <strong>
              {fish.lureName} ({fish.rigName})
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>Rod &amp; Reel</span>
            <strong>
              {fish.rodName} · {fish.reelName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span>Line &amp; Leader</span>
            <strong>
              {fish.braidLabel} · {fish.leaderName}
            </strong>
          </div>
          <div className="catch-detail-item">
            <span className="inline-icon">
              <MapPin size={10} /> Spot &amp; Conditions
            </span>
            <strong>
              {fish.spotLabel} · <Thermometer size={10} style={{ display: 'inline', verticalAlign: -1 }} />
              {fish.waterTempC}°C {fish.weatherLabel}
            </strong>
          </div>
        </div>

        <button className="btn-primary full" onClick={onRelease}>
          <Check size={17} /> Release &amp; Continue Fishing
        </button>
      </div>
    </div>
  );
};
