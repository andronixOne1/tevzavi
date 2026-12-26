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
      diffuse: loadTex(`${base}/${fileBase}_diffuse.jpg?v=3`, true),
      normal: loadTex(`${base}/${fileBase}_normal.jpg?v=3`, false),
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

export interface TerrainShaderHandle {
  normalStrength: { value: number };
  reflMode: { value: number };
  time: { value: number };
}

/**
 * Applies world-space multi-texture PBR splatting (meadow grass, steep cliff rock,
 * shoreline river gravel & wet-bank darkening/sheen), distance-faded normal maps,
 * subtle underwater seabed undulation/refraction shimmer, and zero-pass stylized AO.
 * Uses conditional biome fetches & a reflection fast-path uniform to minimize mobile bandwidth.
 */
export function applyRealisticTerrainMaterial(
  mat: THREE.MeshStandardMaterial,
  pack: EnvTexturePack,
  useNormalMaps = true
): TerrainShaderHandle {
  const normalStrengthUniform = { value: useNormalMaps ? 1.0 : 0.0 };
  const reflModeUniform = { value: 0.0 };
  const timeUniform = { value: 0.0 };
  mat.roughness = 0.88;
  mat.metalness = 0.02;
  mat.flatShading = false;
  mat.customProgramCacheKey = () => 'tevzavi_wow_terrain_v6';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTexGrass = { value: pack.grass.diffuse };
    shader.uniforms.uTexRock = { value: pack.rock.diffuse };
    shader.uniforms.uTexGravel = { value: pack.gravel.diffuse };
    shader.uniforms.uNormGrass = { value: pack.grass.normal };
    shader.uniforms.uNormRock = { value: pack.rock.normal };
    shader.uniforms.uNormGravel = { value: pack.gravel.normal };
    shader.uniforms.uTerrainNormalStrength = normalStrengthUniform;
    shader.uniforms.uTerrainReflMode = reflModeUniform;
    shader.uniforms.uEnvTime = timeUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vEnvWorldPos;
varying vec3 vEnvWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 uwCheck = modelMatrix * vec4( transformed, 1.0 );
float uwMaskV = smoothstep( -0.12, -0.75, uwCheck.y );
if ( uwMaskV > 0.001 ) {
  float bedUndul =
    sin( uwCheck.x * 0.52 + uwCheck.z * 0.34 ) * cos( uwCheck.z * 0.64 - uwCheck.x * 0.41 ) * 0.065 +
    sin( uwCheck.x * 1.25 - uwCheck.z * 1.05 ) * 0.022;
  float dispY = bedUndul * uwMaskV;
  if ( uwCheck.y + dispY < -0.08 ) {
    float uwScaleY = max( length( modelMatrix[ 1 ].xyz ), 0.0001 );
    transformed.y += dispY / uwScaleY;
  }
}`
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
uniform sampler2D uNormGrass;
uniform sampler2D uNormRock;
uniform sampler2D uNormGravel;
uniform float uTerrainNormalStrength;
uniform float uTerrainReflMode;
uniform float uEnvTime;
varying vec3 vEnvWorldPos;
varying vec3 vEnvWorldNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  float envCamDist = length(cameraPosition - vEnvWorldPos);
  float detailFade = (1.0 - smoothstep(16.0, 46.0, envCamDist)) * (1.0 - uTerrainReflMode);
  float gravelMask = 1.0 - smoothstep(0.35, 1.85, vEnvWorldPos.y);
  float rockMask = smoothstep(0.84, 0.56, abs(vEnvWorldNormal.y));
  float uwMask = 1.0 - smoothstep(-0.06, 0.04, vEnvWorldPos.y);

  vec2 uwWarp = vec2(0.0);
  if (uwMask > 0.01 && detailFade > 0.02) {
    float w1 = sin(vEnvWorldPos.x * 1.85 + vEnvWorldPos.z * 0.95 + uEnvTime * 2.0);
    float w2 = cos(vEnvWorldPos.z * 2.05 - vEnvWorldPos.x * 1.10 - uEnvTime * 1.7);
    uwWarp = vec2(w1, w2) * (0.028 * uwMask * detailFade);
  }

  float grassW = (1.0 - rockMask) * (1.0 - gravelMask);
  float rockW = rockMask * (1.0 - gravelMask);
  float gravelW = gravelMask;
  vec3 texCol = vec3(0.0);

  if (grassW > 0.01) {
    vec2 gUv1 = vEnvWorldPos.xz * 0.11 + uwWarp;
    vec3 gCol = texture2D(uTexGrass, gUv1).rgb;
    if (detailFade > 0.02) {
      vec2 gUv2 = vEnvWorldPos.xz * 0.026 + vec2(0.37, 0.71);
      gCol = mix(gCol, texture2D(uTexGrass, gUv2).rgb, 0.34 * detailFade);
    }
    texCol += gCol * grassW;
  }
  if (rockW > 0.01) {
    vec2 rUv = vec2(vEnvWorldPos.x + vEnvWorldPos.z, vEnvWorldPos.y) * 0.10 + uwWarp;
    vec3 rCol = texture2D(uTexRock, rUv).rgb;
    if (detailFade > 0.02) {
      vec2 rUv2 = vEnvWorldPos.xz * 0.06 + vec2(0.51, 0.23);
      rCol = mix(rCol, texture2D(uTexRock, rUv2).rgb, 0.30 * detailFade);
    }
    texCol += rCol * rockW;
  }
  if (gravelW > 0.01) {
    vec2 grUv1 = vEnvWorldPos.xz * 0.16 + uwWarp;
    vec3 grCol = texture2D(uTexGravel, grUv1).rgb;
    if (detailFade > 0.02) {
      vec2 grUv2 = vEnvWorldPos.xz * 0.042 + vec2(0.19, 0.63);
      grCol = mix(grCol, texture2D(uTexGravel, grUv2).rgb, 0.28 * detailFade);
    }
    texCol += grCol * gravelW;
  }

  // Gentle shoreline dampening without crushing shadows
  float wetMask = 1.0 - smoothstep(0.0, 0.34, vEnvWorldPos.y);
  texCol *= mix(1.0, 0.80, wetMask);

  // Subtle underwater sandbar mottling & dancing shallow-bed caustics
  if (uwMask > 0.01) {
    float mottle = 0.5 + 0.5 * sin(vEnvWorldPos.x * 0.85 + sin(vEnvWorldPos.z * 0.72) * 1.4);
    float cWave1 = sin(vEnvWorldPos.x * 2.3 + vEnvWorldPos.z * 1.7 + uEnvTime * 2.3);
    float cWave2 = sin(vEnvWorldPos.x * 1.6 - vEnvWorldPos.z * 2.5 - uEnvTime * 1.9);
    float uwCaustic = pow(max(0.0, (cWave1 * cWave2) * 0.5 + 0.5), 3.0) * smoothstep(-2.4, -0.08, vEnvWorldPos.y);
    texCol *= mix(1.0, 0.86 + 0.24 * mottle, uwMask * 0.55);
    texCol += vec3(0.08, 0.14, 0.14) * uwCaustic * uwMask * detailFade;
  }

  // Luminous WoW-style biome tint (never crushes painted texture brightness)
  vec3 biomeTint = clamp(diffuseColor.rgb * 1.65 + 0.38, vec3(0.76), vec3(1.28));
  diffuseColor.rgb = mix(texCol, texCol * biomeTint, 0.35) * 1.12;
}`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  float envCamDist = length(cameraPosition - vEnvWorldPos);
  float normFade = (1.0 - smoothstep(14.0, 44.0, envCamDist)) * uTerrainNormalStrength * (1.0 - uTerrainReflMode);
  if (normFade > 0.01) {
    vec3 envN = normalize(vEnvWorldNormal);
    float gMaskN = 1.0 - smoothstep(0.35, 1.85, vEnvWorldPos.y);
    float rMaskN = smoothstep(0.84, 0.56, abs(envN.y));
    float grassWN = (1.0 - rMaskN) * (1.0 - gMaskN);
    float rockWN = rMaskN * (1.0 - gMaskN);
    float gravelWN = gMaskN;
    vec3 nMix = vec3(0.0);
    if (grassWN > 0.01) {
      vec2 gUvN = vEnvWorldPos.xz * 0.11;
      nMix += (texture2D(uNormGrass, gUvN).rgb * 2.0 - 1.0) * grassWN;
    }
    if (rockWN > 0.01) {
      vec2 rUvN = vec2(vEnvWorldPos.x + vEnvWorldPos.z, vEnvWorldPos.y) * 0.10;
      nMix += (texture2D(uNormRock, rUvN).rgb * 2.0 - 1.0) * rockWN;
    }
    if (gravelWN > 0.01) {
      vec2 grUvN = vEnvWorldPos.xz * 0.16;
      nMix += (texture2D(uNormGravel, grUvN).rgb * 2.0 - 1.0) * gravelWN;
    }
    vec3 upRef = abs(envN.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    vec3 tW = normalize(cross(upRef, envN));
    vec3 bW = cross(envN, tW);
    vec3 pertWorldN = normalize(envN + (tW * nMix.x + bW * nMix.y) * (0.72 * normFade));
    normal = normalize(mat3(viewMatrix) * pertWorldN);
  }
}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
{
  float wetRoughMask = 1.0 - smoothstep(0.0, 0.34, vEnvWorldPos.y);
  roughnessFactor = mix(roughnessFactor, 0.42, wetRoughMask);
}`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
{
  vec3 aoN = normalize(vEnvWorldNormal);
  // Hemispheric sky-visibility AO (grounds steep overhangs & bank lips without muddying sunlit flats)
  float hemiAo = mix(0.70, 1.03, clamp(aoN.y * 0.5 + 0.5, 0.0, 1.0));
  // Texture-cavity micro-AO (darkens rock crevices & pebble gaps softly in indirect light)
  float texLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float cavityAo = mix(0.78, 1.04, smoothstep(0.14, 0.58, texLuma));
  // Gentle underwater bed & wet shoreline foot grounding
  float bedAo = mix(0.76, 1.0, smoothstep(-1.1, 0.25, vEnvWorldPos.y));
  float stylizedAo = clamp(hemiAo * cavityAo * bedAo, 0.48, 1.06);
  reflectedLight.indirectDiffuse *= stylizedAo;
  reflectedLight.indirectSpecular *= mix(0.65, 1.0, stylizedAo);
}`
      );
  };
  mat.needsUpdate = true;
  return { normalStrength: normalStrengthUniform, reflMode: reflModeUniform, time: timeUniform };
}

