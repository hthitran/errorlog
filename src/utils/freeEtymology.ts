/**
 * Free, zero-API-key open-source etymology fetcher & root-breakdown parser.
 * Uses Wiktionary's official MediaWiki API (CC BY-SA, CORS enabled via origin=*)
 * and works 100% client-side in browsers and static GitHub Pages builds.
 *
 * Also generates safe reference links to Etymonline (etymonline.com) and Wiktionary.
 */

import { glossMorpheme } from './freeMnemonic';

export interface OpenEtymologyResult {
  /** Clean English etymology summary parsed from open-source Wiktionary */
  etymology: string;
  /** Natural Vietnamese explanation of the etymology */
  etymologyVi: string;
  /** Structured morpheme breakdown enriched with Vietnamese hints (e.g. "UN (không) + PRECEDENT + -ED") */
  breakdown: string;
  /** Source identifier */
  source: 'wiktionary';
  /** Word that matched on Wiktionary (may be a content word inside a multi-word phrase) */
  matchedWord: string;
}

const LANG_NAMES: Record<string, string> = {
  en: 'English',
  enm: 'Middle English',
  ang: 'Old English',
  la: 'Latin',
  'la-med': 'Medieval Latin',
  'la-ecc': 'Ecclesiastical Latin',
  'la-lat': 'Late Latin',
  'la-vul': 'Vulgar Latin',
  'la-new': 'New Latin',
  'la-ren': 'Renaissance Latin',
  grc: 'Ancient Greek',
  el: 'Greek',
  gkm: 'Byzantine Greek',
  fr: 'French',
  fro: 'Old French',
  frm: 'Middle French',
  'xno': 'Anglo-Norman',
  it: 'Italian',
  es: 'Spanish',
  pt: 'Portuguese',
  de: 'German',
  gmh: 'Middle High German',
  goh: 'Old High German',
  nl: 'Dutch',
  dum: 'Middle Dutch',
  non: 'Old Norse',
  da: 'Danish',
  sv: 'Swedish',
  'gem-pro': 'Proto-Germanic',
  'gmw-pro': 'Proto-West Germanic',
  'ine-pro': 'Proto-Indo-European',
  'itc-pro': 'Proto-Italic',
  'grk-pro': 'Proto-Hellenic',
  ar: 'Arabic',
  fa: 'Persian',
  sa: 'Sanskrit',
  hi: 'Hindi',
  zh: 'Chinese',
  ja: 'Japanese',
  ko: 'Korean',
  vi: 'Vietnamese',
  he: 'Hebrew',
  ru: 'Russian',
  pl: 'Polish',
  tr: 'Turkish',
  ga: 'Irish',
  cy: 'Welsh',
  sga: 'Old Irish',
  'cel-pro': 'Proto-Celtic',
  'roa-opt': 'Old Portuguese',
  'pro': 'Old Occitan',
  oc: 'Occitan',
  ca: 'Catalan',
  nrf: 'Norman',
  sco: 'Scots',
  yi: 'Yiddish',
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'from',
  'as', 'is', 'be', 'or', 'and', 'it', 'its', 'up', 'out', 'off', 'into', 'over',
  'under', 'no', 'not', 'so', 'do', 'go', 'my', 'your', 'our', 'his', 'her',
]);

const etymologyCache = new Map<string, OpenEtymologyResult | null>();
const viTranslationCache = new Map<string, string>();

