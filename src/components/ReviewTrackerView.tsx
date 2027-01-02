import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Headphones,
  Play,
  RotateCcw,
  Shuffle,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AnswerChoice,
  ListeningError,
  ReadingError,
  ReviewStageResult,
  ReviewStatus,
  ReviewTrackerItem,
} from '../types/toeic';
import { REVIEW_STAGE_INFO, STATUS_META } from '../data/constants';
import { formatShortDate, getNextDueStage, getTodayStr } from '../utils/srs';
import {
  speakEnglish,
  speakEnglishSequence,
  speakListeningTranscript,
  stopSpeaking,
  type SpeechSegment,
} from '../utils/speech';
import { PixelFishMascot } from './PixelFishMascot';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface ReviewTrackerViewProps {
  items: ReviewTrackerItem[];
  listeningErrors: ListeningError[];
  readingErrors: ReadingError[];
  onUpdateStage: (errorId: string, stage: 'r1' | 'r2' | 'r3' | 'r4', result: ReviewStageResult) => void;
  onUpdateNotes: (errorId: string, notes: string) => void;
}

export const ReviewTrackerView: React.FC<ReviewTrackerViewProps> = ({
  items,
  listeningErrors,
  readingErrors,
  onUpdateStage,
  onUpdateNotes,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'DUE' | ReviewStatus>('ALL');
  const [retestId, setRetestId] = useState<string | null>(null);
  const [retestChoice, setRetestChoice] = useState<AnswerChoice | null>(null);
  const [retestRevealed, setRetestRevealed] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [playingPart2Segment, setPlayingPart2Segment] = useState<string | null>(null);
  const [playingTranscriptSpeaker, setPlayingTranscriptSpeaker] = useState<string | null>(null);
  const [showPart2PromptText, setShowPart2PromptText] = useState(false);
  const lastAutoPlayedKeyRef = useRef('');

  const today = getTodayStr();

  const lookupError = (errorId: string, section: 'Listening' | 'Reading') => {
    if (section === 'Listening') {
      const e = listeningErrors.find((x) => x.id === errorId);
      if (!e) return null;
      return {
        kind: 'Listening' as const,
        part: e.part,
        source: e.source,
        questionNo: e.questionNo,
        category: e.errorCategory,
        prompt: e.questionPrompt || e.questionType,
        rawPrompt: e.questionPrompt.trim(),
        context: e.transcript,
        options: e.options,
        myAnswer: e.myAnswer,
        correctAnswer: e.correctAnswer,
        analysis: e.errorAnalysis,
        evidence: e.evidence,
        solution: e.solution,
      };
    }
    const e = readingErrors.find((x) => x.id === errorId);
    if (!e) return null;
    return {
      kind: 'Reading' as const,
      part: e.part,
      source: e.source,
      questionNo: e.questionNo,
      category: e.errorCategory,
      prompt: e.question,
      rawPrompt: e.question.trim(),
      context: e.context,
      options: e.options,
      myAnswer: e.myAnswer,
      correctAnswer: e.correctAnswer,
      analysis: e.explanation,
      evidence: e.evidence,
      solution: e.solution,
    };
  };

  const enriched = useMemo(() => {
    return items
      .map((item) => {
        const err = lookupError(item.errorId, item.section);
        const nextDue = getNextDueStage(item, today);
        const isDue = nextDue !== null && nextDue.overdueDays >= 0;
        return { item, err, nextDue, isDue };
      })
      .filter((x) => x.err !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, listeningErrors, readingErrors, today]);

  const dueItems = enriched.filter((x) => x.isDue);
  const filtered = useMemo(() => {
    if (filter === 'ALL') return enriched;
    if (filter === 'DUE') return dueItems;
    return enriched.filter((x) => x.item.status === filter);
  }, [enriched, dueItems, filter]);

  const cycleStage = (errorId: string, stage: 'r1' | 'r2' | 'r3' | 'r4', current: ReviewStageResult) => {
    const next: ReviewStageResult = current === 'pending' ? 'pass' : current === 'pass' ? 'fail' : 'pending';
    onUpdateStage(errorId, stage, next);
  };

  const activeRetest = retestId ? enriched.find((x) => x.item.errorId === retestId) || null : null;

  const closeRetest = useCallback(() => {
    stopSpeaking();
    lastAutoPlayedKeyRef.current = '';
    setPlayingPart2Segment(null);
    setPlayingTranscriptSpeaker(null);
    setRetestId(null);
  }, []);

  const startRetest = useCallback((errorId: string) => {
    stopSpeaking();
    setPlayingPart2Segment(null);
    setPlayingTranscriptSpeaker(null);
    setShowPart2PromptText(false);
    setRetestId(errorId);
    setRetestChoice(null);
    setRetestRevealed(false);
    setShuffleSeed((s) => s + 1);
  }, []);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // Build displayed choices (supports shuffling A–D for Reading & A–C for Part 2 Listening)
  const displayedChoices = useMemo(() => {
    if (!activeRetest?.err) return [] as { displayLetter: AnswerChoice; origLetter: AnswerChoice; text: string }[];
    const err = activeRetest.err;
    const baseLetters: AnswerChoice[] =
      err.kind === 'Listening' && err.part === 'Part 2' ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

    const hasAllTexts =
      (err.kind === 'Reading' || err.part === 'Part 2' || err.part === 'Part 3' || err.part === 'Part 4') &&
      Boolean(err.options) &&
      baseLetters.every((l) => Boolean(err.options?.[l]?.trim()));

    const order: AnswerChoice[] = [...baseLetters];
    if (hasAllTexts && shuffleOptions) {
      // Deterministic Fisher-Yates shuffle based on errorId + shuffleSeed
      let seed = 0;
      const key = `${activeRetest.item.errorId}-${shuffleSeed}`;
      for (let i = 0; i < key.length; i++) {
        seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
      }
      for (let i = order.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
    }

    return baseLetters.map((displayLetter, idx) => {
      const origLetter = order[idx];
      return {
        displayLetter,
        origLetter,
        text: err.options?.[origLetter]?.trim() || '',
      };
    });
  }, [activeRetest, shuffleOptions, shuffleSeed]);

  const isPart2Listening =
    activeRetest?.err?.kind === 'Listening' && activeRetest.err.part === 'Part 2';

  const isPart3Or4Listening =
    activeRetest?.err?.kind === 'Listening' &&
    (activeRetest.err.part === 'Part 3' || activeRetest.err.part === 'Part 4');

  const isAudioOnlyChoices =
    activeRetest?.err?.kind === 'Listening' &&
    (activeRetest.err.part === 'Part 1' || activeRetest.err.part === 'Part 2');

  const canShuffleActive = Boolean(
    activeRetest?.err &&
      (activeRetest.err.kind === 'Reading' ||
        activeRetest.err.part === 'Part 2' ||
        activeRetest.err.part === 'Part 3' ||
        activeRetest.err.part === 'Part 4') &&
      displayedChoices.length > 0 &&
      displayedChoices.every((c) => Boolean(c.text))
  );

  const hasPart2Audio = Boolean(
    isPart2Listening &&
      activeRetest?.err &&
      (activeRetest.err.rawPrompt || displayedChoices.some((c) => Boolean(c.text)))
  );

  const hasPart3Or4TranscriptAudio = Boolean(
    isPart3Or4Listening && activeRetest?.err?.context.trim()
  );

  const playPart2Audio = useCallback(
    (rate = 0.95) => {
      if (!activeRetest?.err || activeRetest.err.part !== 'Part 2') return;
      const segments: SpeechSegment[] = [];
      if (activeRetest.err.rawPrompt) {
        segments.push({
          id: 'prompt',
          text: activeRetest.err.rawPrompt,
          accent: 'en-US',
          rate,
          pauseAfterMs: 750,
        });
      }
      displayedChoices.forEach((c, idx) => {
        if (!c.text) return;
        const isLast = idx === displayedChoices.length - 1;
        segments.push({
          id: c.displayLetter,
          text: `${c.displayLetter}.`,
          accent: 'en-US',
          rate: Math.min(1.0, rate + 0.03),
          pauseAfterMs: 220,
        });
        segments.push({
          id: c.displayLetter,
          text: c.text,
          accent: 'en-US',
          rate,
          pauseAfterMs: isLast ? 0 : 700,
        });
      });

      if (segments.length === 0) return;
      setPlayingTranscriptSpeaker(null);
      speakEnglishSequence(segments, {
        onSegmentStart: (id) => setPlayingPart2Segment(id),
        onComplete: () => setPlayingPart2Segment(null),
      });
    },
    [activeRetest, displayedChoices]
  );

  const playTranscriptAudio = useCallback(
    (rate = 0.95) => {
      if (!activeRetest?.err || activeRetest.err.kind !== 'Listening' || !activeRetest.err.context.trim()) {
        return;
      }
      setPlayingPart2Segment(null);
      speakListeningTranscript(activeRetest.err.context, activeRetest.err.part, 'en-US', rate, {
        onSegmentStart: (id) => setPlayingTranscriptSpeaker(id),
        onComplete: () => setPlayingTranscriptSpeaker(null),
      });
    },
    [activeRetest]
  );

  useEffect(() => {
    if (!activeRetest?.err || retestRevealed) return;
    if (hasPart2Audio) {
      const key = `p2:${activeRetest.item.errorId}:${shuffleSeed}:${shuffleOptions ? '1' : '0'}`;
      if (lastAutoPlayedKeyRef.current === key) return;
      lastAutoPlayedKeyRef.current = key;
      playPart2Audio(0.95);
      return;
    }
    if (hasPart3Or4TranscriptAudio) {
      const key = `t34:${activeRetest.item.errorId}:${shuffleSeed}`;
      if (lastAutoPlayedKeyRef.current === key) return;
      lastAutoPlayedKeyRef.current = key;
      playTranscriptAudio(0.95);
    }
  }, [
    activeRetest,
    hasPart2Audio,
    hasPart3Or4TranscriptAudio,
    shuffleSeed,
    shuffleOptions,
    retestRevealed,
    playPart2Audio,
    playTranscriptAudio,
  ]);

  const selectedOrigLetter: AnswerChoice | null = useMemo(() => {
    if (!retestChoice) return null;
    const found = displayedChoices.find((c) => c.displayLetter === retestChoice);
    return found ? found.origLetter : retestChoice;
  }, [displayedChoices, retestChoice]);

  const correctDisplayLetter: AnswerChoice | null = useMemo(() => {
    if (!activeRetest?.err) return null;
    const found = displayedChoices.find((c) => c.origLetter === activeRetest.err!.correctAnswer);
    return found ? found.displayLetter : activeRetest.err.correctAnswer;
  }, [activeRetest, displayedChoices]);

  const isPickCorrect =
    retestRevealed && selectedOrigLetter !== null && activeRetest?.err?.correctAnswer === selectedOrigLetter;

  useEffect(() => {
    if (!activeRetest?.err) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRetest();
        return;
      }
      if (retestRevealed) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = e.key.toUpperCase();
      const map: Record<string, AnswerChoice> = {
        A: 'A',
        B: 'B',
        C: 'C',
        D: 'D',
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
      };
      if (map[key] && displayedChoices.some((c) => c.displayLetter === map[key])) {
        setRetestChoice(map[key]);
      } else if (e.key === 'Enter' && retestChoice) {
        stopSpeaking();
        setPlayingPart2Segment(null);
        setPlayingTranscriptSpeaker(null);
        setRetestRevealed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeRetest, retestRevealed, retestChoice, displayedChoices, closeRetest]);

  const handleCompleteRetest = (passed: boolean) => {
    if (!activeRetest) return;
    const targetStage = activeRetest.nextDue?.stage || 'r4';
    onUpdateStage(activeRetest.item.errorId, targetStage, passed ? 'pass' : 'fail');

    // Move to next due item if available
    const remaining = dueItems.filter((d) => d.item.errorId !== activeRetest.item.errorId);
    if (remaining.length > 0) {
      startRetest(remaining[0].item.errorId);
    } else {
      closeRetest();
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & 4-stage schedule overview */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#fed7aa] p-6">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="clownfish" size={24} float />
          <SeaCreatureSticker kind="starfishPink" size={18} />
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">05. Theo dõi ôn tập</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Bấm vào bất kỳ dòng lỗi nào để làm lại (ẩn đáp án), hoặc bấm ô ngày 1 / 3 / 7 / 14 để đánh dấu Đúng (✓) / Sai lại (✕)
            </p>
          </div>
          <button
            type="button"
            disabled={dueItems.length === 0}
            onClick={() => dueItems[0] && startRetest(dueItems[0].item.errorId)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ff7b1c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007] disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>
              {dueItems.length > 0 ? `Kiểm tra ${dueItems.length} câu đến hạn` : 'Hôm nay đã ôn xong'}
            </span>
          </button>
        </div>

        {/* 4 Review stages legend */}
        <div className="mt-5 pt-5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {REVIEW_STAGE_INFO.map((st) => (
            <div key={st.key}>
              <div className="text-xs font-semibold text-[#196eef]">{st.day} · {st.title}</div>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Bar */}
      <section className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: 'ALL', label: `Tất cả (${enriched.length})` },
            { key: 'DUE', label: `Đến hạn hôm nay (${dueItems.length})` },
            { key: 'Unresolved', label: 'Chưa khắc phục' },
            { key: 'In Progress', label: 'Đang cải thiện' },
            { key: 'Recurring', label: 'Lặp lại' },
            { key: 'Resolved', label: 'Đã khắc phục' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-xl px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === tab.key
                ? 'bg-[#196eef] text-white'
                : 'text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </section>

      {/* Table */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center gap-2">
            <PixelFishMascot size={56} mood={enriched.length === 0 ? 'idle' : 'cheer'} />
            <p className="font-borel text-xl text-slate-800 mt-2">
              {enriched.length === 0
                ? 'Chưa có câu sai nào cần theo dõi'
                : filter === 'DUE'
                ? 'Tuyệt vời! Bạn đã xử lý hết các câu đến hạn hôm nay.'
                : 'Không có mục nào trong trạng thái này.'}
            </p>
            {enriched.length === 0 && (
              <p className="text-xs text-slate-500 max-w-md">
                Mỗi khi bạn ghi một lỗi Listening hoặc Reading mới, hệ thống sẽ tự động tạo lịch ôn 4 mốc D1–D3–D7–D14 tại đây.
              </p>
            )}
          </div>
        ) : (
          <div className="w-full overflow-x-auto md:overflow-x-visible">
            <table className="w-full table-fixed text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="w-[9%] py-2.5 pl-3.5 pr-1.5">Mã</th>
                  <th className="w-[27%] py-2.5 px-2">Lỗi ban đầu</th>
                  <th className="w-[6%] py-2.5 px-1 text-center" title="Ngày 1 · Ôn lần 1">D1</th>
                  <th className="w-[6%] py-2.5 px-1 text-center" title="Ngày 3 · Ôn lần 2">D3</th>
                  <th className="w-[6%] py-2.5 px-1 text-center" title="Ngày 7 · Ôn lần 3">D7</th>
                  <th className="w-[6%] py-2.5 px-1 text-center" title="Ngày 14 · Chốt lần 4">D14</th>
                  <th className="w-[14%] py-2.5 px-2">Trạng thái</th>
                  <th className="w-[16%] py-2.5 px-2">Ghi chú</th>
                  <th className="w-[10%] py-2.5 pl-1 pr-3 text-right">Ôn nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filtered.map(({ item, err, nextDue, isDue }) => {
                  if (!err) return null;
                  const st = STATUS_META[item.status];
                  return (
                    <tr
                      key={item.errorId}
                      onClick={() => startRetest(item.errorId)}
                      className="cursor-pointer hover:bg-[#eef6ff]/60 transition-colors align-middle"
                    >
                      <td className="py-2.5 pl-3.5 pr-1.5 tabular-nums">
                        <div className="font-semibold text-[#1155c7]">{item.errorId}</div>
                        <div className="text-[11px] text-slate-500">{err.part}</div>
                      </td>
                      <td className="py-2.5 px-2 break-words">
                        <div className="font-medium text-slate-900 line-clamp-1">{err.prompt}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {err.category} · {err.source} (Câu {err.questionNo})
                        </div>
                      </td>
                      {(['r1', 'r2', 'r3', 'r4'] as const).map((stage) => {
                        const val = item[stage];
                        const isNextDue = nextDue?.stage === stage && isDue;
                        return (
                          <td
                            key={stage}
                            className="py-2.5 px-1 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => cycleStage(item.errorId, stage, val)}
                              title="Bấm để chuyển: Chưa ôn → Đúng → Sai lại"
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                                val === 'pass'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : val === 'fail'
                                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                                  : isNextDue
                                  ? 'border-[#ff7b1c] bg-[#fff5ed] text-[#e86007]'
                                  : 'border-slate-200 bg-white text-slate-300 hover:border-slate-300'
                              }`}
                            >
                              {val === 'pass' ? <Check className="h-3.5 w-3.5" /> : val === 'fail' ? <X className="h-3.5 w-3.5" /> : '·'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-2 break-words">
                        <div className={`text-[11px] font-semibold leading-snug ${st.textClass}`}>
                          {st.symbol} {st.label}
                        </div>
                        <div className={`text-[11px] tabular-nums leading-snug ${isDue ? 'text-[#e86007] font-medium' : 'text-slate-500'}`}>
                          {nextDue
                            ? nextDue.overdueDays > 0
                              ? `Quá hạn ${nextDue.overdueDays} ngày`
                              : nextDue.overdueDays === 0
                              ? 'Đến hạn hôm nay'
                              : `Hẹn ${formatShortDate(nextDue.dueDate)}`
                            : 'Hoàn tất 4/4'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) => onUpdateNotes(item.errorId, e.target.value)}
                          placeholder="Ghi chú..."
                          className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-700 hover:border-slate-200 focus:border-[#196eef] focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td
                        className="py-2.5 pl-1 pr-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => startRetest(item.errorId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#196eef] hover:text-[#196eef] transition-colors"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Làm lại</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Exam-Style Retest Modal (rendered via portal above sticky header & sidebar) */}
      {activeRetest &&
        activeRetest.err &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6"
            onClick={closeRetest}
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-panel-strong animate-pop-in w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl p-5 space-y-3.5"
            >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="text-[#196eef]">{activeRetest.item.errorId}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-700">{activeRetest.err.part}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500">
                    {activeRetest.err.source}
                    {activeRetest.err.questionNo ? ` · Câu ${activeRetest.err.questionNo}` : ''}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-[#e86007]">
                    {activeRetest.nextDue
                      ? `Lần ôn ${activeRetest.nextDue.stage.replace('r', '')}/4`
                      : 'Ôn củng cố'}
                  </span>
                </div>

                {activeRetest.err.kind === 'Reading' && (
                  <p className="mt-1 text-xs text-slate-500">
                    Chọn đáp án như đề thi thật rồi bấm kiểm tra để xem phân tích.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {canShuffleActive && (
                  <button
                    type="button"
                    disabled={retestRevealed}
                    onClick={() => {
                      if (hasPart2Audio) {
                        stopSpeaking();
                        setPlayingPart2Segment(null);
                      }
                      setShuffleOptions((v) => !v);
                      setRetestChoice(null);
                    }}
                    title={
                      isPart2Listening
                        ? 'Xáo trộn thứ tự đáp án A/B/C và đọc audio theo thứ tự mới'
                        : 'Xáo trộn thứ tự đáp án để tránh nhớ vẹt vị trí'
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      shuffleOptions
                        ? 'border-[#BCA4FF] bg-[#f1ecff] text-[#4c1d95]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{shuffleOptions ? 'Đã xáo' : 'Thứ tự gốc'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeRetest}
                  aria-label="Đóng"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* LISTENING: Listen-First Reminder + Part 2 Auto Audio + Hidden Transcript */}
            {activeRetest.err.kind === 'Listening' && (
              <div className="space-y-3">
                {hasPart2Audio ? (
                  <div className="rounded-xl border border-[#196eef]/25 bg-[#eef6ff] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#196eef] text-white shrink-0 mr-1">
                        <Headphones className="h-3.5 w-3.5" />
                      </span>
                      {activeRetest.err.rawPrompt && (
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                            playingPart2Segment === 'prompt'
                              ? 'bg-[#196eef] text-white'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          Câu hỏi
                        </span>
                      )}
                      {displayedChoices.map((c) => {
                        if (!c.text) return null;
                        const isPlayingOpt = playingPart2Segment === c.displayLetter;
                        return (
                          <span
                            key={c.displayLetter}
                            className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                              isPlayingOpt
                                ? 'bg-[#ff7b1c] text-white'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            {c.displayLetter}
                          </span>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!retestRevealed && activeRetest.err.rawPrompt && (
                        <button
                          type="button"
                          onClick={() => setShowPart2PromptText((v) => !v)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-[#1155c7]"
                        >
                          {showPart2PromptText ? 'Ẩn chữ' : 'Hiện chữ'}
                        </button>
                      )}
                      {playingPart2Segment ? (
                        <button
                          type="button"
                          onClick={() => {
                            stopSpeaking();
                            setPlayingPart2Segment(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          <Square className="h-3 w-3 fill-current" />
                          <span>Dừng</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => playPart2Audio(0.95)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#196eef] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1155c7]"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Nghe lại</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => playPart2Audio(0.78)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#196eef]/30 bg-white px-2 py-1 text-xs font-semibold text-[#1155c7] hover:bg-[#dbeafe]"
                          >
                            <span>0.8x</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : hasPart3Or4TranscriptAudio ? null : (
                  <div className="rounded-xl border border-[#196eef]/25 bg-[#eef6ff] p-4 flex items-start gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#196eef] text-white shrink-0 mt-0.5">
                      <Headphones className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 text-sm">
                      <p className="font-bold text-[#1155c7]">
                        Hãy mở lại file nghe gốc để nghe và làm lại câu này
                      </p>
                      <p className="mt-0.5 text-xs text-slate-700 leading-relaxed">
                        Nguồn:{' '}
                        <strong className="font-semibold text-slate-900">
                          {activeRetest.err.source}
                          {activeRetest.err.questionNo ? ` · Câu ${activeRetest.err.questionNo}` : ''}
                        </strong>
                        . Bản chép lời được ẩn tạm để bạn luyện phản xạ nghe trước khi xem chữ.
                      </p>
                    </div>
                  </div>
                )}

                {activeRetest.err.context && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#196eef] text-white shrink-0">
                          <Headphones className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700">Transcript</span>
                        {playingTranscriptSpeaker && (
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              playingTranscriptSpeaker.startsWith('male')
                                ? 'bg-[#dbeafe] text-[#1155c7]'
                                : 'bg-[#fce7f3] text-[#9d174d]'
                            }`}
                          >
                            {activeRetest.err.part === 'Part 3'
                              ? playingTranscriptSpeaker.startsWith('male')
                                ? `Nam (${playingTranscriptSpeaker.split(':')[1] || 'M'})`
                                : `Nữ (${playingTranscriptSpeaker.split(':')[1] || 'W'})`
                              : playingTranscriptSpeaker.startsWith('male')
                              ? 'Giọng nam'
                              : 'Giọng nữ'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {playingTranscriptSpeaker ? (
                          <button
                            type="button"
                            onClick={() => {
                              stopSpeaking();
                              setPlayingTranscriptSpeaker(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            <Square className="h-3 w-3 fill-current" />
                            <span>Dừng</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => playTranscriptAudio(0.95)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#196eef] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1155c7]"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Nghe lại</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => playTranscriptAudio(0.78)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#196eef] hover:bg-[#eef6ff]"
                            >
                              <span>0.8x</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {retestRevealed && (
                      <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line pt-2 border-t border-slate-200/80">
                        {activeRetest.err.context}
                      </p>
                    )}
                  </div>
                )}

                {(!hasPart2Audio || retestRevealed || showPart2PromptText || !activeRetest.err.rawPrompt) && (
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <h2 className="text-base font-bold text-slate-900">
                      {activeRetest.err.questionNo ? `${activeRetest.err.questionNo}. ` : ''}
                      {activeRetest.err.prompt}
                    </h2>
                    {activeRetest.err.rawPrompt && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlayingPart2Segment(null);
                          speakEnglish(activeRetest.err!.rawPrompt, 'en-US', 0.95);
                        }}
                        aria-label="Nghe câu hỏi"
                        title="Nghe câu hỏi"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-[#196eef] hover:text-[#196eef] shrink-0"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* READING: Authentic Exam Sheet */}
            {activeRetest.err.kind === 'Reading' && (
              <div className="space-y-2.5">
                {activeRetest.err.context && activeRetest.err.context !== activeRetest.err.prompt && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">
                    {activeRetest.err.context}
                  </div>
                )}
                <h2 className="text-base font-bold text-slate-900 leading-snug">
                  {activeRetest.err.questionNo ? `${activeRetest.err.questionNo}. ` : ''}
                  {activeRetest.err.prompt}
                </h2>
              </div>
            )}

            {/* Compact 2-Column Exam-Style Choices (A)-(D), or (A)-(C) for Part 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {displayedChoices.map(({ displayLetter, origLetter, text }) => {
                const isSelected = retestChoice === displayLetter;
                const isCorrect = activeRetest.err!.correctAnswer === origLetter;
                const isSpeakingThis = playingPart2Segment === displayLetter;
                let rowCls = 'border-slate-200 bg-white text-slate-800 hover:border-[#196eef] hover:bg-[#f5f9ff]';
                let circleCls = 'border-slate-300 bg-white text-slate-700';

                if (retestRevealed) {
                  if (isCorrect) {
                    rowCls = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                    circleCls = 'border-emerald-600 bg-emerald-600 text-white';
                  } else if (isSelected) {
                    rowCls = 'border-rose-400 bg-rose-50 text-rose-900';
                    circleCls = 'border-rose-500 bg-rose-500 text-white';
                  } else {
                    rowCls = 'border-slate-200 bg-white text-slate-400';
                    circleCls = 'border-slate-200 bg-slate-50 text-slate-400';
                  }
                } else if (isSpeakingThis) {
                  rowCls = 'border-[#ff7b1c] bg-[#fff5ed] text-slate-900 font-semibold';
                  circleCls = 'border-[#ff7b1c] bg-[#ff7b1c] text-white';
                } else if (isSelected) {
                  rowCls = 'border-[#196eef] bg-[#eef6ff] text-[#1155c7] font-semibold';
                  circleCls = 'border-[#196eef] bg-[#196eef] text-white';
                }

                return (
                  <div key={displayLetter} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={retestRevealed}
                      onClick={() => setRetestChoice(displayLetter)}
                      className={`flex-1 flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] transition-colors ${rowCls}`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${circleCls}`}
                      >
                        {displayLetter}
                      </span>
                      <span className="flex-1 leading-snug">
                        {isAudioOnlyChoices && !retestRevealed
                          ? `Đáp án ${displayLetter}`
                          : text || `Đáp án ${displayLetter}`}
                      </span>
                      {retestRevealed && isCorrect && (
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      )}
                      {retestRevealed && isSelected && !isCorrect && (
                        <X className="h-4 w-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                    {retestRevealed && activeRetest.err!.kind === 'Listening' && text && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlayingPart2Segment(null);
                          setPlayingTranscriptSpeaker(null);
                          speakEnglish(text, 'en-US', 0.95);
                        }}
                        aria-label={`Nghe đáp án ${displayLetter}`}
                        title={`Nghe đáp án ${displayLetter}`}
                        className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:border-[#196eef] hover:text-[#196eef] shrink-0"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!retestRevealed ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-xs text-slate-400">
                  {retestChoice
                    ? 'Bấm Enter hoặc nút bên cạnh để kiểm tra đáp án.'
                    : activeRetest.err.kind === 'Listening' && activeRetest.err.part === 'Part 2'
                    ? 'Chọn 1 đáp án trước (phím A–C hoặc 1–3) để mở khóa đáp án.'
                    : 'Chọn 1 đáp án trước (phím A–D hoặc 1–4) để mở khóa đáp án.'}
                </span>
                <button
                  type="button"
                  disabled={!retestChoice}
                  onClick={() => {
                    stopSpeaking();
                    setPlayingPart2Segment(null);
                    setPlayingTranscriptSpeaker(null);
                    setRetestRevealed(true);
                  }}
                  className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                >
                  Kiểm tra đáp án
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-3 border-t border-slate-200/80 animate-pop-in">
                <div
                  className={`rounded-xl border p-3 text-[13px] space-y-1.5 ${
                    selectedOrigLetter === null
                      ? 'border-slate-200 bg-slate-50'
                      : isPickCorrect
                      ? 'border-emerald-300 bg-emerald-50/70'
                      : 'border-rose-300 bg-rose-50/70'
                  }`}
                >
                  <p className="font-bold text-slate-900">
                    {selectedOrigLetter === null
                      ? `Đáp án đúng: ${correctDisplayLetter}`
                      : isPickCorrect
                      ? `Chính xác! Đáp án đúng là ${correctDisplayLetter}`
                      : `Chưa đúng — bạn chọn ${retestChoice}, đáp án đúng là ${correctDisplayLetter}`}
                    {shuffleOptions &&
                      canShuffleActive &&
                      correctDisplayLetter !== activeRetest.err.correctAnswer && (
                        <span className="ml-2 text-xs font-medium text-[#4c1d95]">
                          (gốc: {activeRetest.err.correctAnswer})
                        </span>
                      )}
                  </p>
                  <p className="text-xs text-slate-600">
                    Lần đầu bạn từng chọn:{' '}
                    <strong className="font-semibold text-rose-700">{activeRetest.err.myAnswer}</strong>
                  </p>
                  {activeRetest.err.evidence && (
                    <p className="text-slate-800 leading-relaxed">
                      <strong className="font-semibold text-[#1155c7]">Bằng chứng: </strong>
                      {activeRetest.err.evidence}
                    </p>
                  )}
                  {activeRetest.err.analysis && (
                    <p className="text-slate-700 leading-relaxed">{activeRetest.err.analysis}</p>
                  )}
                  {activeRetest.err.solution && (
                    <p className="text-emerald-800 font-medium">Chiến lược: {activeRetest.err.solution}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCompleteRetest(false)}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                      selectedOrigLetter !== null && !isPickCorrect
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    Vẫn sai / Cần ôn lại
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCompleteRetest(true)}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                      isPickCorrect
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    Đã hiểu &amp; làm đúng ✓
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
