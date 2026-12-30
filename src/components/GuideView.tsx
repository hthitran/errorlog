import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCw,
  Volume2,
} from 'lucide-react';
import type { NavTab } from '../types/toeic';
import { TOEIC_TEST_SETS } from '../data/constants';
import { speakEnglish } from '../utils/speech';
import { PixelFishMascot } from './PixelFishMascot';

interface GuideViewProps {
  completedSteps: string[];
  onToggleStep: (stepId: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const SANDBOX_STEPS = [
  { id: 'step-practice', num: 1, title: 'Ghi Practice Log' },
  { id: 'step-analyze', num: 2, title: 'Phân tích câu sai' },
  { id: 'step-vocab', num: 3, title: 'Lưu từ vựng' },
  { id: 'step-flashcard', num: 4, title: 'Lật Flashcard' },
  { id: 'step-review', num: 5, title: 'Chốt Review D1–D14' },
] as const;

const FIVE_QUESTIONS = [
  { q: 'Mình thường sai ở dạng câu hỏi nào?', where: 'Xem biểu đồ Accuracy theo Part & bảng Pivot ở Tổng quan.' },
  { q: 'Mình sai vì thiếu kiến thức hay kỹ năng làm bài?', where: 'Xem thanh Bản chất lỗi sai (Kiến thức vs Kỹ năng) ở Tổng quan.' },
  { q: 'Mình đã hiểu bản chất lỗi sai chưa?', where: 'Điền cột Phân tích & Bằng chứng (Evidence) trong Sổ lỗi Listening/Reading.' },
  { q: 'Lỗi nào đang lặp lại nhiều lần?', where: 'Xem Top 5 lỗi thường gặp & bộ lọc “Lặp lại (Recurring)” ở Theo dõi ôn tập.' },
  { q: 'Mình cần làm gì để không mắc lại lỗi đó?', where: 'Theo sát mục Chiến lược xử lý & Kế hoạch hành động cá nhân mỗi ngày.' },
];

const DAILY_ROUTINE = [
  { time: 'Sáng · 5 phút', title: 'Ôn Flashcards đến hạn', desc: 'Lật thẻ, nghe phát âm US/UK và chấm 1–4. Hệ thống sẽ chỉ hiện lại từ bạn sắp quên.' },
  { time: 'Chiều · 5 phút', title: 'Ghi Practice Log & 3–5 câu sai vừa làm đề', desc: 'Ghi tổng số câu lên lịch Practice Log, phân tích nhanh câu sai và đẩy từ mới sang Kho từ vựng.' },
  { time: 'Tối · 5 phút', title: 'Chốt Theo dõi ôn tập (D1–D3–D7–D14)', desc: 'Dùng chế độ “Kiểm tra ẩn đáp án” cho câu đến hạn để đảm bảo không còn mắc bẫy cũ.' },
];

const MODULE_GUIDES: { num: string; title: string; desc: string; tip: string; tab: NavTab }[] = [
  {
    num: '00',
    title: 'Tổng quan & Practice Log',
    desc: 'Theo dõi lịch luyện đề hàng ngày (Practice Log), tự động tính % chính xác từng Part, phân tách lỗi kiến thức và kỹ năng.',
    tip: 'Chọn ngày trên lịch để ghi buổi luyện theo bộ đề (ETS, YBM, SINAGONG hoặc tự nhập).',
    tab: 'dashboard',
  },
  {
    num: '01',
    title: 'Lỗi Listening (Part 1–4)',
    desc: 'Lưu đầy đủ Transcript, Evidence (câu quyết định đáp án), Paraphrase và phân loại 12 nguyên nhân nghe sai (nối âm, âm yếu, nhiễu...).',
    tip: 'Bấm nút “Chậm 0.7x” rồi nghe lại 1.0x để tai quen với chỗ nối âm bạn vừa bỏ lỡ.',
    tab: 'listening',
  },
  {
    num: '02',
    title: 'Lỗi Reading (Part 5–7)',
    desc: 'Chia rõ 4 nhóm lớn: Từ vựng, Ngữ pháp, Đọc hiểu và Kỹ năng làm bài. Có thể lưu kèm 4 đáp án A/B/C/D cho câu Part 5.',
    tip: 'Sau khi phân tích xong, bấm “Lưu ngữ pháp” để gom công thức hay sai vào Kho ngữ pháp.',
    tab: 'reading',
  },
  {
    num: '03',
    title: 'Kho từ vựng & Paraphrase Bank',
    desc: 'Tự lưu các từ vựng rút ra từ lỗi sai kèm IPA, Collocation, Synonym, Word Family và Mẹo nhớ gốc từ (Mnemonic).',
    tip: 'Bật nút “Ẩn nghĩa để tự nhớ” để biến bảng từ vựng thành bài kiểm tra active recall siêu nhanh.',
    tab: 'vocab',
  },
  {
    num: '04',
    title: 'Kho ngữ pháp (12 nhóm)',
    desc: 'Hệ thống hóa 12 chuyên đề ngữ pháp cốt lõi TOEIC kèm lỗi hay nhầm, tiến độ luyện tập và mini-quiz tự kiểm tra.',
    tip: 'Trả lời đúng mini-quiz sẽ tự động cộng +1 vào tiến độ luyện tập của chủ điểm đó.',
    tab: 'grammar',
  },
  {
    num: '05',
    title: 'Theo dõi ôn tập (Review Tracker)',
    desc: 'Mỗi lỗi mới bạn ghi sẽ tự động lên lịch ôn 4 mốc: Day 1 (làm lại), Day 3 (câu tương tự), Day 7 (ngữ cảnh khác), Day 14 (chốt).',
    tip: 'Qua đủ 4 mốc Đúng (✓) lỗi tự chuyển “Đã khắc phục” kèm pháo hoa pixel.',
    tab: 'review',
  },
  {
    num: '06',
    title: 'Flashcards & Luyện nhớ',
    desc: 'Gồm 4 chế độ: Lật thẻ, Điền từ, Ghép thẻ Paraphrase và Nghe chọn nghĩa từ chính những từ bạn đã tự nhập.',
    tip: '1 = Quên (nhắc lại ngay trong phiên), 2 = Khó, 3 = Nhớ tốt, 4 = Rất dễ (giãn ngày dài hơn).',
    tab: 'flashcards',
  },
];

export const GuideView: React.FC<GuideViewProps> = ({
  completedSteps,
  onToggleStep,
  onNavigate,
}) => {
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Step 1 sandbox: Practice Log
  const [sbTestSet, setSbTestSet] = useState('ETS 2024');
  const [sbCustomSet, setSbCustomSet] = useState('');
  const [sbQuestions, setSbQuestions] = useState(30);
  const [sbLoggedTotal, setSbLoggedTotal] = useState<number | null>(null);

  // Step 2 sandbox: Error analysis
  const [sbCause, setSbCause] = useState('Paraphrasing');
  const [sbSolution, setSbSolution] = useState('Nghe ý nghĩa hành động (move to Friday = reschedule), không dò từ giống hệt.');
  const [sbAnalyzed, setSbAnalyzed] = useState(false);

  // Step 3 sandbox: Vocab save
  const [sbVocabMeaning, setSbVocabMeaning] = useState('trì hoãn');
  const [sbVocabMnemonic, setSbVocabMnemonic] = useState('POST (sau) + PONE (đặt) → đặt ra sau');
  const [sbVocabSaved, setSbVocabSaved] = useState(false);

  // Step 4 sandbox: Flashcard flip & rating
  const [sbFlipped, setSbFlipped] = useState(false);
  const [sbRatedLabel, setSbRatedLabel] = useState<string | null>(null);

  // Step 5 sandbox: Review tracker D1-D14
  const [sbHideAnswer, setSbHideAnswer] = useState(true);
  const [sbR1Passed, setSbR1Passed] = useState(false);

  const markStepDone = (id: string) => {
    if (!completedSteps.includes(id)) {
      onToggleStep(id);
    }
  };

  const sandboxDoneCount = SANDBOX_STEPS.filter((s) => completedSteps.includes(s.id)).length;
  const pct = Math.round((sandboxDoneCount / SANDBOX_STEPS.length) * 100);
  const currentStep = SANDBOX_STEPS[activeStepIdx];

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Friendly Hero */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
        <PixelFishMascot size={74} mood={sandboxDoneCount === SANDBOX_STEPS.length ? 'cheer' : 'idle'} />
        <div>
          <h1 className="font-borel text-2xl sm:text-3xl text-[#1155c7]">
            Hướng dẫn &amp; Thực hành từng bước
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 mt-1 max-w-2xl">
            Sổ thật của bạn luôn sạch sẽ (không chứa dữ liệu mẫu làm rối mắt). Hãy thực hành thử ngay{' '}
            <strong className="text-slate-900">5 bước mô phỏng ngay bên dưới</strong> để quen tay chu trình:{' '}
            <strong className="text-slate-900">Practice Log → Phân tích lỗi → Lưu từ → Flashcards → Ôn D1–D14</strong>.
          </p>
        </div>
      </section>

      {/* Interactive Step-by-Step Practice Sandbox */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-borel text-xl sm:text-2xl text-slate-900">
              Khu thực hành từng bước (Không ảnh hưởng sổ thật)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Làm thử từng bước dưới đây để làm quen thao tác trước khi nhập dữ liệu TOEIC của riêng bạn
            </p>
          </div>
          <span className="text-xs font-semibold text-[#196eef] tabular-nums whitespace-nowrap shrink-0">
            Đã thực hành {sandboxDoneCount}/{SANDBOX_STEPS.length} bước ({pct}%)
          </span>
        </div>

        <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full bg-[#196eef] transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>

        {/* Step Navigation Bar */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {SANDBOX_STEPS.map((st, idx) => {
            const done = completedSteps.includes(st.id);
            const active = idx === activeStepIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                  active
                    ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7]'
                    : done
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums">
                  <span>Bước 0{st.num}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                </div>
                <div className="mt-0.5 text-xs font-semibold truncate">{st.title}</div>
              </button>
            );
          })}
        </div>

        {/* Active Step Playground */}
        <div className="mt-5 pt-5 border-t border-slate-200/80">
          {/* STEP 1: PRACTICE LOG SANDBOX */}
          {currentStep.id === 'step-practice' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3.5">
                <h3 className="text-base font-bold text-slate-900">
                  Bước 1: Thử ghi 1 buổi luyện tập vào Lịch Practice Log
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Thay vì tự cộng dồn từng Part, bạn chỉ cần chọn bộ đề và số câu vừa làm hôm nay:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn bộ đề thử</label>
                    <select
                      value={sbTestSet}
                      onChange={(e) => setSbTestSet(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#196eef] focus:outline-none"
                    >
                      {TOEIC_TEST_SETS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                      <option value="__custom__">Tự nhập bộ đề khác...</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Số câu đã luyện</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[30, 100, 200].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setSbQuestions(num)}
                          className={`rounded-xl border py-2 text-xs font-semibold tabular-nums transition-colors ${
                            sbQuestions === num
                              ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7]'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {num} câu
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {sbTestSet === '__custom__' && (
                  <input
                    type="text"
                    value={sbCustomSet}
                    onChange={(e) => setSbCustomSet(e.target.value)}
                    placeholder="Gõ tên bộ đề bạn muốn (vd: Economy Vol 5)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#196eef] focus:outline-none"
                  />
                )}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSbLoggedTotal((prev) => (prev || 0) + sbQuestions);
                      markStepDone('step-practice');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1155c7] transition-colors"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span>Thử ghi vào lịch mô phỏng</span>
                  </button>
                  {completedSteps.includes('step-practice') && (
                    <button
                      type="button"
                      onClick={() => setActiveStepIdx(1)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#e86007] hover:underline"
                    >
                      <span>Sang Bước 2</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-[#f8fbff] p-4">
                <div className="text-xs font-semibold text-slate-500 mb-2">Xem trước ô lịch hôm nay</div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400">
                    <div className="text-xs font-semibold">Hôm qua</div>
                    <div className="mt-2 text-xs">—</div>
                  </div>
                  <div
                    className={`rounded-xl border p-2.5 transition-all ${
                      sbLoggedTotal
                        ? 'bg-[#196eef] border-[#196eef] text-white ring-2 ring-[#ff7b1c] ring-offset-1'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Hôm nay</span>
                      <span className={sbLoggedTotal ? 'text-amber-200' : 'text-[#e86007]'}>Nay</span>
                    </div>
                    <div className="mt-2 text-xs font-bold tabular-nums">
                      {sbLoggedTotal ? `${sbLoggedTotal} câu` : 'Chưa ghi'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400">
                    <div className="text-xs font-semibold">Ngày mai</div>
                    <div className="mt-2 text-xs">—</div>
                  </div>
                </div>
                {sbLoggedTotal && (
                  <p className="mt-3 text-xs text-emerald-700 font-medium">
                    Tuyệt! Bộ đề “{sbTestSet === '__custom__' ? sbCustomSet || 'Tự nhập' : sbTestSet}” ({sbLoggedTotal} câu) đã hiện lên lịch.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: ANALYZE ERROR SANDBOX */}
          {currentStep.id === 'step-analyze' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Bước 2: Tập phân tích 1 câu Listening Part 3 bị làm sai
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(
                      'Actually, her flight was delayed. Could we move our meeting to Friday instead?',
                      'en-US',
                      0.85
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#196eef]/30 bg-[#eef6ff] px-3 py-1.5 text-xs font-semibold text-[#1155c7] hover:bg-[#dbeafe]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Nghe thử câu audio (0.85x)</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-4 text-xs sm:text-sm space-y-1.5">
                <p className="font-semibold text-slate-900">
                  Câu hỏi: What does the woman suggest? <span className="text-slate-500 font-normal">(Chọn nhầm B → Đúng D: Reschedule the appointment)</span>
                </p>
                <p className="text-slate-600">
                  <strong className="text-[#1155c7]">Evidence:</strong> “Could we <u>move our meeting to Friday</u> instead?” → Paraphrase thành <em>reschedule</em>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">1. Chọn nguyên nhân lỗi</label>
                  <select
                    value={sbCause}
                    onChange={(e) => setSbCause(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#196eef] focus:outline-none"
                  >
                    <option value="Paraphrasing">Paraphrasing — Không nhận ra diễn đạt tương đương</option>
                    <option value="Distractor">Distractor — Bị đánh lừa bởi từ khóa giống audio</option>
                    <option value="Linking Sounds">Linking Sounds — Không nghe rõ nối âm</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">2. Ghi cách xử lý lần sau</label>
                  <input
                    type="text"
                    value={sbSolution}
                    onChange={(e) => setSbSolution(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#196eef] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSbAnalyzed(true);
                    markStepDone('step-analyze');
                  }}
                  className="rounded-xl bg-[#196eef] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  Lưu phân tích thử &amp; Lên lịch D1–D14
                </button>
                {sbAnalyzed && (
                  <>
                    <span className="text-xs font-medium text-emerald-700">
                      Đã xong! Hệ thống tự tạo lịch ôn D1–D3–D7–D14 cho câu này.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveStepIdx(2)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#e86007] hover:underline"
                    >
                      <span>Sang Bước 3</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: SAVE VOCAB SANDBOX */}
          {currentStep.id === 'step-vocab' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Bước 3: Đẩy từ khóa vừa gặp sang Kho từ vựng (tự nhập để nhớ sâu)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Từ mới rút ra từ câu sai trên: <strong className="text-[#1155c7]">postpone</strong> (v.) /poʊˈspoʊn/
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakEnglish('postpone', 'en-US', 0.92)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#196eef]/30 bg-[#eef6ff] px-3 py-1.5 text-xs font-semibold text-[#1155c7] hover:bg-[#dbeafe]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Nghe phát âm US</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nghĩa tiếng Việt</label>
                  <input
                    type="text"
                    value={sbVocabMeaning}
                    onChange={(e) => setSbVocabMeaning(e.target.value)}
                    placeholder="trì hoãn..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#196eef] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mẹo nhớ gốc từ (Mnemonic)</label>
                  <input
                    type="text"
                    value={sbVocabMnemonic}
                    onChange={(e) => setSbVocabMnemonic(e.target.value)}
                    placeholder="POST (sau) + PONE (đặt)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#196eef] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!sbVocabMeaning.trim()) return;
                    setSbVocabSaved(true);
                    markStepDone('step-vocab');
                  }}
                  className="rounded-xl bg-[#196eef] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  Lưu từ vào Flashcards mô phỏng
                </button>
                {sbVocabSaved && (
                  <>
                    <span className="text-xs font-medium text-emerald-700">
                      Đã lưu từ “postpone” — cùng lật thẻ ở Bước 4 nhé!
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveStepIdx(3)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#e86007] hover:underline"
                    >
                      <span>Sang Bước 4</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: FLASHCARD SANDBOX */}
          {currentStep.id === 'step-flashcard' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Bước 4: Tập lật thẻ Flashcards &amp; chấm mức độ nhớ
                </h3>
                <button
                  type="button"
                  onClick={() => setSbFlipped((f) => !f)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Lật thẻ</span>
                </button>
              </div>

              <div className="perspective-1200 max-w-md mx-auto">
                <div
                  onClick={() => setSbFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSbFlipped((f) => !f);
                    }
                  }}
                  className={`flashcard-inner preserve-3d relative w-full min-h-[190px] cursor-pointer select-none ${
                    sbFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  <div className="backface-hidden absolute inset-0 rounded-2xl border border-[#196eef]/25 bg-white p-6 flex flex-col items-center justify-center text-center shadow-xs">
                    <span className="text-[11px] font-medium text-slate-400">Bấm vào thẻ để xem nghĩa</span>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">postpone</div>
                    <div className="mt-1 text-xs text-[#196eef]">(v.) /poʊˈspoʊn/</div>
                  </div>
                  <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-2xl border border-[#ff7b1c]/35 bg-[#fffaf5] p-6 flex flex-col items-center justify-center text-center shadow-xs">
                    <div className="text-xl font-bold text-[#e86007]">{sbVocabMeaning || 'trì hoãn'}</div>
                    <div className="mt-1.5 text-xs text-slate-700">
                      Mẹo: {sbVocabMnemonic || 'POST (sau) + PONE (đặt)'}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-500">
                      Paraphrase: reschedule, put off, delay
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: '1 · Quên', next: 'nhắc lại ngay trong phiên' },
                  { label: '2 · Khó', next: 'hẹn ôn lại sau 1 ngày' },
                  { label: '3 · Nhớ tốt', next: 'hẹn ôn lại sau 1 ngày' },
                  { label: '4 · Rất dễ', next: 'hẹn ôn lại sau 4 ngày' },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    disabled={!sbFlipped}
                    onClick={() => {
                      setSbRatedLabel(btn.next);
                      markStepDone('step-flashcard');
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#196eef] hover:text-[#1155c7] disabled:opacity-45 transition-colors"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              {!sbFlipped && (
                <p className="text-center text-xs text-slate-500">Hãy bấm vào thẻ ở trên để lật mặt sau trước khi chấm nhé.</p>
              )}
              {sbRatedLabel && (
                <div className="text-center space-x-3">
                  <span className="text-xs font-medium text-emerald-700">
                    Chuẩn! Hệ thống đã tự động {sbRatedLabel}.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStepIdx(4)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#e86007] hover:underline"
                  >
                    <span>Sang Bước cuối</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: REVIEW TRACKER SANDBOX */}
          {currentStep.id === 'step-review' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Bước 5: Kiểm tra lại câu sai cũ &amp; đánh dấu R1 (Day 1)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Bấm ẩn/hiện đáp án để tự nhẩm lại, rồi bấm ô <strong>R1 (D1)</strong> để chốt Đúng (✓).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSbHideAnswer((h) => !h)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {sbHideAnswer ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{sbHideAnswer ? 'Hiện đáp án kiểm tra' : 'Ẩn đáp án'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-xs sm:text-sm">
                  <div className="font-semibold text-slate-900">
                    L-THỬ · Part 3 · “Could we move our meeting to Friday instead?”
                  </div>
                  <div className="text-xs text-slate-600">
                    Đáp án đúng:{' '}
                    {sbHideAnswer ? (
                      <span className="italic text-slate-400">(đang ẩn — thử tự nhớ lại nghĩa paraphrase!)</span>
                    ) : (
                      <strong className="text-emerald-700">D. Reschedule the appointment (move to Friday)</strong>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSbR1Passed(true);
                      markStepDone('step-review');
                    }}
                    className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      sbR1Passed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-[#ff7b1c] bg-[#fff5ed] text-[#e86007] hover:bg-[#ffe8d4]'
                    }`}
                  >
                    {sbR1Passed ? <Check className="h-3.5 w-3.5" /> : null}
                    <span>R1 (D1): {sbR1Passed ? 'Đúng ✓' : 'Bấm chốt ✓'}</span>
                  </button>
                  <span className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-400 inline-flex items-center">
                    R2 (D3)
                  </span>
                  <span className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-400 inline-flex items-center">
                    R3 (D7)
                  </span>
                  <span className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-400 inline-flex items-center">
                    R4 (D14)
                  </span>
                </div>
              </div>

              {sbR1Passed && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-emerald-800">
                      Hoàn tất thực hành 5 bước!
                    </p>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      Bạn đã sẵn sàng sử dụng sổ riêng của mình — mọi lỗi thật bạn ghi đều được tự lưu trên máy bạn.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard')}
                      className="rounded-xl bg-[#196eef] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1155c7] transition-colors"
                    >
                      Mở Tổng quan &amp; Practice Log
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('listening')}
                      className="rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#e86007] transition-colors"
                    >
                      Ghi lỗi đầu tiên
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 15-min Routine & 5 Golden Questions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-5 space-y-4">
          <div>
            <h2 className="font-borel text-xl text-slate-900">Lộ trình 15 phút mỗi ngày</h2>
            <p className="text-xs text-slate-500 mt-0.5">Nhẹ nhàng, đều đặn — hiệu quả gấp 3 lần học dồn</p>
          </div>
          <div className="divide-y divide-slate-200/70">
            {DAILY_ROUTINE.map((r) => (
              <div key={r.time} className="py-3.5 first:pt-0 last:pb-0">
                <div className="text-xs font-bold text-[#e86007]">{r.time}</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">{r.title}</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{r.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <h2 className="font-borel text-xl text-slate-900 mb-4">
            5 câu hỏi vàng Flow &amp; Grow Error Log giúp bạn trả lời
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIVE_QUESTIONS.map((item, i) => (
              <div key={item.q} className="space-y-1">
                <div className="text-xs font-bold text-[#196eef] tabular-nums">Câu hỏi 0{i + 1}</div>
                <p className="text-sm font-semibold text-slate-900 leading-snug">{item.q}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.where}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Module-by-module guide */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="font-borel text-xl text-slate-900 mb-4">Chi tiết từng mục chức năng</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-slate-200/70 md:divide-y-0">
          {MODULE_GUIDES.map((m) => (
            <div key={m.num} className="py-4 border-b border-slate-200/70 last:border-b-0 flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    <span className="text-[#196eef] tabular-nums mr-1.5">{m.num}.</span>
                    {m.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate(m.tab)}
                    className="text-xs font-semibold text-[#196eef] hover:underline whitespace-nowrap shrink-0"
                  >
                    Mở →
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 mt-1">{m.desc}</p>
              </div>
              <p className="text-xs text-[#b44500] font-medium">Mẹo: {m.tip}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Word-Root Mnemonic Guide */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="font-borel text-xl text-slate-900">
              Bí quyết ghi nhớ từ vựng bằng gốc từ (Mnemonic)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Tập trung bóc tách tiền tố, gốc từ và hậu tố giúp bạn nhớ lâu và đoán nghĩa cả họ từ trong đề TOEIC.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('vocab')}
            className="text-xs font-semibold text-[#196eef] hover:underline whitespace-nowrap shrink-0"
          >
            Mở Kho từ vựng →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <div className="text-xs font-bold text-[#196eef]">01. Tiền tố (Prefix)</div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Nhận biết tiền tố chỉ hướng hoặc thời gian: pre- (trước), post- (sau), re- (lại), dis- (lệch/không).
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#e86007]">
              reimburse = RE (lại) + BURSE (ví) → hoàn trả tiền.
            </p>
          </div>
          <div>
            <div className="text-xs font-bold text-[#196eef]">02. Gốc từ (Root)</div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Học 1 gốc từ Latin/Hy Lạp giúp suy ra nghĩa của nhiều từ công sở cùng gốc.
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#e86007]">
              expedite = EX (ra) + PED (bàn chân) → đẩy nhanh tiến độ.
            </p>
          </div>
          <div>
            <div className="text-xs font-bold text-[#196eef]">03. Hậu tố từ loại (Suffix)</div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Nhìn đuôi từ xác định ngay N / V / Adj / Adv để xử lý nhanh câu Word Form Part 5.
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#e86007]">
              renovate (v) → renovation (n) → renovated (adj).
            </p>
          </div>
          <div>
            <div className="text-xs font-bold text-[#196eef]">04. Ghép theo công thức</div>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Viết ngắn gọn 1 dòng: GỐC (nghĩa) + GỐC (nghĩa) → nghĩa chính tiếng Việt.
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#e86007]">
              POST (sau) + PONE (đặt) → đặt ra sau = trì hoãn.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
