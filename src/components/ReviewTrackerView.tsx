import React, { useMemo, useState } from 'react';
import {
  Check,
  Play,
  RotateCcw,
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
import { speakEnglish } from '../utils/speech';
import { PixelFishMascot } from './PixelFishMascot';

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
        context: e.transcript,
        options: undefined,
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

  const startRetest = (errorId: string) => {
    setRetestId(errorId);
    setRetestChoice(null);
    setRetestRevealed(false);
  };

  const handleCompleteRetest = (passed: boolean) => {
    if (!activeRetest) return;
    const targetStage = activeRetest.nextDue?.stage || 'r4';
    onUpdateStage(activeRetest.item.errorId, targetStage, passed ? 'pass' : 'fail');

    // Move to next due item if available
    const remaining = dueItems.filter((d) => d.item.errorId !== activeRetest.item.errorId);
    if (remaining.length > 0) {
      startRetest(remaining[0].item.errorId);
    } else {
      setRetestId(null);
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & 4-stage schedule overview */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">05. Review Tracker — Lộ trình ôn 4 lần</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Bấm vào từng ô Day 1 / 3 / 7 / 14 để đánh dấu Đúng (✓), Sai lại (✕) hoặc chạy chế độ kiểm tra ẩn đáp án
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Mã lỗi</th>
                  <th className="py-3 px-3 min-w-[240px]">Lỗi ban đầu</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">R1 (D1)</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">R2 (D3)</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">R3 (D7)</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">R4 (D14)</th>
                  <th className="py-3 px-3 whitespace-nowrap">Trạng thái / Hạn</th>
                  <th className="py-3 px-3 min-w-[180px]">Ghi chú</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Ôn nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filtered.map(({ item, err, nextDue, isDue }) => {
                  if (!err) return null;
                  const st = STATUS_META[item.status];
                  return (
                    <tr key={item.errorId} className="hover:bg-[#eef6ff]/40 transition-colors align-middle">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-[#1155c7]">{item.errorId}</div>
                        <div className="text-xs text-slate-500">{err.part}</div>
                      </td>
                      <td className="py-3 px-3 max-w-sm">
                        <div className="font-medium text-slate-900 line-clamp-1">{err.prompt}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {err.category} · {err.source} (Câu {err.questionNo})
                        </div>
                      </td>
                      {(['r1', 'r2', 'r3', 'r4'] as const).map((stage) => {
                        const val = item[stage];
                        const isNextDue = nextDue?.stage === stage && isDue;
                        return (
                          <td key={stage} className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => cycleStage(item.errorId, stage, val)}
                              title="Bấm để chuyển: Chưa ôn → Đúng → Sai lại"
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                                val === 'pass'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : val === 'fail'
                                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                                  : isNextDue
                                  ? 'border-[#ff7b1c] bg-[#fff5ed] text-[#e86007]'
                                  : 'border-slate-200 bg-white text-slate-300 hover:border-slate-300'
                              }`}
                            >
                              {val === 'pass' ? <Check className="h-4 w-4" /> : val === 'fail' ? <X className="h-4 w-4" /> : '·'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className={`text-xs font-semibold ${st.textClass}`}>
                          {st.symbol} {st.label}
                        </div>
                        <div className={`text-xs tabular-nums ${isDue ? 'text-[#e86007] font-medium' : 'text-slate-500'}`}>
                          {nextDue
                            ? nextDue.overdueDays > 0
                              ? `Quá hạn ${nextDue.overdueDays} ngày`
                              : nextDue.overdueDays === 0
                              ? 'Đến hạn hôm nay'
                              : `Hẹn ${formatShortDate(nextDue.dueDate)}`
                            : 'Hoàn tất 4/4'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) => onUpdateNotes(item.errorId, e.target.value)}
                          placeholder="Thêm ghi chú..."
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs text-slate-700 hover:border-slate-200 focus:border-[#196eef] focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startRetest(item.errorId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#196eef] hover:text-[#196eef] transition-colors"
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

      {/* Guided Blind Retest Modal */}
      {activeRetest && activeRetest.err && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-strong animate-pop-in w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Kiểm tra ẩn đáp án · {activeRetest.item.errorId} · {activeRetest.err.part} ·{' '}
                  {activeRetest.nextDue ? `Mốc ${activeRetest.nextDue.stage.toUpperCase()}` : 'Ôn củng cố'}
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">{activeRetest.err.prompt}</h2>
              </div>
              <button
                type="button"
                onClick={() => setRetestId(null)}
                aria-label="Đóng"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeRetest.err.context && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-500">
                    {activeRetest.err.kind === 'Listening' ? 'Transcript (gợi ý nghe)' : 'Ngữ cảnh / Đoạn văn'}
                  </span>
                  {activeRetest.err.kind === 'Listening' && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(activeRetest.err!.context)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#196eef] hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe đọc lại</span>
                    </button>
                  )}
                </div>
                <p>{activeRetest.err.context}</p>
              </div>
            )}

            {/* Answer selection */}
            <div className="grid grid-cols-2 gap-2.5">
              {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                const label = activeRetest.err!.options?.[letter]
                  ? `${letter}. ${activeRetest.err!.options[letter]}`
                  : `Đáp án ${letter}`;
                const isSelected = retestChoice === letter;
                const isCorrect = activeRetest.err!.correctAnswer === letter;
                let cls = 'border-slate-200 bg-white text-slate-800 hover:border-[#196eef]';
                if (retestRevealed) {
                  if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                  else if (isSelected) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                } else if (isSelected) {
                  cls = 'border-[#196eef] bg-[#eef6ff] text-[#1155c7] font-semibold';
                }
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={retestRevealed}
                    onClick={() => setRetestChoice(letter)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${cls}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {!retestRevealed ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRetestRevealed(true)}
                  className="rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  {retestChoice ? 'Kiểm tra đáp án' : 'Xem đáp án & phân tích'}
                </button>
              </div>
            ) : (
              <div className="space-y-4 pt-4 border-t border-slate-200/80 animate-pop-in">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    Đáp án đúng: <span className="text-emerald-700">{activeRetest.err.correctAnswer}</span>{' '}
                    <span className="font-normal text-slate-500">(Lần đầu bạn chọn {activeRetest.err.myAnswer})</span>
                  </p>
                  <p className="mt-2 text-slate-700 leading-relaxed">{activeRetest.err.analysis}</p>
                  <p className="mt-2 text-emerald-800 font-medium">Chiến lược: {activeRetest.err.solution}</p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCompleteRetest(false)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                  >
                    Vẫn sai / Cần ôn lại
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCompleteRetest(true)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    Đã hiểu &amp; làm đúng ✓
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
