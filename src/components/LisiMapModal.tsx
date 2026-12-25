import React from 'react';
import { Compass, MapPin, Maximize2, Minimize2, Navigation, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { FishingSpot } from '../data/tackle';
import {
  ALL_LAKE_IDS,
  getLakeConfig,
  getLakeMaxDepthM,
  snapToLakeShore,
  type LakeId,
} from '../data/lakesRegistry';
import { useI18n } from '../i18n/I18nContext';
import { translateLakeName } from '../i18n/translations';

interface LisiMapModalProps {
  lakeId?: LakeId;
  onChangeLake?: (lakeId: LakeId) => void;
  lockLakeSwitch?: boolean;
  currentSpot: FishingSpot;
  onTeleport: (spot: FishingSpot) => void;
  onClose: () => void;
}

const VB_W = 320;
const VB_H = 230;

export const LisiMapModal: React.FC<LisiMapModalProps> = ({
  lakeId = 'lisi_lake',
  onChangeLake,
  lockLakeSwitch = false,
  currentSpot,
  onTeleport,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [zoom, setZoom] = React.useState<number>(1);
  const [expanded, setExpanded] = React.useState<boolean>(false);
  const [blockedNote, setBlockedNote] = React.useState<string | null>(null);

  const lakeCfg = getLakeConfig(lakeId);

  // Aspect-preserving world -> SVG mapping for ANY lake size!
  const proj = React.useMemo(() => {
    const padX = (lakeCfg.maxX - lakeCfg.minX) * 0.14;
    const padZ = (lakeCfg.maxZ - lakeCfg.minZ) * 0.16;
    const wSpan = lakeCfg.maxX - lakeCfg.minX + padX * 2;
    const zSpan = lakeCfg.maxZ - lakeCfg.minZ + padZ * 2;
    const scale = Math.min(VB_W / Math.max(1, wSpan), VB_H / Math.max(1, zSpan));
    const cx = (lakeCfg.minX + lakeCfg.maxX) * 0.5;
    const cz = (lakeCfg.minZ + lakeCfg.maxZ) * 0.5;
    return {
      scale,
      toX: (x: number) => VB_W * 0.5 + (x - cx) * scale,
      toY: (z: number) => VB_H * 0.5 + (z - cz) * scale,
      fromX: (sx: number) => cx + (sx - VB_W * 0.5) / scale,
      fromZ: (sy: number) => cz + (sy - VB_H * 0.5) / scale,
    };
  }, [lakeCfg]);

  const shorelineD = React.useMemo(() => {
    return (
      lakeCfg.shorelinePts
        .map(([x, z], idx) => `${idx === 0 ? 'M' : 'L'} ${proj.toX(x).toFixed(1)} ${proj.toY(z).toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }, [lakeCfg.shorelinePts, proj]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VB_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VB_H;
    const wx = proj.fromX(sx);
    const wz = proj.fromZ(sy);
    const snapped = snapToLakeShore(lakeId, wx, wz);
    if (!snapped) {
      setBlockedNote('Heavy reed marsh is impassable & not fishable — pick a clear bank.');
      return;
    }
    setBlockedNote(null);
    onTeleport(snapped);
    onClose();
  };

  const bgFill =
    lakeId === 'tbilisi_sea'
      ? '#3a3723'
      : lakeId === 'algeti_reservoir'
      ? '#213022'
      : lakeId === 'bazaleti_lake'
      ? '#233b22'
      : '#273828';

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
              <strong className="display-modal-title">
                {t('map.title', { lake: translateLakeName(lakeId, lang) })}
              </strong>
              <span>
                {lakeCfg.coords.lat.toFixed(3)}°N {lakeCfg.coords.lon.toFixed(3)}°E · {lakeCfg.elevationM}m ·
                Max {getLakeMaxDepthM(lakeId)}m
              </span>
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

        {onChangeLake && !lockLakeSwitch ? (
          <div className="modal-pill-strip">
            {ALL_LAKE_IDS.map((id) => {
              const c = getLakeConfig(id);
              return (
                <button
                  key={id}
                  className={`lb-tab ${lakeId === id ? 'active' : ''}`}
                  onClick={() => {
                    onChangeLake(id);
                    setBlockedNote(null);
                  }}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>
        ) : lockLakeSwitch ? (
          <div className="party-map-lock-note">
            In party on <strong>{lakeCfg.name}</strong> — pick any spot below.
          </div>
        ) : null}

        <div className="map-viewport-scroll">
          <div className="map-zoom-inner" style={{ width: `${Math.round(zoom * 100)}%` }}>
            <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="lisi-map-svg" onClick={handleSvgClick}>
              <defs>
                <radialGradient id={`waterGrad_${lakeId}`} cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor={lakeCfg.waterDeepHex} />
                  <stop offset="70%" stopColor={lakeCfg.waterShallowHex} />
                  <stop offset="100%" stopColor="#2b7e76" />
                </radialGradient>
              </defs>

              <rect x="0" y="0" width={VB_W} height={VB_H} rx="12" fill={bgFill} />

              <path
                d={shorelineD}
                fill={`url(#waterGrad_${lakeId})`}
                stroke="#b7a480"
                strokeWidth="2.0"
                strokeLinejoin="round"
              />

              {lakeCfg.reedZones.map((c, idx) => (
                <circle
                  key={idx}
                  cx={proj.toX(c.x)}
                  cy={proj.toY(c.z)}
                  r={Math.max(3, c.radius * proj.scale * 0.72)}
                  fill="rgba(107, 138, 64, 0.34)"
                  stroke="rgba(134, 173, 76, 0.45)"
                  strokeWidth="0.7"
                />
              ))}

              {lakeCfg.unfishableZones.map((z, idx) => (
                <ellipse
                  key={`u_${idx}`}
                  cx={proj.toX(z.x)}
                  cy={proj.toY(z.z)}
                  rx={z.rx * proj.scale}
                  ry={z.rz * proj.scale}
                  fill="rgba(74, 102, 42, 0.72)"
                  stroke="rgba(163, 198, 92, 0.65)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              ))}

              {/* Walkable piers & platforms */}
              {lakeCfg.walkableRects.map((r, idx) => (
                <rect
                  key={`wk_${idx}`}
                  x={proj.toX(r.minX)}
                  y={proj.toY(r.minZ)}
                  width={Math.max(4, (r.maxX - r.minX) * proj.scale)}
                  height={Math.max(3, (r.maxZ - r.minZ) * proj.scale)}
                  rx="1"
                  fill="#a67c52"
                  stroke="#3b281a"
                  strokeWidth="0.6"
                />
              ))}

              {/* Preset Teleport Pins */}
              {lakeCfg.presetSpots.map((p, idx) => {
                const px = proj.toX(p.x);
                const py = proj.toY(p.z);
                const isHere = Math.hypot(currentSpot.x - p.x, currentSpot.z - p.z) < 6;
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
                      r={isHere ? 6.2 : 4.2}
                      fill={isHere ? '#facc15' : '#0f172a'}
                      stroke={isHere ? '#fef08a' : '#7dd3fc'}
                      strokeWidth="1.2"
                    />
                    <text
                      x={px}
                      y={py + 1.8}
                      textAnchor="middle"
                      fontSize="4.6"
                      fontWeight="700"
                      fill={isHere ? '#0f172a' : '#e0f2fe'}
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}

              {/* Current live player dot */}
              <circle
                cx={proj.toX(currentSpot.x)}
                cy={proj.toY(currentSpot.z)}
                r="7.5"
                fill="#facc15"
                fillOpacity="0.22"
                pointerEvents="none"
              />
            </svg>
          </div>
        </div>

        {blockedNote && <div className="map-blocked-note">{blockedNote}</div>}

        <div className="map-spot-chips">
          {lakeCfg.presetSpots.map((p, idx) => {
            const isHere = Math.hypot(currentSpot.x - p.x, currentSpot.z - p.z) < 6;
            return (
              <button
                key={p.id}
                className={`map-spot-chip ${isHere ? 'active' : ''}`}
                onClick={() => {
                  onTeleport(p);
                  onClose();
                }}
              >
                {isHere ? <Navigation size={11} /> : <MapPin size={11} />}
                <span>
                  {idx + 1}. {p.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
