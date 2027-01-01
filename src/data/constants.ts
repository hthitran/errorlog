import type {
  ErrorSeverity,
  ListeningPart,
  PracticeScope,
  ReadingErrorGroup,
  ReadingPart,
  ReviewStatus,
  ToeicPart,
} from '../types/toeic';

export const ALL_PARTS: ToeicPart[] = [
  'Part 1',
  'Part 2',
  'Part 3',
  'Part 4',
  'Part 5',
  'Part 6',
  'Part 7',
];

export const LISTENING_PARTS: ListeningPart[] = ['Part 1', 'Part 2', 'Part 3', 'Part 4'];
export const READING_PARTS: ReadingPart[] = ['Part 5', 'Part 6', 'Part 7'];

export const TOEIC_TEST_SETS = [
  'ETS 2019',
  'ETS 2020',
  'ETS 2021',
  'ETS 2022',
  'ETS 2023',
  'ETS 2024',
  'ETS 2026',
  'ETS 2027',
  'YBM VOL 1',
  'YBM VOL 2',
  'SINAGONG 850',
  'SINAGONG 950',
] as const;

export const TOEIC_PART_WEIGHTS: Record<ToeicPart, number> = {
  'Part 1': 6,
  'Part 2': 25,
  'Part 3': 39,
  'Part 4': 30,
  'Part 5': 30,
  'Part 6': 16,
  'Part 7': 54,
};

export const TOEIC_PART_QUESTION_RANGES: Record<ToeicPart, { start: number; end: number }> = {
  'Part 1': { start: 1, end: 6 },
  'Part 2': { start: 7, end: 31 },
  'Part 3': { start: 32, end: 70 },
  'Part 4': { start: 71, end: 100 },
  'Part 5': { start: 101, end: 130 },
  'Part 6': { start: 131, end: 146 },
  'Part 7': { start: 147, end: 200 },
};

export const PRACTICE_SCOPE_OPTIONS: { value: PracticeScope; label: string; defaultQuestions: number }[] = [
  { value: 'Full Test (L&R)', label: 'Full Test (L&R)', defaultQuestions: 200 },
  { value: 'Listening (P1–P4)', label: 'Listening (P1–P4)', defaultQuestions: 100 },
  { value: 'Reading (P5–P7)', label: 'Reading (P5–P7)', defaultQuestions: 100 },
  { value: 'Part 1', label: 'Part 1', defaultQuestions: 6 },
  { value: 'Part 2', label: 'Part 2', defaultQuestions: 25 },
  { value: 'Part 3', label: 'Part 3', defaultQuestions: 39 },
  { value: 'Part 4', label: 'Part 4', defaultQuestions: 30 },
  { value: 'Part 5', label: 'Part 5', defaultQuestions: 30 },
  { value: 'Part 6', label: 'Part 6', defaultQuestions: 16 },
  { value: 'Part 7', label: 'Part 7', defaultQuestions: 54 },
];

export const LISTENING_CATEGORIES: { name: string; vi: string; type: 'knowledge' | 'skill' }[] = [
  { name: 'Vocabulary Gap', vi: 'Không biết từ vựng', type: 'knowledge' },
  { name: 'Paraphrasing', vi: 'Không nhận ra cách diễn đạt tương đương', type: 'knowledge' },
  { name: 'Pronunciation', vi: 'Không nhận diện được âm', type: 'knowledge' },
  { name: 'Linking Sounds', vi: 'Không nhận diện được nối âm', type: 'knowledge' },
  { name: 'Weak Forms', vi: 'Không nhận diện được âm yếu', type: 'knowledge' },
  { name: 'Word Boundary', vi: 'Không xác định được ranh giới từ', type: 'knowledge' },
  { name: 'Distractor', vi: 'Bị đánh lừa bởi đáp án nhiễu', type: 'skill' },
  { name: 'Prediction', vi: 'Dự đoán sai nội dung', type: 'skill' },
  { name: 'Concentration', vi: 'Mất tập trung', type: 'skill' },
  { name: 'Memory', vi: 'Không nhớ được thông tin', type: 'skill' },
  { name: 'Inference', vi: 'Suy luận sai', type: 'skill' },
  { name: 'Detail', vi: 'Bỏ sót thông tin chi tiết', type: 'skill' },
];

export const LISTENING_PART_QUESTION_TYPES: Record<ListeningPart, string[]> = {
  'Part 1': ['Hành động', 'Vị trí', 'Trạng thái', 'Chủ thể', 'Bị động'],
  'Part 2': ['WH-question', 'Yes/No question', 'Câu hỏi lựa chọn', 'Câu hỏi gián tiếp', 'Câu trả lời gián tiếp', 'Câu hỏi đuôi / Trần thuật'],
  'Part 3': ['Main idea', 'Purpose', 'Detail', 'Inference', 'Next action', 'Graphic', 'Speaker intent'],
  'Part 4': ['Announcement', 'Advertisement', 'News report', 'Recorded message', 'Talk / Speech', 'Graphic'],
};

export const READING_CATEGORIES_BY_GROUP: Record<
  ReadingErrorGroup,
  { name: string; vi: string; type: 'knowledge' | 'skill' }[]
