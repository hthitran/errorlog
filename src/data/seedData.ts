import type { AppState, ToeicPart } from '../types/toeic';
import { ALL_PARTS } from './constants';

const LEGACY_LISTENING_IDS = new Set([
  'L-001',
  'L-002',
  'L-003',
  'L-004',
  'L-005',
  'L-006',
  'L-007',
  'L-008',
]);

const LEGACY_READING_IDS = new Set([
  'R-001',
  'R-002',
  'R-003',
  'R-004',
  'R-005',
  'R-006',
  'R-007',
  'R-008',
  'R-009',
  'R-010',
]);

const LEGACY_VOCAB_IDS = new Set(
  Array.from({ length: 16 }, (_, i) => `V-${String(i + 1).padStart(3, '0')}`)
);

const LEGACY_PARA_IDS = new Set(
  Array.from({ length: 12 }, (_, i) => `P-${String(i + 1).padStart(3, '0')}`)
);

const LEGACY_GRAMMAR_IDS = new Set([
  'G-001',
  'G-002',
  'G-003',
  'G-004',
  'G-005',
  'G-006',
  'G-007',
  'G-008',
]);

const LEGACY_PRACTICE_IDS = new Set([
  'PL-001',
  'PL-002',
  'PL-003',
  'PL-004',
  'PL-005',
  'PL-006',
]);

const LEGACY_PART_BASELINE: Record<ToeicPart, { practiced: number; baselineWrong: number }> = {
  'Part 1': { practiced: 36, baselineWrong: 3 },
  'Part 2': { practiced: 150, baselineWrong: 25 },
  'Part 3': { practiced: 234, baselineWrong: 55 },
  'Part 4': { practiced: 180, baselineWrong: 52 },
  'Part 5': { practiced: 180, baselineWrong: 21 },
  'Part 6': { practiced: 96, baselineWrong: 20 },
  'Part 7': { practiced: 324, baselineWrong: 101 },
};

export function createSeedState(): AppState {
  return {
    listeningErrors: [],
    readingErrors: [],
    vocabItems: [],
    paraphrases: [],
    grammarItems: [],
    reviewTracker: [],
    partStats: ALL_PARTS.map((part) => ({ part, practiced: 0, baselineWrong: 0 })),
    practiceLogs: [],
    fullTestScores: [],
    customTasks: [],
    completedAutoTaskIds: [],
    profile: {
      streakDays: 0,
      lastStudyDate: '',
      todayReviewed: 0,
      dailyGoal: 15,
      totalXp: 0,
      completedGuideSteps: [],
      targetScore: 750,
    },
  };
}

export function stripLegacySampleData(state: AppState): AppState {
  const listeningErrors = state.listeningErrors.filter((e) => !LEGACY_LISTENING_IDS.has(e.id));
  const readingErrors = state.readingErrors.filter((e) => !LEGACY_READING_IDS.has(e.id));
  const vocabItems = state.vocabItems.filter((v) => !LEGACY_VOCAB_IDS.has(v.id));
  const paraphrases = state.paraphrases.filter((p) => !LEGACY_PARA_IDS.has(p.id));
  const grammarItems = state.grammarItems.filter((g) => !LEGACY_GRAMMAR_IDS.has(g.id));
  const reviewTracker = state.reviewTracker.filter(
    (r) => !LEGACY_LISTENING_IDS.has(r.errorId) && !LEGACY_READING_IDS.has(r.errorId)
  );
  const practiceLogs = (state.practiceLogs || []).filter((pl) => !LEGACY_PRACTICE_IDS.has(pl.id));
  const fullTestScores = state.fullTestScores || [];
  const customTasks = state.customTasks.filter((t) => t.id !== 'ct-1');

  const hadOnlySeedContent =
    listeningErrors.length === 0 &&
    readingErrors.length === 0 &&
    vocabItems.length === 0 &&
    grammarItems.length === 0 &&
    practiceLogs.length === 0 &&
    fullTestScores.length === 0 &&
    customTasks.length === 0;

  if (hadOnlySeedContent) {
    return createSeedState();
  }

  const partStats = ALL_PARTS.map((part) => {
    const existing = state.partStats.find((s) => s.part === part) || { part, practiced: 0, baselineWrong: 0 };
    const legacy = LEGACY_PART_BASELINE[part];
    return {
      part,
      practiced: Math.max(0, existing.practiced - legacy.practiced),
      baselineWrong: Math.max(0, existing.baselineWrong - legacy.baselineWrong),
    };
  });

  return {
    ...state,
    listeningErrors,
    readingErrors,
    vocabItems,
    paraphrases,
    grammarItems,
    reviewTracker,
    partStats,
    practiceLogs,
    customTasks,
    profile: {
      ...state.profile,
      completedGuideSteps: (state.profile?.completedGuideSteps || []).filter((s) => s !== 'explore-dashboard'),
    },
  };
}
