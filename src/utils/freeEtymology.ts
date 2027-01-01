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
  'fro-nor': 'Old Northern French',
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
const wikitextCache = new Map<string, string | null>();
const viTranslationCache = new Map<string, string>();

const DEEP_ORIGIN_LANG_RE =
  /\b(Latin|Greek|Ancient Greek|Old English|Middle English|Old French|Middle French|Old Northern French|Anglo-Norman|Norman|French|German|Middle High German|Old High German|Old Norse|Dutch|Middle Dutch|Italian|Spanish|Portuguese|Arabic|Sanskrit|Persian|Hebrew|Proto-Indo-European|Proto-Germanic|Proto-Italic|Proto-Hellenic|Proto-West Germanic|Proto-Celtic|Scots|Welsh|Irish)\b/i;

const SHORT_ORIGIN_LANG_CODES = new Set([
  'la', 'la-med', 'la-ecc', 'la-lat', 'la-vul', 'la-new', 'la-ren',
  'grc', 'el', 'gkm', 'ine-pro', 'itc-pro', 'gem-pro', 'gmw-pro', 'grk-pro',
  'fro', 'fro-nor', 'frm', 'fr', 'xno', 'nrf',
  'enm', 'ang', 'non', 'goh', 'gmh', 'de', 'nl', 'dum',
  'it', 'es', 'pt', 'ar', 'fa', 'sa', 'he',
]);

function stripMacrons(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z\s-]/g, '')
    .trim();
}

/**
 * Returns true if a stored etymology/mnemonic looks like a shallow English surface split
 * (e.g. "From compost + -able" / "COMPOST + -ABLE (có thể)") with no historical root language.
 */
export function isShallowEtymology(etymology?: string, mnemonic?: string): boolean {
  const ety = (etymology || '').trim();
  const mn = (mnemonic || '').trim();
  if (!ety) return false; // Missing etymology is handled separately
  if (DEEP_ORIGIN_LANG_RE.test(ety)) return false;
  if (ety.length >= 110) return false;
  if (/^from\s+[^+]+\s*\+\s*[^+]+/i.test(ety)) return true;
  if (/\+/.test(ety) && ety.length < 95) return true;
  if (mn && /^[A-Z][A-Z-]+(?:\s*\([^)]+\))?\s*\+\s*-[A-Z]+/u.test(mn)) return true;
  return false;
}

/**
 * Rough score for comparing how deeply decomposed a mnemonic/breakdown string is.
 * Prevents shallow Wiktionary splits (e.g. "AMBIENT + -ENCE") from overwriting deeper splits.
 */