const ETY_LANG_VI: [RegExp, string][] = [
  [/\bProto-Indo-European\b/gi, 'tiếng Ấn-Âu nguyên thủy'],
  [/\bProto-West Germanic\b/gi, 'tiếng Tây Đức nguyên thủy'],
  [/\bProto-Germanic\b/gi, 'tiếng Đức nguyên thủy'],
  [/\bProto-Italic\b/gi, 'tiếng Ý cổ nguyên thủy'],
  [/\bProto-Hellenic\b/gi, 'tiếng Hy Lạp nguyên thủy'],
  [/\bProto-Celtic\b/gi, 'tiếng Celt nguyên thủy'],
  [/\bMiddle High German\b/gi, 'tiếng Đức cao trung đại'],
  [/\bOld High German\b/gi, 'tiếng Đức cao cổ'],
  [/\bRenaissance Latin\b/gi, 'tiếng Latin thời Phục hưng'],
  [/\bEcclesiastical Latin\b/gi, 'tiếng Latin Giáo hội'],
  [/\bMedieval Latin\b/gi, 'tiếng Latin trung đại'],
  [/\bVulgar Latin\b/gi, 'tiếng Latin bình dân'],
  [/\bLate Latin\b/gi, 'tiếng Latin muộn'],
  [/\bNew Latin\b/gi, 'tiếng Latin mới'],
  [/\bAncient Greek\b/gi, 'tiếng Hy Lạp cổ'],
  [/\bByzantine Greek\b/gi, 'tiếng Hy Lạp Byzantine'],
  [/\bMiddle English\b/gi, 'tiếng Anh trung đại'],
  [/\bOld English\b/gi, 'tiếng Anh cổ'],
  [/\bMiddle French\b/gi, 'tiếng Pháp trung đại'],
  [/\bOld French\b/gi, 'tiếng Pháp cổ'],
  [/\bAnglo-Norman\b/gi, 'tiếng Anh-Norman'],
  [/\bMiddle Dutch\b/gi, 'tiếng Hà Lan trung đại'],
  [/\bOld Norse\b/gi, 'tiếng Bắc Âu cổ'],
  [/\bOld Irish\b/gi, 'tiếng Ireland cổ'],
  [/\bOld Occitan\b/gi, 'tiếng Occitan cổ'],
  [/\bOld Portuguese\b/gi, 'tiếng Bồ Đào Nha cổ'],
  [/\bLatin\b/gi, 'tiếng Latin'],
  [/\bGreek\b/gi, 'tiếng Hy Lạp'],
  [/\bFrench\b/gi, 'tiếng Pháp'],
  [/\bEnglish\b/gi, 'tiếng Anh'],
  [/\bGerman\b/gi, 'tiếng Đức'],
  [/\bDutch\b/gi, 'tiếng Hà Lan'],
  [/\bItalian\b/gi, 'tiếng Ý'],
  [/\bSpanish\b/gi, 'tiếng Tây Ban Nha'],
  [/\bPortuguese\b/gi, 'tiếng Bồ Đào Nha'],
  [/\bArabic\b/gi, 'tiếng Ả Rập'],
  [/\bPersian\b/gi, 'tiếng Ba Tư'],
  [/\bSanskrit\b/gi, 'tiếng Phạn'],
  [/\bChinese\b/gi, 'tiếng Trung'],
  [/\bJapanese\b/gi, 'tiếng Nhật'],
  [/\bKorean\b/gi, 'tiếng Hàn'],
  [/\bHebrew\b/gi, 'tiếng Do Thái'],
  [/\bRussian\b/gi, 'tiếng Nga'],
  [/\bDanish\b/gi, 'tiếng Đan Mạch'],
  [/\bSwedish\b/gi, 'tiếng Thụy Điển'],
  [/\bIrish\b/gi, 'tiếng Ireland'],
  [/\bWelsh\b/gi, 'tiếng Wales'],
  [/\bNorman\b/gi, 'tiếng Norman'],
  [/\bScots\b/gi, 'tiếng Scots'],
  [/\bTurkish\b/gi, 'tiếng Thổ Nhĩ Kỳ'],
];

