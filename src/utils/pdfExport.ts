import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type { AppState, ListeningError, ReadingError, VocabItem } from '../types/toeic';
import { SEVERITY_META, STATUS_META } from '../data/constants';
import { formatShortDate, getTodayStr, getVocabMastery } from './srs';

const A4_WIDTH = 794; // 210mm at ~96dpi
const A4_HEIGHT = 1123; // 297mm at ~96dpi
const FONT_FAMILY = "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

interface SpriteData {
  rows: string[];
  palette: Record<string, string>;
}

const PDF_SPRITES: Record<string, SpriteData> = {
  mascot: {
    rows: [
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
    ],
    palette: {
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
  },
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

const spriteCache = new Map<string, string>();

function getSpriteDataUrl(kind: keyof typeof PDF_SPRITES, flip = false): string {
  const key = `${kind}-${flip ? 'f' : 'n'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const def = PDF_SPRITES[kind];
  const rows = def.rows.length;
  const cols = def.rows[0].length;
  const pixelScale = 8;
  const canvas = document.createElement('canvas');
  canvas.width = cols * pixelScale;
  canvas.height = rows * pixelScale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let r = 0; r < rows; r++) {
      const row = def.rows[r];
      for (let c = 0; c < cols; c++) {
        const fill = def.palette[row[c]];
        if (!fill) continue;
        ctx.fillStyle = fill;
        const drawX = flip ? (cols - 1 - c) * pixelScale : c * pixelScale;
        ctx.fillRect(drawX, r * pixelScale, pixelScale, pixelScale);
      }
    }
  }
  const url = canvas.toDataURL('image/png');
  spriteCache.set(key, url);
  return url;
}

function spriteImg(
  kind: keyof typeof PDF_SPRITES,
  heightPx: number,
  extraStyle = '',
  flip = false
): string {
  const def = PDF_SPRITES[kind];
  const widthPx = Math.round((heightPx * def.rows[0].length) / def.rows.length);
  return `<img src="${getSpriteDataUrl(kind, flip)}" width="${widthPx}" height="${heightPx}" alt="" style="display:block;image-rendering:pixelated;${extraStyle}" />`;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatViDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function bubbleDot(size: number, top: string, leftOrRight: string): string {
  return `<div style="position:absolute;top:${top};${leftOrRight};width:${size}px;height:${size}px;border-radius:9999px;background:#ffffff;border:1.5px solid #93c5fd;opacity:0.85;"></div>`;
}

function buildPageShell(opts: {
  pageIndex: number;
  totalPages: number;
  theme: 'ocean' | 'lavender';
  headerHtml: string;
  bodyHtml: string;
}): string {
  const frameBg = opts.theme === 'ocean' ? '#e6f2ff' : '#f1ecff';
  const frameBorder = opts.theme === 'ocean' ? '#93c5fd' : '#c4b5fd';
  const footerDivider = opts.theme === 'ocean' ? '#dbeafe' : '#e5ddff';
  const footerAccent = opts.theme === 'ocean' ? '#1155c7' : '#4c1d95';
  const bottomStickerLeft = opts.theme === 'ocean' ? 'coralOrange' : 'coralLav';
  const bottomStickerRight = opts.theme === 'ocean' ? 'shell' : 'starfishPink';

  return `
    <div
      data-pdf-page="1"
      style="
        box-sizing:border-box;
        width:${A4_WIDTH}px;
        height:${A4_HEIGHT}px;
        background:${frameBg};
        padding:22px;
        font-family:${FONT_FAMILY};
        color:#0f172a;
        position:relative;
        overflow:hidden;
      "
    >
      ${bubbleDot(10, '10px', 'left:14px')}
      ${bubbleDot(7, '14px', 'right:18px')}
      ${bubbleDot(9, '1098px', 'left:28px')}
      ${bubbleDot(7, '1102px', 'right:22px')}

      <div
        style="
          box-sizing:border-box;
          width:100%;
          height:100%;
          background:#ffffff;
          border:2px solid ${frameBorder};
          border-radius:20px;
          padding:24px 26px 18px 26px;
          display:flex;
          flex-direction:column;
          position:relative;
        "
      >
        <div style="flex:0 0 auto;">
          ${opts.headerHtml}
        </div>

        <div style="flex:1 1 auto;overflow:hidden;display:flex;flex-direction:column;gap:10px;margin-top:12px;">
          ${opts.bodyHtml}
        </div>

        <div
          style="
            flex:0 0 auto;
            margin-top:12px;
            padding-top:10px;
            border-top:1.5px solid ${footerDivider};
            display:flex;
            align-items:center;
            justify-content:space-between;
            font-size:10px;
            color:#64748b;
          "
        >
          <div style="display:flex;align-items:center;gap:6px;">
            ${spriteImg(bottomStickerLeft, 16)}
            ${spriteImg('clownfish', 16)}
            <span style="font-weight:700;color:${footerAccent};">Flow &amp; Grow Error Log</span>
            <span style="color:#94a3b8;">·</span>
            <span>created by Tran Thi Huynh Thi</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${spriteImg(bottomStickerRight, 14)}
            <span style="font-weight:700;color:${footerAccent};">Trang ${opts.pageIndex + 1} / ${opts.totalPages}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildHeroHeader(opts: {
  theme: 'ocean' | 'lavender';
  eyebrow: string;
  title: string;
  subtitle: string;
  stats: { label: string; value: string; bg: string; color: string; border: string }[];
}): string {
  const bg = opts.theme === 'ocean' ? '#eef6ff' : '#f5f1ff';
  const border = opts.theme === 'ocean' ? '#bcddff' : '#d8cbff';
  const titleColor = opts.theme === 'ocean' ? '#1155c7' : '#4c1d95';
  const eyebrowColor = opts.theme === 'ocean' ? '#e86007' : '#196eef';
  const sideCreature = opts.theme === 'ocean' ? 'turtle' : 'jellyLav';
  const accentCoral = opts.theme === 'ocean' ? 'coralPink' : 'starfishOrange';

  const statsHtml = opts.stats
    .map(
      (s) => `
      <div style="flex:1 1 0;background:${s.bg};border:1.5px solid ${s.border};border-radius:12px;padding:8px 10px;text-align:center;">
        <div style="font-size:17px;font-weight:800;color:${s.color};line-height:1.15;">${escapeHtml(s.value)}</div>
        <div style="font-size:9.5px;font-weight:600;color:#475569;margin-top:2px;">${escapeHtml(s.label)}</div>
      </div>`
    )
    .join('');

  return `
    <div style="background:${bg};border:2px solid ${border};border-radius:16px;padding:16px 18px;position:relative;">
      <div style="position:absolute;top:-14px;right:18px;display:flex;align-items:flex-end;gap:5px;">
        ${spriteImg(sideCreature, 26)}
        ${spriteImg('yellowTang', 22, '', true)}
        ${spriteImg(accentCoral, 20)}
      </div>

      ${bubbleDot(8, '10px', 'right:138px')}
      ${bubbleDot(5, '24px', 'right:126px')}

      <div style="display:flex;align-items:center;gap:14px;">
        <div style="background:#ffffff;border:2px solid ${border};border-radius:14px;padding:8px 10px;flex:0 0 auto;">
          ${spriteImg('mascot', 42)}
        </div>
        <div style="min-width:0;flex:1 1 auto;">
          <div style="font-size:9.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${eyebrowColor};">
            ${escapeHtml(opts.eyebrow)}
          </div>
          <div style="font-size:21px;font-weight:800;color:${titleColor};line-height:1.2;margin-top:2px;">
            ${escapeHtml(opts.title)}
          </div>
          <div style="font-size:10.5px;color:#475569;margin-top:3px;">
            ${escapeHtml(opts.subtitle)}
          </div>
        </div>
      </div>

      <div style="display:flex;gap:8px;margin-top:12px;">
        ${statsHtml}
      </div>
    </div>
  `;
}

function buildMiniHeader(theme: 'ocean' | 'lavender', title: string, rightText: string): string {
  const bg = theme === 'ocean' ? '#eef6ff' : '#f5f1ff';
  const border = theme === 'ocean' ? '#bcddff' : '#d8cbff';
  const color = theme === 'ocean' ? '#1155c7' : '#4c1d95';
  const creatureKey = theme === 'ocean' ? 'jellyPink' : 'turtle';

  return `
    <div style="background:${bg};border:1.5px solid ${border};border-radius:12px;padding:8px 14px;display:flex;align-items:center;justify-content:space-between;">
      <div style="display:flex;align-items:center;gap:8px;">
        ${spriteImg('mascot', 20)}
        <span style="font-size:12px;font-weight:800;color:${color};">${escapeHtml(title)}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="font-size:10px;font-weight:600;color:#64748b;">${escapeHtml(rightText)}</span>
        ${spriteImg(creatureKey, 18)}
      </div>
    </div>
  `;
}

function buildErrorCardHtml(
  section: 'Listening' | 'Reading',
  err: ListeningError | ReadingError
): string {
  const isListening = section === 'Listening';
  const accent = isListening ? '#F4A7D2' : '#BCA4FF';
  const sectionBg = isListening ? '#fdf2f8' : '#f5f3ff';
  const sectionText = isListening ? '#9d174d' : '#5b21b6';
  const cardBorder = isListening ? '#f8cbe4' : '#ddd6fe';

  const prompt = isListening
    ? (err as ListeningError).questionPrompt || err.questionType
    : (err as ReadingError).question;
  const analysis = isListening
    ? (err as ListeningError).errorAnalysis
    : (err as ReadingError).explanation;

  const st = STATUS_META[err.reviewStatus];
  const sev = SEVERITY_META[err.severity];

  const statusColor =
    err.reviewStatus === 'Resolved'
      ? '#047857'
      : err.reviewStatus === 'Recurring'
      ? '#b45309'
      : err.reviewStatus === 'In Progress'
      ? '#1155c7'
      : '#be123c';

  const details: string[] = [];
  if (analysis) {
    details.push(
      `<div style="font-size:10.5px;line-height:1.45;color:#334155;"><strong style="color:#0f172a;">Phân tích:</strong> ${escapeHtml(analysis)}</div>`
    );
  }
  if (err.evidence) {
    details.push(
      `<div style="font-size:10px;line-height:1.4;color:#1155c7;font-style:italic;"><strong style="font-style:normal;color:#1155c7;">Bằng chứng:</strong> ${escapeHtml(err.evidence)}</div>`
    );
  }
  if (err.vocabulary) {
    details.push(
      `<div style="font-size:10px;line-height:1.4;color:#4c1d95;"><strong>Từ vựng:</strong> ${escapeHtml(err.vocabulary)}</div>`
    );
  }
  if (err.solution) {
    details.push(
      `<div style="font-size:10px;line-height:1.4;color:#065f46;"><strong>Cách xử lý:</strong> ${escapeHtml(err.solution)}</div>`
    );
  }

  return `
    <div
      data-pdf-item="1"
      style="
        box-sizing:border-box;
        width:100%;
        background:#ffffff;
        border:1.5px solid ${cardBorder};
        border-left:5px solid ${accent};
        border-radius:12px;
        padding:10px 13px;
        font-family:${FONT_FAMILY};
      "
    >
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:9.5px;">
          <span style="background:${sectionBg};color:${sectionText};font-weight:800;padding:2px 7px;border-radius:6px;">
            ${section}
          </span>
          <span style="font-weight:800;color:#1155c7;">${escapeHtml(err.id)}</span>
          <span style="color:#94a3b8;">·</span>
          <span style="font-weight:700;color:#334155;">${escapeHtml(err.part)}${err.questionNo ? ` · Câu ${escapeHtml(err.questionNo)}` : ''}</span>
          <span style="color:#94a3b8;">·</span>
          <span style="color:#64748b;">${escapeHtml(err.source)}</span>
          <span style="color:#94a3b8;">·</span>
          <span style="color:#64748b;">${escapeHtml(formatShortDate(err.date))}</span>
        </div>
        <div style="font-size:9.5px;font-weight:700;white-space:nowrap;color:${statusColor};">
          ${escapeHtml(st.symbol)} ${escapeHtml(st.label)}
        </div>
      </div>

      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:4px;">
        <div style="font-size:11.5px;font-weight:700;color:#0f172a;line-height:1.35;flex:1 1 auto;">
          ${escapeHtml(prompt || err.errorCategory)}
        </div>
        <div style="font-size:10px;white-space:nowrap;flex:0 0 auto;">
          <span style="background:#ffe4e6;color:#be123c;font-weight:800;padding:1.5px 6px;border-radius:5px;">Chọn ${escapeHtml(err.myAnswer)}</span>
          <span style="color:#94a3b8;margin:0 3px;">→</span>
          <span style="background:#dcfce7;color:#166534;font-weight:800;padding:1.5px 6px;border-radius:5px;">Đúng ${escapeHtml(err.correctAnswer)}</span>
        </div>
      </div>

      <div style="font-size:9.5px;color:#64748b;margin-bottom:${details.length ? '5px' : '0'};">
        Nhóm lỗi: <strong style="color:#334155;">${escapeHtml(err.errorCategory)}</strong>
        <span style="color:#cbd5e1;margin:0 5px;">|</span>
        Mức độ: <strong style="color:#334155;">${escapeHtml(sev.symbol)} ${escapeHtml(sev.label)}</strong>
      </div>

      ${details.length ? `<div style="display:flex;flex-direction:column;gap:3px;padding-top:5px;border-top:1px dashed #e2e8f0;">${details.join('')}</div>` : ''}
    </div>
  `;
}

const VOCAB_ACCENTS = [
  { bar: '#196eef', border: '#bfdbfe', tagBg: '#eef6ff', tagText: '#1155c7' },
  { bar: '#ff7b1c', border: '#fed7aa', tagBg: '#fff7ed', tagText: '#c2410c' },
  { bar: '#BCA4FF', border: '#ddd6fe', tagBg: '#f5f3ff', tagText: '#5b21b6' },
  { bar: '#2EAD7B', border: '#b8e8d4', tagBg: '#ecfdf5', tagText: '#047857' },
  { bar: '#F4A7D2', border: '#f8cbe4', tagBg: '#fdf2f8', tagText: '#9d174d' },
];

function buildVocabCardHtml(item: VocabItem, idx: number): string {
  const palette = VOCAB_ACCENTS[idx % VOCAB_ACCENTS.length];
  const mastery = getVocabMastery(item.srs);
  const masteryVi =
    mastery === 'Mastered' ? 'Thành thạo' : mastery === 'Reviewing' ? 'Đang ôn' : mastery === 'Learning' ? 'Đang học' : 'Mới';
  const masteryBg =
    mastery === 'Mastered' ? '#dcfce7' : mastery === 'Reviewing' ? '#dbeafe' : mastery === 'Learning' ? '#fef9c3' : '#f1f5f9';
  const masteryColor =
    mastery === 'Mastered' ? '#166534' : mastery === 'Reviewing' ? '#1e40af' : mastery === 'Learning' ? '#854d0e' : '#475569';

  const lines: string[] = [];
  if (item.collocation) {
    lines.push(`<span style="color:#334155;"><strong>Collocation:</strong> ${escapeHtml(item.collocation)}</span>`);
  }
  if (item.synonym) {
    lines.push(`<span style="color:#1155c7;"><strong>Paraphrase:</strong> ${escapeHtml(item.synonym)}</span>`);
  }
  if (item.wordFamily) {
    lines.push(`<span style="color:#5b21b6;"><strong>Word family:</strong> ${escapeHtml(item.wordFamily)}</span>`);
  }
  if (item.example) {
    lines.push(`<div style="color:#475569;font-style:italic;">“${escapeHtml(item.example)}”</div>`);
  }
  if (item.mnemonic) {
    lines.push(
      `<div style="color:#9a3412;background:#fff7ed;border-radius:6px;padding:3px 7px;margin-top:1px;"><strong>Mẹo nhớ:</strong> ${escapeHtml(item.mnemonic)}</div>`
    );
  }

  return `
    <div
      data-pdf-item="1"
      style="
        box-sizing:border-box;
        width:100%;
        background:#ffffff;
        border:1.5px solid ${palette.border};
        border-left:5px solid ${palette.bar};
        border-radius:12px;
        padding:9px 13px;
        font-family:${FONT_FAMILY};
      "
    >
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;">
        <div style="min-width:0;flex:1 1 auto;">
          <span style="font-size:13px;font-weight:800;color:#0f172a;">${escapeHtml(item.word)}</span>
          ${item.pos ? `<span style="font-size:10px;font-weight:700;color:${palette.tagText};background:${palette.tagBg};padding:1px 6px;border-radius:5px;margin-left:5px;">${escapeHtml(item.pos)}</span>` : ''}
          ${item.ipa ? `<span style="font-size:10px;color:#64748b;margin-left:5px;">${escapeHtml(item.ipa)}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex:0 0 auto;">
          ${item.source ? `<span style="font-size:9px;color:#64748b;">${escapeHtml(item.source)}</span>` : ''}
          <span style="font-size:9px;font-weight:700;background:${masteryBg};color:${masteryColor};padding:1.5px 6px;border-radius:6px;">
            ${escapeHtml(masteryVi)}
          </span>
        </div>
      </div>

      <div style="font-size:11.5px;font-weight:700;color:${palette.tagText};margin-top:3px;">
        ${escapeHtml(item.meaning)}
      </div>

      ${lines.length ? `<div style="display:flex;flex-direction:column;gap:2.5px;font-size:9.8px;line-height:1.42;margin-top:5px;padding-top:5px;border-top:1px dashed #e2e8f0;">${lines.join('')}</div>` : ''}
    </div>
  `;
}

function buildEmptyStateHtml(title: string, desc: string): string {
  return `
    <div
      style="
        margin:36px auto;
        width:100%;
        max-width:440px;
        background:#f8fbff;
        border:2px dashed #93c5fd;
        border-radius:18px;
        padding:36px 28px;
        text-align:center;
      "
    >
      <div style="display:flex;justify-content:center;gap:8px;align-items:center;margin-bottom:14px;">
        ${spriteImg('coralPink', 24)}
        ${spriteImg('mascot', 54)}
        ${spriteImg('starfishOrange', 22)}
      </div>
      <div style="font-size:15px;font-weight:800;color:#1155c7;">${escapeHtml(title)}</div>
      <div style="font-size:11px;color:#64748b;margin-top:6px;line-height:1.55;">${escapeHtml(desc)}</div>
    </div>
  `;
}

async function waitForFontsAndImages(root: HTMLElement): Promise<void> {
  try {
    if ('fonts' in document) {
      await document.fonts.ready;
    }
  } catch {
    // Proceed even if fonts API throws
  }
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  );
}

/**
 * Dynamically measure cards inside an offscreen sandbox and pack them cleanly into A4 pages
 * so no card ever splits in half across a page break.
 */
async function renderCardsToPdf(opts: {
  filename: string;
  theme: 'ocean' | 'lavender';
  heroHeaderHtml: string;
  miniHeaderTitle: string;
  miniHeaderRight: string;
  cardHtmlList: string[];
  emptyTitle: string;
  emptyDesc: string;
}): Promise<void> {
  const sandbox = document.createElement('div');
  sandbox.style.position = 'fixed';
  sandbox.style.left = '-9999px';
  sandbox.style.top = '0';
  sandbox.style.width = `${A4_WIDTH}px`;
  sandbox.style.zIndex = '-1';
  sandbox.style.pointerEvents = 'none';
  sandbox.style.fontFamily = FONT_FAMILY;
  document.body.appendChild(sandbox);

  try {
    const pages: string[] = [];

    if (opts.cardHtmlList.length === 0) {
      pages.push(
        buildPageShell({
          pageIndex: 0,
          totalPages: 1,
          theme: opts.theme,
          headerHtml: opts.heroHeaderHtml,
          bodyHtml: buildEmptyStateHtml(opts.emptyTitle, opts.emptyDesc),
        })
      );
    } else {
      // Measure hero header, mini header, and each card height at exact inner page width
      const innerWidth = A4_WIDTH - 44 - 52 - 4; // padding 22*2, inner padding 26*2, border 2*2 = 694px
      const footerBudget = 44; // footer height + marginTop
      const bodyMarginTop = 12;
      const itemGap = 10;
      const innerHeight = A4_HEIGHT - 44 - 42 - 4; // frame padding 22*2, inner padding 24+18, border 2*2 = 1033px

      const measureBox = document.createElement('div');
      measureBox.style.width = `${innerWidth}px`;
      measureBox.style.fontFamily = FONT_FAMILY;
      measureBox.style.display = 'flex';
      measureBox.style.flexDirection = 'column';
      measureBox.style.gap = `${itemGap}px`;

      const heroWrap = document.createElement('div');
      heroWrap.innerHTML = opts.heroHeaderHtml;
      const miniWrap = document.createElement('div');
      miniWrap.innerHTML = buildMiniHeader(opts.theme, opts.miniHeaderTitle, opts.miniHeaderRight);
      measureBox.appendChild(heroWrap);
      measureBox.appendChild(miniWrap);

      const cardNodes = opts.cardHtmlList.map((html) => {
        const w = document.createElement('div');
        w.innerHTML = html;
        measureBox.appendChild(w);
        return w;
      });

      sandbox.innerHTML = '';
      sandbox.appendChild(measureBox);
      await waitForFontsAndImages(measureBox);

      const heroH = heroWrap.getBoundingClientRect().height;
      const miniH = miniWrap.getBoundingClientRect().height;
      const cardHeights = cardNodes.map((n) => n.getBoundingClientRect().height);

      const chunks: string[][] = [];
      let currentChunk: string[] = [];
      let currentUsed = 0;
      let pageBudget = innerHeight - heroH - bodyMarginTop - footerBudget;

      for (let i = 0; i < opts.cardHtmlList.length; i++) {
        const h = cardHeights[i];
        const needed = currentChunk.length === 0 ? h : h + itemGap;
        if (currentChunk.length > 0 && currentUsed + needed > pageBudget) {
          chunks.push(currentChunk);
          currentChunk = [opts.cardHtmlList[i]];
          currentUsed = h;
          pageBudget = innerHeight - miniH - bodyMarginTop - footerBudget;
        } else {
          currentChunk.push(opts.cardHtmlList[i]);
          currentUsed += needed;
        }
      }
      if (currentChunk.length > 0) chunks.push(currentChunk);

      chunks.forEach((chunk, idx) => {
        pages.push(
          buildPageShell({
            pageIndex: idx,
            totalPages: chunks.length,
            theme: opts.theme,
            headerHtml:
              idx === 0
                ? opts.heroHeaderHtml
                : buildMiniHeader(opts.theme, opts.miniHeaderTitle, opts.miniHeaderRight),
            bodyHtml: chunk.join(''),
          })
        );
      });
    }

    // Render each A4 page cleanly to jsPDF
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [A4_WIDTH, A4_HEIGHT], hotfixes: ['px_scaling'] });

    for (let i = 0; i < pages.length; i++) {
      sandbox.innerHTML = pages[i];
      const pageEl = sandbox.querySelector('[data-pdf-page]') as HTMLElement;
      await waitForFontsAndImages(pageEl);

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: opts.theme === 'ocean' ? '#e6f2ff' : '#f1ecff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      if (i > 0) pdf.addPage([A4_WIDTH, A4_HEIGHT], 'portrait');
      pdf.addImage(imgData, 'PNG', 0, 0, A4_WIDTH, A4_HEIGHT, undefined, 'FAST');
    }

    pdf.save(opts.filename);
  } finally {
    document.body.removeChild(sandbox);
  }
}

export async function exportErrorsPdf(state: AppState): Promise<void> {
  const today = getTodayStr();
  const listeningCards = state.listeningErrors.map((e) => buildErrorCardHtml('Listening', e));
  const readingCards = state.readingErrors.map((e) => buildErrorCardHtml('Reading', e));
  const allCards = [...listeningCards, ...readingCards];
  const resolvedCount =
    state.listeningErrors.filter((e) => e.reviewStatus === 'Resolved').length +
    state.readingErrors.filter((e) => e.reviewStatus === 'Resolved').length;

  const heroHeaderHtml = buildHeroHeader({
    theme: 'ocean',
    eyebrow: 'Flow & Grow · Báo cáo sổ lỗi TOEIC',
    title: 'Sổ lỗi TOEIC L&R',
    subtitle: `Xuất ngày ${formatViDate(today)} · Tổng hợp toàn bộ câu sai, phân tích và hướng khắc phục`,
    stats: [
      { label: 'Tổng số lỗi', value: String(allCards.length), bg: '#dbeafe', color: '#1155c7', border: '#93c5fd' },
      { label: 'Listening', value: String(state.listeningErrors.length), bg: '#fce7f3', color: '#9d174d', border: '#f8cbe4' },
      { label: 'Reading', value: String(state.readingErrors.length), bg: '#ede9fe', color: '#5b21b6', border: '#d8cbff' },
      { label: 'Đã khắc phục', value: String(resolvedCount), bg: '#dcfce7', color: '#166534', border: '#86efac' },
    ],
  });

  await renderCardsToPdf({
    filename: `flow-grow-so-loi-${today}.pdf`,
    theme: 'ocean',
    heroHeaderHtml,
    miniHeaderTitle: 'Sổ lỗi TOEIC L&R',
    miniHeaderRight: `Xuất ngày ${formatViDate(today)}`,
    cardHtmlList: allCards,
    emptyTitle: 'Sổ lỗi hiện đang trống',
    emptyDesc: 'Khi bạn ghi nhận lỗi Listening hoặc Reading trong Flow & Grow Error Log, file PDF sẽ hiển thị đầy đủ tại đây.',
  });
}

export async function exportVocabPdf(state: AppState): Promise<void> {
  const today = getTodayStr();
  const cards = state.vocabItems.map((v, i) => buildVocabCardHtml(v, i));
  const masteredCount = state.vocabItems.filter((v) => getVocabMastery(v.srs) === 'Mastered').length;
  const dueCount = state.vocabItems.filter((v) => v.srs.nextReviewDate <= today).length;
  const learningCount = Math.max(0, state.vocabItems.length - masteredCount);

  const heroHeaderHtml = buildHeroHeader({
    theme: 'lavender',
    eyebrow: 'Flow & Grow · Kho từ vựng TOEIC',
    title: 'Kho từ vựng cá nhân',
    subtitle: `Xuất ngày ${formatViDate(today)} · Đầy đủ từ loại, nghĩa, collocation, paraphrase & mẹo nhớ`,
    stats: [
      { label: 'Tổng từ vựng', value: String(state.vocabItems.length), bg: '#ede9fe', color: '#4c1d95', border: '#d8cbff' },
      { label: 'Cần ôn hôm nay', value: String(dueCount), bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
      { label: 'Đang học', value: String(learningCount), bg: '#fef9c3', color: '#854d0e', border: '#fde047' },
      { label: 'Thành thạo', value: String(masteredCount), bg: '#dcfce7', color: '#166534', border: '#86efac' },
    ],
  });

  await renderCardsToPdf({
    filename: `flow-grow-tu-vung-${today}.pdf`,
    theme: 'lavender',
    heroHeaderHtml,
    miniHeaderTitle: 'Kho từ vựng TOEIC',
    miniHeaderRight: `Xuất ngày ${formatViDate(today)}`,
    cardHtmlList: cards,
    emptyTitle: 'Kho từ vựng hiện đang trống',
    emptyDesc: 'Hãy thêm từ vựng mới trong Flow & Grow Error Log rồi quay lại xuất file PDF xinh xắn nhé!',
  });
}
