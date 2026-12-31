import * as THREE from 'three';
import {
  getReelVisualProfile,
  getRodVisualProfile,
  type BraidSpec,
  type LeaderSpec,
  type LureSpec,
  type ReelSpec,
  type RigSpec,
  type RodSpec,
  type WeightSpec,
} from '../data/tackle';
import { getLureColorById } from '../data/lureColors';
import type { OwnedGearInstance } from '../data/rpgItems';
import {
  cloneLureModel,
  cloneReelModel,
  cloneRodHandleModel,
} from './tackleAssetLoader';

export type Item3DVisualSpec =
  | { kind: 'rod'; spec: RodSpec; instance?: OwnedGearInstance | null }
  | { kind: 'reel'; spec: ReelSpec; instance?: OwnedGearInstance | null }
  | { kind: 'braid'; spec: BraidSpec }
  | { kind: 'lure'; spec: LureSpec; colorId?: string }
  | { kind: 'leader'; spec: LeaderSpec }
  | { kind: 'rig'; spec: RigSpec }
  | { kind: 'weight'; spec: WeightSpec };

export function clearThreeGroup(group: THREE.Group): void {
  const disposeObj = (obj: THREE.Object3D) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        m?.dispose?.();
      }
    }
  };
  while (group.children.length > 0) {
    const child = group.children[0];
    child.traverse(disposeObj);
    group.remove(child);
  }
}

export function normalizeAndCenterGroup(root: THREE.Object3D, targetMaxDim: number): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;
  root.scale.multiplyScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
}

function getBraidTintHex(braid: BraidSpec): number {
  const s = `${braid.brand} ${braid.series} ${braid.label}`.toLowerCase();
  if (s.includes('pitbull')) return 0x84cc16;
  if (s.includes('avani') || s.includes('smp')) return 0x38bdf8;
  if (s.includes('ygk') || s.includes('x-braid')) return 0x22d3ee;
  if (s.includes('finesse') || s.includes('light')) return 0xf472b6;
  if (braid.pe >= 3.0) return 0x94a3b8;
  return 0x2dd4bf;
}

function buildProceduralLureFallback(lure: LureSpec, primaryHex: string, secondaryHex: string): THREE.Group {
  const g = new THREE.Group();
  const primMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex),
    emissive: new THREE.Color(primaryHex),
    emissiveIntensity: 0.14,
    roughness: lure.category === 'spoon' ? 0.22 : 0.42,
    metalness: lure.category === 'spoon' ? 0.88 : 0.12,
  });
  const secMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(secondaryHex),
    roughness: 0.35,
    metalness: 0.25,
  });

  if (lure.category === 'spoon') {
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), primMat);
    blade.scale.set(1.85, 0.26, 0.72);
    g.add(blade);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.018, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
    );
    ring.position.set(0.55, 0, 0);
    g.add(ring);
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.72, 8, 16), primMat);
    body.rotation.z = Math.PI / 2;
    body.scale.set(1, 1, 0.72);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 10), secMat);
    tail.rotation.z = Math.PI / 2;
    tail.position.set(-0.56, 0, 0);
    tail.scale.set(1, 1, 0.28);
    g.add(tail);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
    const eyeGlow = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.4 });
    [-0.1, 0.1].forEach((ez) => {
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeGlow);
      e1.position.set(0.36, 0.04, ez);
      g.add(e1);
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
      p1.position.set(0.38, 0.04, ez * 1.15);
      g.add(p1);
    });
  }
  return g;
}