const ETY_PHRASE_VI: [RegExp, string][] = [
  [/\bperfect passive participle of\b/gi, 'quá khứ phân từ bị động của'],
  [/\bpresent active participle of\b/gi, 'hiện tại phân từ chủ động của'],
  [/\bpresent participle of\b/gi, 'hiện tại phân từ của'],
  [/\bpast participle of\b/gi, 'quá khứ phân từ của'],
  [/\bBack-formation from\b/gi, 'Hình thành ngược từ'],
  [/\bback-formation from\b/gi, 'hình thành ngược từ'],
  [/\bShortening of\b/gi, 'Rút gọn từ'],
  [/\bUniverbation of\b/gi, 'Ghép thành một từ từ'],
  [/\bDoublet of\b/gi, 'Từ đồng nguyên với'],
  [/\bBorrowed from\b/gi, 'Vay mượn từ'],
  [/\bborrowed from\b/gi, 'vay mượn từ'],
  [/\bInherited from\b/gi, 'Kế thừa từ'],
  [/\binherited from\b/gi, 'kế thừa từ'],
  [/\bDerived from\b/gi, 'Phát sinh từ'],
  [/\bderived from\b/gi, 'phát sinh từ'],
  [/\bequivalent to\b/gi, 'tương đương với'],
  [/\bnoun of action from\b/gi, 'danh từ chỉ hành động từ'],
  [/\bagent noun of\b/gi, 'danh từ chỉ người thực hiện của'],
  [/\bfrequentative of\b/gi, 'dạng lặp lại của'],
  [/\bdiminutive of\b/gi, 'dạng thu nhỏ của'],
  [/\bcausative of\b/gi, 'dạng sai khiến của'],
  [/\binchoative of\b/gi, 'dạng bắt đầu của'],
  [/\bplural of\b/gi, 'dạng số nhiều của'],
  [/\bsingular of\b/gi, 'dạng số ít của'],
  [/\balteration of\b/gi, 'biến thể của'],
  [/\bcompound of\b/gi, 'từ ghép từ'],
  [/\bcognate with\b/gi, 'cùng gốc với'],
  [/\bSee also\b/gi, 'Xem thêm'],
  [/\bCompare\b/gi, 'So sánh với'],
  [/\bcompare\b/gi, 'so sánh với'],
  [/\bFrom\b/g, 'Bắt nguồn từ'],
  [/\bfrom\b/g, 'từ'],
  [/\bvia\b/gi, 'qua'],
  [/\bultimately from\b/gi, 'xét đến cùng từ'],
  [/\bmeaning\b/gi, 'có nghĩa là'],
  [/\bliterally\b/gi, 'nghĩa đen'],
  [/\boriginally\b/gi, 'ban đầu'],
  [/\bearlier\b/gi, 'trước đó'],
  [/\bperhaps\b/gi, 'có thể'],
  [/\bprobably\b/gi, 'có lẽ'],
  [/\band\b/gi, 'và'],
  [/\bof\b/g, 'của'],
];

/**
 * Instant, offline Vietnamese structural translation for Wiktionary etymology summaries.
 * Used both as a fast fallback and to render readable Vietnamese for previously saved words.
 */
export function translateEtymologyStructureVi(englishText: string): string {
  let out = englishText.trim();
  if (!out) return '';
  for (const [re, vi] of ETY_PHRASE_VI) {
    out = out.replace(re, vi);
  }
  for (const [re, vi] of ETY_LANG_VI) {
    out = out.replace(re, vi);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

async function fetchVietnameseTranslation(
  englishText: string,
  signal?: AbortSignal
): Promise<string> {
  const clean = englishText.trim();
  if (!clean) return '';
  if (viTranslationCache.has(clean)) {
    return viTranslationCache.get(clean) || '';
  }

  // Keep MyMemory query well inside free 500-char limit
  const snippet = clean.length > 380 ? clean.slice(0, 380) : clean;
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      snippet
    )}&langpair=en|vi`;
    const res = await fetch(url, { signal });
    if (!res.ok) return translateEtymologyStructureVi(clean);
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const translated = data?.responseData?.translatedText?.trim() || '';
    if (
      data?.responseStatus === 200 &&
      translated &&
      !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)
    ) {
      const polished = translated
        .replace(/\bLatinh\b/g, 'Latin')
        .replace(/\s+\./g, '.')
        .replace(/\s+,/g, ',')
        .trim();
      viTranslationCache.set(clean, polished);
      return polished;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    if (err instanceof Error && err.name === 'AbortError') throw err;
  }

  return translateEtymologyStructureVi(clean);
}

function langLabel(code: string): string {
  const c = code.trim().toLowerCase();
  return LANG_NAMES[c] || c.toUpperCase();
}

export function getEtymonlineUrl(word: string): string {
  const cleaned = word.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return 'https://www.etymonline.com/';
  return `https://www.etymonline.com/word/${encodeURIComponent(cleaned)}`;
}

export function getWiktionaryUrl(word: string): string {
  const cleaned = word.trim().replace(/\s+/g, '_');
  if (!cleaned) return 'https://en.wiktionary.org/';
  return `https://en.wiktionary.org/wiki/${encodeURIComponent(cleaned)}#Etymology`;
}