export function breakdownDepthScore(breakdown?: string): number {
  const s = (breakdown || '').trim();
  if (!s) return 0;
  const lhs = s.split('→')[0].trim();
  const parts = lhs.split('+').map((p) => p.trim()).filter(Boolean);
  let score = parts.length;
  if (s.includes('[qua ')) score += 2;
  if (parts.some((p) => /\([^)]+\)/.test(p))) score += 1;
  return score;
}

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
  [/\bOld Northern French\b/gi, 'tiếng Pháp miền Bắc cổ'],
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
  // Drop leftover <...> tags and nested angle markers (e.g. >>)
  s = s.replace(/<[^>]*>/g, '').replace(/[<>]+/g, '').trim();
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

  // Modern Wiktionary {{ety|en|:af|un-<id:negative>|precedent|-ed|text=+}} & {{etymon|en|:bor|la:accommodātus|tree=1}}
  if (name === 'ety' || name === 'etymon') {
    const rawParts = positional.slice(1); // skip target lang ("en")
    const op = rawParts[0]?.startsWith(':') ? rawParts[0].slice(1).toLowerCase() : '';
    const terms = (op ? rawParts.slice(1) : rawParts)
      .filter((p) => p && !p.startsWith(':') && p !== '--' && p !== '-')
      .map(cleanPartToken)
      .filter((p) => p.term);

    if (terms.length === 0) return empty;
    const formatEtyDisplay = (p: { term: string; gloss: string }) => {
      const m = p.term.match(/^([a-z]{2,3}(?:-[a-z]{2,4})?):(.+)$/i);
      const displayTerm = m && LANG_NAMES[m[1].toLowerCase()] ? `${langLabel(m[1])} ${m[2].trim()}` : p.term;
      return p.gloss ? `${displayTerm} (“${p.gloss}”)` : displayTerm;
    };
    const isAffix = ['af', 'affix', 'pre', 'prefix', 'suf', 'suffix', 'conf', 'confix', 'com', 'comp', 'compound', 'blend', 'surf'].includes(op);
    if (isAffix || terms.length >= 2) {
      const rendered = terms.map(formatEtyDisplay).join(' + ');
      return {
        text: `From ${rendered}`,
        parts: terms,
        headGloss: tGloss,
      };
    }
    const lang = terms[0]?.term && LANG_NAMES[terms[0].term.toLowerCase()] ? langLabel(terms[0].term) : '';
    if (lang && terms[1]) {
      return {
        text: `From ${lang} ${formatEtyDisplay(terms[1])}`,
        parts: [terms[1]],
        headGloss: terms[1].gloss || tGloss,
      };
    }
    return {
      text: `From ${formatEtyDisplay(terms[0])}`,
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

function extractLangSectionLines(wikitext: string, langName: string, strict = false): string[] {
  const lines = wikitext.split(/\r?\n/);
  const headerRe = new RegExp(`^==\\s*${langName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*==\\s*$`, 'i');
  let inLang = false;
  const out: string[] = [];
  for (const line of lines) {
    if (/^==[^=].*==\s*$/.test(line)) {
      if (headerRe.test(line)) {
        inLang = true;
        continue;
      } else if (inLang) {
        break;
      }
    }
    if (inLang) out.push(line);
  }
  if (out.length > 0) return out;
  return strict ? [] : lines;
}

function extractEtymologyBlock(sectionLines: string[]): string {
  let inEty = false;
  const etyLines: string[] = [];
  for (const line of sectionLines) {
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

function extractInflectionRedirect(sectionLines: string[], langCode: string): string {
  const joined = sectionLines.join('\n');
  const target = langCode.toLowerCase();
  const re = /\{\{\s*(?:inflection of|infl of|alt form|alt|alternative form of|alternative spelling of|form of)\s*\|\s*([^|]+)\|\s*([^|}]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(joined)) !== null) {
    const code = (m[1] || '').trim().toLowerCase();
    if (code === target || (target === 'la' && code.startsWith('la'))) {
      const lemma = cleanPartToken(m[2] || '').term;
      const ascii = stripMacrons(lemma).toLowerCase();
      if (ascii && ascii.length >= 2) return ascii;
    }
  }
  return '';
}

interface ForeignLemmaCandidate {
  term: string;
  ascii: string;
  lang: string;
  isMention: boolean;
}

interface ParsedEtySection {
  etymology: string;
  breakdown: string;
  affixParts: { term: string; gloss: string }[];
  inlineRootParts: { term: string; gloss: string }[];
  baseWordCandidates: string[];
  foreignLemmas: ForeignLemmaCandidate[];
  headGloss: string;
  hasDeepOrigin: boolean;
}

function parseWikitextEtymology(rawSection: string, meaning: string): ParsedEtySection | null {
  if (!rawSection) return null;

  // Remove HTML comments and <ref>...</ref> citations
  let text = rawSection
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '');

  const collectedAffixParts: { term: string; gloss: string }[] = [];
  const collectedOtherParts: { term: string; gloss: string }[] = [];
  const inlineRootParts: { term: string; gloss: string }[] = [];
  const foreignLemmas: ForeignLemmaCandidate[] = [];
  let headGloss = '';
  let hasDeepOrigin = false;

  const pushForeignLemma = (rawTerm: string, langRaw: string, isMention: boolean) => {
    const lang = langRaw.trim().toLowerCase();
    if (!lang || lang === 'en') return;
    if (SHORT_ORIGIN_LANG_CODES.has(lang)) hasDeepOrigin = true;
    const cleaned = cleanPartToken(rawTerm).term;
    if (!cleaned || cleaned.startsWith('*') || cleaned.startsWith('-')) return;
    const ascii = stripMacrons(cleaned).toLowerCase();
    if (!ascii || ascii.length < 3) return;
    if (lang === 'la' || lang.startsWith('la-') || lang === 'grc') {
      const normalizedLang = lang.startsWith('la') ? 'la' : 'grc';
      if (!foreignLemmas.some((x) => x.ascii === ascii && x.lang === normalizedLang)) {
        foreignLemmas.push({ term: cleaned, ascii, lang: normalizedLang, isMention });
      }
    }
  };

  // Detect explicit inline root sums like "{{m|la|com-|...}} (ultimately from ...) + {{m|la|pleō}}"
  const inlineSumMatches = rawSection.match(
    /\{\{(?:m|m\+|mention|der|derived|bor|borrowed|inh|inherited)\s*\|\s*(?:[a-z-]+\|)?(?:la|grc)[a-z-]*\|[^{}]+\}\}(?:(?:\s*\([^()]*?(?:\{\{[^{}]+\}\}[^()]*?)*\))?\s*\+\s*\{\{(?:m|m\+|mention|der|derived)\s*\|\s*(?:[a-z-]+\|)?(?:la|grc)[a-z-]*\|[^{}]+\}\}){1,3}/gi
  );
  if (inlineSumMatches && inlineSumMatches.length > 0) {
    const bestSum = inlineSumMatches[inlineSumMatches.length - 1];
    const tmplPieces = bestSum.match(/\{\{[^{}]+\}\}/g) || [];
    for (const tp of tmplPieces) {
      const inner = tp.slice(2, -2);
      const parts = splitTemplateArgs(inner);
      const tmplName = (parts[0] || '').trim().toLowerCase();
      const parsed = renderSingleTemplate(tmplName, parts.slice(1));
      if (parsed.parts[0]?.term) {
        const cleanTerm = parsed.parts[0].term;
        // Skip unrelated parenthetical PIE annotations when they aren't direct Latin/Greek constituents
        if (!cleanTerm.startsWith('*')) {
          inlineRootParts.push(parsed.parts[0]);
        }
      }
    }
  }

  // Iteratively replace innermost {{...}} templates from inside out
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    text = text.replace(/\{\{([^{}]+)\}\}/g, (_match, inner: string) => {
      changed = true;
      const parts = splitTemplateArgs(inner);
      const tmplName = (parts[0] || '').trim().toLowerCase();
      const parsed = renderSingleTemplate(tmplName, parts.slice(1));

      if ((tmplName === 'ety' || tmplName === 'etymon') && parsed.parts.length > 0) {
        for (const p of parsed.parts) {
          const langTerm = p.term.match(/^([a-z]{2,3}(?:-[a-z]{2,4})?):(.+)$/i);
          if (langTerm) {
            pushForeignLemma(langTerm[2], langTerm[1], true);
          }
        }
      }

      if (
        parsed.parts.length >= 2 &&
        collectedAffixParts.length === 0 &&
        ['ety', 'etymon', 'af', 'affix', 'pre', 'prefix', 'suf', 'suffix', 'conf', 'confix', 'com', 'comp', 'compound', 'blend', 'univerbation', 'surf', 'surface analysis'].includes(tmplName)
      ) {
        collectedAffixParts.push(...parsed.parts);
      } else if (
        parsed.parts.length > 0 &&
        ['m', 'm+', 'mention', 'der', 'derived', 'bor', 'borrowed', 'inh', 'inherited', 'lbor', 'slbor'].includes(tmplName)
      ) {
        const isDeriv = ['der', 'derived', 'bor', 'borrowed', 'inh', 'inherited', 'lbor', 'slbor'].includes(tmplName);
        if (!headGloss && parsed.headGloss && isDeriv) {
          headGloss = parsed.headGloss;
        }
        const lang = (isDeriv ? parts[2] : parts[1]) || '';
        const termArg = (isDeriv ? parts[3] : parts[2]) || '';
        if (lang && lang.toLowerCase() !== 'en') {
          if (termArg && termArg !== '-') {
            pushForeignLemma(termArg, lang, !isDeriv);
          } else if (SHORT_ORIGIN_LANG_CODES.has(lang.trim().toLowerCase())) {
            hasDeepOrigin = true;
          }
        }
        if (!isDeriv && lang && lang.trim().toLowerCase() !== 'en') {
          for (const p of parsed.parts) {
            if (!collectedOtherParts.some((x) => x.term.toLowerCase() === p.term.toLowerCase())) {
              collectedOtherParts.push(p);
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

  if (DEEP_ORIGIN_LANG_RE.test(text)) {
    hasDeepOrigin = true;
  }

  // Fallback: detect plain-text "From word1 + word2" if no affix template was parsed
  if (collectedAffixParts.length === 0) {
    const plainAffixMatch = text.match(/^(?:From\s+)?([a-z][a-z-]{1,22}(?:\s*\+\s*[a-z-]{2,22}){1,3})\b/i);
    if (plainAffixMatch) {
      const bits = plainAffixMatch[1]
        .split('+')
        .map((s) => s.trim())
        .filter(Boolean);
      if (bits.length >= 2) {
        for (const b of bits) {
          collectedAffixParts.push({ term: b, gloss: '' });
        }
      }
    }
  }

  // Keep each single-hop text concise and readable (max ~340 chars at a sentence boundary)
  if (text.length > 340) {
    const cut = text.lastIndexOf('.', 320);
    text = cut > 120 ? text.slice(0, cut + 1) : text.slice(0, 320).trim() + '…';
  }

  // Collect English base word candidates for Hop 2 when Hop 1 is an affix split
  const baseWordCandidates: string[] = [];
  for (const p of collectedAffixParts) {
    const t = p.term.trim();
    if (!t || t.startsWith('-') || t.endsWith('-')) continue;
    const clean = stripMacrons(t).toLowerCase();
    if (clean.length >= 3 && !STOP_WORDS.has(clean) && !baseWordCandidates.includes(clean)) {
      baseWordCandidates.push(clean);
    }
  }
  baseWordCandidates.sort((a, b) => b.length - a.length);

  foreignLemmas.sort((a, b) => {
    const score = (x: ForeignLemmaCandidate) => {
      let s = 0;
      if (x.lang === 'la') s += 4;
      if (x.lang === 'grc') s += 3;
      if (x.isMention) s += 3;
      if (/(?:ere|are|ire|ari|eri|iri|o|or)$/i.test(x.ascii)) s += 2;
      return s;
    };
    return score(b) - score(a);
  });

  // Build Vietnamese-enriched morpheme breakdown formula for this hop
  let breakdown = '';
  const sourceParts =
    inlineRootParts.length >= 2
      ? inlineRootParts
      : collectedAffixParts.length >= 2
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
    affixParts: collectedAffixParts,
    inlineRootParts: inlineRootParts.length >= 2 ? inlineRootParts : collectedOtherParts.length >= 2 ? collectedOtherParts.slice(0, 4) : [],
    baseWordCandidates,
    foreignLemmas,
    headGloss,
    hasDeepOrigin,
  };
}

async function fetchPageWikitext(
  pageTitle: string,
  signal?: AbortSignal
): Promise<{ title: string; wikitext: string; transientError?: boolean } | null> {
  const key = pageTitle.trim().toLowerCase();
  if (!key) return null;
  if (wikitextCache.has(key)) {
    const cached = wikitextCache.get(key);
    return cached ? { title: pageTitle.trim(), wikitext: cached } : null;
  }

  const url = `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(
    key
  )}&prop=wikitext&format=json&origin=*`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { signal });
    if (res.status === 429 && attempt === 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 900);
        if (signal) {
          signal.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              reject(new DOMException('Aborted', 'AbortError'));
            },
            { once: true }
          );
        }
      });
      continue;
    }
    if (!res.ok) {
      return { title: key, wikitext: '', transientError: true };
    }

    let data: {
      error?: { code?: string };
      parse?: { title?: string; wikitext?: { '*'?: string } };
    };
    try {
      data = (await res.json()) as typeof data;
    } catch {
      return { title: key, wikitext: '', transientError: true };
    }

    const wikitext = data?.parse?.wikitext?.['*'];
    if (!wikitext) {
      if (data?.error?.code === 'missingtitle') {
        wikitextCache.set(key, null);
        return null;
      }
      return { title: key, wikitext: '', transientError: true };
    }
    wikitextCache.set(key, wikitext);
    return { title: data?.parse?.title || key, wikitext };
  }

  return { title: key, wikitext: '', transientError: true };
}

interface ForeignRootTrace {
  langLabel: string;
  lemma: string;
  etymology: string;
  affixParts: { term: string; gloss: string }[];
  formattedParts: string[];
}

/**
 * Hop 3: Fetch a Latin or Ancient Greek lemma's own ===Etymology=== section on Wiktionary.
 * Handles macron stripping ("compōnō" -> "compono") and follows one {{inflection of|...}}
 * redirect (e.g. "componere" -> "compōnō" -> "con- + pōnō").
 */
async function fetchForeignRootEtymology(
  candidate: ForeignLemmaCandidate,
  signal?: AbortSignal
): Promise<ForeignRootTrace | null> {
  const langName = candidate.lang === 'grc' ? 'Ancient Greek' : 'Latin';
  const visited = new Set<string>();
  let currentAscii = candidate.ascii;
  let displayLemma = candidate.term;

  for (let step = 0; step < 2; step++) {
    if (!currentAscii || visited.has(currentAscii)) break;
    visited.add(currentAscii);

    const page = await fetchPageWikitext(currentAscii, signal);
    if (!page || page.transientError || !page.wikitext) break;

    const sectionLines = extractLangSectionLines(page.wikitext, langName, true);
    if (sectionLines.length === 0) break;

    const etyBlock = extractEtymologyBlock(sectionLines);
    if (etyBlock) {
      const parsed = parseWikitextEtymology(etyBlock, '');
      if (parsed && (parsed.affixParts.length >= 2 || parsed.inlineRootParts.length >= 2 || parsed.etymology)) {
        const partsForFormat = parsed.affixParts.length >= 2 ? parsed.affixParts : parsed.inlineRootParts;
        const formattedParts = partsForFormat
          .map((p) => formatMorphemePiece(p.term, p.gloss))
          .filter(Boolean);
        return {
          langLabel: langName,
          lemma: displayLemma,
          etymology: parsed.etymology,
          affixParts: partsForFormat,
          formattedParts,
        };
      }
    }

    // No ===Etymology=== on this form: check for inflection/alt redirect (e.g. componere -> compono)
    const redirect = extractInflectionRedirect(sectionLines, candidate.lang);
    if (!redirect || visited.has(redirect)) break;
    displayLemma = redirect;
    currentAscii = redirect;
  }

  return null;
}

function mergeDeepBreakdown(
  hop1: ParsedEtySection,
  hop2: ParsedEtySection | null,
  hop2Word: string,
  foreignTrace: ForeignRootTrace | null,
  meaning: string
): string {
  const hasHop1Affix = hop1.affixParts.length >= 2;
  // Do NOT leak Hop 2's standalone gloss (e.g. "compost" -> fertilizer) onto an affixed word like "compostable"
  const tail = meaning.trim() || hop1.headGloss || (!hasHop1Affix ? hop2?.headGloss || '' : '');
  const hasForeignAffix = Boolean(foreignTrace && foreignTrace.formattedParts.length >= 2);
  const hop2SubParts =
    hop2 && hop2.inlineRootParts.length >= 2
      ? hop2.inlineRootParts
      : hop2 && hop2.affixParts.length >= 2
      ? hop2.affixParts
      : [];

  // Case 1: Hop 1 is an English affix split like "compost + -able", "comply + -ance", or "correspond + -ence"
  if (hasHop1Affix && hop2Word) {
    const h2Formatted = hop2SubParts.map((p) => formatMorphemePiece(p.term, p.gloss)).filter(Boolean);
    const chosenCoreParts = hasForeignAffix
      ? foreignTrace!.formattedParts
      : h2Formatted.length >= 2
      ? h2Formatted
      : [];

    if (chosenCoreParts.length >= 2) {
      const deepCore = `${chosenCoreParts.join(' + ')} [qua ${hop2Word}]`;
      const mergedParts = hop1.affixParts.map((p) => {
        const clean = stripMacrons(p.term).toLowerCase();
        if (clean === hop2Word.toLowerCase()) return deepCore;
        return formatMorphemePiece(p.term, p.gloss);
      });
      return `${mergedParts.filter(Boolean).join(' + ')}${tail ? ` → ${tail}` : ''}`;
    }
  }

  // Case 2: Word has a direct Latin/Greek etymology (e.g. ubiquitous -> ubiquity + -ous, sustain -> sub- + teneō)
  if (hasForeignAffix) {
    if (hasHop1Affix) {
      const stemIdx = hop1.affixParts.findIndex((p) => !p.term.startsWith('-') && !p.term.endsWith('-'));
      if (stemIdx >= 0) {
        const merged = hop1.affixParts.map((p, idx) =>
          idx === stemIdx
            ? foreignTrace!.formattedParts.join(' + ')
            : formatMorphemePiece(p.term, p.gloss)
        );
        return `${merged.filter(Boolean).join(' + ')}${tail ? ` → ${tail}` : ''}`;
      }
    }
    return `${foreignTrace!.formattedParts.join(' + ')}${tail ? ` → ${tail}` : ''}`;
  }

  // Case 3: Fall back to Hop 1 breakdown (or Hop 2 if Hop 1 was empty)
  if (hop1.breakdown) return hop1.breakdown;
  if (hop2?.breakdown) return hop2.breakdown;
  return '';
}

function deriveBaseWordCandidates(word: string): { base: string; suffix: string }[] {
  const out: { base: string; suffix: string }[] = [];
  const push = (base: string, suffix: string) => {
    if (base.length >= 3 && base !== word && !out.some((x) => x.base === base)) {
      out.push({ base, suffix });
    }
  };
  if (word.endsWith('ibility')) push(word.slice(0, -7) + 'ible', '-ity');
  if (word.endsWith('ability')) push(word.slice(0, -7) + 'able', '-ity');
  if (word.endsWith('ily')) push(word.slice(0, -3) + 'y', '-ly');
  if (word.endsWith('ness')) push(word.slice(0, -4), '-ness');
  if (word.endsWith('ment')) push(word.slice(0, -4), '-ment');
  if (word.endsWith('ly')) push(word.slice(0, -2), '-ly');
  if (word.endsWith('ity')) {
    push(word.slice(0, -3), '-ity');
    push(word.slice(0, -3) + 'e', '-ity');
  }
  if (word.endsWith('ation')) {
    push(word.slice(0, -5) + 'e', '-ation');
    push(word.slice(0, -5) + 'ate', '-ion');
  }
  if (word.endsWith('tion')) push(word.slice(0, -4), '-tion');
  if (word.endsWith('ance')) {
    push(word.slice(0, -4) + 'ant', '-ce');
    push(word.slice(0, -4), '-ance');
    push(word.slice(0, -4) + 'y', '-ance');
  }
  if (word.endsWith('ence')) {
    push(word.slice(0, -4) + 'ent', '-ce');
    push(word.slice(0, -4), '-ence');
    push(word.slice(0, -4) + 'e', '-ence');
  }
  return out;
}

async function fetchSingleWiktionaryEtymology(
  word: string,
  meaning: string,
  signal?: AbortSignal,
  depth = 0
): Promise<OpenEtymologyResult | null> {
  const clean = word.trim().toLowerCase();
  if (!clean || !/[a-z]/.test(clean)) return null;

  const cacheKey = clean;
  if (etymologyCache.has(cacheKey)) {
    const cached = etymologyCache.get(cacheKey);
    if (!cached) return null;
    if (cached.breakdown && meaning.trim() && !cached.breakdown.includes(meaning.trim())) {
      const base = cached.breakdown.split('→')[0].trim();
      return { ...cached, breakdown: `${base} → ${meaning.trim()}` };
    }
    return cached;
  }

  // HOP 1: Target English word
  const hop1Page = await fetchPageWikitext(clean, signal);
  if (!hop1Page) {
    etymologyCache.set(cacheKey, null);
    return null;
  }
  if (hop1Page.transientError || !hop1Page.wikitext) {
    return null; // Do not cache transient/rate-limit errors
  }

  const hop1Lines = extractLangSectionLines(hop1Page.wikitext, 'English', false);
  const hop1Section = extractEtymologyBlock(hop1Lines);
  const hop1 = hop1Section ? parseWikitextEtymology(hop1Section, meaning) : null;

  // Fallback when Wiktionary omits ===Etymology=== on derived words (e.g. eligibility, reliability):
  // peel the English derivational suffix once and inherit its stem's deep Wiktionary etymology!
  if (!hop1 && depth === 0) {
    for (const { base, suffix } of deriveBaseWordCandidates(clean)) {
      const stemRes = await fetchSingleWiktionaryEtymology(base, '', signal, 1);
      if (stemRes) {
        const suffixVi = glossMorpheme(suffix) || suffix;
        const head = stemRes.breakdown ? stemRes.breakdown.split('→')[0].trim() : '';
        const mergedBreakdown = head
          ? `${head} [qua ${base}] + ${suffix.toUpperCase()} (${suffixVi})${meaning.trim() ? ` → ${meaning.trim()}` : ''}`
          : '';
        const etyEn = `From ${base} + ${suffix}. · ${base}: ${stemRes.etymology}`.slice(0, 520).trim();
        const etyVi = stemRes.etymologyVi
          ? `Từ ${base} + ${suffix}. · ${base}: ${stemRes.etymologyVi}`
          : translateEtymologyStructureVi(etyEn);
        const derivedRes: OpenEtymologyResult = {
          etymology: etyEn,
          etymologyVi: etyVi,
          breakdown: mergedBreakdown,
          source: 'wiktionary',
          matchedWord: hop1Page.title || clean,
        };
        etymologyCache.set(cacheKey, derivedRes);
        return derivedRes;
      }
    }
    etymologyCache.set(cacheKey, null);
    return null;
  }

  if (!hop1) {
    etymologyCache.set(cacheKey, null);
    return null;
  }

  // HOP 2: If Hop 1 is a shallow English affix split (e.g. "compost + -able", "comply + -ance",
  // "correspond + -ence"), recursively inspect the base English word!
  let hop2: ParsedEtySection | null = null;
  let hop2Word = '';
  const shouldInspectHop2 =
    hop1.baseWordCandidates.length > 0 && (!hop1.hasDeepOrigin || hop1.affixParts.length >= 2);
  if (shouldInspectHop2) {
    for (const cand of hop1.baseWordCandidates.slice(0, 2)) {
      if (cand === clean) continue;
      const candPage = await fetchPageWikitext(cand, signal);
      if (!candPage || candPage.transientError || !candPage.wikitext) continue;
      const candLines = extractLangSectionLines(candPage.wikitext, 'English', true);
      const candSection = extractEtymologyBlock(candLines);
      if (!candSection) continue;
      const parsedCand = parseWikitextEtymology(candSection, '');
      if (
        parsedCand &&
        (parsedCand.inlineRootParts.length >= 2 ||
          parsedCand.hasDeepOrigin ||
          parsedCand.foreignLemmas.length > 0 ||
          parsedCand.affixParts.length >= 2)
      ) {
        hop2 = parsedCand;
        hop2Word = cand;
        break;
      }
    }
  }

  // HOP 3: Skip unnecessary extra API roundtrip if Hop 2 already gave a multi-part inline Latin root (e.g. com- + pleo, sub- + teneo)
  let foreignTrace: ForeignRootTrace | null = null;
  const alreadyHasHop2Inline = Boolean(hop2 && hop2.inlineRootParts.length >= 2);
  if (!alreadyHasHop2Inline) {
    const lemmaPool: ForeignLemmaCandidate[] = [];
    for (const src of [hop2?.foreignLemmas || [], hop1.foreignLemmas]) {
      for (const lem of src) {
        if (!lemmaPool.some((x) => x.ascii === lem.ascii && x.lang === lem.lang)) {
          lemmaPool.push(lem);
        }
      }
    }

    for (const cand of lemmaPool.slice(0, 2)) {
      const traced = await fetchForeignRootEtymology(cand, signal);
      if (traced && traced.formattedParts.length >= 2) {
        foreignTrace = traced;
        break;
      }
      if (traced && !foreignTrace) {
        foreignTrace = traced;
      }
    }
  }

  // Compose deep multi-hop English etymology lineage
  const enParts: string[] = [];
  if (hop1.etymology) enParts.push(hop1.etymology);
  if (hop2?.etymology && hop2Word) {
    enParts.push(`${hop2Word}: ${hop2.etymology}`);
  }
  if (foreignTrace && foreignTrace.etymology) {
    enParts.push(`${foreignTrace.langLabel} ${foreignTrace.lemma}: ${foreignTrace.etymology}`);
  }
  const fullEtymology = enParts.join(' · ').slice(0, 520).trim();

  // Merge deep root breakdown formula
  let breakdown = mergeDeepBreakdown(hop1, hop2, hop2Word, foreignTrace, meaning);

  // Translate each hop separately via MyMemory so nothing gets clipped by the 500-char limit
  let etymologyVi = fullEtymology ? translateEtymologyStructureVi(fullEtymology) : '';
  try {
    if (enParts.length > 0) {
      const viSegments: string[] = [];
      for (const seg of enParts) {
        const viSeg = await fetchVietnameseTranslation(seg, signal);
        if (viSeg) viSegments.push(viSeg);
      }
      if (viSegments.length > 0) {
        etymologyVi = viSegments.join(' · ');
      }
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
    etymology: fullEtymology,
    etymologyVi,
    breakdown,
    source: 'wiktionary',
    matchedWord: hop1Page.title || clean,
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
