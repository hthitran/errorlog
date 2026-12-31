import React, { useEffect, useRef } from 'react';

interface PixelFishCanvasProps {
  paused?: boolean;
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

interface KelpCluster {
  x: number;
  blades: {
    offsetX: number;
    segments: number;
    phase: number;
    speed: number;
    color: string;
    leafColor: string;
    leafEvery: number;
  }[];
  px: number;
}

interface MossTuft {
  x: number;
  widthBlocks: number;
  heightBlocks: number;
  phase: number;
  speed: number;
  color: string;
  tipColor: string;
}

interface CoralEntity {
  x: number;
  kind: 'branch' | 'fan' | 'tube';
  px: number;
  scale: number;
  phase: number;
  speed: number;
  color: string;
  tipColor: string;
}

interface SandRock {
  x: number;
  w: number;
  h: number;
  color: string;
  highlight: string;
}

const BRANCH_CORAL_SPRITE = [
  '.T...T...T.',
  '.C..TCT..C.',
  '.CC..C..CC.',
  '..C..C..C..',
  '.TCC.CC.CT.',
  '..CCCCCCCC.',
  '...CC..CC..',
  '....CCCC...',
  '....CCCC...',
  '...CCCCCC..',
];

const FAN_CORAL_SPRITE = [
  '..TT.T.TT..',
  '.TCTCTCTCT.',
  'TC.CC.CC.CT',
  'TCC.CCC.CCT',
  '.CC.CCC.CC.',
  '..CCCCCCC..',
  '...CCCCC...',
  '....CCC....',
  '....CCC....',
];

const TUBE_CORAL_SPRITE = [
  'TTT..TT.TTT',
  'CCC..CC.CCC',
  'C.C..CC.C.C',
  'CCC..CC.CCC',
  'CCC.CCC.CCC',
  'CCCCCCCCCCC',
  '.CCCCCCCCC.',
];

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

    const bubbles: Bubble[] = [];
    const ribbons: CurrentRibbon[] = [];
    const kelps: KelpCluster[] = [];
    const mosses: MossTuft[] = [];
    const corals: CoralEntity[] = [];
    const rocks: SandRock[] = [];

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

      if (ribbons.length === 0) {
        const rCount = width < 768 ? 7 : 12;
        for (let i = 0; i < rCount; i++) {
          ribbons.push({
            x: Math.random() * width,
            y: (i / rCount) * height + Math.random() * 36,
            len: 80 + Math.random() * 170,
            speed: 14 + Math.random() * 20,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.16 + Math.random() * 0.18,
            thickness: Math.random() > 0.6 ? 4 : 3,
          });
        }
      }

      if (bubbles.length === 0) {
        const bCount = width < 768 ? 10 : 16;
        for (let i = 0; i < bCount; i++) {
          // Keep sparse calm bubbles mostly rising near left/right margins and bottom
          const nearSide = i % 3 !== 0;
          const x = nearSide
            ? i % 2 === 0
              ? Math.random() * (width * 0.16)
              : width - Math.random() * (width * 0.16)
            : Math.random() * width;
          bubbles.push({
            x,
            y: Math.random() * height,
            size: [4, 6][i % 2],
            vy: 10 + Math.random() * 14,
            vx: 2 + Math.random() * 4,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.28 + Math.random() * 0.26,
          });
        }
      }

      // Rocks along seabed floor
      rocks.length = 0;
      const rockStep = width < 768 ? 120 : 160;
      for (let x = 0; x < width + 60; x += rockStep) {
        rocks.push({
          x: x + Math.random() * 40 - 20,
          w: 44 + Math.floor(Math.random() * 48),
          h: 12 + Math.floor(Math.random() * 14),
          color: Math.random() > 0.5 ? '#8bb8eb' : '#9cc6f2',
          highlight: '#cfe5ff',
        });
      }

      // Tall swaying pixel kelp / underwater plants (taller along left & right edges so visible around cards)
      kelps.length = 0;
      const kelpColors = [
        { stem: '#1e8a62', leaf: '#2EAD7B' },
        { stem: '#167452', leaf: '#39ba88' },
        { stem: '#2EAD7B', leaf: '#6ad4ab' },
      ];
      const kelpSpacing = width < 768 ? 86 : 112;
      for (let x = 18; x < width - 10; x += kelpSpacing) {
        const edgeRatio = Math.max(0, 1 - Math.min(x, width - x) / (width * 0.22));
        const bladeCount = edgeRatio > 0.3 ? 3 : 2;
        const blades = [];
        for (let b = 0; b < bladeCount; b++) {
          const palette = kelpColors[(Math.floor(x) + b) % kelpColors.length];
          const baseSegs = 8 + Math.floor(Math.random() * 7);
          const edgeBoost = Math.round(edgeRatio * (width < 768 ? 14 : 28));
          blades.push({
            offsetX: (b - (bladeCount - 1) / 2) * 14 + (Math.random() * 6 - 3),
            segments: baseSegs + edgeBoost,
            phase: Math.random() * Math.PI * 2,
            speed: 0.9 + Math.random() * 0.45,
            color: palette.stem,
            leafColor: palette.leaf,
            leafEvery: 2 + (b % 2),
          });
        }
        kelps.push({
          x: x + (Math.random() * 24 - 12),
          blades,
          px: 6,
        });
      }