/**
 * Split template arguments by top-level `|` (ignoring nested `{{...}}` and `[[...]]`).
 */
function splitTemplateArgs(inner: string): string[] {
  const args: string[] = [];
  let depthCurly = 0;
  let depthSquare = 0;
  let start = 0;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    const next = inner[i + 1];
    if (ch === '{' && next === '{') {
      depthCurly++;
      i++;
    } else if (ch === '}' && next === '}' && depthCurly > 0) {
      depthCurly--;
      i++;
    } else if (ch === '[' && next === '[') {
      depthSquare++;
      i++;
    } else if (ch === ']' && next === ']' && depthSquare > 0) {
      depthSquare--;
      i++;
    } else if (ch === '|' && depthCurly === 0 && depthSquare === 0) {
      args.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  args.push(inner.slice(start));
  return args;
}

function cleanPartToken(raw: string): { term: string; gloss: string } {
  let s = raw.trim();
  let gloss = '';
  // Extract inline modifiers like <t:after>, <gloss:after>, <id:negative>
  s = s.replace(/<([a-z0-9_-]+):([^>]+)>/gi, (_m, k: string, v: string) => {
    const key = k.toLowerCase();
    if ((key === 't' || key === 'gloss') && !gloss) gloss = v.trim();
    return '';
  });
  // Drop leftover <...> tags
  s = s.replace(/<[^>]*>/g, '').trim();
  // Strip outer brackets/quotes
  s = s.replace(/^\[\[([^\]|]+\|)?([^\]]+)\]\]$/, '$2').trim();
  return { term: s, gloss };
}

function parseNamedParams(args: string[]): { positional: string[]; named: Record<string, string> } {
  const positional: string[] = [];
  const named: Record<string, string> = {};
  for (const raw of args) {
    const eqIdx = raw.indexOf('=');
    if (eqIdx > 0 && /^[a-z0-9_-]+$/i.test(raw.slice(0, eqIdx).trim())) {
      named[raw.slice(0, eqIdx).trim().toLowerCase()] = raw.slice(eqIdx + 1).trim();
    } else {
      positional.push(raw.trim());
    }
  }
  return { positional, named };
}

function formatMorphemePiece(term: string, gloss = ''): string {
  const t = term.trim();
  if (!t) return '';
  const vi = glossMorpheme(t);
  const label = t.toUpperCase();
  if (vi) return `${label} (${vi})`;
  if (gloss) return `${label} (“${gloss}”)`;
  return label;
}

interface ParsedEtyTemplate {
  text: string;
  parts: { term: string; gloss: string }[];
  headGloss: string;
}

