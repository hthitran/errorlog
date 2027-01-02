let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export interface SpeechSegment {
  id?: string;
  text: string;
  accent?: 'en-US' | 'en-GB';
  rate?: number;
  pitch?: number;
  gender?: 'female' | 'male';
  voiceVariant?: number;
  pauseAfterMs?: number;
}

let activeSequenceRunId = 0;
let activePauseTimer: number | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

const MALE_VOICE_RE =
  /\b(male|man|daniel|alex|fred|oliver|arthur|aaron|tom|lee|david|mark|guy|ryan|christopher|eric|steffan|george|liam|brian|matthew|justin|joey|russell|geraint|andrew|roger)\b/i;
const FEMALE_VOICE_RE =
  /\b(female|woman|girl|samantha|victoria|karen|tessa|moira|fiona|serena|kate|allison|ava|susan|zoe|zira|aria|jenny|ana|sonia|libby|natasha|hazel|clara|emma|olivia|amy|joanna|salli|kimberly|kendra|ivy|nicole|raveena|aditi)\b/i;
const NATURAL_VOICE_RE = /Natural|Google|Aria|Jenny|Guy|Samantha|Daniel|Ryan|Sonia/i;

function rankVoice(v: SpeechSynthesisVoice, accent: 'en-US' | 'en-GB'): number {
  let score = 0;
  if (v.lang === accent) score += 20;
  else if (v.lang.startsWith('en-US') || v.lang.startsWith('en-GB')) score += 10;
  else if (v.lang.startsWith('en')) score += 5;
  if (NATURAL_VOICE_RE.test(v.name)) score += 6;
  return score;
}

function selectVoiceForSegment(
  accent: 'en-US' | 'en-GB',
  gender?: 'female' | 'male',
  voiceVariant = 0
): { voice: SpeechSynthesisVoice | undefined; pitch: number } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: undefined, pitch: 1.0 };
  }
  const allEnglish = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => rankVoice(b, accent) - rankVoice(a, accent));

  if (allEnglish.length === 0) {
    return { voice: undefined, pitch: gender === 'male' ? 0.88 : 1.0 };
  }

  const maleVoices = allEnglish.filter((v) => MALE_VOICE_RE.test(v.name));
  const femaleVoices = allEnglish.filter(
    (v) =>
      !MALE_VOICE_RE.test(v.name) &&
      (FEMALE_VOICE_RE.test(v.name) || /google us english/i.test(v.name))
  );

  if (gender === 'male') {
    if (maleVoices.length > 0) {
      const idx = voiceVariant % maleVoices.length;
      const reusingSame = voiceVariant >= maleVoices.length;
      return {
        voice: maleVoices[idx],
        pitch: reusingSame ? 0.86 : 0.96,
      };
    }
    const fallback = allEnglish[voiceVariant % allEnglish.length];
    return {
      voice: fallback,
      pitch: voiceVariant > 0 ? 0.68 : 0.78,
    };
  }

  if (gender === 'female') {
    if (femaleVoices.length > 0) {
      const idx = voiceVariant % femaleVoices.length;
      const reusingSame = voiceVariant >= femaleVoices.length;
      return {
        voice: femaleVoices[idx],
        pitch: reusingSame ? 1.12 : voiceVariant > 0 ? 1.06 : 1.02,
      };
    }
    const nonMale = allEnglish.filter((v) => !MALE_VOICE_RE.test(v.name));
    const pool = nonMale.length > 0 ? nonMale : allEnglish;
    return {
      voice: pool[voiceVariant % pool.length],
      pitch: voiceVariant > 0 ? 1.14 : 1.06,
    };
  }

  const preferred =
    allEnglish.find((v) => v.lang === accent && NATURAL_VOICE_RE.test(v.name)) ||
    allEnglish.find((v) => v.lang === accent) ||
    allEnglish[0];
  return { voice: preferred, pitch: 1.0 };
}

export function stopSpeaking(): void {
  activeSequenceRunId++;
  if (activePauseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activePauseTimer);
    activePauseTimer = null;
  }
  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Gracefully ignore
    }
  }
}

export function speakEnglish(text: string, accent: 'en-US' | 'en-GB' = 'en-US', rate = 0.95): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    const { voice, pitch } = selectVoiceForSegment(accent);
    utterance.pitch = pitch;
    if (voice) utterance.voice = voice;

    activeUtterance = utterance;
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis failures in restricted sandboxes
  }
}

