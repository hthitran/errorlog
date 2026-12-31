import React, { useMemo, useState } from 'react';
import {
  BookPlus,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { ErrorSeverity, ListeningError, ListeningPart, ReviewStatus } from '../types/toeic';
import {
  LISTENING_CATEGORIES,
  LISTENING_PARTS,
  SEVERITY_META,
  STATUS_META,
} from '../data/constants';
import { formatShortDate } from '../utils/srs';
import { speakEnglish } from '../utils/speech';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface ListeningLogViewProps {
  errors: ListeningError[];
  initialCategoryFilter?: string;
  onAdd: () => void;
  onEdit: (err: ListeningError) => void;
  onDelete: (id: string) => void;
  onSendToVocab: (word: string, paraphrase: string, part: ListeningPart, example: string) => void;
}

export const ListeningLogView: React.FC<ListeningLogViewProps> = ({
  errors,
  initialCategoryFilter = '',
  onAdd,
  onEdit,
  onDelete,
  onSendToVocab,
}) => {
  const [search, setSearch] = useState('');
  const [partFilter, setPartFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selected, setSelected] = useState<ListeningError | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return errors.filter((e) => {
      if (partFilter !== 'ALL' && e.part !== partFilter) return false;
      if (categoryFilter !== 'ALL' && e.errorCategory !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && e.reviewStatus !== statusFilter) return false;
      if (severityFilter !== 'ALL' && e.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        e.id.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q) ||
        e.questionPrompt.toLowerCase().includes(q) ||
        e.transcript.toLowerCase().includes(q) ||
        e.errorCategory.toLowerCase().includes(q) ||
        e.errorAnalysis.toLowerCase().includes(q) ||
        e.vocabulary.toLowerCase().includes(q)
      );
    });
  }, [errors, search, partFilter, categoryFilter, statusFilter, severityFilter]);

  const activeSelected = selected ? errors.find((e) => e.id === selected.id) || null : null;

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Filters */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#f8cbe4] p-5">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="jellyPink" size={26} float />
          <SeaCreatureSticker kind="shell" size={18} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">01. Listening</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Phân tích nguyên nhân nghe sai, nối âm, diễn đạt tương đương và bằng chứng ({filtered.length}/{errors.length} câu)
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

        <div className="mt-4 pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã lỗi, transcript, từ vựng, bộ đề..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
            />
          </div>

          <select
            value={partFilter}
            onChange={(e) => setPartFilter(e.target.value)}
            aria-label="Lọc theo Part"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">Tất cả Part (1–4)</option>
            {LISTENING_PARTS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Lọc theo nhóm lỗi"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
          >
            <option value="ALL">Tất cả nhóm lỗi</option>
            {LISTENING_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc theo trạng thái"
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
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
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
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
          <p className="text-base font-semibold text-slate-800">Không tìm thấy lỗi nghe phù hợp</p>
          <p className="text-sm text-slate-500 mt-1">Thử bỏ bớt bộ lọc hoặc ghi nhận câu sai đầu tiên của bạn.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setPartFilter('ALL');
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
                  <th className="py-3 px-3 min-w-[260px]">Câu hỏi &amp; Phân tích</th>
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
                        <div className="font-medium text-slate-900 line-clamp-1">{err.questionPrompt || 'Xem chi tiết'}</div>
                        <div className="text-xs text-slate-600 line-clamp-2 mt-0.5">{err.errorAnalysis}</div>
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
                            onClick={() => speakEnglish(err.evidence.replace(/"/g, '') || err.transcript)}
                            aria-label="Nghe bằng chứng"
                            title="Nghe câu mẫu"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-[#eef6ff] hover:text-[#196eef] transition-colors"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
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
                <h3 className="mt-2 text-base font-semibold text-slate-900">{err.questionPrompt || err.questionType}</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Nhóm lỗi: <strong className="text-slate-800">{err.errorCategory}</strong> · Chọn{' '}
                  <span className="text-rose-600 font-semibold">{err.myAnswer}</span> → Đúng{' '}
                  <span className="text-emerald-700 font-semibold">{err.correctAnswer}</span>
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 line-clamp-3">{err.errorAnalysis}</p>
                {err.evidence && (
                  <p className="mt-2.5 text-xs italic text-slate-600 line-clamp-1">Bằng chứng: {err.evidence}</p>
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
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {activeSelected.questionPrompt || activeSelected.questionType}
                </h2>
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
              </div>
              <div>
                <div className="text-xs text-slate-500">Mức độ</div>
                <div className={`mt-0.5 font-semibold ${SEVERITY_META[activeSelected.severity].textClass}`}>
                  {SEVERITY_META[activeSelected.severity].symbol} {SEVERITY_META[activeSelected.severity].label}
                </div>
              </div>
            </div>

            {activeSelected.transcript && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="text-xs font-semibold text-slate-500">Transcript</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakEnglish(activeSelected.transcript, 'en-US', 0.95)}
                      className="text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Nghe US
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(activeSelected.transcript, 'en-GB', 0.92)}
                      className="text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Nghe UK
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(activeSelected.transcript, 'en-US', 0.72)}
                      className="text-xs font-medium text-[#e86007] hover:underline"
                    >
                      Chậm 0.7x
                    </button>
                  </div>
                </div>
                <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
                  {activeSelected.transcript}
                </p>
              </div>
            )}

            <div className="space-y-4 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1">Phân tích tại sao sai</h3>
                <p className="leading-relaxed text-slate-800">{activeSelected.errorAnalysis}</p>
              </div>
              {activeSelected.evidence && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Bằng chứng trong bài nghe</h3>
                  <p className="italic text-[#1155c7]">{activeSelected.evidence}</p>
                </div>
              )}
              {activeSelected.paraphrase && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Paraphrase</h3>
                  <p className="text-slate-800 font-medium">{activeSelected.paraphrase}</p>
                </div>
              )}
              {activeSelected.vocabulary && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1">Từ vựng cần học</h3>
                  <p className="text-slate-800">{activeSelected.vocabulary}</p>
                </div>
              )}
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1">Cách xử lý lần sau</h3>
                <p className="leading-relaxed text-emerald-800 font-medium">{activeSelected.solution}</p>
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-2.5">
              {activeSelected.vocabulary && (
                <button
                  type="button"
                  onClick={() => {
                    const firstWord = activeSelected.vocabulary.split(',')[0].trim();
                    onSendToVocab(firstWord, activeSelected.paraphrase, activeSelected.part, activeSelected.evidence || activeSelected.transcript);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors"
                >
                  <BookPlus className="h-4 w-4" />
                  <span>Đẩy từ vào Kho từ vựng</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onEdit(activeSelected)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Edit3 className="h-4 w-4" />
                <span>Chỉnh sửa</span>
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
