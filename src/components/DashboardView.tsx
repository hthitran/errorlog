import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckSquare,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import type { AppState, NavTab } from '../types/toeic';
import { computeDashboardAnalytics } from '../utils/analytics';
import { PixelFishMascot } from './PixelFishMascot';

interface DashboardViewProps {
  state: AppState;
  onNavigate: (tab: NavTab) => void;
  onOpenPracticeModal: () => void;
  onToggleTask: (id: string, isAuto: boolean) => void;
  onAddCustomTask: (text: string) => void;
  onDeleteCustomTask: (id: string) => void;
  onFilterByCategory: (category: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onOpenPracticeModal,
  onToggleTask,
  onAddCustomTask,
  onDeleteCustomTask,
  onFilterByCategory,
}) => {
  const analytics = useMemo(() => computeDashboardAnalytics(state), [state]);
  const [newTaskText, setNewTaskText] = useState('');

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    onAddCustomTask(trimmed);
    setNewTaskText('');
  };

  const allActionTasks = [...analytics.autoActionTasks, ...state.customTasks];
  const openErrorCount = analytics.unresolvedCount + analytics.recurringCount;
  const knowledgePct =
    analytics.totalLoggedErrors > 0
      ? Math.round((analytics.knowledgeErrorCount / analytics.totalLoggedErrors) * 100)
      : 50;
  const skillPct = 100 - knowledgePct;

  const listeningPct =
    analytics.totalLoggedErrors > 0
      ? Math.round((analytics.listeningCount / analytics.totalLoggedErrors) * 100)
      : 50;
  const readingPct = 100 - listeningPct;

  const cycleSteps = [
    { label: 'Identify', vi: 'Nhận diện', count: analytics.totalLoggedErrors, tab: 'listening' as NavTab },
    { label: 'Analyze', vi: 'Phân tích', count: analytics.unresolvedCount, tab: 'reading' as NavTab },
    { label: 'Categorize', vi: 'Phân loại', count: analytics.topCategories.length, tab: 'categories' as NavTab },
    { label: 'Review', vi: 'Ôn tập', count: analytics.dueReviewsCount, tab: 'review' as NavTab },
    { label: 'Improve', vi: 'Khắc phục', count: analytics.resolvedCount, tab: 'flashcards' as NavTab },
  ];

  const getPartBarColor = (acc: number) => {
    if (acc >= 85) return '#059669';
    if (acc >= 72) return '#196eef';
    return '#ff7b1c';
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Greeting & Core Cycle Panel */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <PixelFishMascot
              size={64}
              mood={analytics.dueVocabCount === 0 && analytics.dueReviewsCount === 0 ? 'cheer' : 'idle'}
            />
            <div>
              <h1 className="font-borel text-2xl sm:text-3xl text-[#1155c7] text-balance pt-1">
                Chào bạn, cùng bơi qua mọi câu sai nhé!
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Hôm nay bạn có{' '}
                <strong className="font-semibold text-slate-900 tabular-nums">
                  {analytics.dueVocabCount} từ vựng
                </strong>{' '}
                cần ôn flashcard và{' '}
                <strong className="font-semibold text-slate-900 tabular-nums">
                  {analytics.dueReviewsCount} lỗi sai
                </strong>{' '}
                đến hạn kiểm tra lại.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPracticeModal}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-[#196eef]/40 hover:text-[#196eef] transition-colors whitespace-nowrap shrink-0"
            >
              Cập nhật số câu đã luyện
            </button>
            <button
              type="button"
              onClick={() => onNavigate(analytics.dueVocabCount > 0 ? 'flashcards' : 'review')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#ff7b1c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Ôn ngay hôm nay</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 5-step Identify -> Improve strip */}
        <div className="mt-6 pt-5 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-5 gap-3">
          {cycleSteps.map((step, idx) => (
            <button
              key={step.label}
              type="button"
              onClick={() => onNavigate(step.tab)}
              className="group flex items-center justify-between text-left rounded-xl px-3 py-2 hover:bg-[#eef6ff] transition-colors"
            >
              <div>
                <div className="text-xs font-medium text-slate-500">
                  {idx + 1}. {step.vi}
                </div>
                <div className="text-sm font-semibold text-slate-900 group-hover:text-[#196eef] transition-colors">
                  {step.label}
                </div>
              </div>
              <span className="text-lg font-bold text-[#196eef] tabular-nums">{step.count}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-slate-200/80">
          <div className="lg:pr-6">
            <p className="text-sm font-medium text-slate-500">Tổng số câu đã luyện</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {analytics.totalPracticed.toLocaleString('vi-VN')}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              ~{(analytics.totalPracticed / 200).toFixed(1)} đề TOEIC L&amp;R
            </p>
          </div>

          <div className="lg:px-6">
            <p className="text-sm font-medium text-slate-500">Tỷ lệ chính xác</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#196eef] tabular-nums">
              {analytics.overallAccuracy}%
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {Math.max(0, analytics.totalPracticed - analytics.totalWrongBaselinePlusLogged).toLocaleString('vi-VN')} câu đúng
            </p>
          </div>

          <div className="lg:px-6">
            <p className="text-sm font-medium text-slate-500">Lỗi đã ghi phân tích</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {analytics.totalLoggedErrors}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {analytics.listeningCount} Listening · {analytics.readingCount} Reading
            </p>
          </div>

          <div className="lg:pl-6">
            <p className="text-sm font-medium text-slate-500">Lỗi chưa khắc phục</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#e86007] tabular-nums">
              {openErrorCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {analytics.recurringCount} lỗi lặp lại · {analytics.resolvedCount} đã xong
            </p>
          </div>
        </div>
      </section>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Accuracy by Part */}
        <section className="glass-panel rounded-2xl p-6 lg:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Tỷ lệ chính xác theo từng Part</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Xanh lá ≥ 85% · Xanh dương 72–84% · Cam &lt; 72% (cần ưu tiên)
              </p>
            </div>
          </div>
          <div className="h-64 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.accuracyByPart} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortPart" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  cursor={{ fill: 'rgba(25, 110, 239, 0.06)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    boxShadow: '0 8px 20px -8px rgba(15, 23, 42, 0.15)',
                  }}
                  formatter={(value: unknown) => [`${value}%`, 'Độ chính xác']}
                  labelFormatter={(label) => `TOEIC ${String(label).replace('P', 'Part ')}`}
                />
                <Bar dataKey="accuracy" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {analytics.accuracyByPart.map((entry) => (
                    <Cell key={entry.part} fill={getPartBarColor(entry.accuracy)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Knowledge vs Skill + Listening vs Reading + Status Breakdown */}
        <section className="glass-panel rounded-2xl p-6 lg:col-span-5 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Bản chất lỗi sai</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Trả lời: sai vì thiếu kiến thức hay vì kỹ năng làm bài?
            </p>
          </div>

          {/* Knowledge vs Skill bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 tabular-nums">
              <span>Kiến thức ({analytics.knowledgeErrorCount} · {knowledgePct}%)</span>
              <span>Kỹ năng làm bài ({analytics.skillErrorCount} · {skillPct}%)</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="bg-[#196eef] transition-all duration-300" style={{ width: `${knowledgePct}%` }} />
              <div className="bg-[#ff7b1c] transition-all duration-300" style={{ width: `${skillPct}%` }} />
            </div>
          </div>

          {/* Listening vs Reading bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 tabular-nums">
              <span>Listening ({analytics.listeningCount} · {listeningPct}%)</span>
              <span>Reading ({analytics.readingCount} · {readingPct}%)</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="bg-sky-500 transition-all duration-300" style={{ width: `${listeningPct}%` }} />
              <div className="bg-indigo-600 transition-all duration-300" style={{ width: `${readingPct}%` }} />
            </div>
          </div>

          {/* Status Summary */}
          <div className="pt-4 border-t border-slate-200/80 grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-slate-500">○ Chưa khắc phục</div>
              <div className="text-xl font-bold text-rose-700 tabular-nums mt-0.5">{analytics.unresolvedCount}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">◐ Đang cải thiện</div>
              <div className="text-xl font-bold text-[#1155c7] tabular-nums mt-0.5">{analytics.inProgressCount}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">● Đã khắc phục</div>
              <div className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">{analytics.resolvedCount}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">↻ Lặp lại</div>
              <div className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">{analytics.recurringCount}</div>
            </div>
          </div>
        </section>
      </div>

      {/* Second Charts Row: Top 5 Frequent Errors + Weekly Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Top 5 lỗi thường gặp nhất</h2>
              <p className="text-xs text-slate-500 mt-0.5">Bấm vào từng nhóm để xem danh sách câu sai</p>
            </div>
          </div>
          {analytics.topCategories.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Chưa có lỗi nào được ghi nhận.</p>
          ) : (
            <div className="divide-y divide-slate-200/70">
              {analytics.topCategories.slice(0, 5).map((item, idx) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => onFilterByCategory(item.category)}
                  className="w-full py-3 text-left group hover:bg-[#eef6ff]/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800 group-hover:text-[#196eef] truncate">
                      {idx + 1}. {item.category}
                    </span>
                    <span className="text-xs text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                      <strong className="text-slate-900 font-semibold">{item.count}</strong> lỗi · {item.share}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.type === 'knowledge' ? 'bg-[#196eef]' : 'bg-[#ff7b1c]'}`}
                      style={{
                        width: `${Math.max(8, Math.round((item.count / analytics.topCategories[0].count) * 100))}%`,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Tiến độ khắc phục lỗi theo tuần</h2>
              <p className="text-xs text-slate-500 mt-0.5">So sánh số lỗi mới ghi nhận và số lỗi đã xử lý xong</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 whitespace-nowrap shrink-0">
              <span className="text-[#196eef] font-medium">— Lỗi mới</span>
              <span className="text-emerald-600 font-medium">— Đã khắc phục</span>
            </div>
          </div>
          <div className="h-56 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.weeklyTrend} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="loggedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#196eef" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#196eef" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="week" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                  }}
                />
                <Area type="monotone" dataKey="logged" name="Lỗi mới" stroke="#196eef" strokeWidth={2.5} fill="url(#loggedGrad)" />
                <Area type="monotone" dataKey="resolved" name="Đã khắc phục" stroke="#059669" strokeWidth={2.5} fill="url(#resolvedGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Pattern Analysis + Personal Action Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">Phân tích xu hướng lỗi tự động</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Hệ thống tự phát hiện điểm yếu lặp lại từ nhật ký Listening và Reading của bạn
          </p>
          <div className="divide-y divide-slate-200/80">
            {analytics.patterns.map((pat) => (
              <div key={pat.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">{pat.title}</h3>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      pat.priority === 'high' ? 'text-[#e86007]' : 'text-[#1155c7]'
                    }`}
                  >
                    {pat.priority === 'high' ? 'Ưu tiên cao' : 'Lưu ý'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{pat.detail}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-800">Gợi ý: {pat.action}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate(pat.targetTab)}
                    className="text-xs font-semibold text-[#196eef] hover:text-[#1155c7] whitespace-nowrap shrink-0"
                  >
                    Mở →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">Kế hoạch hành động cá nhân</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Việc cần làm được tạo tự động từ dữ liệu lỗi + mục tiêu riêng của bạn
          </p>
          <div className="divide-y divide-slate-200/80">
            {allActionTasks.map((task) => (
              <div key={task.id} className="flex items-start gap-3 py-3 first:pt-0">
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id, Boolean(task.isAuto))}
                  aria-label={task.done ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'}
                  className="mt-0.5 text-[#196eef] hover:text-[#1155c7] shrink-0"
                >
                  {task.done ? <CheckSquare className="h-4.5 w-4.5" /> : <Square className="h-4.5 w-4.5 text-slate-400" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm leading-snug ${task.done ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                    {task.text}
                  </p>
                  {task.isAuto && task.targetTab && !task.done && (
                    <button
                      type="button"
                      onClick={() => onNavigate(task.targetTab!)}
                      className="mt-1 text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Thực hiện ngay →
                    </button>
                  )}
                </div>
                {!task.isAuto && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomTask(task.id)}
                    aria-label="Xóa mục tiêu"
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddTask} className="mt-4 pt-4 border-t border-slate-200/80 flex items-center gap-2">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Thêm việc cần luyện (vd: Làm 10 câu Part 5 giới từ)..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm</span>
            </button>
          </form>
        </section>
      </div>

      {/* Pivot Matrix: Part x Top 5 Error Categories */}
      {analytics.pivotColumns.length > 0 && (
        <section className="glass-panel rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-slate-900">Bảng Pivot: Part × Nguyên nhân phổ biến</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Nhìn nhanh nhóm lỗi nào đang tập trung nhiều nhất ở từng Part
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4 whitespace-nowrap">Part</th>
                  {analytics.pivotColumns.map((col) => (
                    <th key={col} className="py-2.5 px-3 text-center whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                  <th className="py-2.5 pl-3 text-right whitespace-nowrap">Tổng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 tabular-nums">
                {analytics.pivotRows.map((row) => (
                  <tr key={row.part} className="hover:bg-[#eef6ff]/40 transition-colors">
                    <td className="py-2.5 pr-4 font-medium text-slate-800 whitespace-nowrap">{row.part}</td>
                    {analytics.pivotColumns.map((col) => {
                      const val = row.counts[col] || 0;
                      const heat =
                        val >= 2
                          ? 'bg-[#ff7b1c]/20 text-[#b44500] font-semibold'
                          : val === 1
                          ? 'bg-[#196eef]/12 text-[#1155c7] font-medium'
                          : 'text-slate-300';
                      return (
                        <td key={col} className="py-2 px-3 text-center">
                          <span className={`inline-block min-w-7 rounded-md px-2 py-0.5 text-xs ${heat}`}>
                            {val === 0 ? '—' : val}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right font-semibold text-slate-900">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
