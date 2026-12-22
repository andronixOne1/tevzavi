import React from 'react';
import { Compass, MapPin, Maximize2, Minimize2, Navigation, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { FishingSpot } from '../data/tackle';
import {
  LISI_PRESET_SPOTS,
  LISI_REED_CLUSTERS,
  LISI_SHORELINE_PTS,
  LISI_UNFISHABLE_NW_REEDS,
  snapToLisiShore,
} from '../data/lisiMap';

interface LisiMapModalProps {
  currentSpot: FishingSpot;
  onTeleport: (spot: FishingSpot) => void;
  onClose: () => void;
}

// Convert world meters (-130..+130, -92..+92) to SVG viewBox (0..320, 0..230)
const VB_W = 320;
const VB_H = 230;
const worldToSvgX = (x: number) => ((x + 132) / 264) * VB_W;
const worldToSvgY = (z: number) => ((z + 94) / 188) * VB_H;
const svgToWorldX = (sx: number) => (sx / VB_W) * 264 - 132;
const svgToWorldZ = (sy: number) => (sy / VB_H) * 188 - 94;

export const LisiMapModal: React.FC<LisiMapModalProps> = ({
  currentSpot,
  onTeleport,
  onClose,
}) => {
  const [zoom, setZoom] = React.useState<number>(1);
  const [expanded, setExpanded] = React.useState<boolean>(false);
  const [blockedNote, setBlockedNote] = React.useState<string | null>(null);

  const shorelineD = React.useMemo(() => {
    return (
      LISI_SHORELINE_PTS.map(
        ([x, z], idx) =>
          `${idx === 0 ? 'M' : 'L'} ${worldToSvgX(x).toFixed(1)} ${worldToSvgY(z).toFixed(1)}`
      ).join(' ') + ' Z'
    );
  }, []);

  const promenadeD = React.useMemo(() => {
    return (
      LISI_SHORELINE_PTS.map(([x, z], idx) => {
        const len = Math.hypot(x, z) || 1;
        const px = x + (x / len) * 5.2;
        const pz = z + (z / len) * 5.2;
        return `${idx === 0 ? 'M' : 'L'} ${worldToSvgX(px).toFixed(1)} ${worldToSvgY(pz).toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const walkOuterD = React.useMemo(() => {
    return (
      LISI_SHORELINE_PTS.map(([x, z], idx) => {
        const len = Math.hypot(x, z) || 1;
        const px = x + (x / len) * 14.0;
        const pz = z + (z / len) * 14.0;
        return `${idx === 0 ? 'M' : 'L'} ${worldToSvgX(px).toFixed(1)} ${worldToSvgY(pz).toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const lampDots = React.useMemo(() => {
    const out: Array<{ cx: number; cy: number }> = [];
    for (let i = 0; i < LISI_SHORELINE_PTS.length; i += 2) {
      const [x, z] = LISI_SHORELINE_PTS[i];
      const len = Math.hypot(x, z) || 1;
      out.push({
        cx: worldToSvgX(x + (x / len) * 7.0),
        cy: worldToSvgY(z + (z / len) * 7.0),
      });
    }
    return out;
  }, []);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VB_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VB_H;
    const wx = svgToWorldX(sx);
    const wz = svgToWorldZ(sy);
    const snapped = snapToLisiShore(wx, wz);
    if (!snapped) {
      setBlockedNote('Heavy NW reed marsh is impassable & not fishable — pick a clear bank.');
      return;
    }
    setBlockedNote(null);
    onTeleport(snapped);
    onClose();
  };

  return (
    <div className="map-modal-backdrop" onClick={onClose}>
      <div
        className={`map-modal-card ${expanded ? 'expanded' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="map-modal-head">
          <div className="map-modal-title">
            <Compass size={17} strokeWidth={1.6} className="text-gold" />
            <div>
              <strong className="display-modal-title">Lisi Lake Map</strong>
              <span>41.744°N 44.735°E · Tap any shore or pin to teleport</span>
            </div>
          </div>
          <div className="map-modal-actions">
            <button
              className="hud-btn icon-only"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.4).toFixed(1))))}
              title="Zoom Out"
            >
              <ZoomOut size={15} />
            </button>
            <button
              className="hud-btn icon-only"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.4).toFixed(1))))}
              title="Zoom In"
            >
              <ZoomIn size={15} />
            </button>
            <button
              className="hud-btn icon-only"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Compact Map' : 'Enlarge Map'}
            >
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button className="hud-btn icon-only" onClick={onClose} title="Close Map">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="map-viewport-scroll">
          <div
            className="map-zoom-inner"
            style={{ width: `${Math.round(zoom * 100)}%` }}
          >
            <svg
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="lisi-map-svg"
              onClick={handleSvgClick}
            >
              <defs>
                <radialGradient id="lisiWaterGrad" cx="56%" cy="54%" r="52%">
                  <stop offset="0%" stopColor="#0b3a4f" />
                  <stop offset="62%" stopColor="#165a6e" />
                  <stop offset="100%" stopColor="#2a7d75" />
                </radialGradient>
              </defs>

              {/* Surrounding Lisi Hills parchment-Valheim topographic terrain */}
              <rect x="0" y="0" width={VB_W} height={VB_H} rx="12" fill="#273828" />
              {/* Subtle topographic elevation contours on North/West hills */}
              <path
                d="M 0 54 Q 90 22 180 18 Q 250 14 320 40"
                fill="none"
                stroke="#3d5239"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <path
                d="M 0 28 Q 105 6 220 8 Q 280 10 320 22"
                fill="none"
                stroke="#4a5e42"
                strokeWidth="1"
              />

              {/* Outer walkable land boundary (14m from shoreline) */}
              <path
                d={walkOuterD}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.3"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                opacity="0.55"
              />

              {/* Lakeside promenade ring */}
              <path
                d={promenadeD}
                fill="none"
                stroke="#8b7f6b"
                strokeWidth="4.2"
                strokeLinejoin="round"
                opacity="0.72"
              />

              {/* Actual Lisi Lake water body */}
              <path
                d={shorelineD}
                fill="url(#lisiWaterGrad)"
                stroke="#b7a480"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Geographic bathymetry hint (deep central-south basin contour, NO fish zones) */}
              <ellipse
                cx={worldToSvgX(16)}
                cy={worldToSvgY(16)}
                rx="46"
                ry="28"
                fill="none"
                stroke="rgba(186, 230, 253, 0.22)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {/* Real reedbed fringes */}
              {LISI_REED_CLUSTERS.map((c, idx) => (
                <circle
                  key={idx}
                  cx={worldToSvgX(c.x)}
                  cy={worldToSvgY(c.z)}
                  r={(c.radius / 264) * VB_W * 0.85}
                  fill="rgba(107, 138, 64, 0.34)"
                  stroke="rgba(134, 173, 76, 0.45)"
                  strokeWidth="0.8"
                />
              ))}

              {/* Heavy unfishable NW reed marsh zone */}
              {LISI_UNFISHABLE_NW_REEDS.map((z, idx) => (
                <ellipse
                  key={`nw_${idx}`}
                  cx={worldToSvgX(z.x)}
                  cy={worldToSvgY(z.z)}
                  rx={(z.rx / 264) * VB_W}
                  ry={(z.rz / 188) * VB_H}
                  fill="rgba(74, 102, 42, 0.72)"
                  stroke="rgba(163, 198, 92, 0.65)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              ))}
              <text
                x={worldToSvgX(-66)}
                y={worldToSvgY(-32)}
                textAnchor="middle"
                fontSize="6.4"
                fontWeight="700"
                fill="#d9f99d"
                stroke="#142312"
                strokeWidth="1.6"
                paintOrder="stroke"
              >
                HEAVY REEDS (NO ACCESS)
              </text>

              {/* SE Wooden Pier landmark */}
              <rect
                x={worldToSvgX(60)}
                y={worldToSvgY(54)}
                width="14"
                height="5"
                rx="1"
                fill="#a67c52"
                stroke="#3b281a"
                strokeWidth="0.8"
                transform={`rotate(-22 ${worldToSvgX(66)} ${worldToSvgY(57)})`}
              />

              {/* South Bathhouse landmark */}
              <rect
                x={worldToSvgX(14)}
                y={worldToSvgY(60)}
                width="11"
                height="7"
                rx="1.2"
                fill="#78573b"
                stroke="#ffd080"
                strokeWidth="0.8"
              />

              {/* Lamp posts along promenade */}
              {lampDots.map((d, i) => (
                <circle
                  key={i}
                  cx={d.cx}
                  cy={d.cy}
                  r="1.7"
                  fill="#ffd27d"
                  opacity="0.88"
                />
              ))}

              {/* Preset Teleport Pins */}
              {LISI_PRESET_SPOTS.map((p) => {
                const px = worldToSvgX(p.x);
                const py = worldToSvgY(p.z);
                const isHere = Math.hypot(currentSpot.x - p.x, currentSpot.z - p.z) < 4;
                return (
                  <g
                    key={p.id}
                    className="map-pin-node"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onTeleport(p);
                      onClose();
                    }}
                  >
                    <circle
                      cx={px}
                      cy={py}
                      r={isHere ? 6 : 4.2}
                      fill={isHere ? '#facc15' : '#0f172a'}
                      stroke={isHere ? '#ffffff' : '#7dd3fc'}
                      strokeWidth="1.4"
                    />
                    <text
                      x={px}
                      y={py - 7}
                      textAnchor="middle"
                      fontSize="6.5"
                      fontWeight="700"
                      fill="#f8fafc"
                      stroke="#0f172a"
                      strokeWidth="2"
                      paintOrder="stroke"
                    >
                      {p.shortName}
                    </text>
                  </g>
                );
              })}

              {/* Current Angler Marker (for custom shore spots too) */}
              <circle
                cx={worldToSvgX(currentSpot.x)}
                cy={worldToSvgY(currentSpot.z)}
                r="5.5"
                fill="#facc15"
                stroke="#0f172a"
                strokeWidth="1.6"
              />

              {/* Compass N indicator */}
              <text
                x={VB_W - 16}
                y="18"
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fill="#fcd34d"
              >
                N ↑
              </text>
            </svg>
          </div>
        </div>

        {blockedNote && <div className="map-blocked-note">{blockedNote}</div>}

        {/* Quick Teleport Buttons */}
        <div className="map-teleport-grid">
          {LISI_PRESET_SPOTS.map((p) => {
            const isHere = Math.hypot(currentSpot.x - p.x, currentSpot.z - p.z) < 4;
            return (
              <button
                key={p.id}
                className={`select-chip compact ${isHere ? 'active' : ''}`}
                onClick={() => {
                  onTeleport(p);
                  onClose();
                }}
              >
                <div className="chip-title inline-icon">
                  {isHere ? <Navigation size={11} /> : <MapPin size={11} />} {p.shortName}
                </div>
                <div className="chip-sub">{p.environmentNote}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
