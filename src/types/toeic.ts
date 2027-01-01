export type NavTab =
  | 'dashboard'
  | 'listening'
  | 'reading'
  | 'vocab'
  | 'grammar'
  | 'review'
  | 'flashcards'
  | 'categories'
  | 'guide';

export type ListeningPart = 'Part 1' | 'Part 2' | 'Part 3' | 'Part 4';
export type ReadingPart = 'Part 5' | 'Part 6' | 'Part 7';
export type ToeicPart = ListeningPart | ReadingPart;

export type AnswerChoice = 'A' | 'B' | 'C' | 'D';

export type ReviewStatus = 'Unresolved' | 'In Progress' | 'Resolved' | 'Recurring';
export type ErrorSeverity = 'Minor' | 'Moderate' | 'Major';
export type ReviewStageResult = 'pending' | 'pass' | 'fail';

export type ReadingErrorGroup =
  | 'Vocabulary Errors'
  | 'Grammar Errors'
  | 'Reading Comprehension Errors'
  | 'Test-taking Errors';

export interface ListeningError {
  id: string; // e.g., L-001
  date: string; // YYYY-MM-DD
  source: string; // e.g., ETS 2024 Test 01
  part: ListeningPart;
  questionNo: string;
  questionType: string;
  questionPrompt: string;
  options?: { A: string; B: string; C: string; D?: string };
  transcript: string;
  myAnswer: AnswerChoice;
  correctAnswer: AnswerChoice;
  errorCategory: string;
  errorAnalysis: string;
  evidence: string;
  vocabulary: string;
  paraphrase: string;
  solution: string;
  reviewStatus: ReviewStatus;
  severity: ErrorSeverity;
  practiceLogId?: string;
}

export interface ReadingError {
  id: string; // e.g., R-001
  date: string; // YYYY-MM-DD
  source: string;
  part: ReadingPart;
  questionNo: string;
  questionType: string;
  question: string;
  options?: { A: string; B: string; C: string; D: string };
  context: string;
  myAnswer: AnswerChoice;
  correctAnswer: AnswerChoice;
  errorGroup: ReadingErrorGroup;
  errorCategory: string;
  explanation: string;
  evidence: string;
  vocabulary: string;
  grammarPoint: string;
  solution: string;
  reviewStatus: ReviewStatus;
  severity: ErrorSeverity;
  practiceLogId?: string;
}

export interface SrsState {
  easeFactor: number; // starts at 2.5
  intervalDays: number; // 0 for new
  repetitions: number;
  lapses: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedDate?: string;
}

export type VocabMastery = 'New' | 'Learning' | 'Reviewing' | 'Mastered';

export interface VocabItem {
  id: string;
  word: string;
  pos: string; // v., n., adj., adv., phrase
  ipa: string;
  meaning: string;
  collocation: string;
  synonym: string;
  antonym: string;
  wordFamily: string;
  example: string;
  clozeTarget?: string;
  mnemonic: string;
  etymology?: string;
  etymologyVi?: string;
  etymologySource?: 'local' | 'wiktionary' | 'rules';
  source: ToeicPart;
  unit?: string;
  srs: SrsState;
}

export interface ParaphraseItem {
  id: string;
  expression: string;
  paraphrase: string;
  part: ToeicPart | 'Listening' | 'Reading';
  context: string;
}

export interface GrammarQuizQuestion {
  sentence: string;
  options: { A: string; B: string; C: string; D: string };
  answer: AnswerChoice;
  explanation: string;
}

export interface GrammarItem {
  id: string;
  topic: string; // one of 12 groups
  title: string;
  knowledge: string;
  commonMistake: string;
  example: string;
  practiceDone: number;
  practiceTarget: number;
  status: 'Need Review' | 'Practicing' | 'Mastered';
  quiz?: GrammarQuizQuestion;
}

export interface ReviewTrackerItem {
  errorId: string; // links to ListeningError.id or ReadingError.id
  section: 'Listening' | 'Reading';
  createdDate: string; // Day 0 (YYYY-MM-DD)
  r1: ReviewStageResult; // Day 1
  r2: ReviewStageResult; // Day 3
  r3: ReviewStageResult; // Day 7
  r4: ReviewStageResult; // Day 14
  status: ReviewStatus;
  notes: string;
  resolvedDate?: string;
}

export interface PartPracticeStats {
  part: ToeicPart;
  practiced: number; // total questions attempted
  baselineWrong: number; // optional historical wrong count before logging individual items
}

export type PracticeScope =
  | ToeicPart
  | 'Full Test (L&R)'
  | 'Listening (P1–P4)'
  | 'Reading (P5–P7)';

export interface PracticeLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  testSet: string; // e.g. 'ETS 2024', 'YBM VOL 1', or custom
  testNo?: string; // optional e.g. 'Test 03'
  part: PracticeScope;
  selectedParts?: ToeicPart[]; // optional multi-part selection e.g. ['Part 2', 'Part 5', 'Part 7']
  questionsPracticed: number;
  wrongCount: number; // optional wrong count not yet individually logged
  durationMinutes?: number; // optional real practice duration in minutes
  notes?: string;
}

export interface FullTestScoreEntry {
  id: string;
  date: string; // YYYY-MM-DD
  testSet: string;
  testNo?: string;
  listeningCorrect: number; // 0..100
  readingCorrect: number; // 0..100
  notes?: string;
}

export interface ActionPlanTask {
  id: string;
  text: string;
  done: boolean;
  isAuto?: boolean;
  targetTab?: NavTab;
}

export interface StudyProfile {
  streakDays: number;
  lastStudyDate: string; // YYYY-MM-DD
  todayReviewed: number;
  dailyGoal: number;
  totalXp: number;
  completedGuideSteps: string[];
  targetScore?: number;
  targetListening?: number;
}

export interface AppState {
  listeningErrors: ListeningError[];
  readingErrors: ReadingError[];
  vocabItems: VocabItem[];
  paraphrases: ParaphraseItem[];
  grammarItems: GrammarItem[];
  reviewTracker: ReviewTrackerItem[];
  partStats: PartPracticeStats[];
  practiceLogs: PracticeLogEntry[];
  fullTestScores: FullTestScoreEntry[];
  customTasks: ActionPlanTask[];
  completedAutoTaskIds: string[];
  profile: StudyProfile;
}
