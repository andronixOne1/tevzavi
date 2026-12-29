export type RodActionId =
  | 'extra_fast'
  | 'fast'
  | 'moderate_fast'
  | 'moderate'
  | 'moderate_slow'
  | 'slow';

export const ROD_ACTION_SHORT: Record<RodActionId, string> = {
  extra_fast: 'XF',
  fast: 'F',
  moderate_fast: 'MF',
  moderate: 'M',
  moderate_slow: 'MS',
  slow: 'S',
};

export interface RodActionProfile {
  id: RodActionId;
  shortCode: string;
  /** Syncs 3D bend curve in LakeScene.ts (higher = bends closer to the tip) */
  tipActionCurve: number;
  jigEfficiencyMult: number;
  castDistMult: number;
  /** Extra cast bonus for ultra-light lures under 2.5g */
  ulLightCastMult: number;
  /** Added directly to tackleSensitivity before clamping [0.2, 1.0] */
  sensitivityBonus: number;
  /** Added directly to hookset probability before clamping [0.28, 0.97] */
  hooksetBonus: number;
  /** Added to shockCushionMultiplier during fights */
  shockCushionBonus: number;
  /** Percentage reduction in mid-fight & candle jump thrown-hook risk */
  hookHoldBonusPct: number;
  /** Bite presentation multiplier per FishingTechniqueId */
  techniqueMult: Record<string, number>;
}

export const ROD_ACTION_PROFILES: Record<RodActionId, RodActionProfile> = {
  extra_fast: {
    id: 'extra_fast',
    shortCode: 'XF',
    tipActionCurve: 0.96,
    jigEfficiencyMult: 1.12,
    castDistMult: 1.04,
    ulLightCastMult: 0.96,
    sensitivityBonus: 0.04,
    hooksetBonus: 0.05,
    shockCushionBonus: 0.0,
    hookHoldBonusPct: 0,
    techniqueMult: {
      mormyshing: 0.82,
      jigging: 1.24,
      aggressive_jig: 1.24,
      finesse_jig: 1.18,
      dropshot: 1.18,
      twitching: 1.08,
      walk_the_dog: 1.08,
      suspending: 1.06,
      steady_retrieve: 0.95,
      slow_fall: 0.96,
      surface_pause: 0.98,
      bottom_pause: 1.06,
    },
  },
  fast: {
    id: 'fast',
    shortCode: 'F',
    tipActionCurve: 0.82,
    jigEfficiencyMult: 1.06,
    castDistMult: 1.02,
    ulLightCastMult: 0.99,
    sensitivityBonus: 0.02,
    hooksetBonus: 0.03,
    shockCushionBonus: 0.02,
    hookHoldBonusPct: 3,
    techniqueMult: {
      mormyshing: 0.9,
      jigging: 1.16,
      aggressive_jig: 1.16,
      finesse_jig: 1.16,
      dropshot: 1.16,
      twitching: 1.2,
      walk_the_dog: 1.2,
      suspending: 1.16,
      steady_retrieve: 1.02,
      slow_fall: 1.02,
      surface_pause: 1.04,
      bottom_pause: 1.06,
    },
  },
  moderate_fast: {
    id: 'moderate_fast',
    shortCode: 'MF',
    tipActionCurve: 0.66,
    jigEfficiencyMult: 1.0,
    castDistMult: 1.01,
    ulLightCastMult: 1.02,
    sensitivityBonus: 0.0,
    hooksetBonus: 0.01,
    shockCushionBonus: 0.05,
    hookHoldBonusPct: 8,
    techniqueMult: {
      mormyshing: 1.0,
      jigging: 1.04,
      aggressive_jig: 1.02,
      finesse_jig: 1.06,
      dropshot: 1.06,
      twitching: 1.18,
      walk_the_dog: 1.18,
      suspending: 1.14,
      steady_retrieve: 1.12,
      slow_fall: 1.1,
      surface_pause: 1.08,
      bottom_pause: 1.04,
    },
  },
  moderate: {
    id: 'moderate',
    shortCode: 'M',
    tipActionCurve: 0.5,
    jigEfficiencyMult: 0.94,
    castDistMult: 1.0,
    ulLightCastMult: 1.04,
    sensitivityBonus: -0.02,
    hooksetBonus: -0.01,
    shockCushionBonus: 0.08,
    hookHoldBonusPct: 12,
    techniqueMult: {
      mormyshing: 1.14,
      jigging: 0.94,
      aggressive_jig: 0.9,
      finesse_jig: 0.96,
      dropshot: 0.96,
      twitching: 1.05,
      walk_the_dog: 1.04,
      suspending: 1.04,
      steady_retrieve: 1.12,
      slow_fall: 1.12,
      surface_pause: 1.08,
      bottom_pause: 1.02,
    },
  },
  moderate_slow: {
    id: 'moderate_slow',
    shortCode: 'MS',
    tipActionCurve: 0.34,
    jigEfficiencyMult: 0.88,
    castDistMult: 0.99,
    ulLightCastMult: 1.06,
    sensitivityBonus: -0.04,
    hooksetBonus: -0.03,
    shockCushionBonus: 0.11,
    hookHoldBonusPct: 17,
    techniqueMult: {
      mormyshing: 1.22,
      jigging: 0.86,
      aggressive_jig: 0.82,
      finesse_jig: 0.88,
      dropshot: 0.88,
      twitching: 0.92,
      walk_the_dog: 0.9,
      suspending: 0.94,
      steady_retrieve: 1.1,
      slow_fall: 1.12,
      surface_pause: 1.06,
      bottom_pause: 1.0,
    },
  },
  slow: {
    id: 'slow',
    shortCode: 'S',
    tipActionCurve: 0.18,
    jigEfficiencyMult: 0.82,
    castDistMult: 0.97,
    ulLightCastMult: 1.08,
    sensitivityBonus: -0.06,
    hooksetBonus: -0.05,
    shockCushionBonus: 0.14,
    hookHoldBonusPct: 22,
    techniqueMult: {
      mormyshing: 1.28,
      jigging: 0.78,
      aggressive_jig: 0.74,
      finesse_jig: 0.82,
      dropshot: 0.82,
      twitching: 0.84,
      walk_the_dog: 0.82,
      suspending: 0.88,
      steady_retrieve: 1.06,
      slow_fall: 1.1,
      surface_pause: 1.04,
      bottom_pause: 0.98,
    },
  },
};

