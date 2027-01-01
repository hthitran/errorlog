import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarCheck2,
  Download,
  FileDown,
  FileSpreadsheet,
  Headphones,
  HelpCircle,
  Layers,
  Menu,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Tags,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppState,
  FullTestScoreEntry,
  GrammarItem,
  ListeningError,
  NavTab,
  ParaphraseItem,
  PartPracticeStats,
  PracticeLogEntry,
  PracticeScope,
  ReadingError,
  ReviewStageResult,
  ToeicPart,
  VocabItem,
} from './types/toeic';
import { createSeedState, stripLegacySampleData } from './data/seedData';
import { LISTENING_CATEGORIES, LISTENING_PARTS } from './data/constants';
import {
  applyPracticeLogToPartStats,
  getErrorsLinkedToPracticeLog,
  resolvePracticeTargetParts,
} from './utils/analytics';
import { calculateFullTestScore } from './utils/scoreConversion';
import {
  addDays,
  calculateNextSrs,
  createInitialSrs,
  deriveReviewStatus,
  getNextDueStage,
  getTodayStr,
  isVocabDue,
  type SrsQuality,
} from './utils/srs';
import { exportJsonBackup } from './utils/export';
import { exportErrorsPdf, exportVocabPdf } from './utils/pdfExport';
import { PixelFishCanvas } from './components/PixelFishCanvas';
import { TopFishBannerCanvas } from './components/TopFishBannerCanvas';
import { PixelFishMascot } from './components/PixelFishMascot';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { DashboardView } from './components/DashboardView';
import { ListeningLogView } from './components/ListeningLogView';
import { ReadingLogView } from './components/ReadingLogView';
import { VocabBankView } from './components/VocabBankView';
import { GrammarBankView } from './components/GrammarBankView';
import { ReviewTrackerView } from './components/ReviewTrackerView';
import { FlashcardView, type FlashcardMode } from './components/FlashcardView';
import { CategoriesView } from './components/CategoriesView';
import { GuideView } from './components/GuideView';
import { QuickAddModal, type ErrorPrefillContext, type ModalKind } from './components/QuickAddModal';
import {
  PracticeTimerModal,
  formatTimerClock,
  type TimerMode,
} from './components/PracticeTimerModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, type ToastMessage } from './components/Toast';

const STORAGE_KEY = 'finlog_toeic_state_v1';
const REMOVE_BULK_PACKS_MIGRATION_KEY = 'finlog_remove_bulk_packs_v1';
const CLEAR_SAMPLE_DATA_MIGRATION_KEY = 'finlog_clear_sample_data_v2';

function isBulkPackVocab(item: VocabItem): boolean {
  return /^(U|H)\d{2}-\d{4}$/.test(item.id);
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(REMOVE_BULK_PACKS_MIGRATION_KEY, '1');
      localStorage.setItem(CLEAR_SAMPLE_DATA_MIGRATION_KEY, '1');
      return createSeedState();
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!Array.isArray(parsed.listeningErrors) || !Array.isArray(parsed.vocabItems)) {
      localStorage.setItem(REMOVE_BULK_PACKS_MIGRATION_KEY, '1');
      localStorage.setItem(CLEAR_SAMPLE_DATA_MIGRATION_KEY, '1');
      return createSeedState();
    }
    let nextItems = parsed.vocabItems;
    if (localStorage.getItem(REMOVE_BULK_PACKS_MIGRATION_KEY) !== '1') {
      nextItems = nextItems.filter((item) => !isBulkPackVocab(item));
      localStorage.removeItem('finlog_toeic_20_units_v1');
      localStorage.removeItem('finlog_toeic_etymology_v2');
      localStorage.removeItem('finlog_toeic_hack_30_days_v1');
      localStorage.setItem(REMOVE_BULK_PACKS_MIGRATION_KEY, '1');
    }
    const nextPracticeLogs = Array.isArray(parsed.practiceLogs) ? parsed.practiceLogs : [];
    const nextFullTestScores = Array.isArray(parsed.fullTestScores) ? parsed.fullTestScores : [];
    let hydrated: AppState = {
      ...parsed,
      vocabItems: nextItems,
      practiceLogs: nextPracticeLogs,
      fullTestScores: nextFullTestScores,
      profile: {
        ...parsed.profile,
        targetScore: parsed.profile?.targetScore ?? 750,
      },
    };
    if (localStorage.getItem(CLEAR_SAMPLE_DATA_MIGRATION_KEY) !== '1') {
      hydrated = stripLegacySampleData(hydrated);
      localStorage.setItem(CLEAR_SAMPLE_DATA_MIGRATION_KEY, '1');
    }
    return hydrated;
  } catch {
    return createSeedState();
  }
}

