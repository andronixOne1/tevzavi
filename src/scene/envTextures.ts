import * as THREE from 'three';

export interface EnvTexturePair {
  diffuse: THREE.Texture;
  normal: THREE.Texture;
}

export interface EnvTexturePack {
  grass: EnvTexturePair;
  rock: EnvTexturePair;
  gravel: EnvTexturePair;
  wood: EnvTexturePair;
  concrete: EnvTexturePair;
  asphalt: EnvTexturePair;
  bark: EnvTexturePair;
  foliage: EnvTexturePair;
  dispose: () => void;
}

const ENV_TEXTURE_NAMES = [
  ['grass', 'terrain_grass'],
  ['rock', 'terrain_rock'],
  ['gravel', 'terrain_gravel'],
  ['wood', 'wood_plank'],
  ['concrete', 'concrete_stone'],
  ['asphalt', 'asphalt'],
  ['bark', 'bark'],
  ['foliage', 'foliage'],
] as const;

export function loadEnvTexturePack(
  maxAnisotropy: number,
  onReady?: () => void
): EnvTexturePack {
  const safeAniso = Math.max(1, Math.min(4, Math.floor(maxAnisotropy || 1)));
  const loader = new THREE.TextureLoader();
  const base = `${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/textures/env`;
  const allTextures: THREE.Texture[] = [];

  let remaining = ENV_TEXTURE_NAMES.length * 2;
  let notified = false;
  const markDone = () => {
    remaining -= 1;
    if (!notified && remaining <= 0) {
      notified = true;
      onReady?.();
    }
  };

  const loadTex = (url: string, isSRGB: boolean): THREE.Texture => {
    const tex = loader.load(
      url,
      (loaded) => {
        loaded.needsUpdate = true;
        markDone();
      },
      undefined,
      () => {
        markDone();
      }
    );
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = isSRGB ? safeAniso : Math.min(2, safeAniso);
    allTextures.push(tex);
    return tex;
  };

  const pairs = {} as Record<(typeof ENV_TEXTURE_NAMES)[number][0], EnvTexturePair>;
  for (const [key, fileBase] of ENV_TEXTURE_NAMES) {
    pairs[key] = {
      diffuse: loadTex(`${base}/${fileBase}_diffuse.jpg?v=2`, true),
      normal: loadTex(`${base}/${fileBase}_normal.jpg?v=2`, false),
    };
  }

  return {
    ...pairs,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}

/**
 * Generates seamless world-space box-projected UVs on meshes exported without TEXCOORD_0.
 */
export function ensureWorldBoxUVs(mesh: THREE.Mesh, tileSizeM: number): void {
  const geo = mesh.geometry;
  if (!geo || geo.attributes.uv) return;
  const pos = geo.attributes.position;
  if (!pos) return;
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const norm = geo.attributes.normal;
  const invTile = 1 / Math.max(0.1, tileSizeM);
  const uvs = new Float32Array(pos.count * 2);
  const wp = new THREE.Vector3();
  const wn = new THREE.Vector3();
  const normalMat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);

  for (let i = 0; i < pos.count; i++) {
    wp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    wn.fromBufferAttribute(norm, i).applyMatrix3(normalMat);
    const ax = Math.abs(wn.x);
    const ay = Math.abs(wn.y);
    const az = Math.abs(wn.z);
    if (ax >= ay && ax >= az) {
      uvs[i * 2] = wp.z * invTile;
      uvs[i * 2 + 1] = wp.y * invTile;
    } else if (ay >= ax && ay >= az) {
      uvs[i * 2] = wp.x * invTile;
      uvs[i * 2 + 1] = wp.z * invTile;
    } else {
      uvs[i * 2] = wp.x * invTile;
      uvs[i * 2 + 1] = wp.y * invTile;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Applies world-space multi-texture PBR splatting (meadow grass, steep cliff rock,
 * shoreline river gravel & wet-bank darkening/sheen) directly onto terrain materials.
 * Preserves regional vertex colors subtly while removing flat untextured look.
 */
export function applyRealisticTerrainMaterial(
  mat: THREE.MeshStandardMaterial,
  pack: EnvTexturePack
): void {
  mat.roughness = 0.88;
  mat.metalness = 0.02;
  mat.flatShading = false;
  mat.customProgramCacheKey = () => 'tevzavi_wow_terrain_v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTexGrass = { value: pack.grass.diffuse };
    shader.uniforms.uTexRock = { value: pack.rock.diffuse };
    shader.uniforms.uTexGravel = { value: pack.gravel.diffuse };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vEnvWorldPos;
varying vec3 vEnvWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 envWp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  envWp = instanceMatrix * envWp;
#endif
envWp = modelMatrix * envWp;
vEnvWorldPos = envWp.xyz;
vEnvWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uTexGrass;
uniform sampler2D uTexRock;
uniform sampler2D uTexGravel;
varying vec3 vEnvWorldPos;
varying vec3 vEnvWorldNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  vec2 gUv1 = vEnvWorldPos.xz * 0.11;
  vec2 gUv2 = vEnvWorldPos.xz * 0.026 + vec2(0.37, 0.71);
  vec3 grassCol = mix(texture2D(uTexGrass, gUv1).rgb, texture2D(uTexGrass, gUv2).rgb, 0.34);

  vec2 grUv1 = vEnvWorldPos.xz * 0.16;
  vec2 grUv2 = vEnvWorldPos.xz * 0.042 + vec2(0.19, 0.63);
  vec3 gravelCol = mix(texture2D(uTexGravel, grUv1).rgb, texture2D(uTexGravel, grUv2).rgb, 0.28);

  vec2 rUv = vec2(vEnvWorldPos.x + vEnvWorldPos.z, vEnvWorldPos.y) * 0.10;
  vec2 rUv2 = vEnvWorldPos.xz * 0.06 + vec2(0.51, 0.23);
  vec3 rockCol = mix(texture2D(uTexRock, rUv).rgb, texture2D(uTexRock, rUv2).rgb, 0.30);

  float gravelMask = 1.0 - smoothstep(0.35, 1.85, vEnvWorldPos.y);
  float rockMask = smoothstep(0.84, 0.56, abs(vEnvWorldNormal.y));

  vec3 texCol = mix(grassCol, rockCol, rockMask);
  texCol = mix(texCol, gravelCol, gravelMask);

  // Gentle shoreline dampening without crushing shadows
  float wetMask = 1.0 - smoothstep(0.0, 0.34, vEnvWorldPos.y);
  texCol *= mix(1.0, 0.80, wetMask);

  // Luminous WoW-style biome tint (never crushes painted texture brightness)
  vec3 biomeTint = clamp(diffuseColor.rgb * 1.65 + 0.38, vec3(0.76), vec3(1.28));
  diffuseColor.rgb = mix(texCol, texCol * biomeTint, 0.35) * 1.12;
}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
{
  float wetRoughMask = 1.0 - smoothstep(0.0, 0.34, vEnvWorldPos.y);
  roughnessFactor = mix(roughnessFactor, 0.42, wetRoughMask);
}`
      );
  };
  mat.needsUpdate = true;
}
