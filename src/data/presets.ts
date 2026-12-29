import type { TackleLoadout } from './tackle';

export const MAX_TACKLE_PRESETS = 5;

export type PresetIconId =
  | 'swords'
  | 'crosshair'
  | 'flame'
  | 'crown'
  | 'zap'
  | 'leaf'
  | 'sprout'
  | 'compass'
  | 'fish'
  | 'waves'
  | 'anchor'
  | 'moon'
  | 'sparkles'
  | 'gem'
  | 'skull'
  | 'sun'
  | 'feather'
  | 'snowflake'
  | 'trophy'
  | 'shield';

export interface PresetIconDef {
  id: PresetIconId;
  color: string;
  bg: string;
}

export const PRESET_ICONS: PresetIconDef[] = [
  { id: 'swords', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.16)' },
  { id: 'crosshair', color: '#FB7185', bg: 'rgba(251, 113, 133, 0.16)' },
  { id: 'flame', color: '#F97316', bg: 'rgba(249, 115, 22, 0.16)' },
  { id: 'crown', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' },
  { id: 'zap', color: '#FDE047', bg: 'rgba(253, 224, 71, 0.15)' },
  { id: 'leaf', color: '#A3E635', bg: 'rgba(163, 230, 53, 0.15)' },
  { id: 'sprout', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.16)' },
  { id: 'compass', color: '#14B8A6', bg: 'rgba(20, 184, 166, 0.16)' },
  { id: 'fish', color: '#22D3EE', bg: 'rgba(34, 211, 238, 0.16)' },
  { id: 'waves', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.16)' },
  { id: 'anchor', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.17)' },
  { id: 'moon', color: '#818CF8', bg: 'rgba(129, 140, 248, 0.17)' },
  { id: 'sparkles', color: '#A855F7', bg: 'rgba(168, 85, 247, 0.17)' },
  { id: 'gem', color: '#E879F9', bg: 'rgba(232, 121, 249, 0.16)' },
  { id: 'skull', color: '#EC4899', bg: 'rgba(236, 72, 153, 0.16)' },
  { id: 'sun', color: '#FDBA74', bg: 'rgba(253, 186, 116, 0.15)' },
  { id: 'feather', color: '#6EE7B7', bg: 'rgba(110, 231, 183, 0.15)' },
  { id: 'snowflake', color: '#BAE6FD', bg: 'rgba(186, 230, 253, 0.14)' },
  { id: 'trophy', color: '#FDE68A', bg: 'rgba(253, 230, 138, 0.14)' },
  { id: 'shield', color: '#CBD5E1', bg: 'rgba(203, 213, 225, 0.14)' },
];

export interface TacklePreset {
  id: string;
  name: string;
  iconId: PresetIconId;
  rodId: string;
  rodInstanceId?: string;
  reelId: string;
  reelInstanceId?: string;
  gearRatioId: string;
  braidId: string;
  braidInstanceId?: string;
  leaderId: string;
  leaderInstanceId?: string;
  lureId: string;
  lureColorId: string;
  lureStackKey?: string;
  rigId?: string;
  rigInstanceId?: string;
  weightId?: string;
  updatedAt: number;
}

const ICON_MAP = new Map<PresetIconId, PresetIconDef>(PRESET_ICONS.map((i) => [i.id, i]));

export function getPresetIconDef(iconId: string): PresetIconDef {
  return ICON_MAP.get(iconId as PresetIconId) ?? PRESET_ICONS[8]; // default 'fish' cyan
}

export function getFirstAvailablePresetIconId(
  presets: TacklePreset[],
  excludePresetId?: string
): PresetIconId {
  const used = new Set(
    presets.filter((p) => p.id !== excludePresetId).map((p) => p.iconId)
  );
  return PRESET_ICONS.find((i) => !used.has(i.id))?.id ?? PRESET_ICONS[0].id;
}

export function findMatchingPreset(
  presets: TacklePreset[],
  loadout: TackleLoadout,
  ids: {
    rodInstanceId?: string;
    reelInstanceId?: string;
    braidInstanceId?: string;
    leaderInstanceId?: string;
    rigInstanceId?: string;
    lureStackKey?: string;
  }
): TacklePreset | null {
  for (const p of presets) {
    const rodMatch = p.rodInstanceId
      ? p.rodInstanceId === ids.rodInstanceId
      : p.rodId === loadout.rod.id;
    const reelMatch = p.reelInstanceId
      ? p.reelInstanceId === ids.reelInstanceId
      : p.reelId === loadout.reel.id;
    const braidMatch = p.braidInstanceId
      ? p.braidInstanceId === ids.braidInstanceId
      : p.braidId === loadout.braid.id;
    const leaderMatch = p.leaderInstanceId
      ? p.leaderInstanceId === ids.leaderInstanceId
      : p.leaderId === loadout.leader.id;
    const rigMatch = p.rigInstanceId
      ? p.rigInstanceId === ids.rigInstanceId
      : true;
    const lureMatch = p.lureStackKey
      ? p.lureStackKey === ids.lureStackKey
      : p.lureId === loadout.lure.id && p.lureColorId === loadout.lureColorId;
    if (rodMatch && reelMatch && braidMatch && leaderMatch && rigMatch && lureMatch) {
      return p;
    }
  }
  return null;
}