export function buildItem3DGroup(
  item: Item3DVisualSpec,
  accentColor: string,
  assetsReady: boolean
): THREE.Group {
  const content = new THREE.Group();
  const accent = new THREE.Color(accentColor || '#7c5cfc');

  if (item.kind === 'rod') {
    const vis = getRodVisualProfile(item.spec, item.instance);
    const handleObj = assetsReady ? cloneRodHandleModel(item.spec) : null;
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

    const dimNorm = Math.max(
      0,
      Math.min(1, Math.log10(Math.max(1, item.spec.maxTestG)) / Math.log10(80))
    );
    const blankScale = 0.44 + dimNorm * 0.56;
    const guideScale = 0.46 + dimNorm * 0.54;

    const blankLen = 1.68;
    const blank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0028 * blankScale, 0.0105 * blankScale, blankLen, 10),
      new THREE.MeshStandardMaterial({ color: vis.blankHex, metalness: 0.42, roughness: 0.28 })
    );
    blank.rotation.x = Math.PI / 2;
    blank.position.set(0, 0, -blankLen / 2);
    content.add(blank);

    const tipLen = 0.24;
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0025 * blankScale, 0.004 * blankScale, tipLen, 8),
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

    const seat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0165, 0.0165, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: vis.seatHex, metalness: 0.68, roughness: 0.32 })
    );
    seat.rotation.x = Math.PI / 2;
    seat.position.set(0, 0, 0.04);
    content.add(seat);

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
      const r = Math.max(0.006, 0.02 - i * 0.0026) * guideScale;
      const legH = Math.max(0.008, 0.032 - i * 0.0044) * guideScale;
      const ringCenterY = -legH - r * 0.55;
      const blankR = (0.0105 - (0.0105 - 0.0028) * Math.min(1, Math.abs(gz) / blankLen)) * blankScale;
      const wrapLen = Math.max(0.014, 0.036 - i * 0.0038) * guideScale;

      // Metallic thread-wrap binding collar on the blank
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(blankR * 1.18, blankR * 1.18, wrapLen, 10),
        wrapMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0, gz + wrapLen * 0.28);
      content.add(collar);

      // Angled K-frame dual legs (primary swept strut + bracing strut)
      const legSpread = Math.max(0.003, r * 0.52);
      const legLen = Math.hypot(legH + r * 0.3, wrapLen * 0.42);
      const legTilt = Math.atan2(wrapLen * 0.42, legH + r * 0.3);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.002 * guideScale, legLen, 0.003 * guideScale),
          guideMat
        );
        strut.position.set(side * legSpread * 0.55, -legH * 0.48 - blankR * 0.4, gz + wrapLen * 0.14);
        strut.rotation.x = legTilt;
        strut.rotation.z = side * -0.22;
        content.add(strut);
      }

      // Outer metallic guide frame + dark SiC ceramic inner ring insert
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.0019 * guideScale, 8, 20),
        guideMat
      );
      ring.position.set(0, ringCenterY, gz);
      content.add(ring);

      const sic = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(0.0035, r * 0.78), 0.0012 * guideScale, 8, 20),
        sicMat
      );
      sic.position.set(0, ringCenterY, gz);
      content.add(sic);
    });

    content.rotation.set(0.08, 1.18, -0.22);
    normalizeAndCenterGroup(content, 2.05);
    return content;
  }

  if (item.kind === 'reel') {
    const vis = getReelVisualProfile(item.spec, 'std', item.instance);
    const reelObj = assetsReady ? cloneReelModel(item.spec) : null;
    if (reelObj) {
      content.add(reelObj);
    } else {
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
    content.rotation.set(0.12, -0.58, 0);
    normalizeAndCenterGroup(content, 1.42);
    return content;
  }

  if (item.kind === 'lure') {
    const col = getLureColorById(item.colorId ?? item.spec.defaultColorId, item.spec.category);
    const lureObj = assetsReady ? cloneLureModel(item.spec, col.primaryHex) : null;
    if (lureObj) {
      content.add(lureObj);
    } else {
      content.add(buildProceduralLureFallback(item.spec, col.primaryHex, col.secondaryHex));
    }
    content.rotation.set(0.14, -0.65, 0.08);
    normalizeAndCenterGroup(content, 1.58);
    return content;
  }

  if (item.kind === 'braid') {
    const lineHex = getBraidTintHex(item.spec);
    const flangeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.82,
      roughness: 0.26,
    });
    const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.07, 28), flangeMat);
    topFlange.position.y = 0.34;
    content.add(topFlange);
    const botFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.07, 28), flangeMat);
    botFlange.position.y = -0.34;
    content.add(botFlange);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.62, 28),
      new THREE.MeshStandardMaterial({
        color: lineHex,
        emissive: lineHex,
        emissiveIntensity: 0.14,
        roughness: 0.58,
        metalness: 0.12,
      })
    );
    content.add(core);

    const lineMat = new THREE.MeshStandardMaterial({ color: lineHex, roughness: 0.5 });
    for (let i = -3; i <= 3; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.468, 0.018, 6, 28), lineMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = i * 0.08;
      content.add(wrap);
    }

    const accentRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.565, 0.022, 8, 32),
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.6,
        metalness: 0.72,
        roughness: 0.24,
      })
    );
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.34;
    content.add(accentRing);

    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.78, 20),
      new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.7 })
    );
    content.add(bore);

    content.rotation.set(0.48, -0.5, 0.18);
    normalizeAndCenterGroup(content, 1.35);
    return content;
  }

  if (item.kind === 'leader') {
    const isSteel = item.spec.category === 'string_steel' || item.spec.pikeBiteOffChance === 0;
    const flangeMat = new THREE.MeshStandardMaterial({
      color: isSteel ? 0x334155 : 0x64748b,
      metalness: 0.68,
      roughness: 0.3,
      transparent: !isSteel,
      opacity: isSteel ? 1 : 0.78,
    });
    const topF = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.055, 24), flangeMat);
    topF.position.y = 0.14;
    content.add(topF);
    const botF = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.055, 24), flangeMat);
    botF.position.y = -0.14;
    content.add(botF);

    const coilMat = new THREE.MeshStandardMaterial({
      color: isSteel ? 0x94a3b8 : 0x7dd3fc,
      metalness: isSteel ? 0.92 : 0.2,
      roughness: isSteel ? 0.22 : 0.16,
      transparent: !isSteel,
      opacity: isSteel ? 1 : 0.78,
    });
    for (let i = -2; i <= 2; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.032, 8, 26), coilMat);
      t.rotation.x = Math.PI / 2;
      t.position.y = i * 0.05;
      content.add(t);
    }

    const swivel = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.025, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 })
    );
    swivel.position.set(0.54, 0, 0);
    swivel.rotation.y = Math.PI / 2;
    content.add(swivel);

    content.rotation.set(0.42, -0.45, 0.15);
    normalizeAndCenterGroup(content, 1.32);
    return content;
  }

  if (item.kind === 'rig') {
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.18,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: accent.clone().lerp(new THREE.Color(0x94a3b8), 0.55),
      metalness: 0.8,
      roughness: 0.28,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), headMat);
    head.position.set(-0.34, 0.05, 0);
    content.add(head);

    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 14), metalMat);
    eye.position.set(-0.34, 0.31, 0);
    content.add(eye);

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.72, 10), metalMat);
    shank.rotation.z = Math.PI / 2;
    shank.position.set(0.12, 0.05, 0);
    content.add(shank);

    const bend = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.026, 8, 18, Math.PI * 1.15),
      metalMat
    );
    bend.position.set(0.46, -0.17, 0);
    bend.rotation.z = -Math.PI * 0.55;
    content.add(bend);

    content.rotation.set(0.2, -0.55, 0.12);
    normalizeAndCenterGroup(content, 1.45);
    return content;
  }

  // weight (tungsten / lead sinker)
  const scaleFactor = 0.82 + Math.min(0.45, Math.sqrt(Math.max(1, item.spec.grams)) * 0.075);
  const sinkerMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.84,
    roughness: 0.3,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.36 * scaleFactor, 20, 16), sinkerMat);
  body.scale.set(0.88, 1.18, 0.88);
  content.add(body);
  const neck = new THREE.Mesh(
    new THREE.ConeGeometry(0.2 * scaleFactor, 0.28 * scaleFactor, 16),
    sinkerMat
  );
  neck.position.y = 0.42 * scaleFactor;
  content.add(neck);
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.94,
    roughness: 0.16,
  });
  const topEye = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 16), wireMat);
  topEye.position.y = 0.58 * scaleFactor;
  content.add(topEye);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.32 * scaleFactor, 0.018, 8, 24),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.24,
    })
  );
  band.rotation.x = Math.PI / 2;
  content.add(band);

  content.rotation.set(0.22, -0.4, 0.12);
  normalizeAndCenterGroup(content, 1.28);
  return content;
}
