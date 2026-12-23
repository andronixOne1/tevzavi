import * as THREE from 'three';
import type { BaseSpeciesId } from '../data/tackle';

interface FishBodyProfile {
  length: number;
  maxHalfHeight: number;
  maxHalfWidth: number;
  dorsalArch: (u: number) => number;
  ventralArch: (u: number) => number;
  widthCurve: (u: number) => number;
  /** Slight vertical spine offset (e.g., pike straight torpedo vs perch humped back) */
  spineCurve: (u: number) => number;
}

const PROFILES: Partial<Record<BaseSpeciesId, FishBodyProfile>> = {
  perch: {
    // Deep-bodied European Perch (Perca fluviatilis): steep forehead, distinct dorsal hump, compressed flanks
    length: 2.32,
    maxHalfHeight: 0.44,
    maxHalfWidth: 0.19,
    dorsalArch: (u) => {
      if (u < 0.06) return Math.pow(u / 0.06, 0.52) * 0.34;
      if (u < 0.24) return 0.34 + ((u - 0.06) / 0.18) * 0.56;
      if (u < 0.44) return 0.90 + Math.sin(((u - 0.24) / 0.20) * Math.PI * 0.65) * 0.12;
      if (u < 0.80) return Math.max(0.14, 0.96 * Math.pow(1 - (u - 0.44) / 0.42, 0.88));
      return 0.14 + Math.max(0, (u - 0.80) / 0.20) * 0.04;
    },
    ventralArch: (u) => {
      if (u < 0.08) return Math.pow(u / 0.08, 0.62) * 0.34;
      if (u < 0.52) return 0.34 + Math.sin(((u - 0.08) / 0.44) * Math.PI * 0.65) * 0.48;
      if (u < 0.82) return Math.max(0.12, 0.78 * Math.pow(1 - (u - 0.52) / 0.34, 0.92));
      return 0.12;
    },
    widthCurve: (u) => {
      if (u < 0.10) return Math.pow(u / 0.10, 0.55) * 0.55;
      if (u < 0.32) return 0.55 + Math.sin(((u - 0.10) / 0.22) * Math.PI * 0.5) * 0.45;
      if (u < 0.78) return Math.max(0.14, Math.pow(1 - (u - 0.32) / 0.52, 0.85));
      return 0.13;
    },
    spineCurve: (u) => Math.sin(u * Math.PI) * 0.035,
  },
  pike: {
    // Sleek ambush torpedo Northern Pike (Esox lucius): long flat duck-bill snout, elongated muscular flanks
    length: 3.15,
    maxHalfHeight: 0.26,
    maxHalfWidth: 0.17,
    dorsalArch: (u) => {
      if (u < 0.13) return Math.pow(u / 0.13, 0.45) * 0.32; // long flat duck-bill snout
      if (u < 0.28) return 0.32 + ((u - 0.13) / 0.15) * 0.58;
      if (u < 0.72) return 0.90 + Math.sin(((u - 0.28) / 0.44) * Math.PI) * 0.08;
      if (u < 0.90) return Math.max(0.16, 0.90 * Math.pow(1 - (u - 0.72) / 0.22, 0.85));
      return 0.16;
    },
    ventralArch: (u) => {
      if (u < 0.14) return Math.pow(u / 0.14, 0.58) * 0.30;
      if (u < 0.68) return 0.30 + Math.sin(((u - 0.14) / 0.54) * Math.PI * 0.75) * 0.60;
      if (u < 0.90) return Math.max(0.15, 0.84 * Math.pow(1 - (u - 0.68) / 0.25, 0.9));
      return 0.15;
    },
    widthCurve: (u) => {
      if (u < 0.15) return Math.pow(u / 0.15, 0.52) * 0.58; // wide flat snout
      if (u < 0.32) return 0.58 + Math.sin(((u - 0.15) / 0.17) * Math.PI * 0.5) * 0.42;
      if (u < 0.82) return Math.max(0.14, Math.pow(1 - (u - 0.32) / 0.56, 0.82));
      return 0.13;
    },
    spineCurve: () => 0,
  },
};

