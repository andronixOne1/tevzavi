import * as THREE from 'three';

/**
 * Procedural Valheim-style stylized painterly / crisp low-res CanvasTextures.
 * Uses NearestFilter on crisp surfaces for that signature tactile Valheim look
 * without needing external image downloads.
 */

function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  crisp = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWoodPlankTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(101);

  ctx.fillStyle = '#5c4028';
  ctx.fillRect(0, 0, 64, 64);

  // 4 horizontal planks
  const plankH = 16;
  for (let p = 0; p < 4; p++) {
    const y0 = p * plankH;
    const tone = Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${98 + tone}, ${69 + tone}, ${44 + Math.floor(tone * 0.7)})`;
    ctx.fillRect(0, y0 + 1, 64, plankH - 2);

    // Wood grain streaks
    for (let g = 0; g < 10; g++) {
      const gy = y0 + 2 + Math.floor(rand() * (plankH - 4));
      const dark = rand() > 0.45;
      ctx.fillStyle = dark ? 'rgba(35,20,10,0.28)' : 'rgba(170,132,92,0.18)';
      ctx.fillRect(0, gy, 64, 1);
    }

    // Plank seam & subtle weathering moss
    ctx.fillStyle = '#2b1b10';
    ctx.fillRect(0, y0, 64, 1);
    if (rand() > 0.55) {
      ctx.fillStyle = 'rgba(62, 92, 52, 0.25)';
      ctx.fillRect(Math.floor(rand() * 44), y0 + 1, 14, 2);
    }

    // Iron nail dots
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(4, y0 + 3, 2, 2);
    ctx.fillRect(4, y0 + plankH - 5, 2, 2);
    ctx.fillRect(58, y0 + 3, 2, 2);
    ctx.fillRect(58, y0 + plankH - 5, 2, 2);
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

export function createStoneTexture(repeatX = 3, repeatY = 3): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(202);

  ctx.fillStyle = '#474f52';
  ctx.fillRect(0, 0, 64, 64);

  // Stylized Valheim rock blocks & moss speckles
  for (let i = 0; i < 42; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    const w = 6 + Math.floor(rand() * 14);
    const h = 5 + Math.floor(rand() * 10);
    const v = 64 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 2})`;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(24, 28, 30, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  // Subtle mossy patches
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(72, 108, 62, 0.32)';
    ctx.fillRect(Math.floor(rand() * 60), Math.floor(rand() * 60), 4, 3);
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

export function createGrassTerrainTexture(repeatX = 28, repeatY = 28): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(303);

  ctx.fillStyle = '#466138';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const r = rand();
      if (r < 0.22) ctx.fillStyle = '#38522d';
      else if (r < 0.44) ctx.fillStyle = '#536e3e';
      else if (r < 0.58) ctx.fillStyle = '#6b7242'; // warm dry Georgian steppe tuft
      else if (r < 0.66) ctx.fillStyle = '#5c4e38'; // earth fleck
      else continue;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTexture(c, repeatX, repeatY, true);
}

export function createBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(404);

  ctx.fillStyle = '#4a3324';
  ctx.fillRect(0, 0, 32, 64);
  for (let x = 0; x < 32; x += 2) {
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? '#332116' : '#5e422e';
    ctx.fillRect(x, 0, 2, 64);
    for (let y = 0; y < 64; y += 6) {
      if (rand() > 0.6) {
        ctx.fillStyle = '#28180f';
        ctx.fillRect(x, y, 2, 3);
      }
    }
  }
  return finalizeTexture(c, 1, 2, true);
}

export function createPineFoliageTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(505);

  ctx.fillStyle = '#23442c';
  ctx.fillRect(0, 0, 64, 64);

  for (let i = 0; i < 160; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    const r = rand();
    ctx.fillStyle =
      r < 0.35 ? '#183320' : r < 0.72 ? '#2f5938' : r < 0.9 ? '#447043' : '#64854a';
    ctx.fillRect(x, y, 3, 2);
  }
  return finalizeTexture(c, 2, 2, true);
}

export function createPromenadeTexture(repeatX = 40, repeatY = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(606);

  ctx.fillStyle = '#8b7f6b';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 180; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    const v = 105 + Math.floor(rand() * 45);
    ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 16})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Curb edges
  ctx.fillStyle = '#5c5549';
  ctx.fillRect(0, 0, 64, 4);
  ctx.fillRect(0, 60, 64, 4);
  return finalizeTexture(c, repeatX, repeatY, true);
}

export function createSoftGlowSpriteTexture(innerColor = '#ffd27d', outerColor = 'rgba(255, 165, 60, 0)'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, innerColor);
  grad.addColorStop(0.55, 'rgba(255, 178, 72, 0.32)');
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMistWispTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(226, 238, 248, 0.42)');
  grad.addColorStop(0.5, 'rgba(203, 222, 238, 0.16)');
  grad.addColorStop(1, 'rgba(203, 222, 238, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a lightweight, seamlessly tileable 128x128 tangent-space normal map
 * for mobile-friendly dual-layer scrolling water ripples.
 */
export function createWaterNormalTexture(): THREE.DataTexture {
  const size = 128;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const h =
        Math.sin(u * 2 + v * 1) * 0.34 +
        Math.cos(u * 1 - v * 3) * 0.24 +
        Math.sin(u * 4 + v * 3) * 0.18 +
        Math.cos(u * 5 - v * 4) * 0.13 +
        Math.sin(u * 7 + v * 6) * 0.07 +
        Math.cos(u * 9 - v * 5) * 0.05;
      heights[y * size + x] = h;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
