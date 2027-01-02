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
  pauseAfterMs?: number;
}

let activeSequenceRunId = 0;
let activePauseTimer: number | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;

function pickEnglishVoice(accent: 'en-US' | 'en-GB'): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === accent && /Google|Samantha|Daniel|Natural/i.test(v.name)) ||
    voices.find((v) => v.lang === accent) ||
    voices.find((v) => v.lang.startsWith('en'))
  );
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
    utterance.pitch = 1.0;

    const preferred = pickEnglishVoice(accent);
    if (preferred) utterance.voice = preferred;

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
      utterance.lang = accent;
      utterance.rate = seg.rate ?? 0.95;
      utterance.pitch = 1.0;
      const preferred = pickEnglishVoice(accent);
      if (preferred) utterance.voice = preferred;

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
