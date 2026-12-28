import type { BaseSpeciesId, FishActivityLevel, LureCategory } from './tackle';
import type { LisiScannerSnapshot } from '../engine/lisiScanner';

export interface LureColorSpec {
  id: string;
  name: string;
  shortName: string;
  categories: LureCategory[];
  primaryHex: string;
  secondaryHex: string;
  /** 'natural' excels in clear/bright/passive; 'bright' excels in overcast/rain/active; 'dark' excels in low-light/silhouette */
  tone: 'natural' | 'uv_mid' | 'bright' | 'dark';
  hint: string;
}

export const LURE_COLORS: LureColorSpec[] = [
  // SOFTBAIT COLORS
  {
    id: 'motor_oil',
    name: 'Motor Oil UV',
    shortName: 'Motor Oil',
    categories: ['softbait'],
    primaryHex: '#5c4d18',
    secondaryHex: '#a3e635',
    tone: 'uv_mid',
    hint: 'All-round UV amber-olive — deadly on Lisi perch in clear or partly cloudy sun.',
  },
  {
    id: 'violet_lox',
    name: 'Violet (LOX)',
    shortName: 'Violet',
    categories: ['softbait'],
    primaryHex: '#6d28d9',
    secondaryHex: '#c084fc',
    tone: 'uv_mid',
    hint: 'Georgian micro-jig classic — shines on passive & neutral perch in clear to stained water.',
  },
  {
    id: 'watermelon_gp',
    name: 'Green Pumpkin',
    shortName: 'Green Pump.',
    categories: ['softbait'],
    primaryHex: '#3f6212',
    secondaryHex: '#1a2e05',
    tone: 'natural',
    hint: 'Ultra-stealth natural tone for bright sunny skies and pressured passive fish.',
  },
  {
    id: 'chartreuse_acid',
    name: 'Chartreuse Acid',
    shortName: 'Chartreuse',
    categories: ['softbait', 'hardbait'],
    primaryHex: '#bef264',
    secondaryHex: '#65a30d',
    tone: 'bright',
    hint: 'High-visibility neon — triggers bites in overcast, rain, stained water, or active windows.',
  },
  {
    id: 'pearl_white',
    name: 'Pearl White',
    shortName: 'Pearl',
    categories: ['softbait', 'hardbait'],
    primaryHex: '#f1f5f9',
    secondaryHex: '#94a3b8',
    tone: 'natural',
    hint: 'Clean baitfish flash for dawn, dusk, and partly cloudy water.',
  },
  {
    id: 'cola_pepper',
    name: 'Cola Pepper',
    shortName: 'Cola',
    categories: ['softbait'],
    primaryHex: '#78350f',
    secondaryHex: '#d97706',
    tone: 'dark',
    hint: 'Strong dark silhouette for dawn/dusk, storm shadows, or clear-water gobies.',
  },
  {
    id: 'bubblegum_pink',
    name: 'Bubblegum Pink',
    shortName: 'Pink',
    categories: ['softbait'],
    primaryHex: '#f472b6',
    secondaryHex: '#fbcfe8',
    tone: 'bright',
    hint: 'Cold-water & overcast perch trigger when natural colors stall.',
  },
  {
    id: 'fire_orange',
    name: 'Fluoro Orange',
    shortName: 'Orange',
    categories: ['softbait', 'spoon'],
    primaryHex: '#f97316',
    secondaryHex: '#fde047',
    tone: 'bright',
    hint: 'Aggressive attractor in murky rain, wind chop, and feeding sprees.',
  },

  // HARDBAIT & SPOON COLORS
  {
    id: 'ayu_natural',
    name: 'Natural Ayu Silver',
    shortName: 'Ayu Silver',
    categories: ['hardbait', 'spoon'],
    primaryHex: '#cbd5e1',
    secondaryHex: '#64748b',
    tone: 'natural',
    hint: 'Lifelike silver baitfish — top choice in bright clear skies and cautious fish.',
  },
  {
    id: 'mat_tiger',
    name: 'Mat Tiger',
    shortName: 'Mat Tiger',
    categories: ['hardbait'],
    primaryHex: '#a3e635',
    secondaryHex: '#f97316',
    tone: 'bright',
    hint: 'Legendary pike magnet in overcast, windy, or rainy conditions.',
  },
  {
    id: 'firetiger',
    name: 'Firetiger',
    shortName: 'Firetiger',
    categories: ['hardbait', 'spoon'],
    primaryHex: '#f59e0b',
    secondaryHex: '#22c55e',
    tone: 'bright',
    hint: 'High-contrast pike & active predator color for cloudy/stained water.',
  },
  {
    id: 'perch_stripe',
    name: 'Natural Perch',
    shortName: 'Perch Pat.',
    categories: ['hardbait', 'softbait'],
    primaryHex: '#65a30d',
    secondaryHex: '#dc2626',
    tone: 'natural',
    hint: 'Realistic perch pattern — irresistible to cannibal pike and trophy perch.',
  },
  {
    id: 'wakasagi',
    name: 'Ghost Wakasagi',
    shortName: 'Wakasagi',
    categories: ['hardbait'],
    primaryHex: '#93c5fd',
    secondaryHex: '#e2e8f0',
    tone: 'natural',
    hint: 'Translucent JDM finesse finish for gin-clear water & slow suspending pauses.',
  },
  {
    id: 'gold_black',
    name: 'Gold / Black Back',
    shortName: 'Gold/Black',
    categories: ['hardbait', 'spoon'],
    primaryHex: '#eab308',
    secondaryHex: '#1e293b',
    tone: 'dark',
    hint: 'Warm gold flash with dark profile — deadly at dawn, dusk, and partly cloudy light.',
  },
  {
    id: 'red_head',
    name: 'Red Head White',
    shortName: 'Red Head',
    categories: ['hardbait', 'spoon'],
    primaryHex: '#ef4444',
    secondaryHex: '#f8fafc',
    tone: 'bright',
    hint: 'Classic pike reaction scheme in choppy, overcast, or rainy weather.',
  },
  {
    id: 'copper_brass',
    name: 'Burnished Copper',
    shortName: 'Copper',
    categories: ['spoon'],
    primaryHex: '#b45309',
    secondaryHex: '#f59e0b',
    tone: 'natural',
    hint: 'Low-glare warm metal flash that never spooks passive fish in bright sun.',
  },
];

