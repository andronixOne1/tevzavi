import React from 'react';

interface TackleIconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

/** 1. Fishing Rod (angled blank, cork grip, reel seat, 3 guide rings, line tip) */
export const TackleRodIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 20 L19.5 4.5" />
    <path d="M3 21 L7.5 16.5" strokeWidth="3.1" />
    <path d="M7.5 16.5 L9.5 18.5" strokeWidth="1.7" />
    <circle cx="12.6" cy="9.4" r="1.2" />
    <circle cx="16.2" cy="5.8" r="1" />
    <circle cx="20" cy="4" r="1" />
    <path d="M20.6 5.2 V11.2" strokeWidth="1.25" opacity="0.65" />
  </svg>
);

/** 2. Spinning Reel (reel foot, housing, front spool w/ wound strands, bail arc, crank knob) */
export const TackleReelIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6.5 3.5 H14.5" />
    <path d="M10.5 3.5 V8" />
    <path d="M10.5 8 C7 8 5.5 10.4 5.5 13.4 C5.5 16.4 8 18.4 11.4 18.4 H13.5 V8 Z" />
    <rect x="13.5" y="9" width="6.5" height="7" rx="1.4" />
    <path d="M16 9.6 V15.4 M18 9.6 V15.4" strokeWidth="1.3" opacity="0.7" />
    <path d="M13.5 8.8 C16.4 6 19.5 6.4 20.5 8.8" />
    <path d="M8.5 15 L4.6 19.4" />
    <circle cx="4" cy="20" r="1.35" />
  </svg>
);

/** 3. Braid Spool (top/bottom flanges, wound line strands, peeling braid tail) */
export const TackleBraidIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="4" y="4" width="16" height="3.2" rx="1.3" />
    <rect x="4" y="16.8" width="16" height="3.2" rx="1.3" />
    <path d="M6.5 7.2 V16.8 M17.5 7.2 V16.8" />
    <path d="M6.8 10 H17.2 M6.8 12.1 H17.2 M6.8 14.2 H17.2" strokeWidth="1.45" />
    <path d="M17.5 11 C20.4 11 21 8.6 21 6.6" strokeWidth="1.5" />
  </svg>
);

/** 4. Leader Knot (interlocking angler's knot joining two line ends + trimmed tag ends) */
export const TackleLeaderIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2 12 H6.5" />
    <path d="M17.5 12 H22" />
    <path d="M6.5 12 C6.5 8.2 11.2 7.2 12.6 10.4 C13.8 13.2 10.2 16.4 7.8 14.2" />
    <path d="M17.5 12 C17.5 15.8 12.8 16.8 11.4 13.6 C10.2 10.8 13.8 7.6 16.2 9.8" />
    <path d="M9.2 15.4 L7.6 17.6 M14.8 8.6 L16.4 6.4" strokeWidth="1.45" opacity="0.7" />
  </svg>
);

/** 5. Fish / Lure Silhouette (sleek minnow profile, forked tail, gill arc, eye) */
export const TackleLureIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6.2 12 C7.8 7.8 12.4 6.6 16.6 8.6 C18.5 9.5 20 10.8 21 12 C20 13.2 18.5 14.5 16.6 15.4 C12.4 17.4 7.8 16.2 6.2 12 Z" />
    <path d="M6.2 12 L2.8 8.8 V15.2 Z" />
    <path d="M13.6 9.3 C12.7 11 12.7 13 13.6 14.7" strokeWidth="1.4" opacity="0.75" />
    <circle cx="16.6" cy="11.2" r="0.95" fill="currentColor" stroke="none" />
  </svg>
);

/** 6. Sinker Weight (teardrop/pear sinker with top wire eyelet & specular arc) */
export const TackleSinkerIcon: React.FC<TackleIconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="4.8" r="2.1" />
    <path d="M10.7 7 H13.3" />
    <path d="M12 7 C14.6 9.8 18 13.2 18 16.2 C18 19.3 15.3 21.4 12 21.4 C8.7 21.4 6 19.3 6 16.2 C6 13.2 9.4 9.8 12 7 Z" />
    <path d="M9.4 16.2 C9.4 17.8 10.4 18.8 11.8 19" strokeWidth="1.4" opacity="0.65" />
  </svg>
);