      // Low swaying pixel moss / algae tufts carpeting the seabed
      mosses.length = 0;
      const mossSpacing = 44;
      for (let x = 8; x < width; x += mossSpacing) {
        mosses.push({
          x: x + Math.random() * 14 - 7,
          widthBlocks: 3 + Math.floor(Math.random() * 4),
          heightBlocks: 2 + Math.floor(Math.random() * 3),
          phase: Math.random() * Math.PI * 2,
          speed: 1.0 + Math.random() * 0.5,
          color: Math.random() > 0.5 ? '#26946b' : '#2EAD7B',
          tipColor: '#6dd4ad',
        });
      }

      // Swaying pixel corals (solid brand palette: pink, orange, lavender, yellow)
      corals.length = 0;
      const coralPalettes = [
        { color: '#e888bd', tip: '#F4A7D2' },
        { color: '#eb6c14', tip: '#ff9d52' },
        { color: '#9c82f0', tip: '#BCA4FF' },
        { color: '#e0c03f', tip: '#FEF08A' },
      ];
      const kinds: CoralEntity['kind'][] = ['branch', 'fan', 'tube'];
      const coralSpacing = width < 768 ? 110 : 148;
      let idx = 0;
      for (let x = 42; x < width - 20; x += coralSpacing) {
        const pal = coralPalettes[idx % coralPalettes.length];
        const edgeRatio = Math.max(0, 1 - Math.min(x, width - x) / (width * 0.2));
        corals.push({
          x: x + (Math.random() * 28 - 14),
          kind: kinds[idx % kinds.length],
          px: edgeRatio > 0.35 ? 6 : 5,
          scale: edgeRatio > 0.35 ? 1.15 : 1,
          phase: Math.random() * Math.PI * 2,
          speed: 0.75 + Math.random() * 0.4,
          color: pal.color,
          tipColor: pal.tip,
        });
        idx++;
      }
    };

    const drawCoral = (c: CoralEntity, floorY: number) => {
      const sprite =
        c.kind === 'branch'
          ? BRANCH_CORAL_SPRITE
          : c.kind === 'fan'
          ? FAN_CORAL_SPRITE
          : TUBE_CORAL_SPRITE;
      const rows = sprite.length;
      const cols = sprite[0].length;
      const px = Math.round(c.px * c.scale);
      const baseOx = Math.round(c.x - (cols * px) / 2);

      for (let r = 0; r < rows; r++) {
        const fromBottom = rows - 1 - r;
        const swayFactor = fromBottom / rows;
        const sway = Math.round(Math.sin(elapsed * c.speed + c.phase + fromBottom * 0.22) * swayFactor * 3) * 2;
        const row = sprite[r];
        const y = floorY - (fromBottom + 1) * px;
        for (let col = 0; col < cols; col++) {
          const ch = row[col];
          if (ch === '.') continue;
          ctx.fillStyle = ch === 'T' ? c.tipColor : c.color;
          ctx.fillRect(baseOx + col * px + sway, y, px, px);
        }
      }
    };

    const renderFrame = (dt: number) => {
      // Crisp flat pixel-ocean depth bands (zero gradients)
      const bandColors = ['#eef7ff', '#deeeff', '#cce4ff', '#b9d9ff'];
      const bandH = Math.ceil(height / bandColors.length);
      for (let b = 0; b < bandColors.length; b++) {
        ctx.fillStyle = bandColors[b];
        ctx.fillRect(0, b * bandH, width, bandH);
      }

      // Subtle flat diagonal sunbeams swaying very gently from top-left
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(elapsed * 0.28 + i * 1.4) * 22;
        const bx = width * (0.1 + i * 0.26) + sway;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 105, 0);
        ctx.lineTo(bx + 250, height * 0.78);
        ctx.lineTo(bx + 90, height * 0.78);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Slow calm pixel-water current ribbons
      const segW = 10;
      for (const r of ribbons) {
        if (!pausedRef.current && !reducedMotion) {
          r.x += r.speed * dt;
          if (r.x - 20 > width) {
            r.x = -r.len - 20;
            r.y = Math.random() * (height - 80) + 20;
          }
        }
        const steps = Math.floor(r.len / segW);
        ctx.fillStyle = `rgba(255, 255, 255, ${r.alpha})`;
        for (let s = 0; s < steps; s++) {
          const sx = Math.round((r.x + s * segW) / 2) * 2;
          const wave = Math.round((Math.sin(elapsed * 1.4 + r.phase + s * 0.45) * 4) / 2) * 2;
          const sy = Math.round((r.y + wave) / 2) * 2;
          const edge = s === 0 || s === steps - 1 ? r.thickness - 1 : r.thickness;
          ctx.fillRect(sx, sy, segW - 2, Math.max(2, edge));
        }
      }

      // Soft bottom seabed sand & rocks
      const floorH = 26;
      const floorY = height - floorH;

      // Draw swaying underwater kelp / seaweed plants behind rocks & coral
      for (const cluster of kelps) {
        const px = cluster.px;
        for (const blade of cluster.blades) {
          const bx = cluster.x + blade.offsetX;
          for (let i = 0; i < blade.segments; i++) {
            const amp = Math.min(20, i * 0.95);
            const sway = Math.round((Math.sin(elapsed * blade.speed + blade.phase + i * 0.36) * amp) / 2) * 2;
            const pxX = Math.round(bx + sway);
            const pxY = floorY + 4 - (i + 1) * px;
            if (pxY < -px) break;

            // Main stem block
            ctx.fillStyle = blade.color;
            ctx.globalAlpha = 0.72;
            ctx.fillRect(pxX, pxY, px, px);

            // Alternating swaying leaves along the kelp stalk
            if (i > 1 && i % blade.leafEvery === 0) {
              const side = Math.floor(i / blade.leafEvery) % 2 === 0 ? -1 : 1;
              ctx.fillStyle = blade.leafColor;
              ctx.globalAlpha = 0.65;
              ctx.fillRect(pxX + side * px, pxY, px, px);
              if (i < blade.segments - 2) {
                ctx.fillRect(pxX + side * px * 2, pxY - Math.round(px * 0.5), px, px);
              }
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      // Swaying pixel corals
      ctx.globalAlpha = 0.85;
      for (const c of corals) {
        drawCoral(c, floorY + 4);
      }
      ctx.globalAlpha = 1;

      // Seabed rock mounds
      for (const rock of rocks) {
        const rx = Math.round(rock.x);
        const ry = floorY - rock.h + 8;
        ctx.fillStyle = rock.color;
        ctx.fillRect(rx, ry + 4, rock.w, rock.h);
        ctx.fillRect(rx + 6, ry, rock.w - 12, 4);
        ctx.fillStyle = rock.highlight;
        ctx.fillRect(rx + 8, ry + 2, Math.max(8, rock.w - 22), 3);
      }

      // Flat seabed floor strip
      ctx.fillStyle = '#99c4f2';
      ctx.fillRect(0, floorY, width, floorH);
      ctx.fillStyle = '#d4e8ff';
      ctx.fillRect(0, floorY, width, 4);
      ctx.fillStyle = '#7eaee6';
      ctx.fillRect(0, height - 8, width, 8);

      // Soft swaying pixel moss / algae tufts hugging the seabed
      for (const m of mosses) {
        const px = 6;
        for (let col = 0; col < m.widthBlocks; col++) {
          const h = col === 0 || col === m.widthBlocks - 1 ? Math.max(1, m.heightBlocks - 1) : m.heightBlocks;
          for (let row = 0; row < h; row++) {
            const sway =
              row === 0
                ? 0
                : Math.round(Math.sin(elapsed * m.speed + m.phase + col * 0.5 + row * 0.4) * 2) * 2;
            ctx.fillStyle = row === h - 1 ? m.tipColor : m.color;
            ctx.globalAlpha = 0.82;
            ctx.fillRect(Math.round(m.x + col * px + sway), floorY + 4 - (row + 1) * px, px, px);
          }
        }
      }
      ctx.globalAlpha = 1;

      // Calm sparse rising bubbles (no fish!)
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (!pausedRef.current && !reducedMotion) {
          b.y -= b.vy * dt;
          b.x += (b.vx + Math.sin(elapsed * 1.6 + b.phase) * 6) * dt;
          if (b.y < -16) {
            b.y = floorY - 4;
            const side = i % 3 !== 0;
            b.x = side
              ? i % 2 === 0
                ? Math.random() * (width * 0.16)
                : width - Math.random() * (width * 0.16)
              : Math.random() * width;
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
        ctx.fillRect(bx + 2, by + 2, Math.max(0, b.size - 4), Math.max(0, b.size - 4));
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

    initScene();
    renderFrame(0.016);
    rafId = requestAnimationFrame(tick);

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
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
