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

export function speakEnglish(text: string, accent: 'en-US' | 'en-GB' = 'en-US', rate = 0.95): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang === accent && /Google|Samantha|Daniel|Natural/i.test(v.name)) ||
      voices.find((v) => v.lang === accent) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis failures in restricted sandboxes
  }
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
