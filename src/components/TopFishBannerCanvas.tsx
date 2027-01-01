import React, { useEffect, useRef } from 'react';

interface TopFishBannerCanvasProps {
  paused?: boolean;
  transparentBg?: boolean;
  className?: string;
}

const PALETTE: Record<string, string> = {
  '.': '',
  K: '#0b2e6e',
  B: '#196eef',
  L: '#5aa0ff',
  D: '#0f4fc2',
  U: '#b8d7ff',
  O: '#ff7b1c',
  F: '#ffab4c',
  S: '#d95400',
  W: '#ffffff',
  E: '#081838',
  P: '#ff9eb5',
};

const FISH_BIG_F0 = [
  '......KKK.......',
  '..KK.KFFOK......',
  '.KOFKKOOOKKK....',
  '.KFOOKLLBBBBKK..',
  '..KOOBLBBBBWBBK.',
  '..KSSBBBBBBWEBBK',
  '.KFOOBBDFFBBBPBK',
  '.KOFKKBBOODBBBK.',
  '..KK..KDDDUUBK..',
  '.......KOFKKK...',
  '........KK......',
];

const FISH_BIG_F1 = [
  '.......KKK......',
  '.....KFOFK......',
  '.KK..KOOOKKK....',
  '.KOFKKLLBBBBKK..',
  '..KOOBLBBBBWBBK.',
  '..KSSBBBFFBWBBBK',
  '..KOOBBDDOOBBPBK',
  '.KFOOKBBDDDBBBK.',
  '.KOFK.KDDDUUBK..',
  '..KK...KKOKKK...',
  '........KK......',
];

const FISH_MINI_F0 = [
  '....KK....',
  '.K.KOFKK..',
  'KOFKLBBBK.',
  'KSOBBBWEBK',
  'KOFKDBPBBK',
  '.K..KKOKK.',
  '..........',
];

const FISH_MINI_F1 = [
  '....KK....',
  '...KOFKK..',
  'K.KKLBBBK.',
  'KOFBBBWEBK',
  'KSOKDBPBBK',
  '.K..KKOKK.',
  '..........',
];

interface FishEntity {
  x: number;
  y: number;
  baseY: number;
  speed: number;
  pixelSize: number;
  isMini: boolean;
  phase: number;
  amp: number;
  freq: number;
  animTimer: number;
  animFrame: number;
  dir: 1 | -1;
  bubbleCooldown: number;
  alpha: number;
}

interface Bubble {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

export const TopFishBannerCanvas: React.FC<TopFishBannerCanvasProps> = ({
  paused = false,
  transparentBg = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const transparentBgRef = useRef(transparentBg);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    transparentBgRef.current = transparentBg;
  }, [transparentBg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = parent.clientWidth || 800;
    let height = parent.clientHeight || 120;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const fishes: FishEntity[] = [];
    const bubbles: Bubble[] = [];

    const spawnFish = (index: number, isMini: boolean, compact: boolean): FishEntity => {
      const dir: 1 | -1 = index % 3 === 0 ? -1 : 1;
      const pixelSize = isMini ? 2 : compact ? 3 : 3;
      const pad = isMini ? 14 : 20;
      const span = Math.max(10, height - pad * 2);
      const yBand = pad + ((index * 0.37) % 1) * span;
      return {
        x: Math.random() * (width + 100) - 50,
        y: yBand,
        baseY: yBand,
        speed: isMini ? 24 + Math.random() * 16 : 19 + Math.random() * 18,
        pixelSize,
        isMini,
        phase: Math.random() * Math.PI * 2,
        amp: compact ? 3 + Math.random() * 3 : isMini ? 5 + Math.random() * 6 : 6 + Math.random() * 8,
        freq: 0.9 + Math.random() * 0.7,
        animTimer: Math.random() * 0.3,
        animFrame: index % 2,
        dir,
        bubbleCooldown: 2 + Math.random() * 3.5,
        alpha: isMini ? 0.88 : 0.96,
      };
    };

    const resize = () => {
      width = Math.max(200, parent.clientWidth);
      height = Math.max(44, parent.clientHeight);
      const compact = height < 80;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      if (fishes.length === 0) {
        const bigCount = compact ? 4 : 5;
        const miniCount = compact ? 4 : 5;
        for (let i = 0; i < bigCount; i++) fishes.push(spawnFish(i, false, compact));
        for (let i = 0; i < miniCount; i++) fishes.push(spawnFish(i + bigCount, true, compact));
      } else {
        fishes.forEach((f, idx) => {
          const pad = f.isMini ? 14 : 20;
          const span = Math.max(10, height - pad * 2);
          f.baseY = pad + ((idx * 0.37) % 1) * span;
        });
      }

      if (bubbles.length === 0) {
        const bCount = compact ? 10 : 14;
        for (let i = 0; i < bCount; i++) {
          bubbles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            size: i % 2 === 0 ? 4 : 3,
            vy: 12 + Math.random() * 14,
            vx: 4 + Math.random() * 5,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.72,
          });
        }
      }
    };