/**
 * Adds zero-pass stylized ambient occlusion (hemispheric sky-visibility + texture cavity)
 * to regular or instanced MeshStandardMaterials via indirect light attenuation.
 */
export function applyStylizedWorldAO(
  mat: THREE.MeshStandardMaterial,
  strength = 0.55
): void {
  mat.customProgramCacheKey = () => 'tevzavi_stylized_ao_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStylizedAoStrength = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vAoWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec3 aoObjN = objectNormal;
#ifdef USE_INSTANCING
  aoObjN = mat3( instanceMatrix ) * aoObjN;
#endif
vAoWorldNormal = normalize( mat3( modelMatrix ) * aoObjN );`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uStylizedAoStrength;
varying vec3 vAoWorldNormal;`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
{
  vec3 aoN = normalize(vAoWorldNormal);
  float skyVis = clamp(aoN.y * 0.5 + 0.5, 0.0, 1.0);
  float hemiAo = mix(1.0 - 0.52 * uStylizedAoStrength, 1.04, smoothstep(0.08, 0.78, skyVis));
  float texLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float cavityAo = mix(1.0 - 0.28 * uStylizedAoStrength, 1.03, smoothstep(0.14, 0.58, texLuma));
  float finalAo = clamp(hemiAo * cavityAo, 0.44, 1.06);
  reflectedLight.indirectDiffuse *= finalAo;
  reflectedLight.indirectSpecular *= mix(0.65, 1.0, finalAo);
}`
      );
  };
  mat.needsUpdate = true;
}
