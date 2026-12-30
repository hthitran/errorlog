import React, { useEffect, useRef } from 'react';

interface PixelFishCanvasProps {
  paused?: boolean;
}

// Palette for the signature #196eef blue pixel fish with orange fins
const PALETTE: Record<string, string> = {
  '.': '',
  K: '#0b2e6e', // crisp outline
  B: '#196eef', // primary royal blue (exact user hex)
  L: '#5aa0ff', // upper highlight
  D: '#0f4fc2', // lower shade
  U: '#b8d7ff', // soft belly highlight
  O: '#ff7b1c', // vibrant orange fin
  F: '#ffab4c', // bright orange fin tip
  S: '#d95400', // dark orange fin shade
  W: '#ffffff', // eye white / glint
  E: '#081838', // pupil
  P: '#ff9eb5', // cute blush pixel
};

// 16x11 plump cute pixel fish facing RIGHT — Frame 0 (tail center/up)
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

// Frame 1 (tail wag down, pectoral fin shifted)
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

// 10x7 cute baby fish facing RIGHT — Frame 0
const FISH_MINI_F0 = [
  '....KK....',
  '.K.KOFKK..',
  'KOFKLBBBK.',
  'KSOBBBWEBK',
  'KOFKDBPBBK',
  '.K..KKOKK.',
  '..........',
];

// Frame 1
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
  baseSpeed: number;
  pixelSize: number;
  isMini: boolean;
  phase: number;
  amp: number;
  freq: number;
  animTimer: number;
  animFrame: number;
  dir: 1 | -1;
  bubbleCooldown: number;
  boost: number;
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

interface CurrentRibbon {
  x: number;
  y: number;
  len: number;
  speed: number;
  phase: number;
  alpha: number;
  thickness: number;
}

interface Seaweed {
  x: number;
  height: number;
  phase: number;
  shade: string;
}

