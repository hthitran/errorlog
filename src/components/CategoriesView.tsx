import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ErrorSeverity, ListeningError, ReadingError, ReviewStatus } from '../types/toeic';
import {
  LISTENING_CATEGORIES,
  LISTENING_PART_QUESTION_TYPES,
  LISTENING_PARTS,
  READING_CATEGORIES_BY_GROUP,
  READING_ERROR_GROUPS,
  SEVERITY_META,
  STATUS_META,
} from '../data/constants';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface CategoriesViewProps {
  listeningErrors: ListeningError[];
  readingErrors: ReadingError[];
  onJumpToCategory: (category: string, section: 'Listening' | 'Reading') => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  listeningErrors,
  readingErrors,
  onJumpToCategory,
}) => {
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of listeningErrors) map.set(`L:${e.errorCategory}`, (map.get(`L:${e.errorCategory}`) || 0) + 1);
    for (const e of readingErrors) map.set(`R:${e.errorCategory}`, (map.get(`R:${e.errorCategory}`) || 0) + 1);
    return map;
  }, [listeningErrors, readingErrors]);

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-6 animate-view-enter">
      <section className="glass-panel relative rounded-2xl border-2 border-[#f8cbe4] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="coralOrange" size={24} />
          <SeaCreatureSticker kind="starfishPink" size={18} />
        </div>
        <div>
          <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">07. Danh mục phân loại lỗi</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Từ điển chuẩn hóa toàn bộ nhóm lỗi Nghe (12) và Đọc (33) kèm số lần bạn đang mắc phải
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm nhóm lỗi..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-[#196eef] focus:outline-none"
          />
        </div>
      </section>

      {/* Listening Categories */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="font-borel text-xl text-slate-900">A. Listening (Part 1–4)</h2>
        <div className="mt-4 divide-y divide-slate-200/70">
          {LISTENING_CATEGORIES.filter(
            (c) => !q || c.name.toLowerCase().includes(q) || c.vi.toLowerCase().includes(q)
          ).map((c) => {
            const count = counts.get(`L:${c.name}`) || 0;
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => onJumpToCategory(c.name, 'Listening')}
                className="w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-4 text-left hover:bg-[#eef6ff]/60 transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{c.name}</span>
                  <span className="block text-xs text-slate-500">{c.vi}</span>
                </div>
                <div className="flex items-center gap-4 text-xs whitespace-nowrap shrink-0 tabular-nums">
                  <span className="text-slate-500">{c.type === 'knowledge' ? 'Kiến thức' : 'Kỹ năng'}</span>
                  <span className={`font-semibold min-w-10 text-right ${count > 0 ? 'text-[#196eef]' : 'text-slate-300'}`}>
                    {count} lỗi
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Part-specific focus */}
        <div className="mt-6 pt-5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {LISTENING_PARTS.map((p) => (
            <div key={p}>
              <div className="text-xs font-bold text-[#1155c7]">{p}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {LISTENING_PART_QUESTION_TYPES[p].join(' · ')}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Reading Categories (4 groups) */}
      <section className="glass-panel rounded-2xl p-6 space-y-6">
        <h2 className="font-borel text-xl text-slate-900">B. Reading (Part 5–7)</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {READING_ERROR_GROUPS.map((group) => {
            const list = READING_CATEGORIES_BY_GROUP[group].filter(
              (c) => !q || c.name.toLowerCase().includes(q) || c.vi.toLowerCase().includes(q)
            );
            if (list.length === 0) return null;
            return (
              <div key={group}>
                <h3 className="text-sm font-bold text-[#1155c7] pb-2 border-b border-slate-200/80">{group}</h3>
                <div className="divide-y divide-slate-200/60">
                  {list.map((c) => {
                    const count = counts.get(`R:${c.name}`) || 0;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => onJumpToCategory(c.name, 'Reading')}
                        className="w-full py-2 px-1.5 -mx-1.5 rounded-lg flex items-center justify-between gap-3 text-left hover:bg-[#eef6ff]/60 transition-colors"
                      >
                        <div className="min-w-0 text-sm">
                          <span className="font-medium text-slate-900">{c.name}</span>
                          <span className="block text-xs text-slate-500">{c.vi}</span>
                        </div>
                        <span
                          className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                            count > 0 ? 'text-[#e86007]' : 'text-slate-300'
                          }`}
                        >
                          {count} lỗi
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Severity & Status legend */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="glass-panel rounded-2xl p-6">
          <h2 className="font-borel text-lg text-slate-900 mb-3">Mức độ nghiêm trọng</h2>
          <div className="divide-y divide-slate-200/70">
            {(Object.keys(SEVERITY_META) as ErrorSeverity[]).map((k) => (
              <div key={k} className="py-2.5 flex items-baseline justify-between gap-4">
                <span className={`text-sm font-semibold ${SEVERITY_META[k].textClass}`}>
                  {SEVERITY_META[k].symbol} {SEVERITY_META[k].label}
                </span>
                <span className="text-xs text-slate-600 text-right">{SEVERITY_META[k].viDesc}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6">
          <h2 className="font-borel text-lg text-slate-900 mb-3">Trạng thái khắc phục</h2>
          <div className="divide-y divide-slate-200/70">
            {(Object.keys(STATUS_META) as ReviewStatus[]).map((k) => (
              <div key={k} className="py-2.5 flex items-baseline justify-between gap-4">
                <span className={`text-sm font-semibold ${STATUS_META[k].textClass}`}>
                  {STATUS_META[k].symbol} {STATUS_META[k].label}
                </span>
                <span className="text-xs text-slate-600 text-right">{STATUS_META[k].viDesc}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
