import type {
  ActionPlanTask,
  AppState,
  NavTab,
  ToeicPart,
} from '../types/toeic';
import { ALL_PARTS, isKnowledgeCategory } from '../data/constants';
import { addDays, getNextDueStage, getTodayStr, isVocabDue } from './srs';

export interface PatternInsight {
  id: string;
  title: string;
  detail: string;
  action: string;
  targetTab: NavTab;
  priority: 'high' | 'medium';
}

export interface DashboardAnalytics {
  totalPracticed: number;
  totalWrongBaselinePlusLogged: number;
  overallAccuracy: number;
  totalLoggedErrors: number;
  unresolvedCount: number;
  inProgressCount: number;
  resolvedCount: number;
  recurringCount: number;
  listeningCount: number;
  readingCount: number;
  knowledgeErrorCount: number;
  skillErrorCount: number;
  dueReviewsCount: number;
  dueVocabCount: number;
  accuracyByPart: {
    part: ToeicPart;
    shortPart: string;
    accuracy: number;
    practiced: number;
    loggedErrors: number;
    section: 'Listening' | 'Reading';
  }[];
  topCategories: {
    category: string;
    count: number;
    share: number;
    type: 'knowledge' | 'skill';
  }[];
  weeklyTrend: {
    week: string;
    logged: number;
    resolved: number;
  }[];
  pivotColumns: string[];
  pivotRows: {
    part: ToeicPart;
    counts: Record<string, number>;
    total: number;
  }[];
  patterns: PatternInsight[];
  autoActionTasks: ActionPlanTask[];
}