export const PixelFishCanvas: React.FC<PixelFishCanvasProps> = ({ paused = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const mouse = { x: -9999, y: -9999 };

    const fishes: FishEntity[] = [];
    const bubbles: Bubble[] = [];
    const ribbons: CurrentRibbon[] = [];
    const seaweeds: Seaweed[] = [];

    const spawnFish = (randomX: boolean, isMini: boolean, index: number): FishEntity => {
      const dir: 1 | -1 = index % 5 === 0 ? -1 : 1; // most swim smoothly with the left-to-right water current
      const pixelSize = isMini
        ? Math.random() > 0.5 ? 4 : 3
        : [5, 6, 7, 5, 4][index % 5];
      const baseSpeed = isMini
        ? 26 + Math.random() * 24
        : 22 + Math.random() * 28;
      // Distribute nicely across bands including visible top/bottom/side edges
      const yBand = (0.07 + ((index * 0.13) % 0.84)) * height;
      return {
        x: randomX ? Math.random() * (width + 160) - 80 : dir === 1 ? -140 : width + 140,
        y: yBand,
        baseY: yBand,
        speed: baseSpeed,
        baseSpeed,
        pixelSize,
        isMini,
        phase: Math.random() * Math.PI * 2,
        amp: isMini ? 10 + Math.random() * 14 : 14 + Math.random() * 22,
        freq: 0.7 + Math.random() * 0.8,
        animTimer: Math.random() * 0.4,
        animFrame: index % 2,
        dir,
        bubbleCooldown: 1.5 + Math.random() * 4.5,
        boost: 0,
        alpha: pixelSize <= 3 ? 0.78 : 0.94,
      };
    };

    const initScene = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      if (fishes.length === 0) {
        const bigCount = width < 768 ? 6 : 11;
        const miniCount = width < 768 ? 4 : 8;
        for (let i = 0; i < bigCount; i++) fishes.push(spawnFish(true, false, i));
        for (let i = 0; i < miniCount; i++) fishes.push(spawnFish(true, true, i + bigCount));
      }

      if (ribbons.length === 0) {
        const rCount = width < 768 ? 10 : 18;
        for (let i = 0; i < rCount; i++) {
          ribbons.push({
            x: Math.random() * width,
            y: (i / rCount) * height + Math.random() * 36,
            len: 90 + Math.random() * 190,
            speed: 28 + Math.random() * 38,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.22 + Math.random() * 0.25,
            thickness: Math.random() > 0.6 ? 4 : 3,
          });
        }
      }

      if (bubbles.length === 0) {
        for (let i = 0; i < 28; i++) {
          bubbles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            size: [4, 6, 8][i % 3],
            vy: 14 + Math.random() * 24,
            vx: 4 + Math.random() * 8,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.35 + Math.random() * 0.4,
          });
        }
      }

      seaweeds.length = 0;
      const step = width < 768 ? 72 : 96;
      const shades = ['#3b82f6', '#2563eb', '#60a5fa'];
      for (let x = 20; x < width; x += step) {
        seaweeds.push({
          x: x + (Math.random() * 30 - 15),
          height: 5 + Math.floor(Math.random() * 7),
          phase: Math.random() * Math.PI * 2,
          shade: shades[Math.floor(Math.random() * shades.length)],
        });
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

    const renderFrame = (dt: number) => {
      // Luminous sunlit pixel-ocean gradient so #196eef fish & orange fins pop vibrantly
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#eef7ff');
      grad.addColorStop(0.38, '#d5eaff');
      grad.addColorStop(0.76, '#b7d8ff');
      grad.addColorStop(1, '#9ac6ff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle diagonal sunbeams from top-left
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(elapsed * 0.35 + i * 1.4) * 28;
        const bx = width * (0.12 + i * 0.25) + sway;
        const beamGrad = ctx.createLinearGradient(bx, 0, bx + 120, height * 0.72);
        beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 110, 0);
        ctx.lineTo(bx + 260, height * 0.75);
        ctx.lineTo(bx + 90, height * 0.75);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Gentle stepped pixel-water current ribbons
      const segW = 10;
      for (const r of ribbons) {
        if (!pausedRef.current && !reducedMotion) {
          r.x += r.speed * dt;
          if (r.x - 20 > width) {
            r.x = -r.len - 20;
            r.y = Math.random() * (height - 40) + 20;
          }
        }
        const steps = Math.floor(r.len / segW);
        ctx.fillStyle = `rgba(255, 255, 255, ${r.alpha})`;
        for (let s = 0; s < steps; s++) {
          const sx = Math.round((r.x + s * segW) / 2) * 2;
          const wave = Math.round(Math.sin(elapsed * 2 + r.phase + s * 0.45) * 4 / 2) * 2;
          const sy = Math.round((r.y + wave) / 2) * 2;
          // Taper ends slightly
          const edge = s === 0 || s === steps - 1 ? r.thickness - 1 : r.thickness;
          ctx.fillRect(sx, sy, segW - 2, Math.max(2, edge));
        }
      }

      // Soft bottom pixel sandy floor strip & swaying pixel seagrass
      const floorH = 20;
      ctx.fillStyle = 'rgba(25, 110, 239, 0.14)';
      ctx.fillRect(0, height - floorH, width, floorH);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(0, height - floorH, width, 3);

      for (const sw of seaweeds) {
        const px = 6;
        for (let i = 0; i < sw.height; i++) {
          const sway = Math.round(Math.sin(elapsed * 1.4 + sw.phase + i * 0.55) * (i * 0.55));
          ctx.fillStyle = sw.shade;
          ctx.globalAlpha = 0.2;
          ctx.fillRect(Math.round(sw.x + sway * 4), height - floorH - (i + 1) * px, px, px);
        }
      }
      ctx.globalAlpha = 1;

      // Update & draw pixel fish (smaller/back ones first)
      const sortedFish = [...fishes].sort((a, b) => a.pixelSize - b.pixelSize);
      for (const f of sortedFish) {
        if (!pausedRef.current && !reducedMotion) {
          // Playful gentle dart when pointer approaches
          const dx = f.x - mouse.x;
          const dy = f.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 110) {
            f.boost = Math.min(95, f.boost + 240 * dt);
          } else {
            f.boost = Math.max(0, f.boost - 90 * dt);
          }

          const currentSpeed = f.baseSpeed + f.boost;
          f.x += currentSpeed * f.dir * dt;
          f.y = f.baseY + Math.sin(elapsed * f.freq + f.phase) * f.amp;

          // Faster tail wag when swimming faster
          const frameInterval = f.boost > 20 ? 0.11 : 0.26;
          f.animTimer += dt;
          if (f.animTimer >= frameInterval) {
            f.animTimer = 0;
            f.animFrame = f.animFrame === 0 ? 1 : 0;
          }

          // Wrap around screen smoothly
          if (f.dir === 1 && f.x > width + 140) {
            f.x = -120;
            f.baseY = (0.08 + Math.random() * 0.8) * height;
          } else if (f.dir === -1 && f.x < -140) {
            f.x = width + 120;
            f.baseY = (0.08 + Math.random() * 0.8) * height;
          }

          // Occasional cute bubble puff from mouth
          f.bubbleCooldown -= dt;
          if (f.bubbleCooldown <= 0 && bubbles.length < 70) {
            f.bubbleCooldown = 3.2 + Math.random() * 5.5;
            const mouthOffset = (f.isMini ? 5 : 8) * f.pixelSize * f.dir;
            bubbles.push({
              x: f.x + mouthOffset,
              y: f.y,
              size: f.isMini ? 4 : 6,
              vy: 22 + Math.random() * 18,
              vx: f.dir * 8,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.72,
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

      // Draw crisp pixel bubbles
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (!pausedRef.current && !reducedMotion) {
          b.y -= b.vy * dt;
          b.x += (b.vx + Math.sin(elapsed * 2.5 + b.phase) * 10) * dt;
          if (b.y < -16) {
            if (bubbles.length > 32) {
              bubbles.splice(i, 1);
              continue;
            }
            b.y = height + 10;
            b.x = Math.random() * width;
          }
        }
        const bx = Math.round(b.x / 2) * 2;
        const by = Math.round(b.y / 2) * 2;
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, by, b.size, 2);
        ctx.fillRect(bx, by + b.size - 2, b.size, 2);
        ctx.fillRect(bx, by, 2, b.size);
        ctx.fillRect(bx + b.size - 2, by, 2, b.size);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(bx + 2, by + 2, b.size - 4, b.size - 4);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!pausedRef.current && !reducedMotion) {
        elapsed += dt;
      }
      renderFrame(dt);
      rafId = requestAnimationFrame(tick);
    };

    const handleResize = () => initScene();
    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const handleClick = (e: MouseEvent) => {
      if (pausedRef.current || reducedMotion) return;
      // Only spawn bubble bursts when clicking near water (still feels playful anywhere unobtrusively)
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, textarea, select, a, [role="dialog"]')) return;
      for (let i = 0; i < 6; i++) {
        bubbles.push({
          x: e.clientX + (Math.random() * 24 - 12),
          y: e.clientY + (Math.random() * 14 - 7),
          size: [4, 6, 8][i % 3],
          vy: 30 + Math.random() * 35,
          vx: Math.random() * 24 - 12,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.85,
        });
      }
    };

    initScene();
    renderFrame(0.016);
    rafId = requestAnimationFrame(tick);

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('click', handleClick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 -z-10 h-full w-full pointer-events-none pixelated"
    />
  );
};
