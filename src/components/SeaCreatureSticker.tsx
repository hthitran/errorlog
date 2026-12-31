import React from 'react';

export type SeaCreatureKind =
  | 'clownfish'
  | 'yellowTang'
  | 'turtle'
  | 'jellyPink'
  | 'jellyLav'
  | 'seahorse'
  | 'starfishOrange'
  | 'starfishPink'
  | 'coralPink'
  | 'coralOrange'
  | 'coralLav'
  | 'coralYellow'
  | 'shell';

interface SpriteDef {
  rows: string[];
  palette: Record<string, string>;
}

const SPRITES: Record<SeaCreatureKind, SpriteDef> = {
  clownfish: {
    rows: [
      '.....KKKKK......',
      '.KK.KBBUBBKK....',
      'KOFKBBUUBBBBK...',
      'KOBKBBUBBBUWBK..',
      'KOFKBBUBBBUEPBK.',
      '.KK.KBBUUBBBBK..',
      '.....KDUUDKKK...',
      '......KKKK......',
    ],
    palette: {
      K: '#5c2400',
      B: '#ff7b1c',
      D: '#e05800',
      U: '#ffffff',
      O: '#ff9a3c',
      F: '#ffffff',
      W: '#ffffff',
      E: '#081838',
      P: '#ff9eb5',
    },
  },
  yellowTang: {
    rows: [
      '......KKK.......',
      '....KKFFFK......',
      '..KKLLBBBBKK....',
      '.KOOBBBBBBWBBK..',
      '.KFOOBBBBBWEBBK.',
      '.KOOBBDDDDPBBK..',
      '..KKLBBFFBBKK...',
      '....KKFKKK......',
    ],
    palette: {
      K: '#713f12',
      B: '#fde047',
      L: '#fef9c3',
      D: '#eab308',
      O: '#ff7b1c',
      F: '#38bdf8',
      W: '#ffffff',
      E: '#081838',
      P: '#F4A7D2',
    },
  },
  turtle: {
    rows: [
      '.......KKKKK.......',
      '.....KKGGLGGKK.....',
      '....KGSGCGSGGCKK...',
      '...KGGGGGGGGGHWEK..',
      '..KKGGLGGSGGGHHHPK.',
      '.KHHKGGGGGGGGHKKKK.',
      '..KK.KGGGGGHKHHK...',
      '......KHHKK.KHHK...',
      '.......KK....KK....',
    ],
    palette: {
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
  },
  jellyPink: {
    rows: [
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
    ],
    palette: {
      K: '#9d174d',
      M: '#F4A7D2',
      L: '#fce7f3',
      D: '#e879b4',
      T: '#f9a8d4',
      E: '#500724',
      W: '#ffffff',
    },
  },
  jellyLav: {
    rows: [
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
    ],
    palette: {
      K: '#4c1d95',
      M: '#BCA4FF',
      L: '#ede9fe',
      D: '#9070f0',
      T: '#d8cbff',
      E: '#2e1065',
      W: '#ffffff',
    },
  },
  seahorse: {
    rows: [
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
    ],
    palette: {
      K: '#4c1d95',
      B: '#BCA4FF',
      L: '#ede9fe',
      D: '#8b5cf6',
      U: '#FEF08A',
      E: '#1e1b4b',
      W: '#ffffff',
    },
  },
  starfishOrange: {
    rows: [
      '...K...',
      '..KBK..',
      'KKBLBKK',
      'KBBWBBK',
      '.KBBBK.',
      '.KB.BK.',
      'KK...KK',
    ],
    palette: {
      K: '#9a3412',
      B: '#ff7b1c',
      L: '#ffab4c',
      W: '#ffffff',
    },
  },
  starfishPink: {
    rows: [
      '...K...',
      '..KBK..',
      'KKBLBKK',
      'KBBWBBK',
      '.KBBBK.',
      '.KB.BK.',
      'KK...KK',
    ],
    palette: {
      K: '#9d174d',
      B: '#F4A7D2',
      L: '#fce7f3',
      W: '#ffffff',
    },
  },
  coralPink: {
    rows: [
      '.T...T...T.',
      '.C..TCT..C.',
      '.CC..C..CC.',
      '..C..C..C..',
      '.TCC.CC.CT.',
      '..CCCCCCCC.',
      '...CC..CC..',
      '....CCCC...',
    ],
    palette: {
      C: '#e879b4',
      T: '#F4A7D2',
    },
  },
  coralOrange: {
    rows: [
      '.T...T...T.',
      '.C..TCT..C.',
      '.CC..C..CC.',
      '..C..C..C..',
      '.TCC.CC.CT.',
      '..CCCCCCCC.',
      '...CC..CC..',
      '....CCCC...',
    ],
    palette: {
      C: '#eb6c14',
      T: '#ffab4c',
    },
  },
  coralLav: {
    rows: [
      '..TT.T.TT..',
      '.TCTCTCTCT.',
      'TC.CC.CC.CT',
      'TCC.CCC.CCT',
      '.CC.CCC.CC.',
      '..CCCCCCC..',
      '...CCCCC...',
    ],
    palette: {
      C: '#9070f0',
      T: '#BCA4FF',
    },
  },
  coralYellow: {
    rows: [
      '..TT.T.TT..',
      '.TCTCTCTCT.',
      'TC.CC.CC.CT',
      'TCC.CCC.CCT',
      '.CC.CCC.CC.',
      '..CCCCCCC..',
      '...CCCCC...',
    ],
    palette: {
      C: '#eab308',
      T: '#FEF08A',
    },
  },
  shell: {
    rows: [
      '..KKKKK..',
      '.KLLLLLK.',
      'KLMMLMMLK',
      'KLMWLMMLK',
      'KDDDDDDDK',
      '.KDDDDDK.',
      '..KKKKK..',
    ],
    palette: {
      K: '#9d174d',
      L: '#fce7f3',
      M: '#F4A7D2',
      D: '#e879b4',
      W: '#ffffff',
    },
  },
};

interface SeaCreatureStickerProps {
  kind: SeaCreatureKind;
  size?: number;
  flip?: boolean;
  float?: boolean;
  className?: string;
}

export const SeaCreatureSticker: React.FC<SeaCreatureStickerProps> = ({
  kind,
  size = 32,
  flip = false,
  float = false,
  className = '',
}) => {
  const def = SPRITES[kind];
  const rows = def.rows.length;
  const cols = def.rows[0].length;
  const aspect = cols / rows;
  const width = Math.round(size * aspect);
  const height = Math.round(size);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${cols} ${rows}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pointer-events-none select-none shrink-0 pixelated ${float ? 'animate-float-bob' : ''} ${className}`}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      {def.rows.map((row, r) =>
        row.split('').map((ch, c) => {
          const fill = def.palette[ch];
          if (!fill) return null;
          return <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={fill} />;
        })
      )}
    </svg>
  );
};
