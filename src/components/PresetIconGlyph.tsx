import React from 'react';
import {
  Anchor,
  Compass,
  Crosshair,
  Crown,
  Feather,
  Fish,
  Flame,
  Gem,
  Leaf,
  Moon,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sprout,
  Sun,
  Swords,
  Trophy,
  Waves,
  Zap,
} from 'lucide-react';
import type { PresetIconId } from '../data/presets';

interface PresetIconGlyphProps {
  iconId: PresetIconId | string;
  size?: number;
  strokeWidth?: number;
}

export const PresetIconGlyph: React.FC<PresetIconGlyphProps> = ({
  iconId,
  size = 18,
  strokeWidth = 2,
}) => {
  const props = { size, strokeWidth };
  switch (iconId) {
    case 'swords': return <Swords {...props} />;
    case 'crosshair': return <Crosshair {...props} />;
    case 'flame': return <Flame {...props} />;
    case 'crown': return <Crown {...props} />;
    case 'zap': return <Zap {...props} />;
    case 'leaf': return <Leaf {...props} />;
    case 'sprout': return <Sprout {...props} />;
    case 'compass': return <Compass {...props} />;
    case 'fish': return <Fish {...props} />;
    case 'waves': return <Waves {...props} />;
    case 'anchor': return <Anchor {...props} />;
    case 'moon': return <Moon {...props} />;
    case 'sparkles': return <Sparkles {...props} />;
    case 'gem': return <Gem {...props} />;
    case 'skull': return <Skull {...props} />;
    case 'sun': return <Sun {...props} />;
    case 'feather': return <Feather {...props} />;
    case 'snowflake': return <Snowflake {...props} />;
    case 'trophy': return <Trophy {...props} />;
    case 'shield': return <Shield {...props} />;
    default: return <Fish {...props} />;
  }
};
