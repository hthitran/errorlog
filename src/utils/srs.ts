import type { ReviewStatus, ReviewTrackerItem, SrsState, VocabMastery } from '../types/toeic';
import { REVIEW_OFFSETS } from '../data/constants';

export function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function diffDays(fromStr: string, toStr: string): number {
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const a = new Date(fy, (fm || 1) - 1, fd || 1).getTime();
  const b = new Date(ty, (tm || 1) - 1, td || 1).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function createInitialSrs(today = getTodayStr()): SrsState {
  return {
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewDate: today,
  };
}

/**
 * SM-2 Spaced Repetition rating quality:
 * 1 = Again (Quên rồi)
 * 3 = Hard (Khó)
 * 4 = Good (Nhớ tốt)
 * 5 = Easy (Rất dễ)
 */
export type SrsQuality = 1 | 3 | 4 | 5;

export function calculateNextSrs(current: SrsState, quality: SrsQuality, today = getTodayStr()): SrsState {
  let { easeFactor, intervalDays, repetitions, lapses } = current;

  if (quality === 1) {
    repetitions = 0;
    intervalDays = 0; // re-queue today / < 10 min
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    return {
      easeFactor,
      intervalDays,
      repetitions,
      lapses,
      nextReviewDate: today,
      lastReviewedDate: today,
    };
  }

  if (repetitions === 0) {
    intervalDays = quality === 3 ? 1 : quality === 4 ? 1 : 4;
  } else if (repetitions === 1) {
    intervalDays = quality === 3 ? 3 : quality === 4 ? 6 : 8;
  } else {
    const mult = quality === 3 ? 1.2 : quality === 4 ? easeFactor : easeFactor * 1.3;
    intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * mult));
  }

  repetitions += 1;

  // Classic SM-2 ease factor update
  const efDelta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(1.3, Number((easeFactor + efDelta).toFixed(2)));

  return {
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    nextReviewDate: addDays(today, intervalDays),
    lastReviewedDate: today,
  };
}

export function previewIntervalLabel(current: SrsState, quality: SrsQuality): string {
  if (quality === 1) return '< 10 phút';
  const next = calculateNextSrs(current, quality);
  if (next.intervalDays <= 1) return '1 ngày';
  if (next.intervalDays < 30) return `${next.intervalDays} ngày`;
  const months = Math.round((next.intervalDays / 30) * 10) / 10;
  return `${months} tháng`;
}

export function getVocabMastery(srs: SrsState): VocabMastery {
  if (srs.repetitions === 0 && !srs.lastReviewedDate) return 'New';
  if (srs.intervalDays < 6) return 'Learning';
  if (srs.intervalDays < 21) return 'Reviewing';
  return 'Mastered';
}

export function isVocabDue(srs: SrsState, today = getTodayStr()): boolean {
  return srs.nextReviewDate <= today;
}

export function getNextDueStage(
  item: ReviewTrackerItem,
  today = getTodayStr()
): { stage: 'r1' | 'r2' | 'r3' | 'r4'; dueDate: string; overdueDays: number } | null {
  const stages: ('r1' | 'r2' | 'r3' | 'r4')[] = ['r1', 'r2', 'r3', 'r4'];
  for (const s of stages) {
    if (item[s] === 'pending') {
      const dueDate = addDays(item.createdDate, REVIEW_OFFSETS[s]);
      return {
        stage: s,
        dueDate,
        overdueDays: diffDays(dueDate, today),
      };
    }
  }
  return null;
}

export function deriveReviewStatus(
  item: Pick<ReviewTrackerItem, 'r1' | 'r2' | 'r3' | 'r4'>,
  previousStatus?: ReviewStatus
): ReviewStatus {
  const results = [item.r1, item.r2, item.r3, item.r4];
  const passCount = results.filter((r) => r === 'pass').length;
  const failCount = results.filter((r) => r === 'fail').length;

  if (passCount === 4) return 'Resolved';
  if (failCount > 0 && (passCount > 0 || previousStatus === 'Resolved' || previousStatus === 'Recurring')) {
    return 'Recurring';
  }
  if (passCount > 0) return 'In Progress';
  return 'Unresolved';
}
