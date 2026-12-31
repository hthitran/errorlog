import React, { useEffect, useRef } from 'react';

interface FocusOceanCanvasProps {
  paused?: boolean;
}

const PALETTES: Record<string, Record<string, string>> = {
  blueFish: {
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
  },
  clownFish: {
    '.': '',
    K: '#5c2400',
    B: '#ff7b1c',
    L: '#ffab4c',
    D: '#e05800',
    U: '#ffffff', // crisp clownfish white stripe
    O: '#ff9a3c',
    F: '#ffffff',
    W: '#ffffff',
    E: '#081838',
    P: '#ff9eb5',
  },
  yellowTang: {
    '.': '',
    K: '#713f12',
    B: '#fde047',
    L: '#fef9c3',
    D: '#eab308',
    U: '#ffffff',
    O: '#ff7b1c',
    F: '#38bdf8',
    W: '#ffffff',
    E: '#081838',
    P: '#f4a7d2',
  },
  jellyPink: {
    '.': '',
    K: '#9d174d',
    M: '#F4A7D2',
    L: '#fce7f3',
    D: '#e879b4',
    T: '#f9a8d4',
    E: '#500724',
    W: '#ffffff',
  },
  jellyLav: {
    '.': '',
    K: '#4c1d95',
    M: '#BCA4FF',
    L: '#ede9fe',
    D: '#9070f0',
    T: '#d8cbff',
    E: '#2e1065',
    W: '#ffffff',
  },
  turtle: {
    '.': '',
    K: '#14532d',
    G: '#2EAD7B',
    L: '#6ee7b7',
    S: '#15803d',
    C: '#86efac',
    H: '#4ade80',
    E: '#081838',
    W: '#ffffff',
    P: '#ff9eb5',
  },
  seahorse: {
    '.': '',
    K: '#4c1d95',
    B: '#BCA4FF',
    L: '#ede9fe',
    D: '#8b5cf6',
    U: '#FEF08A',
    E: '#1e1b4b',
    W: '#ffffff',
  },
  starOrange: {
    '.': '',
    K: '#9a3412',
    B: '#ff7b1c',
    L: '#ffab4c',
    W: '#ffffff',
  },
  starPink: {
    '.': '',
    K: '#9d174d',
    B: '#F4A7D2',
    L: '#fce7f3',
    W: '#ffffff',
  },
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

const CLOWN_F0 = [
  '.....KKKKK......',
  '.KK.KBBUBBKK....',
  'KOFKBBUUBBBBK...',
  'KOBKBBUBBBUWBK..',
  'KOFKBBUBBBUEPBK.',
  '.KK.KBBUUBBBBK..',
  '.....KDUUDKKK...',
  '......KKKK......',
];

const CLOWN_F1 = [
  '......KKKK......',
  '..KK.KBBUBBKK...',
  '.KOFKBUUBBBBK...',
  'KOBKBBUUBBUWBK..',
  'KOFKBBUBBBUEPBK.',
  '.KOFKBUUBBBBBK..',
  '..KK.KDUUDKKK...',
  '......KKKK......',
];

const TANG_F0 = [
  '......KKK.......',
  '....KKFFFK......',
  '..KKLLBBBBKK....',
  '.KOOBBBBBBWBBK..',
  '.KFOOBBBBBWEBBK.',
  '.KOOBBDDDDPBBK..',
  '..KKLBBFFBBKK...',
  '....KKFKKK......',
];

const TANG_F1 = [
  '......KKK.......',
  '....KKFFFK......',
  '..KKLLBBBBKK....',
  'KKOOBBBBBBWBBK..',
  'KFOOBBFFFWEBBK..',
  'KKOOBBDDDDPBBK..',
  '..KKLBBBBBBKK...',
  '....KKFKKK......',
];

const JELLY_F0 = [
  '...KKKKKK...',
  '..KLLMMMMK..',
  '.KLWMMMMMMK.',
  '.KMMMMMMMMK.',
  '.KMMEWWEMMK.',
  '.KDDDDDDDDK.',
  '..KKK..KKK..',
  '..T..T..T...',
  '...T..T..T..',
  '..T...T..T..',
];

const JELLY_F1 = [
  '...KKKKKK...',
  '..KLLMMMMK..',
  '.KLWMMMMMMK.',
  '.KMMMMMMMMK.',
  '.KMMEWWEMMK.',
  '.KDDDDDDDDK.',
  '.KK..KK..KK.',
  '.T...T...T..',
  '..T..T..T...',
  '...T.T...T..',
];

const TURTLE_F0 = [
  '.......KKKKK.......',
  '.....KKGGLGGKK.....',
  '....KGSGCGSGGCKK...',
  '...KGGGGGGGGGHWEK..',
  '..KKGGLGGSGGGHHHPK.',
  '.KHHKGGGGGGGGHKKKK.',
  '..KK.KGGGGGHKHHK...',
  '......KHHKK.KHHK...',
  '.......KK....KK....',
];

const TURTLE_F1 = [
  '.......KKKKK.......',
  '.....KKGGLGGKK.....',
  '...KKGSGCGSGGCKK...',
  '..KHHGGGGGGGGHWEK..',
  '.KHHKGGLGGSGGHHHPK.',
  '..KKKGGGGGGGGHKKKK.',
  '.....KGGGGGHK......',
  '.....KHHKKKHHK.....',
  '......KK...KK......',
];

const SEAHORSE_F0 = [
  '..KKK...',
  '.KLLBK..',
  'KBBWBBKK',
  'KBBEBBBK',
  '.KDBUKK.',
  '..KBUK..',
  '..KBDK..',
  '...KDK..',
  '..KDK...',
  '..KKK...',
];

const SEAHORSE_F1 = [
  '..KKK...',
  '.KLLBK..',
  'KBBWBBKK',
  'KBBEBBBK',
  '.KDBUKK.',
  '.KKBUK..',
  '..KBDK..',
  '..KDK...',
  '...KK...',
  '..KKK...',
];

const STARFISH_SPRITE = [
  '...K...',
  '..KBK..',
  'KKBLBKK',
  'KBBWBBK',
  '.KBBBK.',
  '.KB.BK.',
  'KK...KK',
];

const BRANCH_CORAL = [
  '.T...T...T.',
  '.C..TCT..C.',
  '.CC..C..CC.',
  '..C..C..C..',
  '.TCC.CC.CT.',
  '..CCCCCCCC.',
  '...CC..CC..',
  '....CCCC...',
];

const FAN_CORAL = [
  '..TT.T.TT..',
  '.TCTCTCTCT.',
  'TC.CC.CC.CT',
  'TCC.CCC.CCT',
  '.CC.CCC.CC.',
  '..CCCCCCC..',
  '...CCCCC...',
];

type CreatureKind =
  | 'blueFish'
  | 'clownFish'
  | 'yellowTang'
  | 'turtle'
  | 'jellyPink'
  | 'jellyLav'
  | 'seahorse';

interface Creature {
  kind: CreatureKind;
  x: number;
  y: number;
  baseY: number;
  speed: number;
  pixelSize: number;
  dir: 1 | -1;
  phase: number;
  amp: number;
  freq: number;
  animTimer: number;
  animFrame: number;
  bubbleCooldown: number;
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

interface Kelp {
  x: number;
  segs: number;
  phase: number;
  speed: number;
  stem: string;
  leaf: string;
}

interface Coral {
  x: number;
  fan: boolean;
  px: number;
  phase: number;
  color: string;
  tip: string;
}

interface Starfish {
  x: number;
  yOffset: number;
  px: number;
  palette: 'starOrange' | 'starPink';
}

export const FocusOceanCanvas: React.FC<FocusOceanCanvasProps> = ({ paused = false }) => {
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

    const creatures: Creature[] = [];
    const bubbles: Bubble[] = [];
    const kelps: Kelp[] = [];
    const corals: Coral[] = [];
    const starfishes: Starfish[] = [];

    const init = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      if (creatures.length === 0) {
        const roster: { kind: CreatureKind; px: number; dir: 1 | -1; yRatio: number; speed: number; amp: number }[] = [
          // Blue signature fish
          { kind: 'blueFish', px: 5, dir: 1, yRatio: 0.16, speed: 34, amp: 14 },
          { kind: 'blueFish', px: 4, dir: -1, yRatio: 0.72, speed: 28, amp: 12 },
          { kind: 'blueFish', px: 3, dir: 1, yRatio: 0.44, speed: 42, amp: 10 },
          // Clownfish pair
          { kind: 'clownFish', px: 5, dir: -1, yRatio: 0.25, speed: 31, amp: 12 },
          { kind: 'clownFish', px: 4, dir: 1, yRatio: 0.64, speed: 36, amp: 11 },
          // Sunny yellow tang
          { kind: 'yellowTang', px: 5, dir: 1, yRatio: 0.34, speed: 38, amp: 15 },
          { kind: 'yellowTang', px: 4, dir: -1, yRatio: 0.80, speed: 29, amp: 10 },
          // Peaceful sea turtles
          { kind: 'turtle', px: 5, dir: 1, yRatio: 0.12, speed: 20, amp: 9 },
          { kind: 'turtle', px: 4, dir: -1, yRatio: 0.56, speed: 18, amp: 8 },
          // Floating pastel jellyfish
          { kind: 'jellyPink', px: 5, dir: 1, yRatio: 0.22, speed: 10, amp: 24 },
          { kind: 'jellyLav', px: 4, dir: -1, yRatio: 0.48, speed: 9, amp: 22 },
          { kind: 'jellyPink', px: 4, dir: 1, yRatio: 0.74, speed: 11, amp: 18 },
          // Cute drifting seahorses near edges
          { kind: 'seahorse', px: 4, dir: 1, yRatio: 0.68, speed: 8, amp: 14 },
          { kind: 'seahorse', px: 4, dir: -1, yRatio: 0.38, speed: 7, amp: 12 },
        ];

        roster.forEach((item, idx) => {
          creatures.push({
            kind: item.kind,
            x: ((idx * 0.19 + Math.random() * 0.12) % 1) * width,
            y: item.yRatio * height,
            baseY: item.yRatio * height,
            speed: item.speed,
            pixelSize: item.px,
            dir: item.dir,
            phase: Math.random() * Math.PI * 2,
            amp: item.amp,
            freq: item.kind.startsWith('jelly') ? 0.65 : 0.9 + Math.random() * 0.4,
            animTimer: Math.random() * 0.3,
            animFrame: idx % 2,
            bubbleCooldown: 2 + Math.random() * 5,
          });
        });
      }

      if (bubbles.length === 0) {
        for (let i = 0; i < 28; i++) {
          bubbles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            size: [4, 6, 8][i % 3],
            vy: 18 + Math.random() * 24,
            vx: 3 + Math.random() * 6,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.45 + Math.random() * 0.35,
          });
        }
      }

      kelps.length = 0;
      const kelpStep = width < 768 ? 78 : 104;
      const shades = [
        { stem: '#1d8c61', leaf: '#2EAD7B' },
        { stem: '#10b981', leaf: '#6ee7b7' },
        { stem: '#0f766e', leaf: '#2dd4bf' },
      ];
      for (let x = 22; x < width - 10; x += kelpStep) {
        const edge = Math.max(0, 1 - Math.min(x, width - x) / (width * 0.25));
        const pal = shades[Math.floor(x) % shades.length];
        kelps.push({
          x: x + (Math.random() * 22 - 11),
          segs: 10 + Math.floor(Math.random() * 10) + Math.round(edge * 16),
          phase: Math.random() * Math.PI * 2,
          speed: 1.0 + Math.random() * 0.4,
          stem: pal.stem,
          leaf: pal.leaf,
        });
      }

      corals.length = 0;
      const coralPals = [
        { color: '#ec4899', tip: '#F4A7D2' },
        { color: '#ff7b1c', tip: '#fed7aa' },
        { color: '#8b5cf6', tip: '#BCA4FF' },
        { color: '#eab308', tip: '#FEF08A' },
      ];
      const coralStep = width < 768 ? 115 : 155;
      let ci = 0;
      for (let x = 48; x < width - 20; x += coralStep) {
        const pal = coralPals[ci % coralPals.length];
        corals.push({
          x: x + (Math.random() * 26 - 13),
          fan: ci % 2 === 1,
          px: ci % 3 === 0 ? 6 : 5,
          phase: Math.random() * Math.PI * 2,
          color: pal.color,
          tip: pal.tip,
        });
        ci++;
      }

      starfishes.length = 0;
      const count = width < 768 ? 3 : 6;
      for (let i = 0; i < count; i++) {
        starfishes.push({
          x: (0.08 + (i / count) * 0.84) * width + (Math.random() * 26 - 13),
          yOffset: 6 + (i % 2) * 8,
          px: i % 2 === 0 ? 4 : 3,
          palette: i % 2 === 0 ? 'starOrange' : 'starPink',
        });
      }
    };

    const drawSprite = (
      sprite: string[],
      pal: Record<string, string>,
      x: number,
      y: number,
      px: number,
      dir: 1 | -1
    ) => {
      const rows = sprite.length;
      const cols = sprite[0].length;
      const ox = Math.round(x - (cols * px) / 2);
      const oy = Math.round(y - (rows * px) / 2);
      for (let r = 0; r < rows; r++) {
        const row = sprite[r];
        for (let c = 0; c < cols; c++) {
          const ch = row[c];
          if (ch === '.') continue;
          const color = pal[ch];
          if (!color) continue;
          ctx.fillStyle = color;
          const drawCol = dir === 1 ? c : cols - 1 - c;
          ctx.fillRect(ox + drawCol * px, oy + r * px, px, px);
        }
      }
    };

    const render = (dt: number) => {
      // Bright cheerful sunlit flat ocean depth bands (ZERO gradients!)
      const bands = ['#dff5ff', '#c4edff', '#9ee0ff', '#7fd4ff'];
      const bh = Math.ceil(height / bands.length);
      for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, i * bh, width, bh);
      }

      // Bright soft diagonal sunbeams swaying from top
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let i = 0; i < 5; i++) {
        const sway = Math.sin(elapsed * 0.4 + i * 1.2) * 26;
        const bx = width * (0.06 + i * 0.22) + sway;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 90, 0);
        ctx.lineTo(bx + 230, height * 0.86);
        ctx.lineTo(bx + 70, height * 0.86);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const sandH = 42;
      const floorY = height - sandH;

      // Swaying bright green kelp behind corals
      for (const k of kelps) {
        const px = 6;
        for (let i = 0; i < k.segs; i++) {
          const amp = Math.min(20, i * 0.9);
          const sway = Math.round((Math.sin(elapsed * k.speed + k.phase + i * 0.36) * amp) / 2) * 2;
          const x = Math.round(k.x + sway);
          const y = floorY + 4 - (i + 1) * px;
          ctx.fillStyle = k.stem;
          ctx.fillRect(x, y, px, px);
          if (i > 1 && i % 2 === 0) {
            const side = Math.floor(i / 2) % 2 === 0 ? -1 : 1;
            ctx.fillStyle = k.leaf;
            ctx.fillRect(x + side * px, y, px, px);
          }
        }
      }

      // Colorful swaying corals
      for (const c of corals) {
        const sp = c.fan ? FAN_CORAL : BRANCH_CORAL;
        const rows = sp.length;
        const cols = sp[0].length;
        const ox = Math.round(c.x - (cols * c.px) / 2);
        for (let r = 0; r < rows; r++) {
          const fromBottom = rows - 1 - r;
          const sway = Math.round(Math.sin(elapsed * 0.9 + c.phase + fromBottom * 0.25) * (fromBottom / rows) * 2) * 2;
          const y = floorY + 4 - (fromBottom + 1) * c.px;
          for (let col = 0; col < cols; col++) {
            const ch = sp[r][col];
            if (ch === '.') continue;
            ctx.fillStyle = ch === 'T' ? c.tip : c.color;
            ctx.fillRect(ox + col * c.px + sway, y, c.px, c.px);
          }
        }
      }

      // Warm sunlit golden sandy seabed (solid pixel bands)
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, floorY, width, 10);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, floorY + 10, width, 18);
      ctx.fillStyle = '#fcd34d';
      ctx.fillRect(0, floorY + 28, width, 14);

      // Cute sand speckles
      ctx.fillStyle = '#f59e0b';
      for (let x = 24; x < width; x += 68) {
        ctx.fillRect(x, floorY + 16, 4, 4);
        ctx.fillRect(x + 30, floorY + 26, 4, 4);
      }

      // Starfish resting on the sand
      for (const sf of starfishes) {
        drawSprite(STARFISH_SPRITE, PALETTES[sf.palette], sf.x, floorY + sf.yOffset + 8, sf.px, 1);
      }

      // Update & draw all cute swimming sea creatures!
      for (const cr of creatures) {
        if (!pausedRef.current && !reducedMotion) {
          cr.x += cr.speed * cr.dir * dt;
          if (cr.kind.startsWith('jelly')) {
            cr.y = cr.baseY + Math.sin(elapsed * cr.freq + cr.phase) * cr.amp;
          } else {
            cr.y = cr.baseY + Math.sin(elapsed * cr.freq + cr.phase) * cr.amp;
          }

          cr.animTimer += dt;
          const interval = cr.kind === 'turtle' ? 0.42 : cr.kind.startsWith('jelly') ? 0.36 : 0.24;
          if (cr.animTimer >= interval) {
            cr.animTimer = 0;
            cr.animFrame = cr.animFrame === 0 ? 1 : 0;
          }

          if (cr.dir === 1 && cr.x > width + 110) {
            cr.x = -100;
            cr.baseY = Math.max(50, Math.min(floorY - 60, (0.1 + Math.random() * 0.72) * height));
          } else if (cr.dir === -1 && cr.x < -110) {
            cr.x = width + 100;
            cr.baseY = Math.max(50, Math.min(floorY - 60, (0.1 + Math.random() * 0.72) * height));
          }

          cr.bubbleCooldown -= dt;
          if (cr.bubbleCooldown <= 0 && bubbles.length < 48) {
            cr.bubbleCooldown = 2.6 + Math.random() * 4.5;
            bubbles.push({
              x: cr.x + cr.dir * 20,
              y: cr.y - 6,
              size: 4,
              vy: 24 + Math.random() * 18,
              vx: cr.dir * 6,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.75,
            });
          }
        }

        let sprite = FISH_BIG_F0;
        if (cr.kind === 'blueFish') sprite = cr.animFrame === 0 ? FISH_BIG_F0 : FISH_BIG_F1;
        else if (cr.kind === 'clownFish') sprite = cr.animFrame === 0 ? CLOWN_F0 : CLOWN_F1;
        else if (cr.kind === 'yellowTang') sprite = cr.animFrame === 0 ? TANG_F0 : TANG_F1;
        else if (cr.kind === 'turtle') sprite = cr.animFrame === 0 ? TURTLE_F0 : TURTLE_F1;
        else if (cr.kind === 'jellyPink' || cr.kind === 'jellyLav') sprite = cr.animFrame === 0 ? JELLY_F0 : JELLY_F1;
        else if (cr.kind === 'seahorse') sprite = cr.animFrame === 0 ? SEAHORSE_F0 : SEAHORSE_F1;

        drawSprite(sprite, PALETTES[cr.kind], cr.x, cr.y, cr.pixelSize, cr.dir);
      }

      // Crisp pixel bubbles rising cheerfully
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (!pausedRef.current && !reducedMotion) {
          b.y -= b.vy * dt;
          b.x += (b.vx + Math.sin(elapsed * 2 + b.phase) * 8) * dt;
          if (b.y < -12) {
            if (bubbles.length > 28) {
              bubbles.splice(i, 1);
              continue;
            }
            b.y = floorY - 2;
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

    init();
    render(0.016);
    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', init);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', init);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full pointer-events-none pixelated"
    />
  );
};
