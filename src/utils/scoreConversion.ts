export interface ScoreBand {
  rawMin: number;
  rawMax: number;
  scaledMin: number;
  scaledMax: number;
}

/**
 * Reference TOEIC Full Test score conversion table (from attached prep-book table).
 * Note: For personal self-study reference only — not an official ETS scoring table.
 */
export const LISTENING_SCORE_TABLE: ScoreBand[] = [
  { rawMin: 96, rawMax: 100, scaledMin: 480, scaledMax: 495 },
  { rawMin: 91, rawMax: 95, scaledMin: 435, scaledMax: 490 },
  { rawMin: 86, rawMax: 90, scaledMin: 395, scaledMax: 450 },
  { rawMin: 81, rawMax: 85, scaledMin: 355, scaledMax: 415 },
  { rawMin: 76, rawMax: 80, scaledMin: 325, scaledMax: 375 },
  { rawMin: 71, rawMax: 75, scaledMin: 295, scaledMax: 340 },
  { rawMin: 66, rawMax: 70, scaledMin: 265, scaledMax: 315 },
  { rawMin: 61, rawMax: 65, scaledMin: 240, scaledMax: 285 },
  { rawMin: 56, rawMax: 60, scaledMin: 215, scaledMax: 260 },
  { rawMin: 51, rawMax: 55, scaledMin: 190, scaledMax: 235 },
  { rawMin: 46, rawMax: 50, scaledMin: 160, scaledMax: 210 },
  { rawMin: 41, rawMax: 45, scaledMin: 135, scaledMax: 180 },
  { rawMin: 36, rawMax: 40, scaledMin: 110, scaledMax: 155 },
  { rawMin: 31, rawMax: 35, scaledMin: 85, scaledMax: 130 },
  { rawMin: 26, rawMax: 30, scaledMin: 70, scaledMax: 105 },
  { rawMin: 21, rawMax: 25, scaledMin: 50, scaledMax: 90 },
  { rawMin: 16, rawMax: 20, scaledMin: 35, scaledMax: 70 },
  { rawMin: 11, rawMax: 15, scaledMin: 20, scaledMax: 55 },
  { rawMin: 6, rawMax: 10, scaledMin: 15, scaledMax: 40 },
  { rawMin: 1, rawMax: 5, scaledMin: 5, scaledMax: 20 },
  { rawMin: 0, rawMax: 0, scaledMin: 5, scaledMax: 5 },
];

export const READING_SCORE_TABLE: ScoreBand[] = [
  { rawMin: 96, rawMax: 100, scaledMin: 460, scaledMax: 495 },
  { rawMin: 91, rawMax: 95, scaledMin: 410, scaledMax: 475 },
  { rawMin: 86, rawMax: 90, scaledMin: 380, scaledMax: 430 },
  { rawMin: 81, rawMax: 85, scaledMin: 355, scaledMax: 400 },
  { rawMin: 76, rawMax: 80, scaledMin: 325, scaledMax: 375 },
  { rawMin: 71, rawMax: 75, scaledMin: 295, scaledMax: 345 },
  { rawMin: 66, rawMax: 70, scaledMin: 265, scaledMax: 315 },
  { rawMin: 61, rawMax: 65, scaledMin: 235, scaledMax: 285 },
  { rawMin: 56, rawMax: 60, scaledMin: 205, scaledMax: 255 },
  { rawMin: 51, rawMax: 55, scaledMin: 175, scaledMax: 225 },
  { rawMin: 46, rawMax: 50, scaledMin: 150, scaledMax: 195 },
  { rawMin: 41, rawMax: 45, scaledMin: 120, scaledMax: 170 },
  { rawMin: 36, rawMax: 40, scaledMin: 100, scaledMax: 140 },
  { rawMin: 31, rawMax: 35, scaledMin: 75, scaledMax: 120 },
  { rawMin: 26, rawMax: 30, scaledMin: 55, scaledMax: 100 },
  { rawMin: 21, rawMax: 25, scaledMin: 40, scaledMax: 80 },
  { rawMin: 16, rawMax: 20, scaledMin: 30, scaledMax: 65 },
  { rawMin: 11, rawMax: 15, scaledMin: 20, scaledMax: 50 },
  { rawMin: 6, rawMax: 10, scaledMin: 15, scaledMax: 35 },
  { rawMin: 1, rawMax: 5, scaledMin: 5, scaledMax: 20 },
  { rawMin: 0, rawMax: 0, scaledMin: 5, scaledMax: 5 },
];

function roundTo5(n: number): number {
  return Math.round(n / 5) * 5;
}

export interface ConvertedSectionScore {
  rawCorrect: number;
  min: number;
  max: number;
  estimated: number;
  bandLabel: string;
}