export function speakEnglishSequence(
  segments: SpeechSegment[],
  callbacks?: {
    onSegmentStart?: (id: string | null) => void;
    onComplete?: () => void;
  }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || segments.length === 0) {
    callbacks?.onSegmentStart?.(null);
    callbacks?.onComplete?.();
    return;
  }
  stopSpeaking();
  const runId = ++activeSequenceRunId;

  const speakAt = (idx: number) => {
    if (runId !== activeSequenceRunId) return;
    if (idx >= segments.length) {
      activeUtterance = null;
      callbacks?.onSegmentStart?.(null);
      callbacks?.onComplete?.();
      return;
    }

    const seg = segments[idx];
    const text = seg.text.trim();
    if (!text) {
      speakAt(idx + 1);
      return;
    }

    callbacks?.onSegmentStart?.(seg.id ?? null);

    try {
      const accent = seg.accent || 'en-US';
      const utterance = new SpeechSynthesisUtterance(text);
      const { voice, pitch } = selectVoiceForSegment(accent, seg.gender, seg.voiceVariant ?? 0);
      utterance.lang = voice?.lang || accent;
      utterance.rate = seg.rate ?? 0.95;
      utterance.pitch = seg.pitch ?? pitch;
      if (voice) utterance.voice = voice;

      const advance = () => {
        if (runId !== activeSequenceRunId) return;
        const pause = seg.pauseAfterMs ?? 0;
        if (pause > 0) {
          activePauseTimer = window.setTimeout(() => {
            activePauseTimer = null;
            speakAt(idx + 1);
          }, pause);
        } else {
          speakAt(idx + 1);
        }
      };

      utterance.onend = advance;
      utterance.onerror = advance;
      activeUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    } catch {
      callbacks?.onSegmentStart?.(null);
      callbacks?.onComplete?.();
    }
  };

  speakAt(0);
}

const SPEAKER_LINE_RE =
  /^\s*(?:\(([MW]\d*)\)\s*[:：\-–]?|(?:(W\d*|Woman(?:\s*\d+)?|Female|Nữ|M\d*|Man(?:\s*\d+)?|Male|Nam|Speaker\s*\d*|Narrator)(?:-[A-Za-z]+)?)\s*[:：])\s*(.*)$/i;
const INLINE_SPEAKER_SPLIT_RE =
  /(?:\r?\n+|\s+(?=(?:\([MW]\d*\)|(?:W\d*|M\d*|Woman(?:\s*\d+)?|Man(?:\s*\d+)?|Female|Male|Nữ|Nam|Speaker\s*\d*)(?:-[A-Za-z]+)?\s*[:：])))/i;

function classifySpeakerTag(rawTag: string): {
  key: string;
  gender: 'female' | 'male' | null;
  label: string;
} {
  const cleaned = rawTag.trim().toUpperCase();
  if (/^(W\d*|WOMAN(?:\s*\d+)?|FEMALE|NỮ)/.test(cleaned)) {
    const numMatch = cleaned.match(/\d+/);
    const short = numMatch ? `W${numMatch[0]}` : 'W';
    return { key: cleaned, gender: 'female', label: short };
  }
  if (/^(M\d*|MAN(?:\s*\d+)?|MALE|NAM)/.test(cleaned)) {
    const numMatch = cleaned.match(/\d+/);
    const short = numMatch ? `M${numMatch[0]}` : 'M';
    return { key: cleaned, gender: 'male', label: short };
  }
  return { key: cleaned, gender: null, label: rawTag.trim() };
}

