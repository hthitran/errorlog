import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Play,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { AnswerChoice, GrammarItem } from '../types/toeic';
import { GRAMMAR_TOPICS } from '../data/constants';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface GrammarBankViewProps {
  items: GrammarItem[];
  onAdd: () => void;
  onEdit: (item: GrammarItem) => void;
  onDelete: (id: string) => void;
  onIncrementPractice: (id: string) => void;
  onCelebrate: () => void;
}

const GRAMMAR_STATUS_META: Record<GrammarItem['status'], { label: string; textClass: string }> = {
  'Need Review': { label: 'Cần ôn gấp', textClass: 'text-rose-700' },
  Practicing: { label: 'Đang luyện', textClass: 'text-[#1155c7]' },
  Mastered: { label: 'Đã vững', textClass: 'text-emerald-700' },
};

export const GrammarBankView: React.FC<GrammarBankViewProps> = ({
  items,
  onAdd,
  onEdit,
  onDelete,
  onIncrementPractice,
  onCelebrate,
}) => {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [pickedOption, setPickedOption] = useState<AnswerChoice | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((g) => {
      if (topicFilter !== 'ALL' && g.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        g.topic.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        g.knowledge.toLowerCase().includes(q) ||
        g.commonMistake.toLowerCase().includes(q)
      );
    });
  }, [items, search, topicFilter]);

  const handleOpenQuiz = (id: string) => {
    if (activeQuizId === id) {
      setActiveQuizId(null);
      setPickedOption(null);
    } else {
      setActiveQuizId(id);
      setPickedOption(null);
    }
  };

  const handleAnswerQuiz = (item: GrammarItem, choice: AnswerChoice) => {
    if (pickedOption || !item.quiz) return;
    setPickedOption(choice);
    if (choice === item.quiz.answer) {
      onIncrementPractice(item.id);
      onCelebrate();
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#fde68a] p-5">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="yellowTang" size={24} flip float />
          <SeaCreatureSticker kind="coralLav" size={22} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">04. Kho ngữ pháp</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Hệ thống hóa công thức, lỗi sai hay gặp, tiến độ luyện tập và làm câu hỏi kiểm tra nhanh
            </p>
          </div>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm chủ điểm</span>
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chủ điểm ngữ pháp, công thức, lỗi thường gặp..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
            />
          </div>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            aria-label="Lọc theo 12 nhóm ngữ pháp"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">Tất cả 12 nhóm ngữ pháp</option>
            {GRAMMAR_TOPICS.map((t, i) => (
              <option key={t.name} value={t.name}>
                {i + 1}. {t.vi}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Grammar list */}
      {filtered.length === 0 ? (
        <section className="glass-panel rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-slate-800">Chưa có chủ điểm ngữ pháp nào trong bộ lọc này</p>
          <p className="text-sm text-slate-500 mt-1">Bấm “Thêm chủ điểm” để lưu công thức mới từ câu sai của bạn.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((g) => {
            const st = GRAMMAR_STATUS_META[g.status];
            const pct = Math.min(100, Math.round((g.practiceDone / Math.max(1, g.practiceTarget)) * 100));
            const isQuizOpen = activeQuizId === g.id && g.quiz;

            return (
              <article key={g.id} className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{g.topic}</span>
                    <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                  </div>
                  <h2 className="mt-1.5 text-base font-bold text-slate-900">{g.title}</h2>

                  <div className="mt-3 space-y-2 text-sm">
                    <p className="text-slate-800 leading-relaxed">
                      <span className="font-semibold text-[#1155c7]">Kiến thức:</span> {g.knowledge}
                    </p>
                    <p className="text-slate-700 leading-relaxed">
                      <span className="font-semibold text-rose-700">Hay nhầm:</span> {g.commonMistake}
                    </p>
                    <p className="text-slate-600 italic">Ví dụ: {g.example}</p>
                  </div>
                </div>

                {/* Inline Mini-Quiz */}
                {isQuizOpen && g.quiz && (
                  <div className="rounded-xl bg-[#f4f9ff] p-4 border border-[#196eef]/18 space-y-3 animate-pop-in">
                    <p className="text-sm font-semibold text-slate-900">{g.quiz.sentence}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                        const isPicked = pickedOption === letter;
                        const isCorrect = g.quiz!.answer === letter;
                        let cls = 'border-slate-200 bg-white text-slate-800 hover:border-[#196eef]';
                        if (pickedOption) {
                          if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                          else if (isPicked) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                          else cls = 'border-slate-200 bg-white/70 text-slate-400';
                        }
                        return (
                          <button
                            key={letter}
                            type="button"
                            disabled={Boolean(pickedOption)}
                            onClick={() => handleAnswerQuiz(g, letter)}
                            className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${cls}`}
                          >
                            {letter}. {g.quiz!.options[letter]}
                          </button>
                        );
                      })}
                    </div>
                    {pickedOption && (
                      <div className="flex items-start gap-2 text-xs leading-relaxed pt-1">
                        {pickedOption === g.quiz.answer ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <p className="text-slate-700">
                          <strong className={pickedOption === g.quiz.answer ? 'text-emerald-700' : 'text-rose-700'}>
                            {pickedOption === g.quiz.answer ? 'Chính xác! (+1 câu luyện)' : `Chưa đúng — đáp án là ${g.quiz.answer}.`}
                          </strong>{' '}
                          {g.quiz.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Progress & Actions */}
                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums mb-1">
                      <span>Thực hành</span>
                      <span className="font-semibold text-slate-800">
                        {g.practiceDone}/{g.practiceTarget} câu
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          pct >= 100 ? 'bg-emerald-600' : 'bg-[#196eef]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {g.quiz && (
                      <button
                        type="button"
                        onClick={() => handleOpenQuiz(g.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#ff7b1c] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#e86007] transition-colors whitespace-nowrap"
                      >
                        <Play className="h-3 w-3" />
                        <span>{isQuizOpen ? 'Đóng' : 'Luyện thử'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onIncrementPractice(g.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#196eef] hover:text-[#196eef] transition-colors tabular-nums"
                    >
                      +1 câu
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(g)}
                      aria-label="Sửa chủ điểm"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(g.id)}
                      aria-label="Xóa chủ điểm"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