export function getRodActionTechniqueMult(action: RodActionId, techniqueId: string): number {
  return ROD_ACTION_PROFILES[action]?.techniqueMult[techniqueId] ?? 1.0;
}

export const ROD_ACTION_CURVE: Record<
  RodActionId,
  { path: string; hingeX: number; hingeY: number }
> = {
  extra_fast: { path: 'M 6 8 L 68 8 Q 82 8 89 26', hingeX: 68, hingeY: 8 },
  fast: { path: 'M 6 8 L 56 8 Q 76 8 88 27', hingeX: 56, hingeY: 8 },
  moderate_fast: { path: 'M 6 8 L 44 8 Q 70 8 87 28', hingeX: 44, hingeY: 8 },
  moderate: { path: 'M 6 8 L 28 8 Q 62 9 86 29', hingeX: 28, hingeY: 8 },
  moderate_slow: { path: 'M 6 8 L 18 8 Q 52 9 85 29', hingeX: 18, hingeY: 8 },
  slow: { path: 'M 6 8 Q 44 9 84 30', hingeX: 14, hingeY: 8.3 },
};

export function getRodActionHighlightPills(
  action: RodActionId,
  t: (key: string, vars?: Record<string, string | number>) => string
): Array<{ key: string; label: string; kind: 'tech' | 'fight' }> {
  switch (action) {
    case 'extra_fast':
      return [
        { key: 'jig', label: t('rodAction.pillJig', { pct: 24 }), kind: 'tech' },
        { key: 'ds', label: t('rodAction.pillDropshot', { pct: 18 }), kind: 'tech' },
        { key: 'hs', label: t('rodAction.pillHookset', { pct: 5 }), kind: 'fight' },
        { key: 'cast', label: t('rodAction.pillCast', { pct: 4 }), kind: 'fight' },
      ];
    case 'fast':
      return [
        { key: 'tw', label: t('rodAction.pillTwitch', { pct: 20 }), kind: 'tech' },
        { key: 'jig', label: t('rodAction.pillJig', { pct: 16 }), kind: 'tech' },
        { key: 'hs', label: t('rodAction.pillHookset', { pct: 3 }), kind: 'fight' },
      ];
    case 'moderate_fast':
      return [
        { key: 'tw', label: t('rodAction.pillTwitch', { pct: 18 }), kind: 'tech' },
        { key: 'st', label: t('rodAction.pillSteady', { pct: 12 }), kind: 'tech' },
        { key: 'hh', label: t('rodAction.pillHookHold', { pct: 8 }), kind: 'fight' },
      ];
    case 'moderate':
      return [
        { key: 'mm', label: t('rodAction.pillMormysh', { pct: 14 }), kind: 'tech' },
        { key: 'st', label: t('rodAction.pillSteady', { pct: 12 }), kind: 'tech' },
        { key: 'hh', label: t('rodAction.pillHookHold', { pct: 12 }), kind: 'fight' },
      ];
    case 'moderate_slow':
      return [
        { key: 'mm', label: t('rodAction.pillMormysh', { pct: 22 }), kind: 'tech' },
        { key: 'st', label: t('rodAction.pillSteady', { pct: 10 }), kind: 'tech' },
        { key: 'hh', label: t('rodAction.pillHookHold', { pct: 17 }), kind: 'fight' },
      ];
    case 'slow':
      return [
        { key: 'mm', label: t('rodAction.pillMormysh', { pct: 28 }), kind: 'tech' },
        { key: 'ul', label: t('rodAction.pillUlCast', { pct: 8 }), kind: 'tech' },
        { key: 'hh', label: t('rodAction.pillHookHold', { pct: 22 }), kind: 'fight' },
      ];
  }
}