export function parseListeningTranscriptSegments(
  transcript: string,
  part: string,
  accent: 'en-US' | 'en-GB' = 'en-US',
  rate = 0.95
): SpeechSegment[] {
  const rawChunks = transcript
    .split(INLINE_SPEAKER_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawChunks.length === 0) return [];

  const femaleKeys: string[] = [];
  const maleKeys: string[] = [];
  let prevSpeaker: { gender: 'female' | 'male'; variant: number; label: string } = {
    gender: 'female',
    variant: 0,
    label: 'W',
  };

  const parsedTurns: {
    text: string;
    hasExplicitSpeaker: boolean;
    gender: 'female' | 'male';
    variant: number;
    label: string;
  }[] = [];

  for (let i = 0; i < rawChunks.length; i++) {
    const chunk = rawChunks[i];
    const match = chunk.match(SPEAKER_LINE_RE);
    if (match) {
      const rawTag = match[1] || match[2] || '';
      const spokenText = (match[3] || '').trim();
      if (!spokenText) continue;

      const info = classifySpeakerTag(rawTag);
      const gender: 'female' | 'male' =
        info.gender ?? (prevSpeaker.gender === 'female' ? 'male' : 'female');
      const pool = gender === 'female' ? femaleKeys : maleKeys;
      let variant = pool.indexOf(info.key);
      if (variant === -1) {
        pool.push(info.key);
        variant = pool.length - 1;
      }
      prevSpeaker = { gender, variant, label: info.label };
      parsedTurns.push({
        text: spokenText,
        hasExplicitSpeaker: true,
        gender,
        variant,
        label: info.label,
      });
    } else {
      parsedTurns.push({
        text: chunk,
        hasExplicitSpeaker: false,
        gender: prevSpeaker.gender,
        variant: prevSpeaker.variant,
        label: prevSpeaker.label,
      });
    }
  }

  if (parsedTurns.length === 0) return [];

  // Part 4 always uses 1 single consistent voice (respecting M:/W: gender if provided, never speaking tags)
  if (part === 'Part 4') {
    const firstTagged = parsedTurns.find((t) => t.hasExplicitSpeaker);
    const singleGender: 'female' | 'male' = firstTagged ? firstTagged.gender : 'female';
    return parsedTurns.map((t, idx) => ({
      id: `${singleGender}:1`,
      text: t.text,
      accent,
      rate,
      gender: singleGender,
      voiceVariant: 0,
      pauseAfterMs: idx === parsedTurns.length - 1 ? 0 : 280,
    }));
  }

  // Part 3 uses 2-3 voices cleanly
  if (part === 'Part 3') {
    const hasAnyExplicit = parsedTurns.some((t) => t.hasExplicitSpeaker);
    return parsedTurns.map((t, idx) => {
      const gender: 'female' | 'male' = hasAnyExplicit
        ? t.gender
        : idx % 2 === 0
        ? 'male'
        : 'female';
      const variant = hasAnyExplicit ? t.variant : 0;
      const label = hasAnyExplicit ? t.label : gender === 'female' ? 'W' : 'M';
      return {
        id: `${gender}:${label}`,
        text: t.text,
        accent,
        rate,
        gender,
        voiceVariant: variant,
        pauseAfterMs: idx === parsedTurns.length - 1 ? 0 : 380,
      };
    });
  }

  // Part 1 / Part 2 fallback
  return parsedTurns.map((t, idx) => ({
    id: `${t.gender}:${t.label}`,
    text: t.text,
    accent,
    rate,
    gender: t.hasExplicitSpeaker ? t.gender : undefined,
    voiceVariant: t.hasExplicitSpeaker ? t.variant : 0,
    pauseAfterMs: idx === parsedTurns.length - 1 ? 0 : 300,
  }));
}

export function speakListeningTranscript(
  transcript: string,
  part: string,
  accent: 'en-US' | 'en-GB' = 'en-US',
  rate = 0.95,
  callbacks?: {
    onSegmentStart?: (id: string | null) => void;
    onComplete?: () => void;
  }
): void {
  const segments = parseListeningTranscriptSegments(transcript, part, accent, rate);
  if (segments.length === 0) {
    callbacks?.onSegmentStart?.(null);
    callbacks?.onComplete?.();
    return;
  }
  speakEnglishSequence(segments, callbacks);
}

export function playSoftSound(type: 'flip' | 'good' | 'oops' | 'celebrate' | 'pop', enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (freq: number, start: number, duration: number, vol = 0.06, wave: OscillatorType = 'sine', endFreq?: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };

  try {
    if (type === 'flip') {
      playTone(420, now, 0.09, 0.045, 'sine', 590);
    } else if (type === 'pop') {
      playTone(520, now, 0.08, 0.04, 'triangle', 760);
    } else if (type === 'good') {
      playTone(523.25, now, 0.12, 0.055, 'sine');
      playTone(659.25, now + 0.07, 0.16, 0.055, 'sine');
    } else if (type === 'oops') {
      playTone(290, now, 0.14, 0.045, 'triangle', 220);
    } else if (type === 'celebrate') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, now + i * 0.075, 0.22, 0.055, 'sine'));
    }
  } catch {
    // Ignore audio context errors
  }
}