function renderSingleTemplate(nameRaw: string, argsRaw: string[]): ParsedEtyTemplate {
  const name = nameRaw.trim().toLowerCase();
  const { positional, named } = parseNamedParams(argsRaw);
  const tGloss = named['t'] || named['gloss'] || '';
  const empty: ParsedEtyTemplate = { text: '', parts: [], headGloss: '' };

  // Drop noise / metadata templates
  if (
    name === 'root' ||
    name === 'pie root' ||
    name === 'was wotd' ||
    name === 'wikipedia' ||
    name === 'wp' ||
    name === 'audio' ||
    name === 'rfe' ||
    name === 'rfv' ||
    name === 'etydate' ||
    name === 'date' ||
    name === 'senseid' ||
    name === 'topics' ||
    name === 'c' ||
    name === 'catlangname' ||
    name === 'cln' ||
    name === 'zh-l' ||
    name === 'ja-r' ||
    name === 'refn' ||
    name === 'cite-book' ||
    name === 'cite-web' ||
    name === 'quote-book'
  ) {
    return empty;
  }

  // Modern Wiktionary {{ety|en|:af|un-<id:negative>|precedent|-ed|text=+}}
  if (name === 'ety') {
    const rawParts = positional.slice(1); // skip target lang ("en")
    const op = rawParts[0]?.startsWith(':') ? rawParts[0].slice(1).toLowerCase() : '';
    const terms = (op ? rawParts.slice(1) : rawParts)
      .filter((p) => p && !p.startsWith(':') && p !== '--' && p !== '-')
      .map(cleanPartToken)
      .filter((p) => p.term);

    if (terms.length === 0) return empty;
    const isAffix = ['af', 'affix', 'pre', 'prefix', 'suf', 'suffix', 'conf', 'confix', 'com', 'comp', 'compound', 'blend', 'surf'].includes(op);
    if (isAffix || terms.length >= 2) {
      const rendered = terms.map((p) => (p.gloss ? `${p.term} (“${p.gloss}”)` : p.term)).join(' + ');
      return {
        text: `From ${rendered}`,
        parts: terms,
        headGloss: tGloss,
      };
    }
    const lang = terms[0]?.term && LANG_NAMES[terms[0].term.toLowerCase()] ? langLabel(terms[0].term) : '';
    if (lang && terms[1]) {
      return {
        text: `From ${lang} ${terms[1].term}${terms[1].gloss ? ` (“${terms[1].gloss}”)` : ''}`,
        parts: [terms[1]],
        headGloss: terms[1].gloss || tGloss,
      };
    }
    return {
      text: `From ${terms[0].term}${terms[0].gloss ? ` (“${terms[0].gloss}”)` : ''}`,
      parts: terms,
      headGloss: terms[0].gloss || tGloss,
    };
  }

  // Affix / prefix / suffix / confix / compound / blend
  if (
    name === 'af' || name === 'affix' ||
    name === 'pre' || name === 'prefix' ||
    name === 'suf' || name === 'suffix' ||
    name === 'conf' || name === 'confix' ||
    name === 'com' || name === 'comp' || name === 'compound' ||
    name === 'blend' || name === 'surf' || name === 'surface analysis'
  ) {
    const rawItems = positional.slice(1); // skip lang
    const items = rawItems
      .map((item, idx) => {
        const cleaned = cleanPartToken(item);
        let term = cleaned.term;
        if (!term) return null;
        if ((name === 'pre' || name === 'prefix') && idx === 0 && !term.endsWith('-')) term = `${term}-`;
        if ((name === 'suf' || name === 'suffix') && idx === rawItems.length - 1 && !term.startsWith('-')) term = `-${term}`;
        if ((name === 'conf' || name === 'confix') && idx === 0 && !term.endsWith('-')) term = `${term}-`;
        if ((name === 'conf' || name === 'confix') && idx === rawItems.length - 1 && !term.startsWith('-')) term = `-${term}`;
        const namedGloss = named[`t${idx + 1}`] || named[`gloss${idx + 1}`] || cleaned.gloss;
        return { term, gloss: namedGloss };
      })
      .filter((x): x is { term: string; gloss: string } => Boolean(x));

    if (items.length === 0) return empty;
    const text = items.map((i) => (i.gloss ? `${i.term} (“${i.gloss}”)` : i.term)).join(' + ');
    return {
      text,
      parts: items,
      headGloss: tGloss,
    };
  }

  // Borrowed / derived / inherited / learned borrowing / cognate
  if (
    name === 'der' || name === 'derived' ||
    name === 'bor' || name === 'borrowed' ||
    name === 'inh' || name === 'inherited' ||
    name === 'lbor' || name === 'slbor' || name === 'ubor' ||
    name === 'cal' || name === 'calque' ||
    name === 'cog' || name === 'cognate' ||
    name === 'noncog' || name === 'ncog' ||
    name === 'm-lite' || name === 'bor+' || name === 'der+' || name === 'inh+'
  ) {
    const isCog = name === 'cog' || name === 'cognate' || name === 'noncog' || name === 'ncog';
    const langCode = isCog ? positional[0] : positional[1];
    const termRaw = isCog ? positional[1] : positional[2];
    const posAlt = isCog ? positional[2] : positional[3];
    const posGloss = isCog ? positional[3] : positional[4];
    const lang = langCode ? langLabel(langCode) : '';
    const cleaned = termRaw && termRaw !== '-' ? cleanPartToken(termRaw) : { term: '', gloss: '' };
    const displayTerm = cleaned.term || (posAlt && posAlt !== '-' ? cleanPartToken(posAlt).term : '');
    const gloss = tGloss || cleaned.gloss || (posGloss && !/^[a-z-]{2,8}$/.test(posGloss) ? posGloss : '');
    if (!lang && !displayTerm) return empty;
    const out = [lang, displayTerm].filter(Boolean).join(' ') + (gloss ? ` (“${gloss}”)` : '');
    return {
      text: out,
      parts: displayTerm ? [{ term: displayTerm, gloss }] : [],
      headGloss: gloss,
    };
  }

  // Mention / link
  if (name === 'm' || name === 'm+' || name === 'mention' || name === 'l' || name === 'l+' || name === 'link') {
    const termRaw = positional[1];
    const alt = positional[2];
    const posGloss = positional[3];
    const cleaned = termRaw ? cleanPartToken(termRaw) : { term: '', gloss: '' };
    const displayTerm = cleaned.term || (alt && alt !== '-' ? cleanPartToken(alt).term : '');
    const gloss = tGloss || cleaned.gloss || posGloss || '';
    if (!displayTerm) return empty;
    return {
      text: gloss ? `${displayTerm} (“${gloss}”)` : displayTerm,
      parts: [{ term: displayTerm, gloss }],
      headGloss: gloss,
    };
  }

  if (name === 'etyl') {
    return { text: positional[0] ? langLabel(positional[0]) : '', parts: [], headGloss: '' };
  }

  if (name === 'gloss' || name === 'g') {
    return { text: positional[0] ? `“${positional[0]}”` : '', parts: [], headGloss: positional[0] || '' };
  }

  if (name === 'q' || name === 'qualifier') {
    return { text: positional[0] ? `(${positional[0]})` : '', parts: [], headGloss: '' };
  }

  if (name === 'w') {
    return { text: positional[1] || positional[0] || '', parts: [], headGloss: '' };
  }

  if (name === 'clipping' || name === 'back-form' || name === 'back-formation' || name === 'acronym' || name === 'initialism') {
    const cleaned = positional[1] ? cleanPartToken(positional[1]) : { term: '', gloss: '' };
    const label = name === 'clipping' ? 'Shortening of' : name.startsWith('back') ? 'Back-formation from' : 'From';
    return {
      text: cleaned.term ? `${label} ${cleaned.term}` : label,
      parts: cleaned.term ? [cleaned] : [],
      headGloss: tGloss || cleaned.gloss,
    };
  }

  if (name === 'doublet') {
    const terms = positional.slice(1).map((t) => cleanPartToken(t).term).filter(Boolean);
    return {
      text: terms.length > 0 ? `Doublet of ${terms.join(', ')}` : '',
      parts: [],
      headGloss: '',
    };
  }

  if (name === 'univerbation') {
    const terms = positional.slice(1).map(cleanPartToken).filter((x) => x.term);
    return {
      text: terms.length > 0 ? `Univerbation of ${terms.map((t) => t.term).join(' + ')}` : '',
      parts: terms,
      headGloss: '',
    };
  }

  if (name === 'from') {
    return { text: positional.map((p) => cleanPartToken(p).term).filter(Boolean).join(' '), parts: [], headGloss: '' };
  }

  // Unknown templates: omit silently so no ugly {{...}} leaks into UI
  return empty;
}