function buildLoftedFishGeometry(profile: FishBodyProfile): THREE.BufferGeometry {
  const rings = 56;
  const segs = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const x = (0.5 - u) * profile.length; // Head at +X, tail at -X
    const dH = profile.dorsalArch(u) * profile.maxHalfHeight;
    const vH = profile.ventralArch(u) * profile.maxHalfHeight;
    let w = profile.widthCurve(u) * profile.maxHalfWidth;
    const spineY = profile.spineCurve(u);

    // Subtle operculum (gill cover) flare around u ≈ 0.20..0.24
    const gillFlare = Math.exp(-Math.pow((u - 0.22) / 0.032, 2)) * 0.016;
    w += gillFlare;

    for (let j = 0; j <= segs; j++) {
      const v = j / segs;
      const theta = v * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Slight dorsal ridge & rounded belly cross-section
      const y = (sinT >= 0 ? sinT * dH : sinT * vH) + spineY;
      // Flatten snout slightly on top for pike
      const zSign = Math.sign(cosT);
      const zPow = Math.pow(Math.abs(cosT), 0.92);
      const z = zSign * zPow * w;

      positions.push(x, y, z);
      // Map v so 0 = dorsal crest, 0.5 = lateral midline, 1 = ventral belly
      const texV = 0.5 - sinT * 0.5;
      uvs.push(u, texV);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const b = (i + 1) * (segs + 1) + j;
      const c = (i + 1) * (segs + 1) + (j + 1);
      const d = i * (segs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createFishTextures(species: BaseSpeciesId): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base bump & wet-slime roughness
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#383838'; // Wet glossy fish skin
  rCtx.fillRect(0, 0, w, h);

  if (species === 'perch') {
    // Realistic European Perch coloration: deep olive-emerald back, brassy-gold flanks, ivory belly
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#16240c');
    grad.addColorStop(0.18, '#2d4515');
    grad.addColorStop(0.38, '#6f8527');
    grad.addColorStop(0.56, '#b5ba4e');
    grad.addColorStop(0.76, '#d9d8a0');
    grad.addColorStop(0.92, '#edece0');
    grad.addColorStop(1.0, '#f4f2ea');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 7 iconic dark forked vertical tiger bars with soft feathered edges
    const barPositions = [0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81];
    for (let idx = 0; idx < barPositions.length; idx++) {
      const bx = barPositions[idx] * w;
      const bw = (idx === 1 || idx === 2 ? 44 : 34);
      const barH = h * (0.64 + (idx % 2) * 0.08);
      const barGrad = ctx.createLinearGradient(bx, 0, bx, barH);
      barGrad.addColorStop(0, 'rgba(12, 20, 8, 0.90)');
      barGrad.addColorStop(0.55, 'rgba(18, 28, 12, 0.72)');
      barGrad.addColorStop(1, 'rgba(22, 34, 14, 0)');
      ctx.fillStyle = barGrad;

      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.58, 0);
      ctx.lineTo(bx + bw * 0.58, 0);
      ctx.quadraticCurveTo(bx + bw * 0.35, barH * 0.55, bx + 4, barH);
      ctx.quadraticCurveTo(bx - bw * 0.35, barH * 0.55, bx - bw * 0.58, 0);
      ctx.fill();
    }

    // Subtle orange-amber tint near cheek/pectoral area
    const cheekGrad = ctx.createRadialGradient(w * 0.21, h * 0.66, 8, w * 0.21, h * 0.66, 75);
    cheekGrad.addColorStop(0, 'rgba(217, 119, 6, 0.28)');
    cheekGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = cheekGrad;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Realistic Northern Pike (Esox lucius): deep marsh-olive back, mottled jade flanks, cream belly
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#142614');
    grad.addColorStop(0.22, '#244020');
    grad.addColorStop(0.45, '#3b5c2d');
    grad.addColorStop(0.66, '#5f7a44');
    grad.addColorStop(0.84, '#b8bfa0');
    grad.addColorStop(0.95, '#e8e7db');
    grad.addColorStop(1.0, '#f2f1e8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Classic horizontal rows of elongated pale yellow-cream bean/chain spots
    for (let row = 0; row < 7; row++) {
      const yBase = h * (0.20 + row * 0.095);
      for (let col = 0; col < 28; col++) {
        const xPos = w * (0.25 + col * 0.0255) + (row % 2) * 14;
        if (xPos > w * 0.94) continue;
        const rx = 8 + ((col * 17 + row * 11) % 8);
        const ry = 3.2 + ((col * 7 + row * 5) % 3);
        const tilt = ((row + col) % 3 - 1) * 0.12;
        ctx.fillStyle =
          row < 2 ? 'rgba(210, 224, 145, 0.56)' : 'rgba(236, 240, 178, 0.68)';
        ctx.beginPath();
        ctx.ellipse(xPos, yBase + Math.sin(col * 0.9 + row) * 4, rx, ry, tilt, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle dark olive reticulation over the upper back
    ctx.strokeStyle = 'rgba(14, 28, 14, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      const sx = w * (0.18 + (i / 40) * 0.75);
      const sy = h * (0.04 + ((i * 29) % 24) / 100);
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + (i % 7), 0, Math.PI * 1.4);
      ctx.stroke();
    }
  }

  // Overlapping realistic ctenoid/cycloid fish scales on body (u > 0.22)
  const scaleStepX = species === 'perch' ? 16 : 12;
  const scaleStepY = species === 'perch' ? 14 : 10;
  for (let row = 0; row < h / scaleStepY; row++) {
    const sy = row * scaleStepY;
    for (let col = Math.floor((w * 0.22) / scaleStepX); col < (w * 0.96) / scaleStepX; col++) {
      const sx = col * scaleStepX + (row % 2) * (scaleStepX * 0.5);
      // Scale rim highlight + dark edge on albedo
      ctx.strokeStyle = 'rgba(255, 255, 235, 0.14)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, scaleStepY * 0.56, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(10, 18, 8, 0.16)';
      ctx.beginPath();
      ctx.arc(sx + 1, sy + 1, scaleStepY * 0.54, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.stroke();

      // Scale relief on bump map
      bCtx.strokeStyle = '#c8c8c8';
      bCtx.lineWidth = 1.6;
      bCtx.beginPath();
      bCtx.arc(sx, sy, scaleStepY * 0.54, -Math.PI * 0.45, Math.PI * 0.45);
      bCtx.stroke();

      bCtx.strokeStyle = '#404040';
      bCtx.lineWidth = 1.1;
      bCtx.beginPath();
      bCtx.arc(sx + 1.5, sy, scaleStepY * 0.52, -Math.PI * 0.4, Math.PI * 0.4);
      bCtx.stroke();
    }
  }

  // Lateral line running along upper-mid flank
  ctx.strokeStyle = species === 'perch' ? 'rgba(25, 36, 12, 0.42)' : 'rgba(220, 235, 165, 0.35)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.23, h * 0.36);
  ctx.bezierCurveTo(w * 0.44, h * 0.30, w * 0.68, h * 0.44, w * 0.92, h * 0.49);
  ctx.stroke();

  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 2.5;
  bCtx.beginPath();
  bCtx.moveTo(w * 0.23, h * 0.36);
  bCtx.bezierCurveTo(w * 0.44, h * 0.30, w * 0.68, h * 0.44, w * 0.92, h * 0.49);
  bCtx.stroke();

  // Anatomical gill cover (operculum) curved seam + preopercle ridge
  const gillX = species === 'pike' ? w * 0.235 : w * 0.225;
  ctx.strokeStyle = 'rgba(10, 14, 8, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gillX, h * 0.22);
  ctx.quadraticCurveTo(gillX + 28, h * 0.52, gillX - 18, h * 0.84);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 250, 220, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gillX - 4, h * 0.23);
  ctx.quadraticCurveTo(gillX + 23, h * 0.52, gillX - 22, h * 0.83);
  ctx.stroke();

  bCtx.strokeStyle = '#181818';
  bCtx.lineWidth = 7;
  bCtx.beginPath();
  bCtx.moveTo(gillX, h * 0.22);
  bCtx.quadraticCurveTo(gillX + 28, h * 0.52, gillX - 18, h * 0.84);
  bCtx.stroke();

  // Mouth cleft line along jaw
  const mouthEndX = species === 'pike' ? w * 0.145 : w * 0.095;
  ctx.strokeStyle = 'rgba(12, 14, 10, 0.78)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.008, h * 0.54);
  ctx.quadraticCurveTo(mouthEndX * 0.55, h * 0.58, mouthEndX, h * 0.61);
  ctx.stroke();

  // Slightly drier specular variance near head plates
  rCtx.fillStyle = '#4c4c4c';
  rCtx.fillRect(0, 0, w * 0.21, h);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  return { map, bumpMap, roughnessMap };
}

function createRayedFinTexture(
  baseHex: string,
  tipHex: string,
  rayHex: string,
  hasBlackSpot = false
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.75, tipHex);
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Delicate anatomical fin rays
  ctx.strokeStyle = rayHex;
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 16; i++) {
    const x0 = (i / 15) * w;
    ctx.beginPath();
    ctx.moveTo(x0, h);
    ctx.lineTo(x0 * 0.92 + w * 0.04, 4);
    ctx.stroke();
  }

  // Iconic black spot on rear of Perch first spiny dorsal fin
  if (hasBlackSpot) {
    const spot = ctx.createRadialGradient(w * 0.82, h * 0.52, 4, w * 0.82, h * 0.52, 42);
    spot.addColorStop(0, 'rgba(10, 12, 10, 0.95)');
    spot.addColorStop(0.65, 'rgba(12, 16, 12, 0.82)');
    spot.addColorStop(1, 'rgba(12, 16, 12, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFinMesh(
  points: Array<[number, number]>,
  texture: THREE.CanvasTexture,
  opacity = 0.86,
  thickness = 0.012
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -thickness / 2);

  // Normalize UVs across shape bounds for clean fin rays
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  const pos = geom.attributes.position;
  const uvArr = new Float32Array(pos.count * 2);
  const dx = Math.max(0.01, bb.max.x - bb.min.x);
  const dy = Math.max(0.01, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    uvArr[i * 2] = (pos.getX(i) - bb.min.x) / dx;
    uvArr[i * 2 + 1] = (pos.getY(i) - bb.min.y) / dy;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.35,
    metalness: 0.08,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geom, mat);
}

/**
 * Builds a realistic, anatomically detailed 3D Perch or Pike showcase model
 * with overlapping scale bump/roughness maps, gill flares, rayed translucent fins,
 * glossy multi-layered eyes, and an articulated forked caudal tail pivot.
 */
export function buildShowcaseFishModel(species: BaseSpeciesId): {
  root: THREE.Group;
  tailPivot: THREE.Group;
} {
  const root = new THREE.Group();
  const profile = PROFILES[species] ?? PROFILES.perch!;

  // 1. High-resolution lofted fish body with scale bump & wet roughness maps
  const bodyGeom = buildLoftedFishGeometry(profile);
  const { map, bumpMap, roughnessMap } = createFishTextures(species);
  const bodyMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.022,
    roughnessMap,
    roughness: 0.32,
    metalness: 0.24,
  });
  const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
  root.add(bodyMesh);

  // 2. Multi-layered glossy 3D eyes (gold/amber iris, dark pupil, wet clear cornea)
  const eyeX = species === 'pike' ? profile.length * 0.31 : profile.length * 0.38;
  const eyeY = species === 'pike' ? 0.08 : 0.115;
  const eyeZ = profile.maxHalfWidth * (species === 'pike' ? 0.64 : 0.62);
  const eyeRadius = species === 'pike' ? 0.052 : 0.068;

  const irisMat = new THREE.MeshStandardMaterial({
    color: species === 'perch' ? '#f59e0b' : '#eab308',
    roughness: 0.18,
    metalness: 0.35,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#05070a',
    roughness: 0.05,
    metalness: 0.2,
  });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.28,
    roughness: 0.02,
    metalness: 0.0,
    clearcoat: 1.0,
  });

  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(eyeX, eyeY, side * eyeZ);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 20, 16), irisMat);
    iris.scale.set(1.0, 1.0, 0.58);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.56, 16, 12), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.52);
    pupil.position.z = side * eyeRadius * 0.28;
    eyeGrp.add(pupil);

    const cornea = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 1.06, 16, 12), corneaMat);
    cornea.scale.set(1.0, 1.0, 0.64);
    cornea.position.z = side * eyeRadius * 0.06;
    eyeGrp.add(cornea);

    root.add(eyeGrp);
  }

  // 3. Species-accurate rayed translucent fins
  if (species === 'perch') {
    const spinyDorsalTex = createRayedFinTexture('#5b6b2c', '#9ca852', 'rgba(20,28,10,0.65)', true);
    const softDorsalTex = createRayedFinTexture('#6d7a34', '#b4ba5c', 'rgba(30,38,14,0.5)');
    const redFinTex = createRayedFinTexture('#b91c1c', '#ef4444', 'rgba(120,20,10,0.55)');

    // Prominent spiny first dorsal fin with iconic black rear spot
    const dorsal1 = makeFinMesh(
      [
        [0.44, 0.33],
        [0.36, 0.68],
        [0.18, 0.72],
        [-0.02, 0.66],
        [-0.22, 0.54],
        [-0.24, 0.30],
      ],
      spinyDorsalTex,
      0.88
    );
    root.add(dorsal1);

    // Second soft dorsal fin
    const dorsal2 = makeFinMesh(
      [
        [-0.28, 0.29],
        [-0.34, 0.54],
        [-0.58, 0.48],
        [-0.70, 0.20],
      ],
      softDorsalTex,
      0.84
    );
    root.add(dorsal2);

    // Vivid crimson-red anal fin
    const anal = makeFinMesh(
      [
        [-0.26, -0.25],
        [-0.36, -0.52],
        [-0.60, -0.45],
        [-0.68, -0.17],
      ],
      redFinTex,
      0.92
    );
    root.add(anal);

    // Vivid crimson paired pectoral & pelvic fins
    for (const side of [-1, 1]) {
      const pect = makeFinMesh(
        [
          [0, 0],
          [-0.22, -0.04],
          [-0.38, -0.20],
          [-0.14, -0.24],
        ],
        redFinTex,
        0.86,
        0.008
      );
      pect.position.set(0.42, -0.12, side * 0.155);
      pect.rotation.y = side * 0.44;
      pect.rotation.x = side * 0.24;
      root.add(pect);

      const pelv = makeFinMesh(
        [
          [0, 0],
          [-0.18, -0.26],
          [-0.34, -0.20],
          [-0.10, -0.02],
        ],
        redFinTex,
        0.92,
        0.008
      );
      pelv.position.set(0.32, -0.29, side * 0.065);
      pelv.rotation.x = side * 0.34;
      root.add(pelv);
    }
  } else {
    // Northern Pike: set-back dorsal & anal fins (characteristic rocket-launch ambush silhouette)
    const pikeFinTex = createRayedFinTexture('#5c3d1e', '#b45309', 'rgba(36,22,8,0.65)');
    const pikePectTex = createRayedFinTexture('#6e4c24', '#c26d24', 'rgba(42,26,10,0.52)');

    const dorsal = makeFinMesh(
      [
        [-0.64, 0.16],
        [-0.78, 0.44],
        [-1.12, 0.39],
        [-1.18, 0.12],
      ],
      pikeFinTex,
      0.88
    );
    root.add(dorsal);

    const anal = makeFinMesh(
      [
        [-0.68, -0.15],
        [-0.82, -0.40],
        [-1.12, -0.35],
        [-1.18, -0.11],
      ],
      pikeFinTex,
      0.88
    );
    root.add(anal);

    for (const side of [-1, 1]) {
      const pect = makeFinMesh(
        [
          [0, 0],
          [-0.24, -0.06],
          [-0.36, -0.22],
          [-0.12, -0.22],
        ],
        pikePectTex,
        0.84,
        0.008
      );
      pect.position.set(0.76, -0.11, side * 0.14);
      pect.rotation.y = side * 0.45;
      pect.rotation.x = side * 0.28;
      root.add(pect);

      const pelv = makeFinMesh(
        [
          [0, 0],
          [-0.18, -0.24],
          [-0.32, -0.16],
          [-0.10, -0.02],
        ],
        pikePectTex,
        0.86,
        0.008
      );
      pelv.position.set(-0.04, -0.20, side * 0.085);
      pelv.rotation.x = side * 0.36;
      root.add(pelv);
    }
  }

  // 4. Articulated deeply forked caudal tail fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-profile.length * 0.49, 0, 0);
  const tailTex =
    species === 'perch'
      ? createRayedFinTexture('#991b1b', '#dc2626', 'rgba(80,12,10,0.58)')
      : createRayedFinTexture('#4a351c', '#9a4414', 'rgba(28,16,8,0.62)');

  const tailH = species === 'perch' ? 0.44 : 0.39;
  const tailL = species === 'perch' ? 0.56 : 0.64;
  const tailFin = makeFinMesh(
    [
      [0.05, 0.09],
      [-tailL * 0.88, tailH],
      [-tailL, tailH * 0.72],
      [-tailL * 0.42, 0],
      [-tailL, -tailH * 0.72],
      [-tailL * 0.88, -tailH],
      [0.05, -0.09],
    ],
    tailTex,
    0.9,
    0.014
  );
  tailPivot.add(tailFin);
  root.add(tailPivot);

  return { root, tailPivot };
}
