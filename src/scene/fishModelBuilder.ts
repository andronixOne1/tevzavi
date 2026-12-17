import * as THREE from 'three';
import type { BaseSpeciesId } from '../data/tackle';

/**
 * Generates high-resolution painted CanvasTextures for Perch, Pike, and Zander
 * with realistic scales, lateral lines, tiger stripes / mottled spots, and wet sheen.
 */
function createFishSkinTexture(species: BaseSpeciesId): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  if (species === 'perch') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#1e3a1e');
    grad.addColorStop(0.28, '#3f6a26');
    grad.addColorStop(0.55, '#89a338');
    grad.addColorStop(0.78, '#d4d9a8');
    grad.addColorStop(1.0, '#f1f5ec');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const bars = [0.22, 0.32, 0.43, 0.54, 0.65, 0.76, 0.85];
    for (const bx of bars) {
      const cx = bx * w;
      const bw = 18 + Math.sin(bx * 10) * 5;
      const barGrad = ctx.createLinearGradient(cx, 0, cx, h * 0.72);
      barGrad.addColorStop(0, 'rgba(12, 24, 14, 0.82)');
      barGrad.addColorStop(0.65, 'rgba(18, 34, 18, 0.68)');
      barGrad.addColorStop(1, 'rgba(18, 34, 18, 0)');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.moveTo(cx - bw, 0);
      ctx.lineTo(cx + bw, 0);
      ctx.lineTo(cx + bw * 0.3, h * 0.72);
      ctx.lineTo(cx - bw * 0.3, h * 0.72);
      ctx.closePath();
      ctx.fill();
    }
  } else if (species === 'pike') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#18331c');
    grad.addColorStop(0.32, '#2d5228');
    grad.addColorStop(0.62, '#537338');
    grad.addColorStop(0.84, '#c7cf9f');
    grad.addColorStop(1.0, '#eff2e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    let s = 42;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let row = 0; row < 5; row++) {
      const ry = h * (0.24 + row * 0.115);
      for (let col = 0; col < 18; col++) {
        const rx = w * (0.14 + col * 0.047) + (rand() - 0.5) * 8;
        ctx.fillStyle = 'rgba(235, 238, 178, 0.62)';
        ctx.beginPath();
        ctx.ellipse(rx, ry + (rand() - 0.5) * 6, 7 + rand() * 5, 3 + rand() * 2, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#2a3330');
    grad.addColorStop(0.28, '#556358');
    grad.addColorStop(0.54, '#9aa8a4');
    grad.addColorStop(0.76, '#d8e0df');
    grad.addColorStop(1.0, '#f8fafc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 9; i++) {
      const cx = w * (0.18 + i * 0.082);
      const sg = ctx.createLinearGradient(cx, 0, cx, h * 0.56);
      sg.addColorStop(0, 'rgba(30, 38, 36, 0.68)');
      sg.addColorStop(1, 'rgba(30, 38, 36, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(cx - 10, 0, 20, h * 0.56);
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  for (let y = 16; y < h - 18; y += 9) {
    for (let x = 24; x < w - 16; x += 11) {
      const ox = (y % 18 === 0 ? 5.5 : 0);
      ctx.beginPath();
      ctx.arc(x + ox, y, 5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h * 0.44);
  ctx.quadraticCurveTo(w * 0.5, h * 0.41, w * 0.92, h * 0.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildShowcaseFishModel(species: BaseSpeciesId): {
  root: THREE.Group;
  tailPivot: THREE.Group;
} {
  const root = new THREE.Group();
  const skinTex = createFishSkinTexture(species);

  const isPike = species === 'pike';
  const isZander = species === 'zander';

  const bodyLen = isPike ? 3.2 : isZander ? 2.75 : 2.3;
  const maxH = isPike ? 0.42 : isZander ? 0.46 : 0.62;
  const maxW = isPike ? 0.30 : isZander ? 0.32 : 0.36;

  const uSegs = 28;
  const vSegs = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const x = (0.48 - u) * bodyLen;

    let hProfile: number;
    let wProfile: number;
    let yCenter = 0;

    if (isPike) {
      hProfile = Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.92 + 0.08 * (1 - u);
      if (u < 0.16) hProfile *= 0.42 + (u / 0.16) * 0.58;
      wProfile = Math.sin(Math.pow(u, 0.68) * Math.PI) * 0.95 + 0.05;
      yCenter = u < 0.2 ? -0.04 * (1 - u / 0.2) : 0;
    } else if (isZander) {
      hProfile = Math.sin(Math.pow(u, 0.78) * Math.PI);
      wProfile = Math.sin(Math.pow(u, 0.72) * Math.PI);
      yCenter = Math.sin(u * Math.PI) * 0.03;
    } else {
      hProfile = Math.sin(Math.pow(u, 0.74) * Math.PI) * (1 + 0.22 * Math.exp(-Math.pow((u - 0.34) / 0.18, 2)));
      wProfile = Math.sin(Math.pow(u, 0.7) * Math.PI);
      yCenter = Math.sin(u * Math.PI) * 0.04;
    }

    if (u > 0.86) {
      const tf = (u - 0.86) / 0.14;
      hProfile = Math.max(0.14, hProfile * (1 - tf * 0.45));
      wProfile = Math.max(0.08, wProfile * (1 - tf * 0.55));
    }

    const ry = Math.max(0.015, maxH * 0.5 * hProfile);
    const rz = Math.max(0.01, maxW * 0.5 * wProfile);

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const theta = v * Math.PI * 2;
      const y = yCenter + Math.cos(theta) * ry;
      const z = Math.sin(theta) * rz;
      positions.push(x, y, z);
      const vTex = Math.abs(v - 0.5) * 2;
      uvs.push(u, 1 - vTex);
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * (vSegs + 1) + iv;
      const b = a + vSegs + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bodyGeo.setIndex(indices);
  bodyGeo.computeVertexNormals();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.24,
    metalness: 0.16,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(bodyMesh);

  const eyeX = bodyLen * (isPike ? 0.35 : 0.34);
  const eyeY = maxH * (isPike ? 0.14 : 0.12);
  const eyeZ = maxW * (isPike ? 0.34 : 0.38);
  const eyeR = isPike ? 0.055 : isZander ? 0.068 : 0.065;

  const irisMat = new THREE.MeshStandardMaterial({
    color: isZander ? '#d8e3b5' : isPike ? '#eab308' : '#f59e0b',
    roughness: 0.14,
    metalness: 0.35,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#090d14',
    roughness: 0.08,
    metalness: 0.2,
  });

  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 14, 12), irisMat);
    iris.scale.set(1, 1, 0.55);
    iris.position.set(eyeX, eyeY, side * eyeZ);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.56, 12, 10), pupilMat);
    pupil.scale.set(1, 1, 0.6);
    pupil.position.set(eyeX + 0.008, eyeY, side * (eyeZ + eyeR * 0.28));
    root.add(iris, pupil);
  }

  const primaryFinMat = new THREE.MeshStandardMaterial({
    color: species === 'perch' ? '#b85020' : isPike ? '#7d6b3c' : '#6c7a76',
    roughness: 0.42,
    metalness: 0.08,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const accentFinMat = new THREE.MeshStandardMaterial({
    color: species === 'perch' ? '#dc2626' : isPike ? '#8c5332' : '#7b8783',
    roughness: 0.38,
    metalness: 0.08,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  const makeFinShape = (pts: Array<[number, number]>, mat: THREE.Material) => {
    const shape = new THREE.Shape();
    pts.forEach(([px, py], i) => (i === 0 ? shape.moveTo(px, py) : shape.lineTo(px, py)));
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false });
    geo.translate(0, 0, -0.008);
    return new THREE.Mesh(geo, mat);
  };

  if (species === 'perch') {
    const d1 = makeFinShape(
      [
        [0.48, maxH * 0.44],
        [0.34, maxH * 0.96],
        [0.05, maxH * 0.88],
        [-0.22, maxH * 0.44],
      ],
      primaryFinMat
    );
    const d2 = makeFinShape(
      [
        [-0.26, maxH * 0.38],
        [-0.36, maxH * 0.76],
        [-0.62, maxH * 0.64],
        [-0.7, maxH * 0.28],
      ],
      primaryFinMat
    );
    const spot = new THREE.Mesh(
      new THREE.CircleGeometry(0.065, 12),
      new THREE.MeshBasicMaterial({ color: '#111827', side: THREE.DoubleSide })
    );
    spot.position.set(-0.1, maxH * 0.62, 0.012);
    const spot2 = spot.clone();
    spot2.position.z = -0.012;
    root.add(d1, d2, spot, spot2);
  } else if (isPike) {
    const dBack = makeFinShape(
      [
        [-0.68, maxH * 0.34],
        [-0.84, maxH * 0.82],
        [-1.16, maxH * 0.7],
        [-1.24, maxH * 0.24],
      ],
      accentFinMat
    );
    root.add(dBack);
  } else {
    const d1 = makeFinShape(
      [
        [0.52, maxH * 0.42],
        [0.35, maxH * 0.92],
        [-0.08, maxH * 0.8],
        [-0.28, maxH * 0.4],
      ],
      primaryFinMat
    );
    const d2 = makeFinShape(
      [
        [-0.34, maxH * 0.36],
        [-0.46, maxH * 0.78],
        [-0.82, maxH * 0.65],
        [-0.92, maxH * 0.24],
      ],
      primaryFinMat
    );
    root.add(d1, d2);
  }

  const anal = makeFinShape(
    [
      [isPike ? -0.72 : -0.42, -maxH * 0.32],
      [isPike ? -0.92 : -0.58, -maxH * 0.76],
      [isPike ? -1.2 : -0.82, -maxH * 0.62],
      [isPike ? -1.22 : -0.85, -maxH * 0.22],
    ],
    accentFinMat
  );
  root.add(anal);

  for (const side of [-1, 1]) {
    const pec = makeFinShape(
      [
        [0, 0],
        [-0.36, -0.08],
        [-0.32, -0.26],
        [-0.06, -0.18],
      ],
      accentFinMat
    );
    pec.position.set(bodyLen * 0.16, -maxH * 0.18, side * maxW * 0.44);
    pec.rotation.y = side * -0.45;
    pec.rotation.x = side * 0.35;

    const pelv = makeFinShape(
      [
        [0, 0],
        [-0.26, -0.22],
        [-0.34, -0.16],
        [-0.1, -0.04],
      ],
      accentFinMat
    );
    pelv.position.set(bodyLen * (isPike ? -0.06 : 0.08), -maxH * 0.42, side * maxW * 0.2);
    pelv.rotation.x = side * 0.3;
    root.add(pec, pelv);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(-bodyLen * 0.5, 0, 0);
  const tailMesh = makeFinShape(
    [
      [0.06, 0.08],
      [-0.44, maxH * 0.66],
      [-0.3, 0.0],
      [-0.44, -maxH * 0.64],
      [0.06, -0.08],
    ],
    accentFinMat
  );
  tailPivot.add(tailMesh);
  root.add(tailPivot);

  return { root, tailPivot };
}