function extractEnglishEtymologySection(wikitext: string): string {
  // Isolate ==English== section first
  const lines = wikitext.split(/\r?\n/);
  let inEnglish = false;
  const engLines: string[] = [];
  for (const line of lines) {
    if (/^==[^=].*==\s*$/.test(line)) {
      if (/^==\s*English\s*==\s*$/i.test(line)) {
        inEnglish = true;
        continue;
      } else if (inEnglish) {
        break;
      }
    }
    if (inEnglish) engLines.push(line);
  }
  const source = engLines.length > 0 ? engLines : lines;

  // Grab first ===Etymology=== or ===Etymology 1=== section
  let inEty = false;
  const etyLines: string[] = [];
  for (const line of source) {
    if (/^===+\s*Etymology(?:\s+\d+)?\s*===+\s*$/i.test(line)) {
      if (inEty) break; // stop at second etymology block to keep summary concise
      inEty = true;
      continue;
    }
    if (inEty && /^===+[^=]/.test(line)) {
      break;
    }
    if (inEty) {
      etyLines.push(line);
    }
  }
  return etyLines.join('\n').trim();
}

function parseWikitextEtymology(rawSection: string, meaning: string): { etymology: string; breakdown: string } | null {
  if (!rawSection) return null;

  // Remove HTML comments and <ref>...</ref> citations
  let text = rawSection
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '');

  const collectedAffixParts: { term: string; gloss: string }[] = [];
  const collectedOtherParts: { term: string; gloss: string }[] = [];
  let headGloss = '';

  // Iteratively replace innermost {{...}} templates from inside out
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    text = text.replace(/\{\{([^{}]+)\}\}/g, (_match, inner: string) => {
      changed = true;
      const parts = splitTemplateArgs(inner);
      const tmplName = (parts[0] || '').trim().toLowerCase();
      const parsed = renderSingleTemplate(tmplName, parts.slice(1));

      if (
        parsed.parts.length >= 2 &&
        collectedAffixParts.length === 0 &&
        ['ety', 'af', 'affix', 'pre', 'prefix', 'suf', 'suffix', 'conf', 'confix', 'com', 'comp', 'compound', 'blend', 'univerbation'].includes(tmplName)
      ) {
        collectedAffixParts.push(...parsed.parts);
      } else if (
        parsed.parts.length > 0 &&
        ['m', 'm+', 'mention', 'der', 'derived', 'bor', 'borrowed', 'inh', 'inherited'].includes(tmplName)
      ) {
        if (!headGloss && parsed.headGloss && ['der', 'derived', 'bor', 'borrowed', 'inh', 'inherited'].includes(tmplName)) {
          headGloss = parsed.headGloss;
        }
        // Only gather non-English root mentions for fallback breakdown
        const lang = (parts[1] || '').toLowerCase();
        if (tmplName === 'm' || tmplName === 'm+' || tmplName === 'mention') {
          if (lang && lang !== 'en') {
            for (const p of parsed.parts) {
              if (!collectedOtherParts.some((x) => x.term.toLowerCase() === p.term.toLowerCase())) {
                collectedOtherParts.push(p);
              }
            }
          }
        }
      }
      return parsed.text;
    });
    if (!changed) break;
  }

  // Strip wiki links [[target|display]] -> display, bold/italic quotes, bullet prefixes
  text = text
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''([^']+)'''/g, '$1')
    .replace(/''([^']+)''/g, '$1')
    .replace(/^\s*[*#:]+\s*/gm, '')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\n+/g, ' ')
    .trim();

  // Keep it concise and readable (max ~360 chars at a sentence boundary)
  if (text.length > 360) {
    const cut = text.lastIndexOf('.', 340);
    text = (cut > 140 ? text.slice(0, cut + 1) : text.slice(0, 340).trim() + '…');
  }

  // Build Vietnamese-enriched morpheme breakdown formula
  let breakdown = '';
  const sourceParts =
    collectedAffixParts.length >= 2
      ? collectedAffixParts
      : collectedOtherParts.length >= 2
      ? collectedOtherParts.slice(0, 4)
      : [];

  if (sourceParts.length >= 2) {
    const formatted = sourceParts
      .map((p) => formatMorphemePiece(p.term, p.gloss))
      .filter(Boolean);
    if (formatted.length >= 2) {
      const tail = meaning.trim() || headGloss;
      breakdown = `${formatted.join(' + ')}${tail ? ` → ${tail}` : ''}`;
    }
  } else if (collectedOtherParts.length === 1) {
    const p = collectedOtherParts[0];
    const vi = glossMorpheme(p.term);
    const tail = meaning.trim() || headGloss || p.gloss;
    if (vi || p.gloss) {
      breakdown = `Gốc ${p.term.toUpperCase()} (${vi || `“${p.gloss}”`})${tail ? ` → ${tail}` : ''}`;
    }
  }

  if (!text && !breakdown) return null;
  return {
    etymology: text,
    breakdown,
  };
}

async function fetchSingleWiktionaryEtymology(
  word: string,
  meaning: string,
  signal?: AbortSignal
): Promise<OpenEtymologyResult | null> {
  const clean = word.trim().toLowerCase();
  if (!clean || !/[a-z]/.test(clean)) return null;

  const cacheKey = clean;
  if (etymologyCache.has(cacheKey)) {
    const cached = etymologyCache.get(cacheKey);
    if (!cached) return null;
    // Update trailing meaning if user provided one now
    if (cached.breakdown && meaning.trim() && !cached.breakdown.includes(meaning.trim())) {
      const base = cached.breakdown.split('→')[0].trim();
      return { ...cached, breakdown: `${base} → ${meaning.trim()}` };
    }
    return cached;
  }

  const url = `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(
    clean
  )}&prop=wikitext&format=json&origin=*`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    parse?: { title?: string; wikitext?: { '*'?: string } };
  };
  const wikitext = data?.parse?.wikitext?.['*'];
  if (!wikitext) {
    etymologyCache.set(cacheKey, null);
    return null;
  }

  const section = extractEnglishEtymologySection(wikitext);
  if (!section) {
    etymologyCache.set(cacheKey, null);
    return null;
  }

  const parsed = parseWikitextEtymology(section, meaning);
  if (!parsed) {
    etymologyCache.set(cacheKey, null);
    return null;
  }

  // Generate natural Vietnamese explanation (MyMemory open API with instant structural fallback)
  let etymologyVi = parsed.etymology ? translateEtymologyStructureVi(parsed.etymology) : '';
  let breakdown = parsed.breakdown;

  try {
    if (parsed.etymology) {
      const vi = await fetchVietnameseTranslation(parsed.etymology, signal);
      if (vi) etymologyVi = vi;
    }
    // If user hasn't entered a Vietnamese meaning yet and breakdown ends with an English gloss, translate it
    if (breakdown && !meaning.trim() && breakdown.includes('→')) {
      const [head, tail] = breakdown.split('→').map((s) => s.trim());
      if (tail && /^[a-z0-9\s;,.'"-]+$/i.test(tail)) {
        const viTail = await fetchVietnameseTranslation(tail, signal);
        if (viTail) {
          breakdown = `${head} → ${viTail.toLowerCase()}`;
        }
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    if (err instanceof Error && err.name === 'AbortError') throw err;
  }

  const result: OpenEtymologyResult = {
    etymology: parsed.etymology,
    etymologyVi,
    breakdown,
    source: 'wiktionary',
    matchedWord: data?.parse?.title || clean,
  };
  etymologyCache.set(cacheKey, result);
  return result;
}

/**
 * Look up open-source etymology from Wiktionary for any English word or phrase.
 * For multi-word phrases without a dedicated etymology page, falls back to the main content word.
 */
export async function lookupOpenSourceEtymology(
  rawWord: string,
  meaning = '',
  signal?: AbortSignal
): Promise<OpenEtymologyResult | null> {
  const cleaned = rawWord.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length < 2 || !/[a-z]/.test(cleaned)) return null;

  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 1) {
    // Try exact word first, then common lowercase-normalized form
    const bare = cleaned.replace(/^[^a-z'-]+|[^a-z'-]+$/g, '');
    if (!bare) return null;
    const hit = await fetchSingleWiktionaryEtymology(bare, meaning, signal);
    if (hit) return hit;

    // Fallback for inflected words (e.g. "postponed" -> "postpone", "companies" -> "company")
    const candidates = [
      bare.replace(/ies$/, 'y'),
      bare.replace(/es$/, ''),
      bare.replace(/s$/, ''),
      bare.replace(/ied$/, 'y'),
      bare.replace(/ed$/, 'e'),
      bare.replace(/ed$/, ''),
      bare.replace(/ing$/, 'e'),
      bare.replace(/ing$/, ''),
    ].filter((c) => c !== bare && c.length >= 3);

    for (const cand of candidates) {
      const baseHit = await fetchSingleWiktionaryEtymology(cand, meaning, signal);
      if (baseHit) return baseHit;
    }
    return null;
  }

  // Multi-word phrase: try full phrase first if <= 3 words, then richest content word
  if (tokens.length <= 3) {
    const phraseHit = await fetchSingleWiktionaryEtymology(cleaned.replace(/\s+/g, ' '), meaning, signal);
    if (phraseHit) return phraseHit;
  }

  const contentTokens = tokens
    .map((t) => t.replace(/^[^a-z-]+|[^a-z-]+$/g, ''))
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    .sort((a, b) => b.length - a.length);

  for (const tok of contentTokens.slice(0, 2)) {
    const tokHit = await fetchSingleWiktionaryEtymology(tok, meaning, signal);
    if (tokHit) {
      return {
        ...tokHit,
        breakdown: tokHit.breakdown ? `Từ khóa "${tok}": ${tokHit.breakdown}` : '',
      };
    }
  }

  return null;
}