export function getColorsForCategory(category: LureCategory): LureColorSpec[] {
  return LURE_COLORS.filter((c) => c.categories.includes(category));
}

export function getLureColorById(colorId: string, fallbackCategory?: LureCategory): LureColorSpec {
  const found = LURE_COLORS.find((c) => c.id === colorId);
  if (found) return found;
  if (fallbackCategory) {
    return getColorsForCategory(fallbackCategory)[0] ?? LURE_COLORS[0];
  }
  return LURE_COLORS[0];
}

/**
 * Evaluates how well a lure color scheme matches current Lisi Lake weather, light,
 * water clarity (rain/wind stain), fish activity, and species preference.
 * Returns a realistic multiplier between 0.65 and 1.38.
 */
export function evaluateLureColorMultiplier(
  colorId: string,
  scanner: LisiScannerSnapshot | null,
  activity: FishActivityLevel,
  species: BaseSpeciesId,
  opts?: { chameleon?: boolean; allWeatherEdgePct?: number }
): number {
  // Chameleon chase stat automatically adapts to the ideal color for current conditions!
  if (opts?.chameleon) {
    return 1.34;
  }
  const color = getLureColorById(colorId);
  const weather = scanner?.weatherCondition ?? 'partly_cloudy';
  const light = scanner?.lightPhase ?? 'bright';
  const wind = scanner?.windSpeedKmh ?? 10;
  const precip = scanner?.precipMmH ?? 0;

  // Higher water stain when raining or windy chop stirs shallow Lisi silt
  const isMurky = weather === 'rain' || weather === 'storm' || precip >= 0.4 || wind >= 22;
  const isBrightClear = (weather === 'clear' || light === 'bright') && !isMurky;
  const isOvercast = weather === 'overcast' || light === 'overcast';
  const isLowLight = light === 'dawn' || light === 'dusk' || light === 'night';

  let mult = 1.0;

  if (color.tone === 'natural') {
    if (isBrightClear) mult += 0.24;
    else if (weather === 'partly_cloudy') mult += 0.12;
    else if (isMurky) mult -= 0.22;
    else if (isLowLight) mult -= 0.08;

    if (activity === 'passive') mult += 0.14;
    else if (activity === 'active') mult -= 0.04;
  } else if (color.tone === 'uv_mid') {
    // Motor oil & Violet (LOX) are remarkably consistent across clear & stained Lisi water
    if (isBrightClear) mult += 0.14;
    else if (isOvercast || weather === 'partly_cloudy') mult += 0.16;
    else if (isMurky) mult += 0.04;
    else if (isLowLight) mult += 0.1;

    if (species === 'perch') mult += 0.08;
    if (activity === 'passive') mult += 0.08;
  } else if (color.tone === 'bright') {
    if (isMurky) mult += 0.28;
    else if (isOvercast) mult += 0.18;
    else if (isBrightClear) mult -= 0.24;

    if (activity === 'active') mult += 0.14;
    else if (activity === 'passive' && isBrightClear) mult -= 0.12;
  } else {
    // dark / silhouette (cola, gold-black)
    if (isLowLight) mult += 0.24;
    else if (isOvercast || isMurky) mult += 0.14;
    else if (isBrightClear) mult += 0.04;
  }

  // Species flavor bonuses
  if (species === 'pike' && (color.id === 'mat_tiger' || color.id === 'firetiger' || color.id === 'perch_stripe' || color.id === 'red_head')) {
    mult += 0.1;
  }
  if (species === 'perch' && (color.id === 'motor_oil' || color.id === 'violet_lox' || color.id === 'watermelon_gp' || color.id === 'bubblegum_pink')) {
    mult += 0.08;
  }
  if (species === 'brown_trout' && (color.tone === 'natural' || color.id === 'gold_black' || color.id === 'copper_brass' || color.id === 'ayu_natural')) {
    mult += 0.12;
  }
  if (species === 'asp' && (color.id === 'pearl_white' || color.id === 'ayu_natural' || color.tone === 'natural')) {
    mult += 0.12;
  }
  if (species === 'tench' && (color.id === 'motor_oil' || color.id === 'watermelon_gp' || color.tone === 'dark')) {
    mult += 0.1;
  }
  if (
    (species === 'common_carp' || species === 'crucian_carp' || species === 'grass_carp') &&
    (color.id === 'watermelon_gp' ||
      color.id === 'motor_oil' ||
      color.id === 'cola_pepper' ||
      color.id === 'pearl_white' ||
      color.id === 'fire_orange')
  ) {
    mult += 0.08;
  }
  if (
    species === 'european_chub' &&
    (color.id === 'cola_pepper' ||
      color.id === 'gold_black' ||
      color.id === 'copper_brass' ||
      color.id === 'ayu_natural' ||
      color.id === 'motor_oil')
  ) {
    mult += 0.08;
  }
  if (
    species === 'zander' &&
    (color.id === 'chartreuse_acid' ||
      color.id === 'violet_lox' ||
      color.id === 'pearl_white' ||
      color.id === 'firetiger' ||
      color.id === 'wakasagi')
  ) {
    mult += 0.1;
  }
  if (
    species === 'common_roach' &&
    (color.id === 'watermelon_gp' || color.id === 'motor_oil' || color.id === 'pearl_white')
  ) {
    mult += 0.08;
  }
  if (
    species === 'wels_catfish' &&
    (color.id === 'cola_pepper' ||
      color.id === 'gold_black' ||
      color.id === 'firetiger' ||
      color.id === 'chartreuse_acid')
  ) {
    mult += 0.12;
  }

  // All-Weather Edge softens unfavorable color/weather penalties (< 1.0)
  if (mult < 1.0 && opts?.allWeatherEdgePct && opts.allWeatherEdgePct > 0) {
    const soften = Math.min(0.65, opts.allWeatherEdgePct / 100);
    mult = mult + (1.0 - mult) * soften;
  }

  return Math.max(0.65, Math.min(1.38, Number(mult.toFixed(2))));
}