> = {
  'Vocabulary Errors': [
    { name: 'Unknown vocabulary', vi: 'Không biết từ vựng', type: 'knowledge' },
    { name: 'Incorrect word meaning', vi: 'Hiểu sai nghĩa từ trong ngữ cảnh', type: 'knowledge' },
    { name: 'Word form confusion', vi: 'Nhầm lẫn từ loại / biến thể từ', type: 'knowledge' },
    { name: 'Collocation', vi: 'Sai cụm từ cố định', type: 'knowledge' },
    { name: 'Synonym / Paraphrase', vi: 'Không nhận ra từ đồng nghĩa / diễn đạt lại', type: 'knowledge' },
    { name: 'Idiom / Fixed expression', vi: 'Chưa biết thành ngữ / cụm cố định', type: 'knowledge' },
  ],
  'Grammar Errors': [
    { name: 'Parts of speech', vi: 'Từ loại (N, V, Adj, Adv)', type: 'knowledge' },
    { name: 'Verb tense', vi: 'Thì của động từ', type: 'knowledge' },
    { name: 'Subject–verb agreement', vi: 'Hòa hợp chủ ngữ – động từ', type: 'knowledge' },
    { name: 'Word order', vi: 'Trật tự từ trong câu', type: 'knowledge' },
    { name: 'Pronouns', vi: 'Đại từ & tính từ sở hữu', type: 'knowledge' },
    { name: 'Prepositions', vi: 'Giới từ', type: 'knowledge' },
    { name: 'Conjunctions', vi: 'Liên từ / từ nối', type: 'knowledge' },
    { name: 'Articles', vi: 'Mạo từ (a, an, the)', type: 'knowledge' },
    { name: 'Relative clauses', vi: 'Mệnh đề quan hệ', type: 'knowledge' },
    { name: 'Participial phrases', vi: 'Cụm phân từ / rút gọn mệnh đề', type: 'knowledge' },
    { name: 'Countable / Uncountable nouns', vi: 'Danh từ đếm được / không đếm được', type: 'knowledge' },
    { name: 'Sentence structure', vi: 'Cấu trúc câu / mệnh đề', type: 'knowledge' },
  ],
  'Reading Comprehension Errors': [
    { name: 'Main idea', vi: 'Ý chính đoạn văn', type: 'skill' },
    { name: 'Specific information', vi: 'Tìm thông tin chi tiết', type: 'skill' },
    { name: 'Inference', vi: 'Suy luận từ văn bản', type: 'skill' },
    { name: 'Purpose', vi: 'Mục đích bài viết', type: 'skill' },
    { name: 'NOT / EXCEPT questions', vi: 'Câu hỏi phủ định NOT / EXCEPT', type: 'skill' },
    { name: 'Reference questions', vi: 'Câu hỏi quy chiếu (từ thay thế)', type: 'skill' },
    { name: 'Text connection', vi: 'Liên kết câu (Part 6)', type: 'skill' },
    { name: 'Multiple-text questions', vi: 'Tổng hợp nhiều đoạn văn', type: 'skill' },
    { name: 'Paraphrase recognition', vi: 'Nhận diện diễn đạt lại trong bài đọc', type: 'skill' },
  ],
  'Test-taking Errors': [
    { name: 'Misreading the question', vi: 'Đọc nhầm yêu cầu câu hỏi', type: 'skill' },
    { name: 'Choosing based on keyword matching', vi: 'Chọn theo từ khóa trùng khớp máy móc', type: 'skill' },
    { name: 'Ignoring context', vi: 'Bỏ qua ngữ cảnh xung quanh', type: 'skill' },
    { name: 'Overthinking', vi: 'Suy nghĩ quá phức tạp', type: 'skill' },
    { name: 'Time management', vi: 'Thiếu thời gian / làm vội', type: 'skill' },
    { name: 'Careless mistakes', vi: 'Bất cẩn / khoanh nhầm', type: 'skill' },
  ],
};

export const READING_ERROR_GROUPS = Object.keys(READING_CATEGORIES_BY_GROUP) as ReadingErrorGroup[];

export const READING_PART_QUESTION_TYPES: Record<ReadingPart, string[]> = {
  'Part 5': ['Word Form', 'Vocabulary', 'Grammar', 'Preposition', 'Conjunction', 'Pronoun'],
  'Part 6': ['Word Form', 'Vocabulary', 'Grammar', 'Sentence Insertion', 'Transition'],
  'Part 7': ['Main idea', 'Detail', 'NOT / EXCEPT', 'Inference', 'Synonym in context', 'Sentence Insertion', 'Cross-text'],
};