function nextId(prefix: string, existing: { id: string }[]): string {
  let max = 0;
  for (const item of existing) {
    const m = item.id.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

const NAV_ITEMS: {
  id: NavTab;
  num: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  iconColorCls: string;
}[] = [
  { id: 'dashboard', num: '00', label: 'Tổng quan', icon: BarChart3, iconColorCls: 'text-[#196eef]' },
  { id: 'listening', num: '01', label: 'Listening', icon: Headphones, iconColorCls: 'text-[#9d174d]' },
  { id: 'reading', num: '02', label: 'Reading', icon: BookOpen, iconColorCls: 'text-[#2EAD7B]' },
  { id: 'vocab', num: '03', label: 'Kho từ vựng', icon: BookMarked, iconColorCls: 'text-[#5b21b6]' },
  { id: 'grammar', num: '04', label: 'Kho ngữ pháp', icon: FileSpreadsheet, iconColorCls: 'text-[#a16207]' },
  { id: 'review', num: '05', label: 'Theo dõi ôn tập', icon: CalendarCheck2, iconColorCls: 'text-[#ff7b1c]' },
  { id: 'flashcards', num: '06', label: 'Flashcards', icon: Layers, iconColorCls: 'text-[#9d174d]' },
  { id: 'categories', num: '07', label: 'Danh mục lỗi', icon: Tags, iconColorCls: 'text-[#5b21b6]' },
  { id: 'guide', num: '08', label: 'Hướng dẫn', icon: HelpCircle, iconColorCls: 'text-[#2EAD7B]' },
];

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fishPaused, setFishPaused] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [flashcardInitialMode, setFlashcardInitialMode] = useState<FlashcardMode>('flashcard');
  const [flashcardInitialUnit, setFlashcardInitialUnit] = useState<string>('ALL');
  const [listeningCatFilter, setListeningCatFilter] = useState('');
  const [readingCatFilter, setReadingCatFilter] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState<ModalKind>('listening');
  const [practiceInitialDate, setPracticeInitialDate] = useState<string>(getTodayStr);
  const [practiceInitialScope, setPracticeInitialScope] = useState<PracticeScope | undefined>(undefined);
  const [practiceInitialDuration, setPracticeInitialDuration] = useState<number | undefined>(undefined);
  const [editingListening, setEditingListening] = useState<ListeningError | null>(null);
  const [editingReading, setEditingReading] = useState<ReadingError | null>(null);
  const [editingVocab, setEditingVocab] = useState<VocabItem | null>(null);
  const [editingGrammar, setEditingGrammar] = useState<GrammarItem | null>(null);
  const [errorPrefill, setErrorPrefill] = useState<ErrorPrefillContext | null>(null);

  // Practice Timer state (persists across tabs)
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerMode, setTimerMode] = useState<TimerMode>('countdown');
  const [timerScope, setTimerScope] = useState<PracticeScope>('Reading (P5–P7)');
  const [timerTargetMin, setTimerTargetMin] = useState(75);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerElapsedSec, setTimerElapsedSec] = useState(0);
  const [timerFinished, setTimerFinished] = useState(false);
  const timerStartRef = useRef<number | null>(null);
  const timerAccumRef = useRef<number>(0);

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    danger?: boolean;
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', onConfirm: () => {} });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [exportingPdf, setExportingPdf] = useState<'errors' | 'vocab' | null>(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  const showToast = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Drift-free timer interval
  useEffect(() => {
    if (!timerRunning) return;
    if (timerStartRef.current === null) {
      timerStartRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      if (timerStartRef.current === null) return;
      const elapsed = timerAccumRef.current + Math.floor((Date.now() - timerStartRef.current) / 1000);
      if (timerMode === 'countdown') {
        const targetSec = Math.max(60, timerTargetMin * 60);
        if (elapsed >= targetSec) {
          setTimerElapsedSec(targetSec);
          timerAccumRef.current = targetSec;
          timerStartRef.current = null;
          setTimerRunning(false);
          setTimerFinished(true);
          setTimerOpen(true);
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(660, ctx.currentTime);
              gain.gain.setValueAtTime(0.08, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.8);
            }
          } catch {
            // Ignore audio restrictions
          }
          showToast(`Hết giờ luyện ${timerScope}! Bạn có thể lưu thẳng vào Practice Log.`, 'info');
          return;
        }
      }
      setTimerElapsedSec(elapsed);
    }, 500);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode, timerTargetMin, timerScope, showToast]);

  const handleToggleTimerRun = () => {
    if (timerRunning) {
      if (timerStartRef.current !== null) {
        timerAccumRef.current += Math.floor((Date.now() - timerStartRef.current) / 1000);
        timerStartRef.current = null;
      }
      setTimerElapsedSec(timerAccumRef.current);
      setTimerRunning(false);
    } else {
      if (timerFinished) {
        timerAccumRef.current = 0;
        setTimerElapsedSec(0);
        setTimerFinished(false);
      }
      timerStartRef.current = Date.now();
      setTimerRunning(true);
    }
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    timerStartRef.current = null;
    timerAccumRef.current = 0;
    setTimerElapsedSec(0);
    setTimerFinished(false);
  };

  const handleSaveTimerToLog = (scope: PracticeScope, durationMinutes: number) => {
    handleResetTimer();
    setTimerOpen(false);
    setPracticeInitialDate(getTodayStr());
    setPracticeInitialScope(scope);
    setPracticeInitialDuration(durationMinutes);
    openAddModal('practice');
  };

  const celebrate = useCallback(() => {
    setCelebrateTick((t) => t + 1);
  }, []);

  const recordStudyActivity = (prev: AppState['profile'], xpGain: number, reviewedDelta = 1): AppState['profile'] => {
    const today = getTodayStr();
    const yesterday = addDays(today, -1);
    const sameDay = prev.lastStudyDate === today;
    const streakDays = sameDay ? prev.streakDays : prev.lastStudyDate === yesterday ? prev.streakDays + 1 : 1;
    return {
      ...prev,
      streakDays,
      lastStudyDate: today,
      todayReviewed: sameDay ? prev.todayReviewed + reviewedDelta : reviewedDelta,
      totalXp: prev.totalXp + xpGain,
    };
  };

  const today = getTodayStr();
  const dueVocabCount = useMemo(
    () => state.vocabItems.filter((v) => isVocabDue(v.srs, today)).length,
    [state.vocabItems, today]
  );
  const dueReviewCount = useMemo(
    () =>
      state.reviewTracker.filter((r) => {
        const next = getNextDueStage(r, today);
        return next !== null && next.overdueDays >= 0;
      }).length,
    [state.reviewTracker, today]
  );

  const navigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAddModal = (kind: ModalKind) => {
    setEditingListening(null);
    setEditingReading(null);
    setEditingVocab(null);
    setEditingGrammar(null);
    setErrorPrefill(null);
    setModalKind(kind);
    setModalOpen(true);
  };

  const handleOpenPracticeModal = (date?: string) => {
    setPracticeInitialDate(date || getTodayStr());
    setPracticeInitialScope(undefined);
    setPracticeInitialDuration(undefined);
    openAddModal('practice');
  };

  const handleOpenScoreModal = () => {
    setPracticeInitialDate(getTodayStr());
    setPracticeInitialScope(undefined);
    setPracticeInitialDuration(undefined);
    openAddModal('score');
  };

  const handleLogErrorFromPractice = (log: PracticeLogEntry, part: ToeicPart) => {
    const parts = resolvePracticeTargetParts(log.part, log.selectedParts);
    const linked = getErrorsLinkedToPracticeLog(log, state.listeningErrors, state.readingErrors);
    const source = log.testNo ? `${log.testSet} ${log.testNo}` : log.testSet;
    setEditingListening(null);
    setEditingReading(null);
    setEditingVocab(null);
    setEditingGrammar(null);
    setErrorPrefill({
      practiceLogId: log.id,
      date: log.date,
      source,
      parts,
      targetPart: part,
      wrongCount: log.wrongCount,
      loggedCount: linked.total,
    });
    const isListeningPart = LISTENING_PARTS.includes(part as (typeof LISTENING_PARTS)[number]);
    setModalKind(isListeningPart ? 'listening' : 'reading');
    setModalOpen(true);
  };

  // --- CRUD HANDLERS ---
  const handleSaveListening = (data: Omit<ListeningError, 'id'>, editId?: string) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          listeningErrors: prev.listeningErrors.map((e) => (e.id === editId ? { ...data, id: editId } : e)),
        };
      }
      const id = nextId('L', prev.listeningErrors);
      const newErr: ListeningError = { ...data, id };
      const newTracker = {
        errorId: id,
        section: 'Listening' as const,
        createdDate: data.date || getTodayStr(),
        r1: 'pending' as const,
        r2: 'pending' as const,
        r3: 'pending' as const,
        r4: 'pending' as const,
        status: data.reviewStatus,
        notes: data.solution.slice(0, 80),
      };
      return {
        ...prev,
        listeningErrors: [newErr, ...prev.listeningErrors],
        reviewTracker: [newTracker, ...prev.reviewTracker],
        profile: recordStudyActivity(prev.profile, 15, 1),
      };
    });
    showToast(editId ? `Đã cập nhật lỗi ${editId}.` : 'Đã lưu lỗi Listening và tự động lên lịch ôn D1–D14!');
  };

  const handleDeleteListening = (id: string) => {
    setConfirmState({
      open: true,
      title: `Xóa lỗi ${id}?`,
      description: 'Mục này và lịch ôn tương ứng trong Theo dõi ôn tập sẽ bị xóa khỏi sổ.',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          listeningErrors: prev.listeningErrors.filter((e) => e.id !== id),
          reviewTracker: prev.reviewTracker.filter((r) => r.errorId !== id),
        }));
        setConfirmState((c) => ({ ...c, open: false }));
        showToast(`Đã xóa lỗi ${id}.`, 'info');
      },
    });
  };

  const handleSaveReading = (data: Omit<ReadingError, 'id'>, editId?: string) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          readingErrors: prev.readingErrors.map((e) => (e.id === editId ? { ...data, id: editId } : e)),
        };
      }
      const id = nextId('R', prev.readingErrors);
      const newErr: ReadingError = { ...data, id };
      const newTracker = {
        errorId: id,
        section: 'Reading' as const,
        createdDate: data.date || getTodayStr(),
        r1: 'pending' as const,
        r2: 'pending' as const,
        r3: 'pending' as const,
        r4: 'pending' as const,
        status: data.reviewStatus,
        notes: data.solution.slice(0, 80),
      };
      return {
        ...prev,
        readingErrors: [newErr, ...prev.readingErrors],
        reviewTracker: [newTracker, ...prev.reviewTracker],
        profile: recordStudyActivity(prev.profile, 15, 1),
      };
    });
    showToast(editId ? `Đã cập nhật lỗi ${editId}.` : 'Đã lưu lỗi Reading và tự động lên lịch ôn D1–D14!');
  };

  const handleDeleteReading = (id: string) => {
    setConfirmState({
      open: true,
      title: `Xóa lỗi ${id}?`,
      description: 'Mục này và lịch ôn tương ứng trong Theo dõi ôn tập sẽ bị xóa khỏi sổ.',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          readingErrors: prev.readingErrors.filter((e) => e.id !== id),
          reviewTracker: prev.reviewTracker.filter((r) => r.errorId !== id),
        }));
        setConfirmState((c) => ({ ...c, open: false }));
        showToast(`Đã xóa lỗi ${id}.`, 'info');
      },
    });
  };

  const handleSaveVocab = (data: Omit<VocabItem, 'id' | 'srs'>, editId?: string) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          vocabItems: prev.vocabItems.map((v) =>
            v.id === editId ? { ...v, ...data, unit: data.unit ?? v.unit } : v
          ),
        };
      }
      const id = nextId('V', prev.vocabItems);
      return {
        ...prev,
        vocabItems: [{ ...data, id, srs: createInitialSrs() }, ...prev.vocabItems],
        profile: recordStudyActivity(prev.profile, 10, 0),
      };
    });
    showToast(editId ? `Đã cập nhật từ "${data.word}".` : `Đã thêm "${data.word}" vào Kho từ vựng & Flashcard!`);
  };

  const handlePatchVocab = (id: string, patch: Partial<VocabItem>) => {
    setState((prev) => ({
      ...prev,
      vocabItems: prev.vocabItems.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  };

  const handleDeleteVocab = (id: string) => {
    const word = state.vocabItems.find((v) => v.id === id)?.word || id;
    setConfirmState({
      open: true,
      title: `Xóa từ "${word}"?`,
      description: 'Từ này sẽ bị xóa khỏi Kho từ vựng và lịch ôn Flashcard.',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({ ...prev, vocabItems: prev.vocabItems.filter((v) => v.id !== id) }));
        setConfirmState((c) => ({ ...c, open: false }));
        showToast(`Đã xóa từ "${word}".`, 'info');
      },
    });
  };

  const handleAddParaphrase = (item: Omit<ParaphraseItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      paraphrases: [{ ...item, id: nextId('P', prev.paraphrases) }, ...prev.paraphrases],
    }));
    showToast(`Đã thêm cặp paraphrase "${item.expression}".`);
  };

  const handleUpdateParaphrase = (id: string, item: Omit<ParaphraseItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      paraphrases: prev.paraphrases.map((p) => (p.id === id ? { ...item, id } : p)),
    }));
    showToast(`Đã cập nhật cặp paraphrase "${item.expression}".`);
  };

  const handleDeleteParaphrase = (id: string) => {
    setState((prev) => ({ ...prev, paraphrases: prev.paraphrases.filter((p) => p.id !== id) }));
    showToast('Đã xóa cặp paraphrase.', 'info');
  };

  const handleSaveGrammar = (data: Omit<GrammarItem, 'id'>, editId?: string) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          grammarItems: prev.grammarItems.map((g) => (g.id === editId ? { ...data, id: editId } : g)),
        };
      }
      return {
        ...prev,
        grammarItems: [{ ...data, id: nextId('G', prev.grammarItems) }, ...prev.grammarItems],
        profile: recordStudyActivity(prev.profile, 10, 0),
      };
    });
    showToast(editId ? 'Đã cập nhật chủ điểm ngữ pháp.' : 'Đã thêm chủ điểm vào Kho ngữ pháp!');
  };

  const handleDeleteGrammar = (id: string) => {
    setConfirmState({
      open: true,
      title: 'Xóa chủ điểm ngữ pháp này?',
      description: 'Thao tác này không thể hoàn tác.',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({ ...prev, grammarItems: prev.grammarItems.filter((g) => g.id !== id) }));
        setConfirmState((c) => ({ ...c, open: false }));
        showToast('Đã xóa chủ điểm ngữ pháp.', 'info');
      },
    });
  };

  const handleIncrementGrammar = (id: string) => {
    setState((prev) => ({
      ...prev,
      grammarItems: prev.grammarItems.map((g) => {
        if (g.id !== id) return g;
        const done = g.practiceDone + 1;
        const status: GrammarItem['status'] = done >= g.practiceTarget ? 'Mastered' : 'Practicing';
        return { ...g, practiceDone: done, status };
      }),
      profile: recordStudyActivity(prev.profile, 10, 1),
    }));
  };

  const handleUpdateReviewStage = (errorId: string, stage: 'r1' | 'r2' | 'r3' | 'r4', result: ReviewStageResult) => {
    let becameResolved = false;
    setState((prev) => {
      const updatedTracker = prev.reviewTracker.map((r) => {
        if (r.errorId !== errorId) return r;
        const next = { ...r, [stage]: result };
        const status = deriveReviewStatus(next, r.status);
        if (status === 'Resolved' && r.status !== 'Resolved') {
          becameResolved = true;
        }
        return {
          ...next,
          status,
          resolvedDate: status === 'Resolved' ? getTodayStr() : undefined,
        };
      });
      const updatedItem = updatedTracker.find((r) => r.errorId === errorId);
      const newStatus = updatedItem?.status;
      return {
        ...prev,
        reviewTracker: updatedTracker,
        listeningErrors: newStatus
          ? prev.listeningErrors.map((e) => (e.id === errorId ? { ...e, reviewStatus: newStatus } : e))
          : prev.listeningErrors,
        readingErrors: newStatus
          ? prev.readingErrors.map((e) => (e.id === errorId ? { ...e, reviewStatus: newStatus } : e))
          : prev.readingErrors,
        profile: result === 'pass' ? recordStudyActivity(prev.profile, 20, 1) : prev.profile,
      };
    });
    if (becameResolved) {
      celebrate();
      showToast(`Chúc mừng! Lỗi ${errorId} đã vượt qua đủ 4 mốc ôn tập!`);
    }
  };

  const handleUpdateReviewNotes = (errorId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      reviewTracker: prev.reviewTracker.map((r) => (r.errorId === errorId ? { ...r, notes } : r)),
    }));
  };

  const handleRateVocab = (id: string, quality: SrsQuality) => {
    setState((prev) => ({
      ...prev,
      vocabItems: prev.vocabItems.map((v) => (v.id === id ? { ...v, srs: calculateNextSrs(v.srs, quality) } : v)),
      profile: recordStudyActivity(prev.profile, quality === 1 ? 5 : 15, quality === 1 ? 0 : 1),
    }));
  };

  const handleSendToVocab = (word: string, paraphrase: string, part: ToeicPart, example: string) => {
    const clean = word.trim();
    if (!clean) return;
    const exists = state.vocabItems.find((v) => v.word.toLowerCase() === clean.toLowerCase());
    if (exists) {
      showToast(`Từ "${clean}" đã có sẵn trong Kho từ vựng.`, 'info');
      return;
    }
    setEditingListening(null);
    setEditingReading(null);
    setEditingGrammar(null);
    setEditingVocab({
      id: '',
      word: clean,
      pos: 'v.',
      ipa: '',
      meaning: '',
      collocation: '',
      synonym: paraphrase,
      antonym: '',
      wordFamily: '',
      example: example.replace(/"/g, ''),
      mnemonic: '',
      source: part,
      srs: createInitialSrs(),
    });
    setModalKind('vocab');
    setModalOpen(true);
  };

  const handleSendToGrammar = (grammarPoint: string, example: string, mistake: string) => {
    setEditingListening(null);
    setEditingReading(null);
    setEditingVocab(null);
    setEditingGrammar({
      id: '',
      topic: 'Common Grammar Patterns',
      title: grammarPoint,
      knowledge: grammarPoint,
      commonMistake: mistake,
      example,
      practiceDone: 0,
      practiceTarget: 5,
      status: 'Need Review',
    });
    setModalKind('grammar');
    setModalOpen(true);
  };

  const handleAddPracticeLog = (entry: Omit<PracticeLogEntry, 'id'>) => {
    setState((prev) => {
      const existingLogs = prev.practiceLogs ?? [];
      const id = nextId('PL', existingLogs);
      const nextLog: PracticeLogEntry = { ...entry, id };
      const sortedLogs = [nextLog, ...existingLogs].sort((a, b) => b.date.localeCompare(a.date));
      const nextPartStats = applyPracticeLogToPartStats(
        prev.partStats,
        entry.part,
        entry.questionsPracticed,
        entry.wrongCount,
        1,
        entry.selectedParts
      );
      return {
        ...prev,
        practiceLogs: sortedLogs,
        partStats: nextPartStats,
        profile: recordStudyActivity(prev.profile, 15, 1),
      };
    });
    showToast(`Đã ghi ${entry.questionsPracticed} câu (${entry.testSet}) vào Practice Log!`);
  };

  const handleDeletePracticeLog = (id: string) => {
    const target = (state.practiceLogs ?? []).find((l) => l.id === id);
    if (!target) return;
    setConfirmState({
      open: true,
      title: `Xóa buổi luyện ${target.testSet}?`,
      description: `Hệ thống sẽ xóa buổi luyện ngày ${target.date} (${target.questionsPracticed} câu) và trừ tương ứng khỏi thống kê Part.`,
      danger: true,
      onConfirm: () => {
        setState((prev) => {
          const existingLogs = prev.practiceLogs ?? [];
          const found = existingLogs.find((l) => l.id === id);
          if (!found) return prev;
          return {
            ...prev,
            practiceLogs: existingLogs.filter((l) => l.id !== id),
            partStats: applyPracticeLogToPartStats(
              prev.partStats,
              found.part,
              found.questionsPracticed,
              found.wrongCount,
              -1,
              found.selectedParts
            ),
          };
        });
        setConfirmState((c) => ({ ...c, open: false }));
        showToast('Đã xóa buổi luyện khỏi Practice Log.', 'info');
      },
    });
  };

  const handleSavePracticeStats = (stats: PartPracticeStats[]) => {
    setState((prev) => ({ ...prev, partStats: stats }));
    showToast('Đã cập nhật số câu đã luyện cho Dashboard!');
  };

  const handleUpdateTargetScore = (targetScore: number, targetListening?: number) => {
    const clamped = Math.max(10, Math.min(990, Math.round(targetScore / 5) * 5));
    const minL = Math.max(5, clamped - 495);
    const maxL = Math.min(495, clamped - 5);
    const clampedL =
      targetListening !== undefined
        ? Math.max(minL, Math.min(maxL, Math.round(targetListening / 5) * 5))
        : Math.max(minL, Math.min(maxL, Math.round(clamped / 2 / 5) * 5));
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        targetScore: clamped,
        targetListening: clampedL,
      },
    }));
    showToast(`Đã lưu mục tiêu điểm TOEIC: ${clamped} điểm!`);
  };

  const handleAddFullTestScore = (entry: Omit<FullTestScoreEntry, 'id'>, alsoLogPractice: boolean) => {
    const scoreRes = calculateFullTestScore(entry.listeningCorrect, entry.readingCorrect);
    const currentTarget = state.profile.targetScore ?? 750;
    setState((prev) => {
      const existingScores = prev.fullTestScores ?? [];
      const scoreId = nextId('FT', existingScores);
      const nextScore: FullTestScoreEntry = { ...entry, id: scoreId };
      const sortedScores = [nextScore, ...existingScores].sort((a, b) => b.date.localeCompare(a.date));

      let nextPracticeLogs = prev.practiceLogs ?? [];
      let nextPartStats = prev.partStats;
      if (alsoLogPractice) {
        const logId = nextId('PL', nextPracticeLogs);
        const totalWrong = Math.max(0, 200 - entry.listeningCorrect - entry.readingCorrect);
        const practiceEntry: PracticeLogEntry = {
          id: logId,
          date: entry.date,
          testSet: entry.testSet,
          testNo: entry.testNo,
          part: 'Full Test (L&R)',
          questionsPracticed: 200,
          wrongCount: totalWrong,
          notes: `Full Test: L ${entry.listeningCorrect}/100 · R ${entry.readingCorrect}/100 (~${scoreRes.totalEstimated}đ)`,
        };
        nextPracticeLogs = [practiceEntry, ...nextPracticeLogs].sort((a, b) => b.date.localeCompare(a.date));
        nextPartStats = applyPracticeLogToPartStats(prev.partStats, 'Full Test (L&R)', 200, totalWrong, 1);
      }

      return {
        ...prev,
        fullTestScores: sortedScores,
        practiceLogs: nextPracticeLogs,
        partStats: nextPartStats,
        profile: recordStudyActivity(prev.profile, 25, 1),
      };
    });

    if (scoreRes.totalEstimated >= currentTarget) {
      celebrate();
      showToast(`Tuyệt vời! Bạn ước tính ~${scoreRes.totalEstimated}đ — đạt mục tiêu ${currentTarget}đ!`);
    } else {
      showToast(`Đã lưu điểm Full Test (${entry.testSet}): ước tính ~${scoreRes.totalEstimated} điểm!`);
    }
  };

  const handleDeleteFullTestScore = (id: string) => {
    const target = (state.fullTestScores ?? []).find((s) => s.id === id);
    if (!target) return;
    setConfirmState({
      open: true,
      title: `Xóa kết quả điểm ${target.testSet}?`,
      description: `Hệ thống sẽ xóa kết quả Full Test ngày ${target.date} (L ${target.listeningCorrect}/100, R ${target.readingCorrect}/100).`,
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          fullTestScores: (prev.fullTestScores ?? []).filter((s) => s.id !== id),
        }));
        setConfirmState((c) => ({ ...c, open: false }));
        showToast('Đã xóa kết quả điểm Full Test.', 'info');
      },
    });
  };

  const handleToggleTask = (id: string, isAuto: boolean) => {
    setState((prev) => {
      if (isAuto) {
        const exists = prev.completedAutoTaskIds.includes(id);
        return {
          ...prev,
          completedAutoTaskIds: exists
            ? prev.completedAutoTaskIds.filter((x) => x !== id)
            : [...prev.completedAutoTaskIds, id],
        };
      }
      return {
        ...prev,
        customTasks: prev.customTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      };
    });
  };

  const handleAddCustomTask = (text: string) => {
    setState((prev) => ({
      ...prev,
      customTasks: [...prev.customTasks, { id: `ct-${Date.now()}`, text, done: false }],
    }));
  };

  const handleDeleteCustomTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.filter((t) => t.id !== id),
    }));
  };

  const handleJumpToCategory = (category: string, section?: 'Listening' | 'Reading') => {
    const isListening = section === 'Listening' || (!section && LISTENING_CATEGORIES.some((c) => c.name === category));
    if (isListening) {
      setListeningCatFilter(category);
      navigate('listening');
    } else {
      setReadingCatFilter(category);
      navigate('reading');
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!Array.isArray(parsed.listeningErrors) || !Array.isArray(parsed.vocabItems)) {
          showToast('File JSON không đúng định dạng Flow & Grow Error Log.', 'info');
          return;
        }
        setState({
          ...parsed,
          practiceLogs: Array.isArray(parsed.practiceLogs) ? parsed.practiceLogs : [],
          fullTestScores: Array.isArray(parsed.fullTestScores) ? parsed.fullTestScores : [],
          profile: {
            ...parsed.profile,
            targetScore: parsed.profile?.targetScore ?? 750,
          },
        });
        showToast('Đã khôi phục dữ liệu thành công!');
      } catch {
        showToast('Không thể đọc file JSON này.', 'info');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAll = () => {
    setConfirmState({
      open: true,
      title: 'Làm sạch toàn bộ sổ lỗi?',
      description: 'Mọi dữ liệu hiện tại sẽ được xóa để bạn bắt đầu một sổ học trống mới hoàn toàn.',
      danger: true,
      onConfirm: () => {
        try {
          localStorage.setItem(REMOVE_BULK_PACKS_MIGRATION_KEY, '1');
          localStorage.setItem(CLEAR_SAMPLE_DATA_MIGRATION_KEY, '1');
        } catch {
          // Ignore storage error
        }
        setState(createSeedState());
        setConfirmState((c) => ({ ...c, open: false }));
        showToast('Đã làm sạch sổ lỗi, sẵn sàng ghi dữ liệu mới!', 'info');
      },
    });
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-start justify-between px-4 pt-6 pb-3.5">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <PixelFishMascot size={38} />
          <span className="flex flex-col">
            <span className="font-borel text-[18px] leading-tight text-[#196eef] whitespace-nowrap">
              Flow &amp; Grow
            </span>
            <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#e86007]">
              Error Log
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const count =
            item.id === 'flashcards' && dueVocabCount > 0
              ? dueVocabCount
              : item.id === 'review' && dueReviewCount > 0
              ? dueReviewCount
              : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'listening') setListeningCatFilter('');
                if (item.id === 'reading') setReadingCatFilter('');
                if (item.id === 'flashcards') setFlashcardInitialMode('flashcard');
                navigate(item.id);
              }}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#196eef] text-white'
                  : 'text-slate-800 hover:bg-white/75 hover:text-[#1155c7]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : item.iconColorCls}`} />
                <span className="truncate">
                  <span className={`text-xs mr-1 tabular-nums ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                    {item.num}.
                  </span>
                  {item.label}
                </span>
              </span>
              {count !== null && (
                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ${
                    isActive ? 'text-[#ffcf9e]' : 'text-[#e86007]'
                  }`}
                >
                  {count.toLocaleString('vi-VN')}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Utilities */}
      <div className="p-4 mt-2 border-t border-[#196eef]/15 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFishPaused((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7] transition-colors"
            title={fishPaused ? 'Tiếp tục hiệu ứng đại dương & cá bơi' : 'Tạm dừng hiệu ứng đại dương & cá bơi'}
          >
            {fishPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            <span>{fishPaused ? 'Bật hiệu ứng' : 'Dừng hiệu ứng'}</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf !== null}
            onClick={async () => {
              setExportingPdf('errors');
              showToast('Đang tạo PDF Sổ lỗi...', 'info');
              try {
                await exportErrorsPdf(state);
                showToast('Đã tải xuống PDF Sổ lỗi!');
              } catch {
                showToast('Không thể tạo file PDF Sổ lỗi. Thử lại nhé!', 'info');
              } finally {
                setExportingPdf(null);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7] disabled:opacity-50 transition-colors"
          >
            <FileDown className="h-3 w-3" />
            <span>{exportingPdf === 'errors' ? 'Đang xuất...' : 'PDF Lỗi'}</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf !== null}
            onClick={async () => {
              setExportingPdf('vocab');
              showToast('Đang tạo PDF Kho từ vựng...', 'info');
              try {
                await exportVocabPdf(state);
                showToast('Đã tải xuống PDF Kho từ vựng!');
              } catch {
                showToast('Không thể tạo file PDF Kho từ vựng. Thử lại nhé!', 'info');
              } finally {
                setExportingPdf(null);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7] disabled:opacity-50 transition-colors"
          >
            <FileDown className="h-3 w-3" />
            <span>{exportingPdf === 'vocab' ? 'Đang xuất...' : 'PDF Từ'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportJsonBackup(state);
              showToast('Đã tải file sao lưu JSON.');
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7] transition-colors"
          >
            <Download className="h-3 w-3" />
            <span>Sao lưu</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#eef6ff] hover:text-[#1155c7] transition-colors"
          >
            <Upload className="h-3 w-3" />
            <span>Nhập</span>
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            title="Xóa toàn bộ dữ liệu để bắt đầu mới"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Làm sạch</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>

        <p className="pt-2 border-t border-slate-300/60 text-[11px] leading-relaxed text-slate-700 font-medium text-glass-crisp">
          created by Tran Thi Huynh Thi (TOEIC LR 985/990, TOEIC SW 360/400){' '}
          <a
            href="https://www.facebook.com/flowandgrowenglish"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0f4bb5] hover:underline"
          >
            @flowandgrowenglish
          </a>
        </p>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full">
      {/* Animated Ocean Seabed Background (swaying moss, coral & kelp — no swimming fish) */}
      <PixelFishCanvas paused={fishPaused} />
      <CelebrationOverlay trigger={celebrateTick} />

      {/* Outer frame leaves subtle sunlit aquarium water visible around the floating workspace */}
      <div className="mx-auto flex max-w-[1440px] gap-6 p-3 sm:p-5 lg:p-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-[252px] shrink-0">
          <div className="glass-sidebar backdrop-blur-md sticky top-6 h-[calc(100vh-3rem)] rounded-2xl overflow-hidden">
            {sidebarContent}
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden flex bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="glass-panel-strong h-full w-72 overflow-hidden"
            >
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col gap-5 pb-10">
          {/* Clean Top Bar (Glassmorphism matching left sidebar) */}
          <header className="glass-sidebar backdrop-blur-md sticky top-3 lg:top-6 z-30 flex items-center justify-between gap-4 rounded-2xl px-4 sm:px-5 py-3 min-h-[60px] overflow-hidden">
            <TopFishBannerCanvas paused={fishPaused} transparentBg className="z-0" />
            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở menu điều hướng"
                className="lg:hidden rounded-xl p-2 text-slate-700 hover:bg-white/60 hover:text-[#196eef] shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="uppercase text-base sm:text-lg font-extrabold tracking-[0.06em] leading-normal py-0.5 text-[#0f3f9e] text-glass-crisp truncate">
                {activeNavMeta.num}. {activeNavMeta.label}
              </span>
            </div>

            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTimerOpen(true)}
                aria-label="Tập trung luyện đề"
                title="Tập trung luyện đề"
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border h-9 ${
                  timerRunning || timerElapsedSec > 0 ? 'px-2.5' : 'w-9'
                } text-sm font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  timerRunning
                    ? 'border-[#ff7b1c] bg-[#fff3e8] text-[#d95400]'
                    : timerFinished
                    ? 'border-rose-400 bg-rose-50 text-rose-600'
                    : 'border-[#2EAD7B]/40 bg-[#eafaf3] text-[#197a54] hover:bg-[#d5f5e7]'
                }`}
              >
                <Timer className="h-4 w-4 shrink-0" />
                {(timerRunning || timerElapsedSec > 0) && (
                  <span>
                    {formatTimerClock(
                      timerMode === 'countdown'
                        ? Math.max(0, Math.max(60, timerTargetMin * 60) - timerElapsedSec)
                        : timerElapsedSec
                    )}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handleOpenScoreModal}
                aria-label="Chấm điểm thi thử"
                title="Chấm điểm thi thử"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#BCA4FF] bg-[#f1ecff] text-[#4c1d95] hover:bg-[#e3d9ff] transition-colors shrink-0"
              >
                <Award className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openAddModal(activeTab === 'reading' ? 'reading' : 'listening')}
                aria-label="Ghi lỗi mới"
                title="Ghi lỗi mới"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#196eef] text-white hover:bg-[#1155c7] transition-colors shrink-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Active View */}
          <main className="flex-1 min-w-0">
            {activeTab === 'dashboard' && (
              <DashboardView
                state={state}
                fishPaused={fishPaused}
                onNavigate={navigate}
                onOpenPracticeModal={handleOpenPracticeModal}
                onLogErrorFromPractice={handleLogErrorFromPractice}
                onOpenTimer={() => setTimerOpen(true)}
                onDeletePracticeLog={handleDeletePracticeLog}
                onUpdateTargetScore={handleUpdateTargetScore}
                onOpenScoreModal={handleOpenScoreModal}
                onDeleteFullTestScore={handleDeleteFullTestScore}
                onToggleTask={handleToggleTask}
                onAddCustomTask={handleAddCustomTask}
                onDeleteCustomTask={handleDeleteCustomTask}
                onFilterByCategory={(cat) => handleJumpToCategory(cat)}
              />
            )}

            {activeTab === 'listening' && (
              <ListeningLogView
                key={`L-${listeningCatFilter}`}
                errors={state.listeningErrors}
                initialCategoryFilter={listeningCatFilter}
                onAdd={() => openAddModal('listening')}
                onEdit={(err) => {
                  setEditingListening(err);
                  setEditingReading(null);
                  setEditingVocab(null);
                  setEditingGrammar(null);
                  setModalKind('listening');
                  setModalOpen(true);
                }}
                onDelete={handleDeleteListening}
                onSendToVocab={handleSendToVocab}
              />
            )}

            {activeTab === 'reading' && (
              <ReadingLogView
                key={`R-${readingCatFilter}`}
                errors={state.readingErrors}
                initialCategoryFilter={readingCatFilter}
                onAdd={() => openAddModal('reading')}
                onEdit={(err) => {
                  setEditingReading(err);
                  setEditingListening(null);
                  setEditingVocab(null);
                  setEditingGrammar(null);
                  setModalKind('reading');
                  setModalOpen(true);
                }}
                onDelete={handleDeleteReading}
                onSendToVocab={handleSendToVocab}
                onSendToGrammar={handleSendToGrammar}
              />
            )}

            {activeTab === 'vocab' && (
              <VocabBankView
                vocabItems={state.vocabItems}
                paraphrases={state.paraphrases}
                onAddVocab={() => openAddModal('vocab')}
                onEditVocab={(item) => {
                  setEditingVocab(item);
                  setEditingListening(null);
                  setEditingReading(null);
                  setEditingGrammar(null);
                  setModalKind('vocab');
                  setModalOpen(true);
                }}
                onDeleteVocab={handleDeleteVocab}
                onPatchVocab={handlePatchVocab}
                onAddParaphrase={handleAddParaphrase}
                onUpdateParaphrase={handleUpdateParaphrase}
                onDeleteParaphrase={handleDeleteParaphrase}
                onOpenFlashcards={(unit) => {
                  setFlashcardInitialMode('flashcard');
                  setFlashcardInitialUnit(unit || 'ALL');
                  navigate('flashcards');
                }}
                onOpenParaphraseGame={() => {
                  setFlashcardInitialMode('match');
                  navigate('flashcards');
                }}
              />
            )}

            {activeTab === 'grammar' && (
              <GrammarBankView
                items={state.grammarItems}
                onAdd={() => openAddModal('grammar')}
                onEdit={(item) => {
                  setEditingGrammar(item);
                  setEditingListening(null);
                  setEditingReading(null);
                  setEditingVocab(null);
                  setModalKind('grammar');
                  setModalOpen(true);
                }}
                onDelete={handleDeleteGrammar}
                onIncrementPractice={handleIncrementGrammar}
                onCelebrate={celebrate}
              />
            )}

            {activeTab === 'review' && (
              <ReviewTrackerView
                items={state.reviewTracker}
                listeningErrors={state.listeningErrors}
                readingErrors={state.readingErrors}
                onUpdateStage={handleUpdateReviewStage}
                onUpdateNotes={handleUpdateReviewNotes}
              />
            )}

            {activeTab === 'flashcards' && (
              <FlashcardView
                key={`FC-${flashcardInitialMode}-${flashcardInitialUnit}`}
                vocabItems={state.vocabItems}
                paraphrases={state.paraphrases}
                initialMode={flashcardInitialMode}
                initialUnit={flashcardInitialUnit}
                onRateVocab={handleRateVocab}
                onCelebrate={celebrate}
              />
            )}

            {activeTab === 'categories' && (
              <CategoriesView
                listeningErrors={state.listeningErrors}
                readingErrors={state.readingErrors}
                onJumpToCategory={handleJumpToCategory}
              />
            )}

            {activeTab === 'guide' && (
              <GuideView
                completedSteps={state.profile.completedGuideSteps}
                onToggleStep={(stepId) => {
                  setState((prev) => {
                    const exists = prev.profile.completedGuideSteps.includes(stepId);
                    return {
                      ...prev,
                      profile: {
                        ...prev.profile,
                        completedGuideSteps: exists
                          ? prev.profile.completedGuideSteps.filter((x) => x !== stepId)
                          : [...prev.profile.completedGuideSteps, stepId],
                      },
                    };
                  });
                }}
                onNavigate={navigate}
              />
            )}
          </main>

          <footer className="lg:hidden text-center text-xs leading-relaxed text-slate-600 px-2">
            created by Tran Thi Huynh Thi (TOEIC LR 985/990, TOEIC SW 360/400){' '}
            <a
              href="https://www.facebook.com/flowandgrowenglish"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#196eef] hover:underline"
            >
              @flowandgrowenglish
            </a>
          </footer>
        </div>
      </div>

      {/* Modals & Feedback */}
      <QuickAddModal
        open={modalOpen}
        kind={modalKind}
        onChangeKind={setModalKind}
        editingListening={editingListening}
        editingReading={editingReading}
        editingVocab={editingVocab}
        editingGrammar={editingGrammar}
        errorPrefill={errorPrefill}
        partStats={state.partStats}
        practiceLogs={state.practiceLogs}
        practiceInitialDate={practiceInitialDate}
        practiceInitialScope={practiceInitialScope}
        practiceInitialDuration={practiceInitialDuration}
        onClose={() => {
          setModalOpen(false);
          setErrorPrefill(null);
        }}
        onSaveListening={handleSaveListening}
        onSaveReading={handleSaveReading}
        onSaveVocab={(data, editId) => handleSaveVocab(data, editId || undefined)}
        onSaveGrammar={(data, editId) => handleSaveGrammar(data, editId || undefined)}
        onAddPracticeLog={handleAddPracticeLog}
        onSavePracticeStats={handleSavePracticeStats}
        onAddFullTestScore={handleAddFullTestScore}
      />

      <PracticeTimerModal
        open={timerOpen}
        mode={timerMode}
        scope={timerScope}
        running={timerRunning}
        elapsedSec={timerElapsedSec}
        targetMin={timerTargetMin}
        finished={timerFinished}
        onClose={() => setTimerOpen(false)}
        onChangeMode={(m) => {
          if (timerRunning) return;
          setTimerMode(m);
          handleResetTimer();
        }}
        onChangeScope={(sc, min) => {
          setTimerScope(sc);
          setTimerTargetMin(min);
          handleResetTimer();
        }}
        onChangeTargetMin={(min) => {
          setTimerTargetMin(min);
          setTimerFinished(false);
        }}
        onToggleRun={handleToggleTimerRun}
        onReset={handleResetTimer}
        onSaveToLog={handleSaveTimerToLog}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((c) => ({ ...c, open: false }))}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default App;
