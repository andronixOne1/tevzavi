import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface NewYearFireworksOverlayProps {
  onDone: () => void;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  twinkle: boolean;
}

const PALETTE = [
  '#fbbf24',
  '#fde047',
  '#22d3ee',
  '#f43f5e',
  '#e879f9',
  '#34d399',
  '#fb923c',
  '#ffffff',
];

const DURATION_MS = 10000;

export function NewYearFireworksOverlay({ onDone }: NewYearFireworksOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const swallowKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', swallowKey, true);
    const doneTimer = window.setTimeout(() => {
      onDoneRef.current();
    }, DURATION_MS);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    let rafId = 0;

    if (canvas && ctx) {
      let width = window.innerWidth;
      let height = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize);

      const rockets: Rocket[] = [];
      const particles: Particle[] = [];

      const launchRocket = (xRatio?: number) => {
        const startX = width * (xRatio ?? 0.12 + Math.random() * 0.76);
        const targetY = height * (0.14 + Math.random() * 0.36);
        const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        rockets.push({
          x: startX,
          y: height + 10,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(Math.sqrt(Math.max(120, height - targetY)) * 0.52 + 3.2),
          targetY,
          color,
          trail: [],
        });
      };

      const explode = (x: number, y: number, baseColor: string) => {
        const accent = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        const isRing = Math.random() < 0.35;
        const count = isRing ? 58 : 72 + Math.floor(Math.random() * 28);
        for (let i = 0; i < count; i++) {
          const angle = isRing
            ? (i / count) * Math.PI * 2
            : Math.random() * Math.PI * 2;
          const speed = isRing
            ? 3.8 + Math.random() * 0.9
            : 1.4 + Math.pow(Math.random(), 0.7) * 6.2;
          particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: 0.009 + Math.random() * 0.011,
            color: i % 3 === 0 ? accent : baseColor,
            size: 1.6 + Math.random() * 2.2,
            twinkle: Math.random() < 0.45,
          });
        }
      };

      // Immediate opening triple salvo
      launchRocket(0.24);
      launchRocket(0.5);
      launchRocket(0.76);
      let nextLaunchAt = performance.now() + 340;
      const stopLaunchingAt = performance.now() + DURATION_MS - 1200;

      let lastTime = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(2.2, (now - lastTime) / 16.67);
        lastTime = now;

        ctx.fillStyle = 'rgba(5, 8, 18, 0.22)';
        ctx.fillRect(0, 0, width, height);

        if (now >= nextLaunchAt && now < stopLaunchingAt) {
          launchRocket();
          if (Math.random() < 0.45) launchRocket();
          nextLaunchAt = now + 260 + Math.random() * 200;
        }

        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 7) r.trail.shift();
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.vy += 0.11 * dt;

          if (r.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(r.trail[0].x, r.trail[0].y);
            for (let t = 1; t < r.trail.length; t++) {
              ctx.lineTo(r.trail[t].x, r.trail[t].y);
            }
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.4;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();

          if (r.vy >= -0.6 || r.y <= r.targetY) {
            explode(r.x, r.y, r.color);
            rockets.splice(i, 1);
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.978, dt);
          p.vy *= Math.pow(0.978, dt);
          p.vy += 0.068 * dt;
          p.alpha -= p.decay * dt;

          if (p.alpha <= 0) {
            particles.splice(i, 1);
            continue;
          }

          const flicker = p.twinkle && Math.random() < 0.3 ? 0.35 : 1;
          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * flicker));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        rafId = window.requestAnimationFrame(tick);
      };

      ctx.fillStyle = 'rgba(5, 8, 18, 0.88)';
      ctx.fillRect(0, 0, width, height);
      rafId = window.requestAnimationFrame(tick);

      return () => {
        window.removeEventListener('keydown', swallowKey, true);
        window.removeEventListener('resize', resize);
        window.clearTimeout(doneTimer);
        window.cancelAnimationFrame(rafId);
      };
    }

    return () => {
      window.removeEventListener('keydown', swallowKey, true);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Happy New Year Bozuka!"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2147483000,
        background: 'rgba(5, 8, 18, 0.86)',
        pointerEvents: 'all',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        overflow: 'hidden',
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'env(safe-area-inset-top, 16px) 20px env(safe-area-inset-bottom, 16px)',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 'clamp(2.1rem, 9.2vw, 4.6rem)',
            fontWeight: 900,
            lineHeight: 1.08,
            textAlign: 'center',
            overflowWrap: 'break-word',
            letterSpacing: '-0.02em',
            background: 'linear-gradient(135deg, #fffbeb 0%, #fde047 32%, #f59e0b 65%, #f472b6 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter:
              'drop-shadow(0 0 18px rgba(251, 191, 36, 0.72)) drop-shadow(0 4px 24px rgba(0, 0, 0, 0.85))',
            animation: 'nyBozukaPulse 1.6s ease-in-out infinite',
          }}
        >
          Happy New Year Bozuka!
        </div>
      </div>
      <style>{`
        @keyframes nyBozukaPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.06); }
        }
      `}</style>
    </div>,
    document.body
  );
}