export function convertRawToScaled(
  rawCorrect: number,
  skill: 'listening' | 'reading'
): ConvertedSectionScore {
  const clamped = Math.max(0, Math.min(100, Math.round(rawCorrect)));
  const table = skill === 'listening' ? LISTENING_SCORE_TABLE : READING_SCORE_TABLE;
  const band = table.find((b) => clamped >= b.rawMin && clamped <= b.rawMax) || table[table.length - 1];

  let estimated = band.scaledMin;
  if (band.rawMax > band.rawMin) {
    const ratio = (clamped - band.rawMin) / (band.rawMax - band.rawMin);
    estimated = roundTo5(band.scaledMin + ratio * (band.scaledMax - band.scaledMin));
  }
  estimated = Math.max(band.scaledMin, Math.min(band.scaledMax, estimated));

  return {
    rawCorrect: clamped,
    min: band.scaledMin,
    max: band.scaledMax,
    estimated,
    bandLabel: band.rawMin === band.rawMax ? `${band.rawMin}` : `${band.rawMin}–${band.rawMax}`,
  };
}

export interface FullTestScoreResult {
  listening: ConvertedSectionScore;
  reading: ConvertedSectionScore;
  totalMin: number;
  totalMax: number;
  totalEstimated: number;
}

export function calculateFullTestScore(
  listeningCorrect: number,
  readingCorrect: number
): FullTestScoreResult {
  const listening = convertRawToScaled(listeningCorrect, 'listening');
  const reading = convertRawToScaled(readingCorrect, 'reading');
  return {
    listening,
    reading,
    totalMin: listening.min + reading.min,
    totalMax: listening.max + reading.max,
    totalEstimated: listening.estimated + reading.estimated,
  };
}

export interface SkillQuestionRequirement {
  targetScore: number;
  recommendedCorrect: number;
  rangeMin: number;
  rangeMax: number;
}

function solveQuestionsForSection(
  targetScaled: number,
  skill: 'listening' | 'reading'
): SkillQuestionRequirement {
  const clampedTarget = Math.max(5, Math.min(495, roundTo5(targetScaled)));
  const table = skill === 'listening' ? LISTENING_SCORE_TABLE : READING_SCORE_TABLE;

  const matchingBands = table.filter(
    (b) => clampedTarget >= b.scaledMin && clampedTarget <= b.scaledMax
  );

  // Pick raw counts from 0..100 whose estimated score is closest to clampedTarget
  let bestCorrect = 0;
  let bestDiff = Infinity;
  const closeRawCounts: number[] = [];

  for (let raw = 0; raw <= 100; raw++) {
    const conv = convertRawToScaled(raw, skill);
    const diff = Math.abs(conv.estimated - clampedTarget);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestCorrect = raw;
    }
    if (clampedTarget >= conv.min && clampedTarget <= conv.max) {
      closeRawCounts.push(raw);
    }
  }

  let rangeMin = bestCorrect;
  let rangeMax = bestCorrect;
  if (matchingBands.length > 0) {
    rangeMin = Math.min(...matchingBands.map((b) => b.rawMin));
    rangeMax = Math.max(...matchingBands.map((b) => b.rawMax));
  } else if (closeRawCounts.length > 0) {
    rangeMin = Math.min(...closeRawCounts);
    rangeMax = Math.max(...closeRawCounts);
  }

  return {
    targetScore: clampedTarget,
    recommendedCorrect: bestCorrect,
    rangeMin,
    rangeMax,
  };
}

export interface TargetScoreBreakdown {
  totalTarget: number;
  listening: SkillQuestionRequirement;
  reading: SkillQuestionRequirement;
}

export function estimateRequiredCorrectBySplit(
  listeningTarget: number,
  readingTarget: number
): TargetScoreBreakdown {
  const lTarget = Math.max(5, Math.min(495, roundTo5(listeningTarget)));
  const rTarget = Math.max(5, Math.min(495, roundTo5(readingTarget)));
  return {
    totalTarget: lTarget + rTarget,
    listening: solveQuestionsForSection(lTarget, 'listening'),
    reading: solveQuestionsForSection(rTarget, 'reading'),
  };
}

export function estimateRequiredCorrectForTarget(
  totalTargetScore: number,
  strategy: 'balanced' | 'listening_boost' = 'balanced'
): TargetScoreBreakdown {
  const clampedTotal = Math.max(10, Math.min(990, roundTo5(totalTargetScore)));
  let lTarget = roundTo5(clampedTotal / 2);
  if (strategy === 'listening_boost') {
    lTarget = Math.min(495, lTarget + 25);
  }
  lTarget = Math.max(5, Math.min(495, lTarget));
  let rTarget = clampedTotal - lTarget;
  if (rTarget > 495) {
    rTarget = 495;
    lTarget = Math.min(495, clampedTotal - 495);
  } else if (rTarget < 5) {
    rTarget = 5;
    lTarget = Math.max(5, clampedTotal - 5);
  }

  return estimateRequiredCorrectBySplit(lTarget, rTarget);
}
