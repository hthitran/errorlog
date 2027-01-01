import React, { useMemo, useState } from 'react';
import {
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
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
import { ErrorDetailModal } from './ErrorDetailModal';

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

        <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-6">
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
              className="sm:col-span-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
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
              className="sm:col-span-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">4 nhóm lỗi lớn</option>
              {READING_ERROR_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Lọc theo lỗi cụ thể"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">Tất cả lỗi cụ thể</option>
              {availableCategories.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc theo trạng thái"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              {(Object.keys(STATUS_META) as ReviewStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Lọc theo mức độ"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
            >
              <option value="ALL">Tất cả mức độ</option>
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
          <div className="w-full overflow-x-auto md:overflow-x-visible">
            <table className="w-full table-fixed text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="w-[8%] py-2.5 pl-3.5 pr-1.5">Mã</th>
                  <th className="w-[14%] py-2.5 px-2">Part · Nguồn</th>
                  <th className="w-[10%] py-2.5 px-1.5">Dạng</th>
                  <th className="w-[28%] py-2.5 px-2">Câu hỏi &amp; Giải thích</th>
                  <th className="w-[8%] py-2.5 px-1 text-center">Chọn</th>
                  <th className="w-[14%] py-2.5 px-2">Nhóm lỗi</th>
                  <th className="w-[11%] py-2.5 px-1.5">Trạng thái</th>
                  <th className="w-[7%] py-2.5 pl-1 pr-3 text-right">Sửa</th>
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
                      <td className="py-2.5 pl-3.5 pr-1.5 tabular-nums">
                        <div className="font-semibold text-[#1155c7]">{err.id}</div>
                        <div className="text-[11px] text-slate-500">{formatShortDate(err.date)}</div>
                      </td>
                      <td className="py-2.5 px-2 break-words">
                        <div className="font-medium text-slate-800">{err.part} · Câu {err.questionNo}</div>
                        <div className="text-[11px] text-slate-500 leading-snug">{err.source}</div>
                      </td>
                      <td className="py-2.5 px-1.5 text-slate-700 leading-snug break-words">{err.questionType}</td>
                      <td className="py-2.5 px-2 break-words">
                        <div className="font-medium text-slate-900 line-clamp-1">{err.question}</div>
                        <div className="text-xs text-slate-600 line-clamp-2 mt-0.5 leading-snug">{err.explanation}</div>
                      </td>
                      <td className="py-2.5 px-1 text-center tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-rose-600">{err.myAnswer}</span>
                        <span className="mx-0.5 text-slate-400">→</span>
                        <span className="font-semibold text-emerald-700">{err.correctAnswer}</span>
                      </td>
                      <td className="py-2.5 px-2 break-words">
                        <div className="font-medium text-slate-800 leading-snug">{err.errorCategory}</div>
                        <div className={`text-[11px] mt-0.5 ${sev.textClass}`}>
                          {sev.symbol} {sev.label}
                        </div>
                      </td>
                      <td className="py-2.5 px-1.5 break-words">
                        <span className={`text-[11px] font-semibold leading-snug ${st.textClass}`}>
                          {st.symbol} {st.label}
                        </span>
                      </td>
                      <td
                        className="py-2.5 pl-1 pr-2.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEdit(err)}
                            aria-label="Chỉnh sửa"
                            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(err.id)}
                            aria-label="Xóa"
                            className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* Wide Compact Error Detail Modal (shows all error details immediately without scrolling) */}
      <ErrorDetailModal
        readingError={activeSelected}
        onClose={() => setSelected(null)}
        onEditReading={(err) => onEdit(err)}
        onDelete={onDelete}
        onSendToVocab={(word, paraphrase, part, example) =>
          onSendToVocab(word, paraphrase, part as ReadingPart, example)
        }
        onSendToGrammar={onSendToGrammar}
      />
    </div>
  );
};