export function computeDashboardAnalytics(state: AppState): DashboardAnalytics {
  const today = getTodayStr();
  const { listeningErrors, readingErrors, vocabItems, grammarItems, reviewTracker, partStats, completedAutoTaskIds } = state;

  const allErrors = [
    ...listeningErrors.map((e) => ({ ...e, section: 'Listening' as const })),
    ...readingErrors.map((e) => ({ ...e, section: 'Reading' as const })),
  ];

  const totalLoggedErrors = allErrors.length;
  const listeningCount = listeningErrors.length;
  const readingCount = readingErrors.length;

  let unresolvedCount = 0;
  let inProgressCount = 0;
  let resolvedCount = 0;
  let recurringCount = 0;
  let knowledgeErrorCount = 0;
  let skillErrorCount = 0;

  const categoryCounts = new Map<string, number>();

  for (const err of allErrors) {
    if (err.reviewStatus === 'Unresolved') unresolvedCount++;
    else if (err.reviewStatus === 'In Progress') inProgressCount++;
    else if (err.reviewStatus === 'Resolved') resolvedCount++;
    else if (err.reviewStatus === 'Recurring') recurringCount++;

    if (isKnowledgeCategory(err.errorCategory)) knowledgeErrorCount++;
    else skillErrorCount++;

    categoryCounts.set(err.errorCategory, (categoryCounts.get(err.errorCategory) || 0) + 1);
  }

  // Accuracy by Part
  const accuracyByPart = ALL_PARTS.map((part) => {
    const stat = partStats.find((s) => s.part === part) || { part, practiced: 0, baselineWrong: 0 };
    const loggedForPart = allErrors.filter((e) => e.part === part).length;
    const totalWrong = stat.baselineWrong + loggedForPart;
    const practiced = Math.max(stat.practiced, totalWrong);
    const accuracy = practiced > 0 ? Math.max(0, Math.round(((practiced - totalWrong) / practiced) * 100)) : 0;
    return {
      part,
      shortPart: part.replace('Part ', 'P'),
      accuracy,
      practiced,
      loggedErrors: loggedForPart,
      section: (['Part 1', 'Part 2', 'Part 3', 'Part 4'].includes(part) ? 'Listening' : 'Reading') as
        | 'Listening'
        | 'Reading',
    };
  });

  const totalPracticed = accuracyByPart.reduce((sum, p) => sum + p.practiced, 0);
  const totalWrongBaselinePlusLogged = partStats.reduce((sum, s) => sum + s.baselineWrong, 0) + totalLoggedErrors;
  const overallAccuracy =
    totalPracticed > 0
      ? Math.max(0, Math.round(((totalPracticed - totalWrongBaselinePlusLogged) / totalPracticed) * 100))
      : 0;

  // Top categories
  const topCategories = Array.from(categoryCounts.entries())
    .map(([category, count]) => ({
      category,
      count,
      share: totalLoggedErrors > 0 ? Math.round((count / totalLoggedErrors) * 100) : 0,
      type: (isKnowledgeCategory(category) ? 'knowledge' : 'skill') as 'knowledge' | 'skill',
    }))
    .sort((a, b) => b.count - a.count);

  // Weekly trend (last 4 weeks)
  const weeklyTrend = [3, 2, 1, 0].map((weeksAgo) => {
    const end = addDays(today, -weeksAgo * 7);
    const start = addDays(end, -6);
    const label = weeksAgo === 0 ? 'Tuần này' : `${weeksAgo} tuần trước`;
    const logged = allErrors.filter((e) => e.date >= start && e.date <= end).length;
    const resolved = reviewTracker.filter(
      (r) => r.status === 'Resolved' && r.resolvedDate && r.resolvedDate >= start && r.resolvedDate <= end
    ).length;
    return { week: label, logged, resolved };
  });

  // Pivot table (Part x top 5 error categories)
  const pivotColumns = topCategories.slice(0, 5).map((c) => c.category);
  const pivotRows = ALL_PARTS.map((part) => {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const col of pivotColumns) {
      const c = allErrors.filter((e) => e.part === part && e.errorCategory === col).length;
      counts[col] = c;
      total += c;
    }
    return { part, counts, total };
  });

  // Due counts
  const dueReviewsCount = reviewTracker.filter((r) => {
    const next = getNextDueStage(r, today);
    return next !== null && next.overdueDays >= 0;
  }).length;
  const dueVocabCount = vocabItems.filter((v) => isVocabDue(v.srs, today)).length;

  // Pattern Analysis (smart diagnostic rules)
  const patterns: PatternInsight[] = [];

  const wordFormCount = readingErrors.filter(
    (e) => e.errorCategory === 'Word form confusion' || e.errorCategory === 'Parts of speech'
  ).length;
  if (wordFormCount >= 1) {
    patterns.push({
      id: 'pat-wordform',
      title: `Hay nhầm Từ loại / Word Form (${wordFormCount} lỗi)`,
      detail: 'Bạn thường chọn sai hậu tố trước khi xác định vị trí chỗ trống trong câu.',
      action: 'Ôn lại công thức Adv + Adj + N và làm mini-quiz ở Kho ngữ pháp.',
      targetTab: 'grammar',
      priority: wordFormCount >= 2 ? 'high' : 'medium',
    });
  }

  const paraDistCount = allErrors.filter(
    (e) =>
      e.errorCategory === 'Paraphrasing' ||
      e.errorCategory === 'Distractor' ||
      e.errorCategory === 'Synonym / Paraphrase' ||
      e.errorCategory === 'Choosing based on keyword matching'
  ).length;
  if (paraDistCount >= 2) {
    patterns.push({
      id: 'pat-paraphrase',
      title: `Dễ dính bẫy Paraphrase & Distractor (${paraDistCount} lỗi)`,
      detail: 'Nghe/thấy từ khóa giống hệt dễ khiến bạn chọn nhầm đáp án nhiễu thay vì nghĩa tương đương.',
      action: 'Chơi 1 vòng Ghép đôi Paraphrase và đọc bảng TOEIC Paraphrase Bank.',
      targetTab: 'flashcards',
      priority: 'high',
    });
  }

  const notExceptCount = readingErrors.filter((e) => e.errorCategory === 'NOT / EXCEPT questions').length;
  if (notExceptCount >= 1) {
    patterns.push({
      id: 'pat-not-except',
      title: `Cần cẩn thận câu NOT / EXCEPT (${notExceptCount} lỗi)`,
      detail: 'Dạng câu hỏi phủ định dễ mất điểm do đọc lướt hoặc quên loại trừ 3 đáp án đúng.',
      action: 'Gạch chân chữ NOT trước khi scan bài đọc và kiểm chứng đủ 3 ý có trong bài.',
      targetTab: 'reading',
      priority: 'medium',
    });
  }

  const p7Stat = accuracyByPart.find((p) => p.part === 'Part 7');
  const p7TimeCount = readingErrors.filter(
    (e) => e.part === 'Part 7' && (e.errorCategory === 'Time management' || e.errorCategory === 'Careless mistakes')
  ).length;
  if ((p7Stat && p7Stat.accuracy < 72 && p7Stat.practiced > 0) || p7TimeCount >= 1) {
    patterns.push({
      id: 'pat-p7-speed',
      title: `Tốc độ & độ chính xác Part 7 đang thấp (${p7Stat?.accuracy ?? 0}%)`,
      detail: 'Phần cuối bài đọc thường chịu áp lực thời gian, dễ bỏ sót thông tin liên kết giữa các đoạn.',
      action: 'Rút gọn thời gian Part 5 xuống dưới 12 phút để dành ít nhất 55 phút cho Part 7.',
      targetTab: 'reading',
      priority: 'high',
    });
  }

  const soundCount = listeningErrors.filter((e) =>
    ['Linking Sounds', 'Weak Forms', 'Pronunciation', 'Word Boundary'].includes(e.errorCategory)
  ).length;
  if (soundCount >= 2) {
    patterns.push({
      id: 'pat-sounds',
      title: `Nhận diện âm & nối âm Listening (${soundCount} lỗi)`,
      detail: 'Bỏ lỡ từ đã biết do nối âm hoặc đọc lướt (weak forms) trong tốc độ nói tự nhiên.',
      action: 'Dùng nút Nghe (0.7x → 1x) ở Sổ lỗi Listening và shadowing lại cụm Evidence.',
      targetTab: 'listening',
      priority: 'medium',
    });
  }

  if (patterns.length === 0 && totalLoggedErrors > 0) {
    patterns.push({
      id: 'pat-balanced',
      title: 'Lỗi đang phân bố khá đồng đều',
      detail: 'Chưa có một nhóm lỗi nào bùng phát bất thường. Hãy duy trì chu kỳ ôn tập D1–D3–D7–D14.',
      action: 'Tiếp tục ghi nhận lỗi sau mỗi đề luyện để hệ thống phát hiện xu hướng sâu hơn.',
      targetTab: 'review',
      priority: 'medium',
    });
  }

  // Personal Action Plan
  const needReviewGrammar = grammarItems.filter((g) => g.status !== 'Mastered').length;
  const weakestPart = [...accuracyByPart]
    .filter((p) => p.practiced > 0)
    .sort((a, b) => a.accuracy - b.accuracy)[0];

  const autoActionTasks: ActionPlanTask[] = [];
  if (dueVocabCount > 0) {
    autoActionTasks.push({
      id: 'auto-vocab',
      text: `Ôn ${dueVocabCount} từ vựng đến hạn trong Flashcards hôm nay.`,
      done: completedAutoTaskIds.includes('auto-vocab'),
      isAuto: true,
      targetTab: 'flashcards',
    });
  }
  if (dueReviewsCount > 0) {
    autoActionTasks.push({
      id: 'auto-review',
      text: `Kiểm tra lại ${dueReviewsCount} lỗi sai đến hạn trong Review Tracker.`,
      done: completedAutoTaskIds.includes('auto-review'),
      isAuto: true,
      targetTab: 'review',
    });
  }
  if (needReviewGrammar > 0) {
    autoActionTasks.push({
      id: 'auto-grammar',
      text: `Củng cố ${Math.min(3, needReviewGrammar)} chủ điểm ngữ pháp hay sai và làm mini-quiz.`,
      done: completedAutoTaskIds.includes('auto-grammar'),
      isAuto: true,
      targetTab: 'grammar',
    });
  }
  if (weakestPart) {
    autoActionTasks.push({
      id: 'auto-weakpart',
      text: `Luyện thêm 1–2 bộ câu hỏi ${weakestPart.part} (hiện đạt ${weakestPart.accuracy}%).`,
      done: completedAutoTaskIds.includes('auto-weakpart'),
      isAuto: true,
      targetTab: weakestPart.section === 'Listening' ? 'listening' : 'reading',
    });
  }
  if (recurringCount > 0) {
    autoActionTasks.push({
      id: 'auto-recurring',
      text: `Xử lý dứt điểm ${recurringCount} lỗi đang bị lặp lại (Recurring).`,
      done: completedAutoTaskIds.includes('auto-recurring'),
      isAuto: true,
      targetTab: 'review',
    });
  }

  return {
    totalPracticed,
    totalWrongBaselinePlusLogged,
    overallAccuracy,
    totalLoggedErrors,
    unresolvedCount,
    inProgressCount,
    resolvedCount,
    recurringCount,
    listeningCount,
    readingCount,
    knowledgeErrorCount,
    skillErrorCount,
    dueReviewsCount,
    dueVocabCount,
    accuracyByPart,
    topCategories,
    weeklyTrend,
    pivotColumns,
    pivotRows,
    patterns,
    autoActionTasks,
  };
}
