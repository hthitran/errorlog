import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Headphones,
  Pencil,
  Plus,
  Sparkles,
  Square,
  Star,
  Table2,
  Target,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { AppState, NavTab, PracticeLogEntry, ToeicPart } from '../types/toeic';
import {
  computeDashboardAnalytics,
  formatPracticePartsLabel,
  getErrorsLinkedToPracticeLog,
  resolvePracticeTargetParts,
} from '../utils/analytics';
import { TOEIC_PART_QUESTION_RANGES } from '../data/constants';
import { getTodayStr } from '../utils/srs';
import {
  calculateFullTestScore,
  estimateRequiredCorrectBySplit,
  LISTENING_SCORE_TABLE,
  READING_SCORE_TABLE,
} from '../utils/scoreConversion';
import { PixelFishMascot } from './PixelFishMascot';
import { TopFishBannerCanvas } from './TopFishBannerCanvas';
import { SeaCreatureSticker } from './SeaCreatureSticker';

interface DashboardViewProps {
  state: AppState;
  fishPaused?: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenPracticeModal: (date?: string) => void;
  onLogErrorFromPractice: (log: PracticeLogEntry, part: ToeicPart) => void;
  onOpenTimer?: () => void;
  onDeletePracticeLog: (id: string) => void;
  onUpdateTargetScore: (targetScore: number, targetListening?: number) => void;
  onOpenScoreModal: () => void;
  onDeleteFullTestScore: (id: string) => void;
  onToggleTask: (id: string, isAuto: boolean) => void;
  onAddCustomTask: (text: string) => void;
  onDeleteCustomTask: (id: string) => void;
  onFilterByCategory: (category: string) => void;
}

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const TARGET_PRESETS = [550, 650, 750, 850, 900, 950];

function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatViFullDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

function formatViShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : dateStr;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  fishPaused = false,
  onNavigate,
  onOpenPracticeModal,
  onLogErrorFromPractice,
  onOpenTimer,
  onDeletePracticeLog,
  onUpdateTargetScore,
  onOpenScoreModal,
  onDeleteFullTestScore,
  onToggleTask,
  onAddCustomTask,
  onDeleteCustomTask,
  onFilterByCategory,
}) => {
  const analytics = useMemo(() => computeDashboardAnalytics(state), [state]);
  const [newTaskText, setNewTaskText] = useState('');
  const todayStr = getTodayStr();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  });

  const practiceLogs = state.practiceLogs ?? [];
  const fullTestScores = state.fullTestScores ?? [];
  const savedTargetScore = state.profile.targetScore ?? 750;
  const savedListeningDefault = useMemo(() => {
    const minL = Math.max(5, savedTargetScore - 495);
    const maxL = Math.min(495, savedTargetScore - 5);
    const raw = state.profile.targetListening ?? Math.round(savedTargetScore / 2 / 5) * 5;
    return Math.max(minL, Math.min(maxL, Math.round(raw / 5) * 5));
  }, [savedTargetScore, state.profile.targetListening]);

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState<string>(String(savedTargetScore));
  const [listeningSplitTarget, setListeningSplitTarget] = useState<number>(savedListeningDefault);
  const [showConversionTable, setShowConversionTable] = useState(false);

  useEffect(() => {
    setTargetInput(String(savedTargetScore));
    setListeningSplitTarget(savedListeningDefault);
  }, [savedTargetScore, savedListeningDefault]);

  const draftTotalTarget = useMemo(() => {
    const parsed = Number(targetInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return savedTargetScore;
    return Math.max(10, Math.min(990, Math.round(parsed / 5) * 5));
  }, [targetInput, savedTargetScore]);

  const minListeningSplit = Math.max(5, draftTotalTarget - 495);
  const maxListeningSplit = Math.min(495, draftTotalTarget - 5);

  const clampedListeningSplit = Math.max(
    minListeningSplit,
    Math.min(maxListeningSplit, Math.round(listeningSplitTarget / 5) * 5)
  );
  const readingSplitTarget = Math.max(5, Math.min(495, draftTotalTarget - clampedListeningSplit));

  const savedReadingSplit = Math.max(5, Math.min(495, savedTargetScore - savedListeningDefault));

  const targetBreakdown = useMemo(
    () =>
      isEditingTarget
        ? estimateRequiredCorrectBySplit(clampedListeningSplit, readingSplitTarget)
        : estimateRequiredCorrectBySplit(savedListeningDefault, savedReadingSplit),
    [
      isEditingTarget,
      clampedListeningSplit,
      readingSplitTarget,
      savedListeningDefault,
      savedReadingSplit,
    ]
  );

  const numericTarget = savedTargetScore;

  const scoredTestsChronological = useMemo(() => {
    const sorted = [...fullTestScores].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
    );
    return sorted.map((entry, idx) => {
      const res = calculateFullTestScore(entry.listeningCorrect, entry.readingCorrect);
      const shortSet = entry.testSet.length > 14 ? `${entry.testSet.slice(0, 12)}…` : entry.testSet;
      return {
        ...entry,
        indexLabel: `${formatViShortDate(entry.date)}${entry.testNo ? ` · ${entry.testNo}` : ''}`,
        testLabel: entry.testNo ? `${entry.testSet} (${entry.testNo})` : entry.testSet,
        shortTestLabel: entry.testNo ? `${shortSet} ${entry.testNo}` : shortSet,
        listeningEst: res.listening.estimated,
        listeningMin: res.listening.min,
        listeningMax: res.listening.max,
        readingEst: res.reading.estimated,
        readingMin: res.reading.min,
        readingMax: res.reading.max,
        totalEst: res.totalEstimated,
        totalMin: res.totalMin,
        totalMax: res.totalMax,
        attemptNo: idx + 1,
      };
    });
  }, [fullTestScores]);

  const scoredTestsNewest = useMemo(
    () => [...scoredTestsChronological].reverse(),
    [scoredTestsChronological]
  );

  const scoreSummary = useMemo(() => {
    if (scoredTestsChronological.length === 0) {
      return {
        bestTotal: 0,
        latestTotal: 0,
        bestListening: 0,
        bestReading: 0,
        avgTotal: 0,
        bestDelta: -numericTarget,
      };
    }
    const bestTotal = Math.max(...scoredTestsChronological.map((s) => s.totalEst));
    const latestTotal = scoredTestsChronological[scoredTestsChronological.length - 1].totalEst;
    const bestListening = Math.max(...scoredTestsChronological.map((s) => s.listeningEst));
    const bestReading = Math.max(...scoredTestsChronological.map((s) => s.readingEst));
    const avgTotal = Math.round(
      scoredTestsChronological.reduce((sum, s) => sum + s.totalEst, 0) / scoredTestsChronological.length
    );
    return {
      bestTotal,
      latestTotal,
      bestListening,
      bestReading,
      avgTotal,
      bestDelta: bestTotal - numericTarget,
    };
  }, [scoredTestsChronological, numericTarget]);

  const updateDraftTotal = (rawVal: number) => {
    const clamped = Math.max(10, Math.min(990, Math.round((Number(rawVal) || 750) / 5) * 5));
    const currentTotal = Math.max(10, draftTotalTarget);
    const ratio = clampedListeningSplit / currentTotal;
    const nextMinL = Math.max(5, clamped - 495);
    const nextMaxL = Math.min(495, clamped - 5);
    const scaledL = Math.max(nextMinL, Math.min(nextMaxL, Math.round((clamped * ratio) / 5) * 5));
    setTargetInput(String(clamped));
    setListeningSplitTarget(scaledL);
  };

  const handleSaveTarget = () => {
    const clamped = Math.max(10, Math.min(990, Math.round((Number(targetInput) || 750) / 5) * 5));
    const nextMinL = Math.max(5, clamped - 495);
    const nextMaxL = Math.min(495, clamped - 5);
    const nextL = Math.max(nextMinL, Math.min(nextMaxL, Math.round(listeningSplitTarget / 5) * 5));
    setTargetInput(String(clamped));
    setListeningSplitTarget(nextL);
    onUpdateTargetScore(clamped, nextL);
    setIsEditingTarget(false);
  };

  const logsByDate = useMemo(() => {
    const map = new Map<string, PracticeLogEntry[]>();
    for (const log of practiceLogs) {
      const list = map.get(log.date);
      if (list) list.push(log);
      else map.set(log.date, [log]);
    }
    return map;
  }, [practiceLogs]);

  const calendarCells = useMemo(() => {
    const { year, month } = viewMonth;
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    const cells: {
      dateStr: string;
      day: number;
      inCurrentMonth: boolean;
      totalQuestions: number;
      sessionCount: number;
    }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const prevDate = new Date(year, month - 1, d);
      const dateStr = formatDateKey(prevDate.getFullYear(), prevDate.getMonth(), d);
      const entries = logsByDate.get(dateStr) || [];
      cells.push({
        dateStr,
        day: d,
        inCurrentMonth: false,
        totalQuestions: entries.reduce((sum, e) => sum + e.questionsPracticed, 0),
        sessionCount: entries.length,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatDateKey(year, month, d);
      const entries = logsByDate.get(dateStr) || [];
      cells.push({
        dateStr,
        day: d,
        inCurrentMonth: true,
        totalQuestions: entries.reduce((sum, e) => sum + e.questionsPracticed, 0),
        sessionCount: entries.length,
      });
    }

    const totalSlots = Math.ceil(cells.length / 7) * 7;
    let nextDay = 1;
    while (cells.length < totalSlots) {
      const nextDate = new Date(year, month + 1, nextDay);
      const dateStr = formatDateKey(nextDate.getFullYear(), nextDate.getMonth(), nextDay);
      const entries = logsByDate.get(dateStr) || [];
      cells.push({
        dateStr,
        day: nextDay,
        inCurrentMonth: false,
        totalQuestions: entries.reduce((sum, e) => sum + e.questionsPracticed, 0),
        sessionCount: entries.length,
      });
      nextDay++;
    }

    return cells;
  }, [viewMonth, logsByDate]);

  const monthPrefix = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}`;
  const monthLogs = useMemo(
    () => practiceLogs.filter((l) => l.date.startsWith(monthPrefix)),
    [practiceLogs, monthPrefix]
  );
  const monthTotalQuestions = useMemo(
    () => monthLogs.reduce((sum, l) => sum + l.questionsPracticed, 0),
    [monthLogs]
  );
  const monthActiveDays = useMemo(() => new Set(monthLogs.map((l) => l.date)).size, [monthLogs]);
  const latestTestSet = practiceLogs[0]?.testSet || 'Chưa có';

  const selectedDayLogs = logsByDate.get(selectedDate) || [];
  const selectedDayTotal = selectedDayLogs.reduce((sum, l) => sum + l.questionsPracticed, 0);
  const selectedDayMinutes = selectedDayLogs.reduce((sum, l) => sum + (l.durationMinutes || 0), 0);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const jumpToToday = () => {
    const [y, m] = todayStr.split('-').map(Number);
    setViewMonth({ year: y || new Date().getFullYear(), month: (m || 1) - 1 });
    setSelectedDate(todayStr);
  };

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

  const getPartBarColor = (acc: number) => {
    if (acc >= 85) return '#2EAD7B';
    if (acc >= 72) return '#196eef';
    return '#ff7b1c';
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Greeting & Core Cycle Panel (Glassmorphism matching sidebar & top bar) */}
      <section className="glass-sidebar backdrop-blur-md rounded-2xl overflow-hidden">
        <div className="grid grid-cols-6 h-1.5 w-full">
          <div className="bg-[#196eef]" />
          <div className="bg-[#BCA4FF]" />
          <div className="bg-[#F4A7D2]" />
          <div className="bg-[#FEF08A]" />
          <div className="bg-[#2EAD7B]" />
          <div className="bg-[#ff7b1c]" />
        </div>
        <div className="relative overflow-hidden">
          <TopFishBannerCanvas paused={fishPaused} transparentBg className="z-0" />
          <div className="relative z-10 p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <PixelFishMascot
              size={64}
              mood={analytics.dueVocabCount === 0 && analytics.dueReviewsCount === 0 ? 'cheer' : 'idle'}
            />
            <div>
              <h1 className="font-borel text-2xl sm:text-3xl text-[#0f3f9e] text-glass-crisp text-balance">
                Chào bạn, cùng bơi qua mọi câu sai nhé!
              </h1>
              <p className="text-sm text-slate-800 mt-0.5 font-medium text-glass-crisp">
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
              onClick={() => onOpenPracticeModal(selectedDate)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-[#196eef]/40 hover:text-[#196eef] transition-colors whitespace-nowrap shrink-0"
            >
              Ghi buổi luyện tập
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  analytics.dueVocabCount > 0
                    ? 'flashcards'
                    : analytics.dueReviewsCount > 0
                    ? 'review'
                    : 'guide'
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#ff7b1c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                {analytics.dueVocabCount > 0 || analytics.dueReviewsCount > 0
                  ? 'Ôn ngay hôm nay'
                  : 'Hướng dẫn từng bước'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
          </div>
        </div>
      </section>

      {/* Top KPI Row + Compact Cute Target Score Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="glass-panel relative rounded-2xl border-2 border-[#bcddff] p-6 lg:col-span-8 flex items-center">
          <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="coralPink" size={24} />
            <SeaCreatureSticker kind="starfishOrange" size={18} />
          </div>
          <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-0 sm:divide-x sm:divide-slate-200/80">
            <div className="sm:pr-5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#eef6ff] text-[#196eef] shrink-0">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">Số câu đã luyện</p>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {analytics.totalPracticed.toLocaleString('vi-VN')}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                ~{(analytics.totalPracticed / 200).toFixed(1)} đề TOEIC L&amp;R
              </p>
            </div>

            <div className="sm:px-5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#2EAD7B]/15 text-[#197a54] shrink-0">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">Tỷ lệ chính xác</p>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#2EAD7B] tabular-nums">
                {analytics.overallAccuracy}%
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {Math.max(0, analytics.totalPracticed - analytics.totalWrongBaselinePlusLogged).toLocaleString('vi-VN')} câu đúng
              </p>
            </div>

            <div className="sm:px-5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#BCA4FF]/35 text-[#4c1d95] shrink-0">
                  <Award className="h-3.5 w-3.5" />
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">Lỗi đã ghi</p>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#5b21b6] tabular-nums">
                {analytics.totalLoggedErrors}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.listeningCount} L · {analytics.readingCount} R
              </p>
            </div>

            <div className="sm:pl-5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#F4A7D2]/40 text-[#9d174d] shrink-0">
                  <Flame className="h-3.5 w-3.5" />
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">Chưa khắc phục</p>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#e86007] tabular-nums">
                {openErrorCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.recurringCount} lặp · {analytics.resolvedCount} xong
              </p>
            </div>
          </div>
        </section>

        {/* Compact Cute Target Score Card */}
        <section className="relative rounded-2xl border-2 border-[#BCA4FF] bg-[#fef9c3] shadow-[0_8px_28px_-12px_rgba(17,85,199,0.14)] lg:col-span-4 flex flex-col">
          <div className="hidden sm:block absolute -top-4 right-5 z-20 pointer-events-none">
            <SeaCreatureSticker kind="seahorse" size={26} float />
          </div>
          <div className="grid grid-cols-4 h-1.5 w-full shrink-0 rounded-t-[14px] overflow-hidden">
            <div className="bg-[#FEF08A]" />
            <div className="bg-[#F4A7D2]" />
            <div className="bg-[#BCA4FF]" />
            <div className="bg-[#2EAD7B]" />
          </div>

          {!isEditingTarget ? (
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#BCA4FF] text-[#2e1065] shrink-0">
                    <Target className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-bold text-[#4c1d95]">Mục tiêu TOEIC</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTargetInput(String(savedTargetScore));
                    setListeningSplitTarget(savedListeningDefault);
                    setIsEditingTarget(true);
                  }}
                  aria-label="Chỉnh mục tiêu điểm"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BCA4FF] bg-white px-2.5 py-1 text-xs font-semibold text-[#4c1d95] hover:bg-[#BCA4FF]/25 transition-colors"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Chỉnh</span>
                </button>
              </div>

              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#4c1d95]">
                    {savedTargetScore}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">/ 990</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF08A] px-2 py-0.5 text-xs font-bold text-[#713f12]">
                  <Star className="h-3.5 w-3.5 fill-[#facc15] text-[#a16207]" />
                  <span>
                    {targetBreakdown.listening.recommendedCorrect + targetBreakdown.reading.recommendedCorrect} câu
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="rounded-xl border border-[#F4A7D2] bg-white px-2.5 py-1.5 flex items-center justify-between gap-1">
                  <span className="font-semibold text-[#831843]">L {targetBreakdown.listening.targetScore}</span>
                  <span className="font-bold text-[#9d174d]">~{targetBreakdown.listening.recommendedCorrect}c</span>
                </div>
                <div className="rounded-xl border border-[#2EAD7B]/60 bg-white px-2.5 py-1.5 flex items-center justify-between gap-1">
                  <span className="font-semibold text-[#14532d]">R {targetBreakdown.reading.targetScore}</span>
                  <span className="font-bold text-[#197a54]">~{targetBreakdown.reading.recommendedCorrect}c</span>
                </div>
              </div>

              {scoredTestsChronological.length > 0 && (
                <div className="h-1.5 w-full rounded-full bg-[#FEF08A]/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      scoreSummary.bestDelta >= 0 ? 'bg-[#2EAD7B]' : 'bg-[#BCA4FF]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((scoreSummary.bestTotal / Math.max(10, numericTarget)) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <form
              className="p-4 flex-1 flex flex-col justify-between gap-2.5 bg-white"
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveTarget();
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="toeic-target-score" className="text-xs font-bold text-[#4c1d95]">
                  Mục tiêu (10–990)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetInput(String(savedTargetScore));
                      setListeningSplitTarget(savedListeningDefault);
                      setIsEditingTarget(false);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#2EAD7B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#238e64]"
                  >
                    Lưu
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="toeic-target-score"
                  type="number"
                  min={10}
                  max={990}
                  step={5}
                  autoFocus
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  onBlur={() => updateDraftTotal(Number(targetInput))}
                  className="w-24 rounded-lg border-2 border-[#BCA4FF] bg-[#BCA4FF]/15 px-2.5 py-1 text-xl font-extrabold text-[#4c1d95] tabular-nums focus:border-[#7c3aed] focus:bg-white focus:outline-none"
                />
                <div className="flex flex-wrap gap-1 flex-1">
                  {TARGET_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateDraftTotal(preset)}
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors ${
                        draftTotalTarget === preset
                          ? 'bg-[#BCA4FF] text-[#2e1065]'
                          : 'bg-[#FEF08A] text-[#713f12] hover:bg-[#F4A7D2]/50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                  <span className="text-[#9d174d]">
                    Listening {clampedListeningSplit}đ (~{targetBreakdown.listening.recommendedCorrect}c)
                  </span>
                  <span className="text-[#197a54]">
                    Reading {readingSplitTarget}đ (~{targetBreakdown.reading.recommendedCorrect}c)
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Chia điểm Listening và Reading"
                  min={minListeningSplit}
                  max={maxListeningSplit}
                  step={5}
                  disabled={minListeningSplit >= maxListeningSplit}
                  value={clampedListeningSplit}
                  onChange={(e) => setListeningSplitTarget(Number(e.target.value))}
                  className="w-full h-2 rounded-full bg-slate-200 cursor-pointer accent-[#7c3aed] disabled:opacity-50"
                />
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Practice Log Calendar */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#b8e8d4] p-6">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-8 z-20 pointer-events-none">
          <SeaCreatureSticker kind="coralOrange" size={24} />
          <SeaCreatureSticker kind="shell" size={18} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-[#196eef]" />
              <h2 className="font-borel-icon text-xl sm:text-2xl text-[#1155c7]">Practice Log</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Bấm vào từng ngày để xem bộ đề đã làm hoặc ghi nhanh số câu luyện tập.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Tháng trước"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-3 text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                Tháng {String(viewMonth.month + 1).padStart(2, '0')} / {viewMonth.year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Tháng sau"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {onOpenTimer && (
              <button
                type="button"
                onClick={onOpenTimer}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2EAD7B]/40 bg-[#eafaf3] px-3 py-2 text-xs font-semibold text-[#197a54] hover:bg-[#d5f5e7] transition-colors whitespace-nowrap shrink-0"
              >
                <Timer className="h-3.5 w-3.5" />
                <span>Tập trung luyện đề</span>
              </button>
            )}
            <button
              type="button"
              onClick={jumpToToday}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#196eef]/40 hover:text-[#196eef] transition-colors whitespace-nowrap shrink-0"
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => onOpenPracticeModal(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ghi buổi luyện</span>
            </button>
          </div>
        </div>

        {/* Monthly summary inline strip */}
        <div className="mt-4 py-3 border-y border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-0 sm:divide-x sm:divide-slate-200/80">
          <div className="sm:pr-4">
            <span className="text-xs text-slate-500">Số câu tháng này</span>
            <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
              {monthTotalQuestions.toLocaleString('vi-VN')} câu
            </p>
          </div>
          <div className="sm:px-4">
            <span className="text-xs text-slate-500">Số buổi trong tháng</span>
            <p className="text-base font-bold text-[#196eef] tabular-nums mt-0.5">
              {monthLogs.length} buổi
            </p>
          </div>
          <div className="sm:px-4">
            <span className="text-xs text-slate-500">Ngày có luyện tập</span>
            <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
              {monthActiveDays} ngày
            </p>
          </div>
          <div className="sm:pl-4">
            <span className="text-xs text-slate-500">Bộ đề gần nhất</span>
            <p className="text-base font-bold text-[#e86007] truncate mt-0.5">
              {latestTestSet}
            </p>
          </div>
        </div>

        {/* 12-col Calendar + Selected Day Detail */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calendar grid */}
          <div className="lg:col-span-7">
            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                const isToday = cell.dateStr === todayStr;
                const isSelected = cell.dateStr === selectedDate;

                let toneCls =
                  'bg-white border-slate-200/80 text-slate-700 hover:border-[#196eef]/40';
                let countCls = 'text-[#1155c7]';
                let subCls = 'text-slate-500';

                if (cell.totalQuestions >= 150) {
                  toneCls =
                    'bg-[#196eef] border-[#196eef] text-white hover:bg-[#1155c7]';
                  countCls = 'text-white';
                  subCls = 'text-sky-100';
                } else if (cell.totalQuestions >= 50) {
                  toneCls =
                    'bg-[#dbeafe] border-[#196eef]/35 text-[#0f3d91] hover:border-[#196eef]/60';
                  countCls = 'text-[#1155c7]';
                } else if (cell.totalQuestions > 0) {
                  toneCls =
                    'bg-[#eef6ff] border-[#196eef]/25 text-slate-900 hover:border-[#196eef]/50';
                  countCls = 'text-[#1155c7]';
                }

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell.dateStr);
                      if (!cell.inCurrentMonth) {
                        const [ny, nm] = cell.dateStr.split('-').map(Number);
                        if (ny && nm) setViewMonth({ year: ny, month: nm - 1 });
                      }
                    }}
                    className={`min-h-[64px] sm:min-h-[72px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all ${toneCls} ${
                      !cell.inCurrentMonth ? 'opacity-40' : ''
                    } ${isSelected ? 'ring-2 ring-[#ff7b1c] ring-offset-1' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-xs font-semibold tabular-nums">{cell.day}</span>
                      {isToday && (
                        <span
                          className={`text-[10px] font-bold ${
                            cell.totalQuestions >= 150 ? 'text-amber-200' : 'text-[#e86007]'
                          }`}
                        >
                          Nay
                        </span>
                      )}
                    </div>
                    {cell.totalQuestions > 0 ? (
                      <div className="mt-1">
                        <div className={`text-[11px] sm:text-xs font-bold leading-tight tabular-nums ${countCls}`}>
                          {cell.totalQuestions} câu
                        </div>
                        {cell.sessionCount > 1 && (
                          <div className={`text-[10px] leading-tight tabular-nums ${subCls}`}>
                            {cell.sessionCount} buổi
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-300 leading-tight">—</div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Mỗi ô hiển thị tổng số câu đã luyện trong ngày.</span>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs border border-slate-200 bg-white" /> 0
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs border border-[#196eef]/25 bg-[#eef6ff]" /> 1–49
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs border border-[#196eef]/35 bg-[#dbeafe]" /> 50–149
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#196eef]" /> 150+ câu
                </span>
              </div>
            </div>
          </div>

          {/* Selected Day Inspector Panel */}
          <div className="lg:col-span-5 lg:border-l lg:border-slate-200/80 lg:pl-6 flex flex-col justify-between min-h-[260px]">
            <div>
              <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-200/80">
                <div>
                  <p className="text-xs font-medium text-slate-500">Chi tiết ngày đã chọn</p>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                    {formatViFullDate(selectedDate)}
                  </h3>
                </div>
                <span className="text-sm font-bold text-[#196eef] tabular-nums whitespace-nowrap shrink-0">
                  {selectedDayTotal} câu{selectedDayMinutes > 0 ? ` · ${selectedDayMinutes}p` : ''}
                </span>
              </div>

              {selectedDayLogs.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-500">
                    Chưa có buổi luyện nào được ghi cho ngày này.
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Bấm nút bên dưới để chọn bộ đề (ETS, YBM, SINAGONG...) và lưu số câu đã làm.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80 max-h-[340px] overflow-y-auto pr-1">
                  {selectedDayLogs.map((log) => {
                    const sessionParts = resolvePracticeTargetParts(log.part, log.selectedParts);
                    const linked = getErrorsLinkedToPracticeLog(
                      log,
                      state.listeningErrors,
                      state.readingErrors
                    );
                    return (
                      <div
                        key={log.id}
                        onClick={() => onLogErrorFromPractice(log, sessionParts[0])}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onLogErrorFromPractice(log, sessionParts[0]);
                          }
                        }}
                        className="py-3 px-2 -mx-2 rounded-xl cursor-pointer hover:bg-[#eef6ff]/70 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                              <span className="text-sm font-semibold text-slate-900">{log.testSet}</span>
                              {log.testNo && (
                                <span className="text-xs font-medium text-slate-500">· {log.testNo}</span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              {formatPracticePartsLabel(log)} ·{' '}
                              <strong className="font-semibold text-[#196eef]">
                                {log.questionsPracticed} câu
                              </strong>
                              {log.wrongCount > 0 && (
                                <span className="text-[#e86007]"> · {log.wrongCount} sai</span>
                              )}
                              {log.durationMinutes && log.durationMinutes > 0 && (
                                <span className="text-[#197a54] font-medium">
                                  {' '}· {log.durationMinutes}p (~{Math.round((log.durationMinutes * 60) / Math.max(1, log.questionsPracticed))}s/câu)
                                </span>
                              )}
                            </div>
                            {log.notes && (
                              <p className="mt-1 text-xs text-slate-500 leading-snug">{log.notes}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeletePracticeLog(log.id);
                            }}
                            aria-label={`Xóa buổi luyện ${log.testSet}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div
                          className="mt-2 flex flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span
                            className={`text-[11px] font-semibold tabular-nums mr-0.5 ${
                              log.wrongCount > 0 && linked.total >= log.wrongCount
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {log.wrongCount > 0
                              ? `Đã ghi ${linked.total}/${log.wrongCount} lỗi`
                              : linked.total > 0
                              ? `Đã ghi ${linked.total} lỗi`
                              : 'Ghi lỗi:'}
                          </span>
                          {sessionParts.map((p) => {
                            const rng = TOEIC_PART_QUESTION_RANGES[p];
                            const partErrCount = linked.byPart[p] || 0;
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => onLogErrorFromPractice(log, p)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#196eef]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1155c7] hover:border-[#196eef] hover:bg-[#196eef] hover:text-white transition-colors tabular-nums"
                              >
                                <Plus className="h-3 w-3" />
                                <span>
                                  {p.replace('Part ', 'P')} ({rng.start}–{rng.end})
                                  {partErrCount > 0 ? ` · ${partErrCount}` : ''}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => onOpenPracticeModal(selectedDate)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#196eef]/30 bg-[#eef6ff] px-4 py-2.5 text-xs font-semibold text-[#1155c7] hover:bg-[#dbeafe] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ghi buổi luyện ngày {formatViShortDate(selectedDate)}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full Test Score Tracker & Chart */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#d8cbff] p-6">
        <div className="hidden sm:block absolute -top-4 right-8 z-20 pointer-events-none">
          <SeaCreatureSticker kind="turtle" size={28} float />
        </div>
        <div className="hidden sm:block absolute -bottom-2.5 left-8 z-20 pointer-events-none">
          <SeaCreatureSticker kind="coralLav" size={20} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#BCA4FF] text-[#2e1065] shrink-0">
                <Award className="h-4.5 w-4.5" />
              </span>
              <h2 className="font-borel-icon text-xl sm:text-2xl text-[#4c1d95]">
                Full Test
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowConversionTable((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BCA4FF] bg-[#BCA4FF]/20 px-3 py-2 text-xs font-semibold text-[#4c1d95] hover:bg-[#BCA4FF]/35 transition-colors whitespace-nowrap shrink-0"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Bảng quy đổi</span>
              {showConversionTable ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenScoreModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2EAD7B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#238e64] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ghi điểm Full Test</span>
            </button>
          </div>
        </div>

        {/* Collapsible Conversion Reference Table (Solid pastel surface, zero gradient) */}
        {showConversionTable && (
          <div className="mt-4 rounded-2xl border border-[#BCA4FF] bg-[#BCA4FF]/12 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-[#4c1d95]">
                Bảng quy đổi điểm TOEIC tham khảo (số câu đúng → khung điểm quy đổi)
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="overflow-hidden rounded-xl border border-[#F4A7D2] bg-white">
                <div className="bg-[#F4A7D2]/30 px-3 py-2 text-xs font-bold text-[#831843] flex justify-between">
                  <span>Listening</span>
                  <span>Scaled Score</span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#F4A7D2]/25 text-xs tabular-nums">
                  {LISTENING_SCORE_TABLE.map((row) => (
                    <div key={`L-${row.rawMin}`} className="flex justify-between px-3 py-1.5 hover:bg-[#F4A7D2]/15">
                      <span className="font-medium text-slate-700">
                        {row.rawMin === row.rawMax ? `${row.rawMin}` : `${row.rawMin}–${row.rawMax}`} câu
                      </span>
                      <span className="font-semibold text-[#9d174d]">
                        {row.scaledMin === row.scaledMax ? row.scaledMin : `${row.scaledMin}–${row.scaledMax}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#2EAD7B]/60 bg-white">
                <div className="bg-[#2EAD7B]/15 px-3 py-2 text-xs font-bold text-[#14532d] flex justify-between">
                  <span>Reading</span>
                  <span>Scaled Score</span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#2EAD7B]/15 text-xs tabular-nums">
                  {READING_SCORE_TABLE.map((row) => (
                    <div key={`R-${row.rawMin}`} className="flex justify-between px-3 py-1.5 hover:bg-[#2EAD7B]/10">
                      <span className="font-medium text-slate-700">
                        {row.rawMin === row.rawMax ? `${row.rawMin}` : `${row.rawMin}–${row.rawMax}`} câu
                      </span>
                      <span className="font-semibold text-[#197a54]">
                        {row.scaledMin === row.scaledMax ? row.scaledMin : `${row.scaledMin}–${row.scaledMax}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {scoredTestsChronological.length === 0 ? (
          <div className="mt-5 rounded-2xl border-2 border-dashed border-[#BCA4FF] bg-[#BCA4FF]/10 py-10 px-4 text-center">
            <p className="text-sm font-medium text-slate-700">
              Bạn chưa lưu kết quả Full Test (200 câu) nào.
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Sau khi làm xong một đề ETS, YBM hoặc Sinagong, nhập số câu Listening &amp; Reading đúng để xem điểm ước tính và biểu đồ tiến bộ của bạn!
            </p>
            <button
              type="button"
              onClick={onOpenScoreModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2EAD7B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#238e64] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nhập kết quả Full Test đầu tiên</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* 4 Score Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-xl border border-[#BCA4FF] bg-[#BCA4FF]/20 p-3.5">
                <div className="text-xs font-medium text-[#4c1d95]">Điểm cao nhất</div>
                <div className="mt-1 text-2xl font-extrabold text-[#4c1d95]">~{scoreSummary.bestTotal}</div>
                <div className="text-[11px] text-[#5b21b6]">trên {scoredTestsChronological.length} bài thi thử</div>
              </div>
              <div className="rounded-xl border border-amber-300 bg-[#FEF08A]/70 p-3.5">
                <div className="text-xs font-medium text-[#713f12]">Lần gần nhất</div>
                <div className="mt-1 text-2xl font-extrabold text-[#713f12]">~{scoreSummary.latestTotal}</div>
                <div className="text-[11px] text-[#854d0e]">Trung bình: ~{scoreSummary.avgTotal}đ</div>
              </div>
              <div className="rounded-xl border border-[#F4A7D2] bg-[#F4A7D2]/25 p-3.5">
                <div className="text-xs font-medium text-[#831843]">Listening cao nhất</div>
                <div className="mt-1 text-2xl font-extrabold text-[#9d174d]">~{scoreSummary.bestListening}</div>
                <div className="text-[11px] text-[#831843]">Mục tiêu: {targetBreakdown.listening.targetScore}đ</div>
              </div>
              <div className="rounded-xl border border-[#2EAD7B]/60 bg-[#2EAD7B]/12 p-3.5">
                <div className="text-xs font-medium text-[#14532d]">Reading cao nhất</div>
                <div className="mt-1 text-2xl font-extrabold text-[#197a54]">~{scoreSummary.bestReading}</div>
                <div className="text-[11px] text-[#14532d]">Mục tiêu: {targetBreakdown.reading.targetScore}đ</div>
              </div>
            </div>

            {/* Chart (Solid fills, zero gradients) */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-slate-700">
                  Biểu đồ biến động điểm qua từng lần luyện Full Test
                </span>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
                  <span className="text-[#5b21b6]">— Tổng điểm</span>
                  <span className="text-[#9d174d]">— Listening</span>
                  <span className="text-[#2EAD7B]">— Reading</span>
                  <span className="rounded bg-[#FEF08A] px-1.5 py-0.5 text-[#713f12]">- - Mục tiêu ({numericTarget}đ)</span>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={scoredTestsChronological}
                    margin={{ top: 12, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="indexLabel"
                      tick={{ fill: '#475569', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 990]}
                      ticks={[0, 250, 500, 750, 990]}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as (typeof scoredTestsChronological)[number] | undefined;
                        if (!row) return null;
                        return (
                          <div className="rounded-xl border border-[#BCA4FF] bg-white px-3.5 py-2.5 shadow-md text-xs space-y-1 tabular-nums">
                            <div className="font-bold text-slate-900">{row.testLabel}</div>
                            <div className="text-slate-500">{formatViFullDate(row.date)}</div>
                            <div className="pt-1 border-t border-slate-100 font-bold text-[#5b21b6]">
                              Tổng ước tính: ~{row.totalEst}đ ({row.totalMin}–{row.totalMax})
                            </div>
                            <div className="text-[#9d174d]">
                              Listening: {row.listeningCorrect}/100 câu → ~{row.listeningEst}đ ({row.listeningMin}–{row.listeningMax})
                            </div>
                            <div className="text-[#197a54]">
                              Reading: {row.readingCorrect}/100 câu → ~{row.readingEst}đ ({row.readingMin}–{row.readingMax})
                            </div>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine
                      y={numericTarget}
                      stroke="#eab308"
                      strokeDasharray="6 4"
                      strokeWidth={2}
                      label={{
                        value: `Mục tiêu ${numericTarget}`,
                        position: 'insideTopRight',
                        fill: '#854d0e',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalEst"
                      name="Tổng ước tính"
                      stroke="#7c3aed"
                      strokeWidth={2.75}
                      fill="#BCA4FF"
                      fillOpacity={0.22}
                      dot={{ r: 4, fill: '#BCA4FF', strokeWidth: 2, stroke: '#5b21b6' }}
                      activeDot={{ r: 6, fill: '#7c3aed' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="listeningEst"
                      name="Listening"
                      stroke="#F4A7D2"
                      strokeWidth={2.75}
                      dot={{ r: 3.5, fill: '#F4A7D2', stroke: '#9d174d', strokeWidth: 1.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="readingEst"
                      name="Reading"
                      stroke="#2EAD7B"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#2EAD7B' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Score History Table */}
            <div className="w-full overflow-x-auto md:overflow-x-visible">
              <table className="w-full table-fixed text-left border-collapse text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="w-[10%] py-2 pr-2">Ngày</th>
                    <th className="w-[22%] py-2 px-2">Bộ đề</th>
                    <th className="w-[16%] py-2 px-2 text-[#9d174d]">Listening</th>
                    <th className="w-[16%] py-2 px-2 text-[#197a54]">Reading</th>
                    <th className="w-[17%] py-2 px-2 text-[#4c1d95]">Tổng ước tính</th>
                    <th className="w-[12%] py-2 px-2">So mục tiêu</th>
                    <th className="w-[7%] py-2 pl-1 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 tabular-nums">
                  {scoredTestsNewest.map((row) => {
                    const diff = row.totalEst - numericTarget;
                    return (
                      <tr key={row.id} className="hover:bg-[#BCA4FF]/10 transition-colors">
                        <td className="py-2.5 pr-2 text-slate-600">
                          {formatViShortDate(row.date)}
                        </td>
                        <td className="py-2.5 px-2 break-words">
                          <div className="font-semibold text-slate-900">{row.testLabel}</div>
                          {row.notes && <div className="text-[11px] text-slate-500">{row.notes}</div>}
                        </td>
                        <td className="py-2.5 px-2 break-words">
                          <div className="font-semibold text-[#9d174d]">~{row.listeningEst}đ</div>
                          <div className="text-[11px] text-slate-500">({row.listeningCorrect}/100)</div>
                        </td>
                        <td className="py-2.5 px-2 break-words">
                          <div className="font-semibold text-[#197a54]">~{row.readingEst}đ</div>
                          <div className="text-[11px] text-slate-500">({row.readingCorrect}/100)</div>
                        </td>
                        <td className="py-2.5 px-2 break-words">
                          <div className="font-bold text-[#4c1d95]">~{row.totalEst}đ</div>
                          <div className="text-[11px] text-slate-500">
                            ({row.totalMin}–{row.totalMax})
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-semibold">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-xs ${
                              diff >= 0
                                ? 'bg-[#2EAD7B]/15 text-[#14532d]'
                                : 'bg-[#FEF08A] text-[#713f12]'
                            }`}
                          >
                            {diff >= 0 ? `+${diff}đ` : `${diff}đ`}
                          </span>
                        </td>
                        <td className="py-2.5 pl-1 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteFullTestScore(row.id)}
                            aria-label={`Xóa kết quả ${row.testLabel}`}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Accuracy by Part */}
        <section className="glass-panel relative rounded-2xl border-2 border-[#bcddff] p-6 lg:col-span-7 flex flex-col">
          <div className="hidden sm:block absolute -top-3 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="starfishPink" size={22} />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="font-borel text-xl text-slate-900">Tỷ lệ chính xác theo từng Part</h2>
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
        <section className="glass-panel relative rounded-2xl border-2 border-[#fed7aa] p-6 lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="hidden sm:block absolute -top-3.5 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="yellowTang" size={24} flip float />
          </div>
          <div>
            <h2 className="font-borel text-xl text-slate-900">Bản chất lỗi sai</h2>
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
              <span className="text-[#9d174d] font-semibold">Listening ({analytics.listeningCount} · {listeningPct}%)</span>
              <span className="text-[#5b21b6] font-semibold">Reading ({analytics.readingCount} · {readingPct}%)</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="bg-[#F4A7D2] transition-all duration-300" style={{ width: `${listeningPct}%` }} />
              <div className="bg-[#BCA4FF] transition-all duration-300" style={{ width: `${readingPct}%` }} />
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
        <section className="glass-panel relative rounded-2xl border-2 border-[#f8cbe4] p-6 lg:col-span-5">
          <div className="hidden sm:block absolute -top-4 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="jellyPink" size={28} float />
          </div>
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="font-borel text-xl text-slate-900">Top 5 lỗi thường gặp nhất</h2>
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

        <section className="glass-panel relative rounded-2xl border-2 border-[#b8e8d4] p-6 lg:col-span-7 flex flex-col">
          <div className="hidden sm:block absolute -bottom-2.5 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="coralLav" size={22} />
          </div>
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="font-borel text-xl text-slate-900">Tiến độ khắc phục lỗi theo tuần</h2>
              <p className="text-xs text-slate-500 mt-0.5">So sánh số lỗi mới ghi nhận và số lỗi đã xử lý xong</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 whitespace-nowrap shrink-0">
              <span className="text-[#196eef] font-medium">— Lỗi mới</span>
              <span className="text-[#2EAD7B] font-medium">— Đã khắc phục</span>
            </div>
          </div>
          <div className="h-56 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.weeklyTrend} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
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
                <Area type="monotone" dataKey="logged" name="Lỗi mới" stroke="#196eef" strokeWidth={2.5} fill="#196eef" fillOpacity={0.14} />
                <Area type="monotone" dataKey="resolved" name="Đã khắc phục" stroke="#2EAD7B" strokeWidth={2.5} fill="#2EAD7B" fillOpacity={0.16} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Pattern Analysis + Personal Action Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="glass-panel relative rounded-2xl border-2 border-[#d8cbff] p-6 lg:col-span-6">
          <div className="hidden sm:block absolute -top-4 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="jellyLav" size={28} float />
          </div>
          <h2 className="font-borel text-xl text-slate-900">Phân tích xu hướng lỗi tự động</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Hệ thống tự phát hiện điểm yếu lặp lại từ nhật ký Listening và Reading của bạn
          </p>
          {analytics.patterns.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-slate-500">
                Khi bạn ghi lỗi Listening hoặc Reading đầu tiên, hệ thống sẽ tự động nhận diện xu hướng yếu tại đây.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('guide')}
                className="text-xs font-semibold text-[#196eef] hover:underline"
              >
                Vào phần Hướng dẫn thực hành từng bước →
              </button>
            </div>
          ) : (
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
          )}
        </section>

        <section className="glass-panel relative rounded-2xl border-2 border-[#fed7aa] p-6 lg:col-span-6">
          <div className="hidden sm:block absolute -top-3.5 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="clownfish" size={26} flip float />
          </div>
          <h2 className="font-borel text-xl text-slate-900">Kế hoạch hành động cá nhân</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Việc cần làm được tạo tự động từ dữ liệu lỗi + mục tiêu riêng của bạn
          </p>
          {allActionTasks.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Chưa có mục tiêu nào. Bạn có thể tự thêm việc cần luyện ngay bên dưới!
            </p>
          ) : (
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
          )}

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
        <section className="glass-panel relative rounded-2xl border-2 border-[#fde68a] p-6">
          <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
            <SeaCreatureSticker kind="coralYellow" size={24} />
            <SeaCreatureSticker kind="starfishPink" size={18} />
          </div>
          <h2 className="font-borel text-xl text-slate-900">Bảng thống kê theo phần và nguyên nhân</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Nhìn nhanh nhóm lỗi nào đang tập trung nhiều nhất ở từng phần
          </p>
          <div className="w-full overflow-x-auto md:overflow-x-visible">
            <table className="w-full table-fixed text-left border-collapse text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="w-[14%] py-2 pr-2">Part</th>
                  {analytics.pivotColumns.map((col) => (
                    <th key={col} className="py-2 px-1.5 text-center leading-snug break-words">
                      {col}
                    </th>
                  ))}
                  <th className="w-[9%] py-2 pl-2 text-right">Tổng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 tabular-nums">
                {analytics.pivotRows.map((row) => (
                  <tr key={row.part} className="hover:bg-[#eef6ff]/40 transition-colors">
                    <td className="py-2.5 pr-2 font-medium text-slate-800">{row.part}</td>
                    {analytics.pivotColumns.map((col) => {
                      const val = row.counts[col] || 0;
                      const heat =
                        val >= 2
                          ? 'bg-[#ff7b1c]/20 text-[#b44500] font-semibold'
                          : val === 1
                          ? 'bg-[#196eef]/12 text-[#1155c7] font-medium'
                          : 'text-slate-300';
                      return (
                        <td key={col} className="py-2 px-1 text-center">
                          <span className={`inline-block min-w-7 rounded-md px-2 py-0.5 text-xs ${heat}`}>
                            {val === 0 ? '—' : val}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-2 text-right font-semibold text-slate-900">{row.total}</td>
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