    const drawSprite = (sprite: string[], x: number, y: number, px: number, dir: 1 | -1, alpha: number) => {
      const rows = sprite.length;
      const cols = sprite[0].length;
      const ox = Math.round(x - (cols * px) / 2);
      const oy = Math.round(y - (rows * px) / 2);

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let r = 0; r < rows; r++) {
        const row = sprite[r];
        for (let c = 0; c < cols; c++) {
          const ch = row[c];
          if (ch === '.') continue;
          const color = PALETTE[ch];
          if (!color) continue;
          ctx.fillStyle = color;
          const drawCol = dir === 1 ? c : cols - 1 - c;
          ctx.fillRect(ox + drawCol * px, oy + r * px, px, px);
        }
      }
      ctx.restore();
    };

    const render = (dt: number) => {
      if (transparentBgRef.current) {
        ctx.clearRect(0, 0, width, height);
      } else {
        // Crisp light flat-banded ocean background inside the top banner (zero gradients)
        ctx.fillStyle = '#edf6ff';
        ctx.fillRect(0, 0, width, Math.ceil(height * 0.52));
        ctx.fillStyle = '#dceeff';
        ctx.fillRect(0, Math.ceil(height * 0.52), width, Math.ceil(height * 0.48));

        // Subtle flat floor strip at very bottom of the top box
        ctx.fillStyle = '#c5e1ff';
        ctx.fillRect(0, height - 6, width, 6);
      }

      // Swim pixel fish smoothly inside this box only
      const sorted = [...fishes].sort((a, b) => a.pixelSize - b.pixelSize);
      for (const f of sorted) {
        if (!pausedRef.current && !reducedMotion) {
          f.x += f.speed * f.dir * dt;
          f.y = f.baseY + Math.sin(elapsed * f.freq + f.phase) * f.amp;

          f.animTimer += dt;
          if (f.animTimer >= 0.25) {
            f.animTimer = 0;
            f.animFrame = f.animFrame === 0 ? 1 : 0;
          }

          if (f.dir === 1 && f.x > width + 60) {
            f.x = -56;
            const pad = f.isMini ? 14 : 20;
            f.baseY = pad + Math.random() * Math.max(12, height - pad * 2);
          } else if (f.dir === -1 && f.x < -60) {
            f.x = width + 56;
            const pad = f.isMini ? 14 : 20;
            f.baseY = pad + Math.random() * Math.max(12, height - pad * 2);
          }

          f.bubbleCooldown -= dt;
          if (f.bubbleCooldown <= 0 && bubbles.length < 24) {
            f.bubbleCooldown = 3 + Math.random() * 4.5;
            bubbles.push({
              x: f.x + (f.isMini ? 5 : 8) * f.pixelSize * f.dir,
              y: f.y,
              size: 3,
              vy: 16 + Math.random() * 14,
              vx: f.dir * 5,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.78,
            });
          }
        }

        const sprite = f.isMini
          ? f.animFrame === 0
            ? FISH_MINI_F0
            : FISH_MINI_F1
          : f.animFrame === 0
          ? FISH_BIG_F0
          : FISH_BIG_F1;
        drawSprite(sprite, f.x, f.y, f.pixelSize, f.dir, f.alpha);
      }

      // Tiny bubbles inside the top box
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (!pausedRef.current && !reducedMotion) {
          b.y -= b.vy * dt;
          b.x += (b.vx + Math.sin(elapsed * 2 + b.phase) * 5) * dt;
          if (b.y < -6) {
            if (bubbles.length > 12) {
              bubbles.splice(i, 1);
              continue;
            }
            b.y = height - 4;
            b.x = Math.random() * width;
          }
        }
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!pausedRef.current && !reducedMotion) {
        elapsed += dt;
      }
      render(dt);
      rafId = requestAnimationFrame(tick);
    };

    resize();
    render(0.016);
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 h-full w-full pointer-events-none pixelated ${className}`}
    />
  );
};
