import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { LureSpec, ReelSpec, RodSpec } from '../data/tackle';

const ROD_GROUP_TO_ID: Record<string, string> = {
  'Favorite Laguna': 'fav_laguna_ul',
  'Favorite X1': 'fav_x1_light',
  'Favorite Blue Bird': 'fav_bluebird_micro',
  'Crazy Fish Optimus Nano': 'cf_optimus_nano',
  'Shimano Lurematic': 'sh_lurematic_ul',
  'Major Craft Solpara': 'mc_solpara_nano',
  'Daiwa Bass X': 'dw_bassx_l',
  'Daiwa Caldia Nanojig': 'dw_caldia_nano_ebisu',
  'Major Craft Crostage': 'mc_crostage_ml',
  'Shimano Soare BB': 'sh_soare_bb_micro',
  'Shimano Zodias': 'sh_zodias_l',
  'Crazy Fish Arion': 'cf_arion_ul',
  'Favorite Black Swan': 'fav_blackswan_nano',
  'Daiwa Gekkabijin MX': 'dw_gekkabijin_ul',
  'Shimano Dialuna': 'sh_dialuna_m',
  'Daiwa Lateo': 'dw_lateo_mh',
  'Yamaga BlueCurrent III': 'yb_bluecurrent_micro',
  'Major Craft AJI-DO 5G': 'mc_ajido5g_micro',
  'Shimano Soare XR': 'sh_soare_xr_ul',
  'Shimano Coltsniper XR': 'sh_coltsniper_xh',
  'Graphiteleader Finezza Prototype': 'gl_finezza_nano',
  'Shimano World Shaula': 'sh_worldshaula_m',
  'Daiwa Morethan Branzino EX': 'dw_branzino_h',
  'Favorite White Bird': 'fav_whitebird_ul',
  'Favorite Blue Bird Nano': 'fav_bb_nano_602',
  'Favorite Balance NEW': 'fav_balance_ul',
  'Favorite Creed': 'fav_creed_ml',
  'Favorite Impulse TZ': 'fav_impulse_tz_ul',
  'Favorite Skyline TZ': 'fav_skyline_tz_m',
  'Favorite Rapid': 'fav_rapid_l',
  'Daiwa Presso Trout Spin': 'dw_presso_xul',
  'Daiwa Crossfire UL': 'dw_crossfire_ul',
  'Daiwa Ninja X Spin': 'dw_ninja_x_ml',
  'Daiwa Tatula XT': 'dw_tatula_xt_m',
  'Tict Ice Cube': 'tict_icecube_69f',
  'Shimano Poison Adrena': 'sh_poison_adrena_m',
  'Favorite Shard': 'fav_shard_mh',
  'Evergreen Squidlaw': 'eg_squidlaw_86m',
  'Evergreen Superior': 'eg_superior_64ul',
  'Evergreen Zephyr': 'eg_zephyr_96mlm',
  Zenaq: 'zenaq_snipe_s76x',
};

const REEL_GROUP_TO_ID: Record<string, string> = {
  'Shimano Sienna FG': 'sh_sienna_2000',
  'Favorite Sapphire': 'fav_sapphire_2500s',
  'Daiwa Ninja LT': 'dw_ninja_2500',
  'Shimano Sedona': 'sh_sedona_1000',
  'Daiwa Revros LT': 'dw_revros_2000',
  'Shimano Sahara': 'sh_sahara_2500',
  'Daiwa Legalis LT': 'dw_legalis_3000',
  'Shimano Ultegra': 'sh_ultegra_2500',
  'Daiwa Caldia LT': 'dw_caldia_3000',
  'Shimano Stradic': 'sh_stradic_4000',
  'Daiwa Prorex MQ LT': 'dw_prorex_mq_3000',
  'Shimano Stradic SW': 'sh_stradic_sw_6000',
  'Shimano Vanford': 'sh_vanford_2000',
  'Shimano Twin Power': 'sh_twinpower_4000',
  'Daiwa Airity LT': 'dw_airity_2500',
  'Daiwa Certate SW': 'dw_certate_sw_8000',
  'Shimano Stella': 'sh_stella_3000',
  'Ryobi Ecusima': 'ryobi_ecusima_2000',
  'Ryobi Zauber': 'ryobi_zauber_2000',
  'Daiwa Crossfire LT': 'dw_crossfire_lt_2000',
  'Daiwa Fuego LT': 'dw_fuego_lt_2500',
  'Shimano Miravel': 'sh_miravel_c2000s',
  'Shimano Soare XR': 'sh_soare_xr_c2000',
  'Daiwa Gekkabijin LT': 'dw_gekkabijin_2000',
  'Shimano Vanquish FC': 'sh_vanquish_c2000s',
  'Shimano 24 Twin Power': 'sh_twinpower_2500s',
  'Daiwa Exist LT': 'dw_exist_2000',
};

const rodHandleTemplates = new Map<string, THREE.Object3D>();
const reelTemplates = new Map<string, THREE.Object3D>();
const lureTemplates = new Map<string, THREE.Object3D>();

let loadStarted = false;
let assetsReady = false;
const readyListeners = new Set<() => void>();