export const GRAMMAR_TOPICS: { name: string; vi: string }[] = [
  { name: 'Parts of Speech', vi: 'Từ loại' },
  { name: 'Sentence Structure', vi: 'Cấu trúc câu' },
  { name: 'Verb Tenses', vi: 'Thì động từ' },
  { name: 'Subject–Verb Agreement', vi: 'Hòa hợp chủ – vị' },
  { name: 'Pronouns & Determiners', vi: 'Đại từ & từ hạn định' },
  { name: 'Prepositions', vi: 'Giới từ' },
  { name: 'Conjunctions', vi: 'Liên từ' },
  { name: 'Relative Clauses', vi: 'Mệnh đề quan hệ' },
  { name: 'Reduced Clauses', vi: 'Rút gọn mệnh đề' },
  { name: 'Comparisons', vi: 'So sánh' },
  { name: 'Articles & Nouns', vi: 'Mạo từ & danh từ' },
  { name: 'Common Grammar Patterns', vi: 'Cấu trúc thường gặp' },
];

export const STATUS_META: Record<
  ReviewStatus,
  { label: string; viDesc: string; textClass: string; bgClass: string; symbol: string }
> = {
  Unresolved: {
    label: 'Chưa khắc phục',
    viDesc: 'Chưa hiểu nguyên nhân hoặc vẫn sai.',
    textClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
    symbol: '○',
  },
  'In Progress': {
    label: 'Đang cải thiện',
    viDesc: 'Đã hiểu nhưng chưa vận dụng ổn định.',
    textClass: 'text-[#1155c7]',
    bgClass: 'bg-[#eef6ff]',
    symbol: '◐',
  },
  Resolved: {
    label: 'Đã khắc phục',
    viDesc: 'Làm đúng qua các lần kiểm tra.',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    symbol: '●',
  },
  Recurring: {
    label: 'Lặp lại',
    viDesc: 'Lỗi đã từng khắc phục nhưng tiếp tục xuất hiện.',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    symbol: '↻',
  },
};

export const SEVERITY_META: Record<
  ErrorSeverity,
  { label: string; viDesc: string; textClass: string; symbol: string }
> = {
  Minor: {
    label: 'Nhẹ',
    viDesc: 'Bất cẩn, đọc/nghe thiếu một chi tiết.',
    textClass: 'text-slate-600',
    symbol: '▪',
  },
  Moderate: {
    label: 'Trung bình',
    viDesc: 'Chưa nắm chắc kiến thức.',
    textClass: 'text-amber-700',
    symbol: '▲',
  },
  Major: {
    label: 'Nghiêm trọng',
    viDesc: 'Thiếu kiến thức nền tảng hoặc sai phương pháp.',
    textClass: 'text-rose-700',
    symbol: '◆',
  },
};

export const REVIEW_OFFSETS = {
  r1: 1,
  r2: 3,
  r3: 7,
  r4: 14,
} as const;

export const REVIEW_STAGE_INFO = [
  { key: 'r1' as const, day: 'Ngày 1', title: 'Ôn lần 1', desc: 'Làm lại câu sai mà không xem đáp án hay bản chép lời.' },
  { key: 'r2' as const, day: 'Ngày 3', title: 'Ôn lần 2', desc: 'Làm lại với đáp án đã xáo trộn hoặc nghe lại file gốc để tránh nhớ vẹt.' },
  { key: 'r3' as const, day: 'Ngày 7', title: 'Ôn lần 3', desc: 'Kiểm tra phản xạ sau 1 tuần và tự giải thích nhanh lý do chọn.' },
  { key: 'r4' as const, day: 'Ngày 14', title: 'Chốt lần 4', desc: 'Xác nhận lỗi đã thực sự được khắc phục và không còn lặp lại.' },
];

export function isKnowledgeCategory(category: string): boolean {
  const l = LISTENING_CATEGORIES.find((c) => c.name === category);
  if (l) return l.type === 'knowledge';
  for (const group of READING_ERROR_GROUPS) {
    const r = READING_CATEGORIES_BY_GROUP[group].find((c) => c.name === category);
    if (r) return r.type === 'knowledge';
  }
  return true;
}

export function getCategoryVi(category: string): string {
  const l = LISTENING_CATEGORIES.find((c) => c.name === category);
  if (l) return l.vi;
  for (const group of READING_ERROR_GROUPS) {
    const r = READING_CATEGORIES_BY_GROUP[group].find((c) => c.name === category);
    if (r) return r.vi;
  }
  return category;
}

export const VOCAB_POS_OPTIONS = [
  { value: 'v.', label: 'Động từ' },
  { value: 'n.', label: 'Danh từ' },
  { value: 'adj.', label: 'Tính từ' },
  { value: 'adv.', label: 'Trạng từ' },
  { value: 'phr. v.', label: 'Cụm động từ' },
  { value: 'phrase', label: 'Cụm từ' },
  { value: 'idiom', label: 'Thành ngữ' },
  { value: 'prep.', label: 'Giới từ' },
  { value: 'conj.', label: 'Liên từ' },
  { value: 'pron.', label: 'Đại từ' },
] as const;

export function parsePosList(pos: string): string[] {
  const raw = pos.trim();
  if (!raw) return [];
  const parts = raw
    .split(/\s*[,/;]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  // Deduplicate while preserving order
  const seen = new Set<string>();
  const result: string[] = [];
  for (const p of parts) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(p);
    }
  }
  return result;
}

export function formatPosList(list: string[]): string {
  const cleaned = list.map((p) => p.trim()).filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const p of cleaned) {
    const key = p.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(p);
    }
  }
  return unique.join(', ');
}

