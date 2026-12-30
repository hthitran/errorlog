import React from 'react';

interface PixelFishMascotProps {
  size?: number;
  mood?: 'idle' | 'cheer';
  className?: string;
}

const PALETTE: Record<string, string> = {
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

const SPRITE = [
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

export const PixelFishMascot: React.FC<PixelFishMascotProps> = ({
  size = 44,
  mood = 'idle',
  className = '',
}) => {
  const height = Math.round((size * 11) / 16);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 16 11"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 ${mood === 'cheer' ? 'animate-fish-cheer' : 'animate-float-bob'} ${className}`}
    >
      {SPRITE.map((row, y) =>
        row.split('').map((ch, x) => {
          const fill = PALETTE[ch];
          if (!fill) return null;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
        })
      )}
    </svg>
  );
};
