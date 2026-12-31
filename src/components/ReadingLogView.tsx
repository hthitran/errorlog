import React, { useMemo, useState } from 'react';
import {
  BookPlus,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ErrorSeverity, ReadingError, ReadingPart, ReviewStatus } from '../types/toeic';
import {
  READING_CATEGORIES_BY_GROUP,
  READING_ERROR_GROUPS,
  READING_PARTS,
  SEVERITY_META,
  STATUS_META,
} from '../data/constants';
import { formatShortDate } from '../utils/srs';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface ReadingLogViewProps {
  errors: ReadingError[];
  initialCategoryFilter?: string;
  onAdd: () => void;
  onEdit: (err: ReadingError) => void;
  onDelete: (id: string) => void;
  onSendToVocab: (word: string, paraphrase: string, part: ReadingPart, example: string) => void;
  onSendToGrammar: (grammarPoint: string, example: string, mistake: string) => void;
}

export const ReadingLogView: React.FC<ReadingLogViewProps> = ({
  errors,
  initialCategoryFilter = '',
  onAdd,
  onEdit,
  onDelete,
  onSendToVocab,
  onSendToGrammar,
}) => {
  const [search, setSearch] = useState('');
  const [partFilter, setPartFilter] = useState<string>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selected, setSelected] = useState<ReadingError | null>(null);

  const availableCategories = useMemo(() => {
    if (groupFilter !== 'ALL' && groupFilter in READING_CATEGORIES_BY_GROUP) {
      return READING_CATEGORIES_BY_GROUP[groupFilter as keyof typeof READING_CATEGORIES_BY_GROUP];
    }
    return READING_ERROR_GROUPS.flatMap((g) => READING_CATEGORIES_BY_GROUP[g]);
  }, [groupFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return errors.filter((e) => {
      if (partFilter !== 'ALL' && e.part !== partFilter) return false;
      if (groupFilter !== 'ALL' && e.errorGroup !== groupFilter) return false;
      if (categoryFilter !== 'ALL' && e.errorCategory !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && e.reviewStatus !== statusFilter) return false;
      if (severityFilter !== 'ALL' && e.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        e.id.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q) ||
        e.question.toLowerCase().includes(q) ||
        e.context.toLowerCase().includes(q) ||
        e.errorCategory.toLowerCase().includes(q) ||
        e.explanation.toLowerCase().includes(q) ||
        e.vocabulary.toLowerCase().includes(q) ||
        e.grammarPoint.toLowerCase().includes(q)
      );
    });
  }, [errors, search, partFilter, groupFilter, categoryFilter, statusFilter, severityFilter]);

  const activeSelected = selected ? errors.find((e) => e.id === selected.id) || null : null;

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Filters */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#b8e8d4] p-5">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="turtle" size={26} float />
          <SeaCreatureSticker kind="coralPink" size={22} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">02. Reading</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Phân tích 4 nhóm lỗi: Từ vựng, Ngữ pháp, Đọc hiểu &amp; Kỹ năng làm bài ({filtered.length}/{errors.length} câu)
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Xem dạng bảng"
                className={`rounded-lg p-1.5 transition-colors ${
                  viewMode === 'table' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Xem dạng thẻ"
                className={`rounded-lg p-1.5 transition-colors ${
                  viewMode === 'cards' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm lỗi mới</span>
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm câu hỏi, ngữ pháp, từ vựng, bộ đề..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
            />
          </div>

          <select
            value={partFilter}
            onChange={(e) => setPartFilter(e.target.value)}
            aria-label="Lọc theo Part"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">Tất cả Part (5–7)</option>
            {READING_PARTS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value);
              setCategoryFilter('ALL');
            }}
            aria-label="Lọc theo nhóm lớn"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">4 nhóm lỗi lớn</option>
            {READING_ERROR_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Lọc theo lỗi cụ thể"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">Lỗi cụ thể</option>
            {availableCategories.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc theo trạng thái"
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">Trạng thái</option>
              {(Object.keys(STATUS_META) as ReviewStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Lọc theo mức độ"
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">Mức độ</option>
              {(Object.keys(SEVERITY_META) as ErrorSeverity[]).map((s) => (
                <option key={s} value={s}>{SEVERITY_META[s].label}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Content */}
      {filtered.length === 0 ? (
        <section className="glass-panel rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-slate-800">Không tìm thấy lỗi đọc phù hợp</p>
          <p className="text-sm text-slate-500 mt-1">Thử bỏ bớt bộ lọc hoặc ghi nhận câu sai mới.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setPartFilter('ALL');
              setGroupFilter('ALL');
              setCategoryFilter('ALL');
              setStatusFilter('ALL');
              setSeverityFilter('ALL');
            }}
            className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Xóa bộ lọc
          </button>
        </section>
      ) : viewMode === 'table' ? (
        <section className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Mã / Ngày</th>
                  <th className="py-3 px-3 whitespace-nowrap">Nguồn · Part · Câu</th>
                  <th className="py-3 px-3 whitespace-nowrap">Dạng câu hỏi</th>
                  <th className="py-3 px-3 min-w-[260px]">Câu hỏi &amp; Giải thích</th>
                  <th className="py-3 px-3 whitespace-nowrap text-center">Chọn / Đúng</th>
                  <th className="py-3 px-3 whitespace-nowrap">Nhóm lỗi</th>
                  <th className="py-3 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filtered.map((err) => {
                  const st = STATUS_META[err.reviewStatus];
                  const sev = SEVERITY_META[err.severity];
                  return (
                    <tr
                      key={err.id}
                      onClick={() => setSelected(err)}
                      className="cursor-pointer hover:bg-[#eef6ff]/55 transition-colors align-top"
                    >
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-[#1155c7]">{err.id}</div>
                        <div className="text-xs text-slate-500">{formatShortDate(err.date)}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{err.part} · Câu {err.questionNo}</div>
                        <div className="text-xs text-slate-500">{err.source}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700">{err.questionType}</td>
                      <td className="py-3 px-3 max-w-md">
                        <div className="font-medium text-slate-900 line-clamp-1">{err.question}</div>
                        <div className="text-xs text-slate-600 line-clamp-2 mt-0.5">{err.explanation}</div>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap tabular-nums">
                        <span className="font-semibold text-rose-600">{err.myAnswer}</span>
                        <span className="mx-1 text-slate-400">→</span>
                        <span className="font-semibold text-emerald-700">{err.correctAnswer}</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{err.errorCategory}</div>
                        <div className={`text-xs ${sev.textClass}`}>
                          {sev.symbol} {sev.label}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${st.textClass}`}>
                          {st.symbol} {st.label}
                        </span>
                      </td>
                      <td
                        className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(err)}
                            aria-label="Chỉnh sửa"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(err.id)}
                            aria-label="Xóa"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((err) => {
            const st = STATUS_META[err.reviewStatus];
            return (
              <article
                key={err.id}
                onClick={() => setSelected(err)}
                className="glass-panel rounded-2xl p-5 cursor-pointer hover:border-[#196eef]/40 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="tabular-nums">
                    <strong className="text-[#1155c7] font-semibold">{err.id}</strong> · {err.part} · Câu {err.questionNo} · {err.source}
                  </span>
                  <span className={`font-medium ${st.textClass}`}>
                    {st.symbol} {st.label}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-slate-900">{err.question}</h3>
                <p className="mt-1 text-xs text-slate-600">
                  {err.errorCategory} · Chọn <span className="text-rose-600 font-semibold">{err.myAnswer}</span> → Đúng{' '}
                  <span className="text-emerald-700 font-semibold">{err.correctAnswer}</span>
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 line-clamp-3">{err.explanation}</p>
                {err.grammarPoint && (
                  <p className="mt-2.5 text-xs font-medium text-[#1155c7] line-clamp-1">Điểm ngữ pháp: {err.grammarPoint}</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {activeSelected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong h-full w-full max-w-xl overflow-y-auto p-6 sm:p-7 flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 tabular-nums">
                  {activeSelected.id} · {activeSelected.part} · Câu {activeSelected.questionNo} · {activeSelected.source} · {activeSelected.date}
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">{activeSelected.question}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Đóng chi tiết"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeSelected.options && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                  const text = activeSelected.options?.[letter];
                  if (!text) return null;
                  const isCorrect = activeSelected.correctAnswer === letter;
                  const isWrongPick = activeSelected.myAnswer === letter && !isCorrect;
                  return (
                    <div
                      key={letter}
                      className={`rounded-xl px-3 py-2 border ${
                        isCorrect
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold'
                          : isWrongPick
                          ? 'border-rose-300 bg-rose-50 text-rose-800'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {letter}. {text}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-200/80 text-sm">
              <div>
                <div className="text-xs text-slate-500">Đáp án</div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  <span className="text-rose-600">{activeSelected.myAnswer}</span> →{' '}
                  <span className="text-emerald-700">{activeSelected.correctAnswer}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Nhóm lỗi</div>
                <div className="mt-0.5 font-semibold text-slate-900">{activeSelected.errorCategory}</div>
                <div className="text-xs text-slate-500">{activeSelected.errorGroup}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Mức độ</div>
                <div className={`mt-0.5 font-semibold ${SEVERITY_META[activeSelected.severity].textClass}`}>
                  {SEVERITY_META[activeSelected.severity].symbol} {SEVERITY_META[activeSelected.severity].label}
                </div>
              </div>
            </div>

            {activeSelected.context && activeSelected.context !== activeSelected.question && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1">Ngữ cảnh / Đoạn văn</h3>
                <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
                  {activeSelected.context}
                </p>
              </div>
            )}

            <div className="space-y-4 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1">Giải thích chi tiết</h3>
                <p className="leading-relaxed text-slate-800">{activeSelected.explanation}</p>
              </div>
              {activeSelected.evidence && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Bằng chứng trong bài</h3>
                  <p className="italic text-[#1155c7]">{activeSelected.evidence}</p>
                </div>
              )}
              {activeSelected.grammarPoint && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Điểm ngữ pháp</h3>
                  <p className="text-slate-900 font-medium">{activeSelected.grammarPoint}</p>
                </div>
              )}
              {activeSelected.vocabulary && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Từ vựng cần học</h3>
                  <p className="text-slate-800">{activeSelected.vocabulary}</p>
                </div>
              )}
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1">Chiến lược xử lý lần sau</h3>
                <p className="leading-relaxed text-emerald-800 font-medium">{activeSelected.solution}</p>
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-2.5">
              {activeSelected.vocabulary && (
                <button
                  type="button"
                  onClick={() => {
                    const firstWord = activeSelected.vocabulary.split(',')[0].trim();
                    onSendToVocab(firstWord, '', activeSelected.part, activeSelected.context || activeSelected.question);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors"
                >
                  <BookPlus className="h-4 w-4" />
                  <span>Đẩy từ vựng</span>
                </button>
              )}
              {activeSelected.grammarPoint && (
                <button
                  type="button"
                  onClick={() =>
                    onSendToGrammar(
                      activeSelected.grammarPoint,
                      activeSelected.evidence || activeSelected.question,
                      activeSelected.explanation
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  <BookPlus className="h-4 w-4" />
                  <span>Lưu ngữ pháp</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onEdit(activeSelected)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Edit3 className="h-4 w-4" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(activeSelected.id);
                  setSelected(null);
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Xóa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