function indexGltfChildren(
  root: THREE.Object3D,
  prefix: string,
  targetMap: Map<string, THREE.Object3D>
): void {
  root.traverse((obj) => {
    if (obj.name && obj.name.startsWith(prefix)) {
      // Three.js GLTFLoader runs PropertyBinding.sanitizeNodeName(), which strips '.' from
      // Blender's ".001" suffixes (e.g. "Reel_dw_airity_2500.001" -> "Reel_dw_airity_2500001").
      const id = obj.name.slice(prefix.length).replace(/(?:\.\d+|00[1-9])$/, '');
      if (!targetMap.has(id)) {
        targetMap.set(id, obj);
      }
    }
  });
}

export function preloadTackleModels(): void {
  if (loadStarted) return;
  loadStarted = true;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const base = import.meta.env.BASE_URL;

  const loadPack = (file: string, prefix: string, map: Map<string, THREE.Object3D>) =>
    new Promise<void>((resolve) => {
      loader.load(
        `${base}models/${file}`,
        (gltf) => {
          indexGltfChildren(gltf.scene, prefix, map);
          resolve();
        },
        undefined,
        (err) => {
          console.error(`[TackleAssets] Failed to load ${file}:`, err);
          resolve();
        }
      );
    });

  Promise.all([
    loadPack('tackle_rod_handles.glb', 'RodHandle_', rodHandleTemplates),
    loadPack('tackle_reels.glb', 'Reel_', reelTemplates),
    loadPack('tackle_lures.glb', 'Lure_', lureTemplates),
  ]).then(() => {
    assetsReady = true;
    for (const cb of readyListeners) {
      cb();
    }
  });
}

export function onTackleAssetsReady(cb: () => void): () => void {
  if (assetsReady) {
    cb();
  }
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

export function areTackleAssetsReady(): boolean {
  return assetsReady;
}

function deepCloneWithMaterials(src: THREE.Object3D): THREE.Object3D {
  const clone = src.clone(true);
  // IMPORTANT: Preserve `clone.position / rotation / scale` because KHR_mesh_quantization
  // stores real mesh offset & scale directly on the glTF node!
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => m.clone());
      } else {
        child.material = child.material.clone();
      }
    }
  });
  const wrapper = new THREE.Group();
  wrapper.add(clone);
  return wrapper;
}

export function cloneRodHandleModel(rod: RodSpec): THREE.Object3D | null {
  const baseId = ROD_GROUP_TO_ID[rod.modelGroup] ?? rod.id;
  const tpl = rodHandleTemplates.get(baseId) ?? rodHandleTemplates.get(rod.id);
  if (!tpl) return null;
  const wrapper = deepCloneWithMaterials(tpl);

  // Tone down overly glossy materials under live sky PMREM reflections (matte/satin finish)
  wrapper.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          const n = m.name || '';
          m.envMapIntensity = 0.22;
          if ('clearcoat' in m) {
            const pm = m as THREE.MeshPhysicalMaterial;
            pm.clearcoat = 0;
            pm.clearcoatRoughness = 0.7;
          }
          if (/EVA|Cork/i.test(n)) {
            m.roughness = Math.max(m.roughness, 0.88);
            m.metalness = 0;
          } else if (/Chrome|Titanium|Gunmetal/i.test(n)) {
            m.roughness = Math.max(m.roughness, 0.44);
            m.metalness = Math.min(m.metalness, 0.62);
          } else {
            m.roughness = Math.max(m.roughness, 0.62);
            m.metalness = Math.min(m.metalness, 0.28);
          }
          m.needsUpdate = true;
        }
      }
    }
  });

  return wrapper;
}

export function cloneReelModel(reel: ReelSpec): THREE.Object3D | null {
  const baseId = REEL_GROUP_TO_ID[reel.modelGroup] ?? reel.id;
  const tpl = reelTemplates.get(baseId) ?? reelTemplates.get(reel.id);
  if (!tpl) return null;
  return deepCloneWithMaterials(tpl);
}

export function cloneLureModel(lure: LureSpec, colorHex: string): THREE.Object3D | null {
  const directTpl = lureTemplates.get(lure.id);
  const tpl =
    directTpl ?? (lure.modelAssetId ? lureTemplates.get(lure.modelAssetId) : undefined);
  if (!tpl) return null;

  const clone = deepCloneWithMaterials(tpl);
  if (!directTpl && lure.modelBaseLengthMm && lure.modelBaseLengthMm > 0) {
    const scaleRatio = Math.max(0.42, Math.min(4.5, lure.lengthMm / lure.modelBaseLengthMm));
    clone.scale.setScalar(scaleRatio);
  }
  const tint = new THREE.Color(colorHex);

  // Tint primary lure body material so player-selected lure color applies cleanly
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          const n = m.name || '';
          if (n.startsWith('Mat_Soft_') || n.startsWith('Mat_Spoon_') || n.startsWith('Mat_Hard_')) {
            m.color.copy(tint);
            m.emissive.copy(tint);
            m.emissiveIntensity = 0.14;
          }
        }
      }
    }
  });

  return clone;
}
