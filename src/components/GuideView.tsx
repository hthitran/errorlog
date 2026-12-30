import React from 'react';
import { ArrowRight, CheckSquare, Square } from 'lucide-react';
import type { NavTab } from '../types/toeic';
import { PixelFishMascot } from './PixelFishMascot';

interface GuideViewProps {
  completedSteps: string[];
  onToggleStep: (stepId: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const FIVE_QUESTIONS = [
  { q: 'Mình thường sai ở dạng câu hỏi nào?', where: 'Xem biểu đồ Accuracy theo Part & bảng Pivot ở Tổng quan.' },
  { q: 'Mình sai vì thiếu kiến thức hay kỹ năng làm bài?', where: 'Xem thanh Bản chất lỗi sai (Kiến thức vs Kỹ năng) ở Tổng quan.' },
  { q: 'Mình đã hiểu bản chất lỗi sai chưa?', where: 'Điền cột Phân tích & Bằng chứng (Evidence) trong Sổ lỗi Listening/Reading.' },
  { q: 'Lỗi nào đang lặp lại nhiều lần?', where: 'Xem Top 5 lỗi thường gặp & bộ lọc “Lặp lại (Recurring)” ở Review Tracker.' },
  { q: 'Mình cần làm gì để không mắc lại lỗi đó?', where: 'Theo sát mục Chiến lược xử lý & Kế hoạch hành động cá nhân mỗi ngày.' },
];

const DAILY_ROUTINE = [
  { time: 'Sáng · 5 phút', title: 'Ôn Flashcard SM-2 đến hạn', desc: 'Lật thẻ, nghe phát âm US/UK và chấm 1–4. Hệ thống sẽ chỉ hiện lại từ bạn sắp quên.' },
  { time: 'Chiều · 5 phút', title: 'Ghi nhanh 3–5 câu sai vừa làm đề', desc: 'Bấm “+ Ghi lỗi mới”, chọn đúng nhóm nguyên nhân và bấm 1 nút đẩy từ mới sang Kho từ vựng.' },
  { time: 'Tối · 5 phút', title: 'Chốt Review Tracker (D1–D3–D7–D14)', desc: 'Dùng chế độ “Kiểm tra ẩn đáp án” cho câu đến hạn để đảm bảo không còn mắc bẫy cũ.' },
];

const QUICK_START_STEPS: { id: string; title: string; desc: string; tab: NavTab }[] = [
  { id: 'explore-dashboard', title: 'Xem bức tranh tổng quan & Top 5 lỗi', desc: 'Mở tab 00. Tổng quan để biết Part nào đang yếu nhất.', tab: 'dashboard' },
  { id: 'open-listening', title: 'Nghe lại transcript câu sai Listening', desc: 'Vào 01. Lỗi Listening, bấm vào một dòng bất kỳ và thử nút nghe US/UK/0.7x.', tab: 'listening' },
  { id: 'extract-vocab', title: 'Thử đẩy 1 từ từ câu sai sang Kho từ vựng', desc: 'Mở chi tiết 1 câu Listening/Reading và bấm “Đẩy từ vào Kho từ vựng”.', tab: 'reading' },
  { id: 'try-flashcard', title: 'Ôn 3 thẻ Flashcard bằng phím tắt', desc: 'Vào 06. Flashcards, bấm Space để lật và phím 1–4 để đánh giá.', tab: 'flashcards' },
  { id: 'try-retest', title: 'Làm thử 1 câu Review Tracker ẩn đáp án', desc: 'Vào 05. Theo dõi ôn tập và bấm “Kiểm tra câu đến hạn”.', tab: 'review' },
  { id: 'try-paraphrase', title: 'Chơi 1 ván Ghép đôi Paraphrase', desc: 'Chuyển sang tab “Ghép Paraphrase” trong mục 06 để luyện phản xạ đồng nghĩa.', tab: 'flashcards' },
];

const MODULE_GUIDES: { num: string; title: string; desc: string; tip: string; tab: NavTab }[] = [
  {
    num: '00',
    title: 'Tổng quan (Dashboard)',
    desc: 'Tự động tính tỷ lệ chính xác từng Part, phân tách lỗi kiến thức và kỹ năng, vẽ biểu đồ tuần và gợi ý Kế hoạch hành động cá nhân.',
    tip: 'Bấm “Cập nhật số câu đã luyện” sau mỗi lần làm full test hoặc mini test để % chính xác luôn sát thực tế.',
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
    desc: 'Không chỉ lưu nghĩa rời rạc mà gồm IPA, Collocation, Synonym, Word Family, ví dụ và Mẹo nhớ (Mnemonic). Có riêng bảng TOEIC Paraphrase.',
    tip: 'Bật nút “Ẩn nghĩa để tự nhớ” để biến bảng từ vựng thành bài kiểm tra active recall siêu nhanh.',
    tab: 'vocab',
  },
  {
    num: '04',
    title: 'Kho ngữ pháp (12 nhóm)',
    desc: 'Tổng hợp 12 chuyên đề ngữ pháp cốt lõi TOEIC kèm lỗi hay nhầm, thanh tiến độ luyện tập và câu hỏi mini-quiz Part 5.',
    tip: 'Trả lời đúng mini-quiz sẽ tự động cộng +1 vào tiến độ luyện tập của chủ điểm đó.',
    tab: 'grammar',
  },
  {
    num: '05',
    title: 'Theo dõi ôn tập (Review Tracker)',
    desc: 'Mỗi lỗi mới bạn ghi sẽ tự động lên lịch ôn 4 mốc: Day 1 (làm lại), Day 3 (câu tương tự), Day 7 (ngữ cảnh khác), Day 14 (chốt).',
    tip: 'Qua đủ 4 mốc Đúng (✓) lỗi tự chuyển “Đã khắc phục” kèm pháo hoa pixel. Nếu sai lại sẽ tự gắn nhãn “Lặp lại”.',
    tab: 'review',
  },
  {
    num: '06',
    title: 'Flashcard SM-2 & Luyện nhớ',
    desc: 'Gồm 4 chế độ: Lật thẻ SM-2, Điền từ ngữ cảnh, Ghép đôi Paraphrase và Nghe chọn nghĩa. Thuật toán SM-2 tự giãn ngày ôn theo trí nhớ của bạn.',
    tip: '1 = Quên (nhắc lại ngay trong phiên), 2 = Khó, 3 = Nhớ tốt, 4 = Rất dễ (giãn ngày dài hơn).',
    tab: 'flashcards',
  },
];

export const GuideView: React.FC<GuideViewProps> = ({
  completedSteps,
  onToggleStep,
  onNavigate,
}) => {
  const doneCount = completedSteps.length;
  const pct = Math.round((doneCount / QUICK_START_STEPS.length) * 100);

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Friendly Hero */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
        <PixelFishMascot size={74} mood={doneCount === QUICK_START_STEPS.length ? 'cheer' : 'idle'} />
        <div>
          <h1 className="font-borel text-2xl sm:text-3xl text-[#1155c7] pt-1">
            Hướng dẫn sử dụng Flow &amp; Grow Error Log trong 2 phút
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 mt-1 max-w-2xl">
            Flow &amp; Grow Error Log không chỉ là bảng chép lại câu sai — đây là hệ thống biến mọi lỗi sai thành điểm số vững chắc theo chu trình:{' '}
            <strong className="text-slate-900">Identify → Analyze → Categorize → Review → Improve</strong>.
            Mọi dữ liệu của bạn được tự động lưu an toàn trên trình duyệt (và có thể xuất file CSV/JSON bất cứ lúc nào ở thanh bên trái).
          </p>
        </div>
      </section>

      {/* Quick Start Checklist + 15-min Routine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-lg font-bold text-slate-900">Checklist làm quen (6 bước)</h2>
            <span className="text-xs font-semibold text-[#196eef] tabular-nums">
              {doneCount}/{QUICK_START_STEPS.length} ({pct}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden mb-4">
            <div className="h-full rounded-full bg-[#196eef] transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <div className="divide-y divide-slate-200/70">
            {QUICK_START_STEPS.map((step) => {
              const done = completedSteps.includes(step.id);
              return (
                <div key={step.id} className="py-3 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleStep(step.id)}
                    aria-label={done ? 'Bỏ đánh dấu' : 'Đánh dấu đã thử'}
                    className="mt-0.5 text-[#196eef] shrink-0"
                  >
                    {done ? <CheckSquare className="h-4.5 w-4.5" /> : <Square className="h-4.5 w-4.5 text-slate-400" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold ${done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{step.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(step.tab)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#196eef] hover:underline whitespace-nowrap shrink-0 mt-0.5"
                  >
                    <span>Thử ngay</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Lộ trình 15 phút mỗi ngày</h2>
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
      </div>

      {/* 5 Golden Questions */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">5 câu hỏi vàng Flow &amp; Grow Error Log giúp bạn trả lời</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {FIVE_QUESTIONS.map((item, i) => (
            <div key={item.q} className="space-y-1.5">
              <div className="text-xs font-bold text-[#196eef] tabular-nums">Câu hỏi 0{i + 1}</div>
              <p className="text-sm font-semibold text-slate-900 leading-snug">{item.q}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{item.where}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Module-by-module guide */}
      <section className="glass-panel rounded-2xl p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Chi tiết từng sheet chức năng</h2>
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
            <h2 className="text-lg font-bold text-slate-900">Bí quyết ghi nhớ từ vựng bằng gốc từ (Mnemonic)</h2>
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
