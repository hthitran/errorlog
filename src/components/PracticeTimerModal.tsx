import React, { useEffect, useState } from 'react';
import { Clock, Pause, Play, RotateCcw, Save, Timer, Waves, X } from 'lucide-react';
import type { PracticeScope } from '../types/toeic';
import { FocusOceanCanvas } from './FocusOceanCanvas';
import { PixelFishMascot } from './PixelFishMascot';

export type TimerMode = 'stopwatch' | 'countdown';

export const RECOMMENDED_MINUTES_BY_SCOPE: Record<PracticeScope, number> = {
  'Full Test (L&R)': 120,
  'Listening (P1–P4)': 45,
  'Reading (P5–P7)': 75,
  'Part 1': 5,
  'Part 2': 10,
  'Part 3': 18,
  'Part 4': 14,
  'Part 5': 12,
  'Part 6': 8,
  'Part 7': 55,
};

const QUICK_SCOPES: { scope: PracticeScope; label: string; minutes: number }[] = [
  { scope: 'Full Test (L&R)', label: 'Full Test', minutes: 120 },
  { scope: 'Listening (P1–P4)', label: 'Listening', minutes: 45 },
  { scope: 'Reading (P5–P7)', label: 'Reading', minutes: 75 },
  { scope: 'Part 5', label: 'Part 5', minutes: 12 },
  { scope: 'Part 6', label: 'Part 6', minutes: 8 },
  { scope: 'Part 7', label: 'Part 7', minutes: 55 },
];

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface PracticeTimerModalProps {
  open: boolean;
  mode: TimerMode;
  scope: PracticeScope;
  running: boolean;
  elapsedSec: number;
  targetMin: number;
  finished: boolean;
  onClose: () => void;
  onChangeMode: (mode: TimerMode) => void;
  onChangeScope: (scope: PracticeScope, suggestedMin: number) => void;
  onChangeTargetMin: (minutes: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSaveToLog: (scope: PracticeScope, durationMinutes: number) => void;
}

export const PracticeTimerModal: React.FC<PracticeTimerModalProps> = ({
  open,
  mode,
  scope,
  running,
  elapsedSec,
  targetMin,
  finished,
  onClose,
  onChangeMode,
  onChangeScope,
  onChangeTargetMin,
  onToggleRun,
  onReset,
  onSaveToLog,
}) => {
  const [customInput, setCustomInput] = useState(String(targetMin));
  const [oceanPaused, setOceanPaused] = useState(false);

  useEffect(() => {
    setCustomInput(String(targetMin));
  }, [targetMin]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const targetSec = Math.max(60, targetMin * 60);
  const displaySec = mode === 'countdown' ? Math.max(0, targetSec - elapsedSec) : elapsedSec;
  const pct =
    mode === 'countdown'
      ? Math.min(100, Math.round((elapsedSec / targetSec) * 100))
      : Math.min(
          100,
          Math.round((elapsedSec / Math.max(60, RECOMMENDED_MINUTES_BY_SCOPE[scope] * 60)) * 100)
        );
  const loggedMinutes = elapsedSec > 0 ? Math.max(1, Math.round(elapsedSec / 60)) : 0;
  const isWarning = mode === 'countdown' && displaySec > 0 && displaySec <= 300;

  const barColor = finished
    ? 'bg-rose-500'
    : isWarning
    ? 'bg-[#ff7b1c]'
    : mode === 'countdown'
    ? 'bg-[#196eef]'
    : 'bg-[#2EAD7B]';

  const clockColor = finished
    ? 'text-rose-600'
    : isWarning
    ? 'text-[#d95400]'
    : running
    ? 'text-[#0b4f8c]'
    : 'text-[#0b3f96]';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Tập trung luyện đề"
    >
      {/* Bright Cheerful Underwater World */}
      <FocusOceanCanvas paused={oceanPaused} />

      {/* Top Floating Bar — direct on ocean background */}
      <div className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2">
          <PixelFishMascot size={32} mood={finished ? 'cheer' : 'idle'} />
          <span className="font-borel text-xl text-[#0b3f96] leading-none pt-1 [text-shadow:0_2px_0_rgba(255,255,255,0.85)]">
            Focus Mode
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOceanPaused((p) => !p)}
            aria-label={oceanPaused ? 'Bật chuyển động' : 'Tạm dừng chuyển động'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-white shadow-xs transition-colors ${
              oceanPaused
                ? 'border-slate-200 text-slate-400 hover:text-slate-700'
                : 'border-[#2EAD7B]/40 text-[#197a54] hover:bg-[#eafaf3]'
            }`}
          >
            <Waves className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Directly on Ocean Background — NO surrounding card box */}
      <div className="relative z-10 w-full max-w-xl flex flex-col items-center text-center gap-5 my-auto pt-12 pb-10">
        {/* Mascot & Scope Label */}
        <div className="flex flex-col items-center gap-1.5">
          <PixelFishMascot size={76} mood={finished ? 'cheer' : 'idle'} />
          <div className="text-sm font-bold text-[#0b3f96] [text-shadow:0_1px_0_rgba(255,255,255,0.9)]">
            {mode === 'countdown' ? `${scope} · ${targetMin}p` : scope}
          </div>
        </div>

        {/* Giant Crisp Clock Straight on Ocean */}
        <div className="w-full flex flex-col items-center">
          <div
            className={`text-7xl sm:text-8xl md:text-9xl font-extrabold tracking-tight tabular-nums leading-none select-none [text-shadow:0_4px_0_rgba(255,255,255,0.92),0_0_24px_rgba(255,255,255,0.75)] ${clockColor}`}
          >
            {formatTimerClock(displaySec)}
          </div>

          <div className="mt-5 w-full max-w-sm h-3.5 rounded-full bg-white border-2 border-[#0b3f96]/15 overflow-hidden shadow-xs">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {finished && (
            <div className="mt-2.5 text-sm font-extrabold text-rose-600 [text-shadow:0_1px_0_rgba(255,255,255,0.9)]">
              Hết giờ!
            </div>
          )}
        </div>

        {/* Mode Toggle & Presets (hidden while running for pure zen focus) */}
        {!running && (
          <div className="w-full max-w-md space-y-3 pt-1">
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white p-1 border border-[#196eef]/20 shadow-xs">
              <button
                type="button"
                onClick={() => onChangeMode('countdown')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                  mode === 'countdown'
                    ? 'bg-[#196eef] text-white'
                    : 'text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7]'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>Đếm ngược</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('stopwatch')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                  mode === 'stopwatch'
                    ? 'bg-[#2EAD7B] text-white'
                    : 'text-slate-600 hover:bg-[#eafaf3] hover:text-[#197a54]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Đếm xuôi</span>
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {QUICK_SCOPES.map((item) => {
                const active = scope === item.scope;
                return (
                  <button
                    key={item.scope}
                    type="button"
                    onClick={() => onChangeScope(item.scope, item.minutes)}
                    className={`rounded-xl border-2 px-2 py-2 text-center transition-colors shadow-xs ${
                      active
                        ? 'border-[#196eef] bg-[#196eef] text-white'
                        : 'border-white bg-white text-slate-700 hover:border-[#BCA4FF]'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div
                      className={`text-[11px] font-semibold tabular-nums ${
                        active ? 'text-sky-100' : 'text-slate-500'
                      }`}
                    >
                      {item.minutes}p
                    </div>
                  </button>
                );
              })}
            </div>

            {mode === 'countdown' && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-amber-300 px-3 py-1.5 shadow-xs">
                <input
                  id="custom-timer-minutes"
                  aria-label="Số phút"
                  type="number"
                  min={1}
                  max={240}
                  value={customInput}
                  onChange={(e) => {
                    setCustomInput(e.target.value);
                    const n = Math.round(Number(e.target.value));
                    if (n >= 1 && n <= 240) {
                      onChangeTargetMin(n);
                    }
                  }}
                  className="w-16 rounded-lg border border-amber-300 bg-[#fefce8] px-2 py-0.5 text-center text-sm font-bold text-slate-900 tabular-nums focus:outline-none focus:border-[#ff7b1c]"
                />
                <span className="text-xs font-semibold text-amber-900">phút</span>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onToggleRun}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3 text-sm font-bold text-white shadow-md transition-colors ${
              running
                ? 'bg-[#ff7b1c] hover:bg-[#e86007]'
                : 'bg-[#196eef] hover:bg-[#1155c7]'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'Tạm dừng' : elapsedSec > 0 && !finished ? 'Tiếp tục' : 'Bắt đầu'}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={elapsedSec === 0 && !running}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-white bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Đặt lại</span>
          </button>

          {elapsedSec > 0 && (
            <button
              type="button"
              onClick={() => onSaveToLog(scope, loggedMinutes)}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2EAD7B] px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-[#228e64] transition-colors"
            >
              <Save className="h-4 w-4" />
              <span>Lưu ({loggedMinutes}p)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
