import React, { useEffect, useMemo, useState } from 'react';
import {
  BookPlus,
  Check,
  Edit3,
  Headphones,
  RotateCcw,
  Shuffle,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { AnswerChoice, ListeningError, ReadingError, ReadingPart, ListeningPart } from '../types/toeic';
import { SEVERITY_META } from '../data/constants';
import { speakEnglish } from '../utils/speech';

interface ErrorRetestModalProps {
  listeningError?: ListeningError | null;
  readingError?: ReadingError | null;
  onClose: () => void;
  onEditListening?: (err: ListeningError) => void;
  onEditReading?: (err: ReadingError) => void;
  onDelete: (id: string) => void;
  onSendToVocab: (
    word: string,
    paraphrase: string,
    part: ListeningPart | ReadingPart,
    example: string
  ) => void;
  onSendToGrammar?: (grammarPoint: string, example: string, mistake: string) => void;
}

export const ErrorRetestModal: React.FC<ErrorRetestModalProps> = ({
  listeningError,
  readingError,
  onClose,
  onEditListening,
  onEditReading,
  onDelete,
  onSendToVocab,
  onSendToGrammar,
}) => {
  const isListening = Boolean(listeningError);
  const errorId = listeningError?.id || readingError?.id || '';

  const [picked, setPicked] = useState<AnswerChoice | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [attemptSeed, setAttemptSeed] = useState(0);

  // Reset attempt state whenever a different error is opened
  useEffect(() => {
    setPicked(null);
    setRevealed(false);
    setAttemptSeed((s) => s + 1);
  }, [errorId]);

  const displayedChoices = useMemo(() => {
    const baseLetters: AnswerChoice[] =
      listeningError && listeningError.part === 'Part 2' ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

    const options = readingError?.options;
    const hasAllTexts = Boolean(
      readingError && options && baseLetters.every((l) => Boolean(options[l]?.trim()))
    );

    const order: AnswerChoice[] = [...baseLetters];
    if (hasAllTexts && shuffleOptions) {
      let seed = 0;
      const key = `${errorId}-${attemptSeed}`;
      for (let i = 0; i < key.length; i++) {
        seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
      }
      for (let i = order.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
    }

    return baseLetters.map((displayLetter, idx) => {
      const origLetter = order[idx];
      return {
        displayLetter,
        origLetter,
        text: options?.[origLetter]?.trim() || '',
      };
    });
  }, [listeningError, readingError, shuffleOptions, errorId, attemptSeed]);

  const correctAnswer = listeningError?.correctAnswer || readingError?.correctAnswer || 'A';
  const myAnswer = listeningError?.myAnswer || readingError?.myAnswer || 'A';

  const selectedOrigLetter: AnswerChoice | null = useMemo(() => {
    if (!picked) return null;
    const found = displayedChoices.find((c) => c.displayLetter === picked);
    return found ? found.origLetter : picked;
  }, [displayedChoices, picked]);

  const correctDisplayLetter: AnswerChoice = useMemo(() => {
    const found = displayedChoices.find((c) => c.origLetter === correctAnswer);
    return found ? found.displayLetter : correctAnswer;
  }, [displayedChoices, correctAnswer]);

  const isPickCorrect = revealed && selectedOrigLetter === correctAnswer;

  useEffect(() => {
    if (!errorId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (revealed) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const key = e.key.toUpperCase();
      const map: Record<string, AnswerChoice> = {
        A: 'A',
        B: 'B',
        C: 'C',
        D: 'D',
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
      };
      if (map[key] && displayedChoices.some((c) => c.displayLetter === map[key])) {
        setPicked(map[key]);
      } else if (e.key === 'Enter' && picked) {
        setRevealed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [errorId, revealed, picked, displayedChoices, onClose]);

  if (!listeningError && !readingError) return null;

  const part = listeningError?.part || readingError!.part;
  const source = listeningError?.source || readingError!.source;
  const questionNo = listeningError?.questionNo || readingError!.questionNo;
  const date = listeningError?.date || readingError!.date;
  const questionType = listeningError?.questionType || readingError!.questionType;
  const errorCategory = listeningError?.errorCategory || readingError!.errorCategory;
  const severity = listeningError?.severity || readingError!.severity;
  const prompt = listeningError
    ? listeningError.questionPrompt || listeningError.questionType
    : readingError!.question;
  const analysis = listeningError ? listeningError.errorAnalysis : readingError!.explanation;
  const evidence = listeningError?.evidence || readingError?.evidence || '';
  const vocabulary = listeningError?.vocabulary || readingError?.vocabulary || '';
  const solution = listeningError?.solution || readingError?.solution || '';
  const canShuffle = Boolean(
    readingError?.options &&
      (['A', 'B', 'C', 'D'] as const).every((l) => Boolean(readingError.options?.[l]?.trim()))
  );

  const handleRetry = () => {
    setPicked(null);
    setRevealed(false);
    setAttemptSeed((s) => s + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel-strong animate-pop-in w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-7 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold">
              <span className="text-[#196eef]">{errorId}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-700">{part}</span>
              {questionNo && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-700">Câu {questionNo}</span>
                </>
              )}
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{source}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{date}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {revealed
                ? `${questionType} · ${errorCategory}`
                : 'Chọn đáp án và bấm kiểm tra — làm xong mới mở khóa đáp án & giải thích.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canShuffle && (
              <button
                type="button"
                disabled={revealed}
                onClick={() => {
                  setShuffleOptions((v) => !v);
                  setPicked(null);
                }}
                title="Xáo trộn thứ tự đáp án A/B/C/D để tránh nhớ vị trí"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  shuffleOptions
                    ? 'border-[#BCA4FF] bg-[#f1ecff] text-[#4c1d95]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{shuffleOptions ? 'Đã xáo' : 'Thứ tự gốc'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* LISTENING: Audio first, transcript strictly hidden until answered */}
        {isListening && listeningError && (
          <div className="space-y-3">
            {!revealed && (
              <div className="rounded-xl border border-[#196eef]/25 bg-[#eef6ff] p-4 flex items-start gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#196eef] text-white shrink-0 mt-0.5">
                  <Headphones className="h-4 w-4" />
                </span>
                <div className="min-w-0 text-sm flex-1">
                  <p className="font-bold text-[#1155c7]">
                    Nghe lại câu này rồi chọn đáp án
                  </p>
                  <p className="mt-0.5 text-xs text-slate-700 leading-relaxed">
                    Mở lại file nghe gốc{' '}
                    <strong className="font-semibold text-slate-900">
                      {source}
                      {questionNo ? ` · Câu ${questionNo}` : ''}
                    </strong>{' '}
                    hoặc bấm đọc thử bên dưới. Bản chép lời sẽ mở sau khi bạn nộp bài.
                  </p>
                  {listeningError.transcript && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakEnglish(listeningError.transcript, 'en-US', 0.8)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Đọc chậm 0.8x</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(listeningError.transcript, 'en-US', 1.0)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Đọc 1x</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
              {questionNo ? `${questionNo}. ` : ''}
              {prompt}
            </h2>
          </div>
        )}

        {/* READING: Passage + Question */}
        {!isListening && readingError && (
          <div className="space-y-4">
            {readingError.context && readingError.context !== readingError.question && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                {readingError.context}
              </div>
            )}
            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
              {questionNo ? `${questionNo}. ` : ''}
              {prompt}
            </h2>
          </div>
        )}

        {/* Answer Choices */}
        <div className="space-y-2">
          {displayedChoices.map(({ displayLetter, origLetter, text }) => {
            const isSelected = picked === displayLetter;
            const isCorrect = correctAnswer === origLetter;
            let rowCls =
              'border-slate-200 bg-white text-slate-800 hover:border-[#196eef] hover:bg-[#f5f9ff]';
            let circleCls = 'border-slate-300 bg-white text-slate-700';

            if (revealed) {
              if (isCorrect) {
                rowCls = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                circleCls = 'border-emerald-600 bg-emerald-600 text-white';
              } else if (isSelected) {
                rowCls = 'border-rose-400 bg-rose-50 text-rose-900';
                circleCls = 'border-rose-500 bg-rose-500 text-white';
              } else {
                rowCls = 'border-slate-200 bg-white text-slate-400';
                circleCls = 'border-slate-200 bg-slate-50 text-slate-400';
              }
            } else if (isSelected) {
              rowCls = 'border-[#196eef] bg-[#eef6ff] text-[#1155c7] font-semibold';
              circleCls = 'border-[#196eef] bg-[#196eef] text-white';
            }

            return (
              <button
                key={displayLetter}
                type="button"
                disabled={revealed}
                onClick={() => setPicked(displayLetter)}
                className={`w-full flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${rowCls}`}
              >
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${circleCls}`}
                >
                  {displayLetter}
                </span>
                <span className="flex-1 leading-snug">{text || `Đáp án ${displayLetter}`}</span>
                {revealed && isCorrect && <Check className="h-4 w-4 text-emerald-600 shrink-0" />}
                {revealed && isSelected && !isCorrect && (
                  <X className="h-4 w-4 text-rose-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Submit gate — strictly requires picking an answer before revealing */}
        {!revealed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-400">
              {picked
                ? 'Bấm Enter hoặc nút bên cạnh để xem đáp án.'
                : 'Chọn 1 đáp án trước (phím A–D hoặc 1–4).'}
            </span>
            <button
              type="button"
              disabled={!picked}
              onClick={() => setRevealed(true)}
              className="rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7] disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
            >
              Kiểm tra đáp án
            </button>
          </div>
        ) : (
          <div className="space-y-4 pt-4 border-t border-slate-200/80 animate-pop-in">
            <div
              className={`rounded-xl border p-4 text-sm space-y-2 ${
                isPickCorrect
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-rose-300 bg-rose-50/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">
                  {isPickCorrect
                    ? `Chính xác! Đáp án đúng là ${correctDisplayLetter}`
                    : `Chưa đúng — bạn chọn ${picked}, đáp án đúng là ${correctDisplayLetter}`}
                  {shuffleOptions && readingError && correctDisplayLetter !== correctAnswer && (
                    <span className="ml-2 text-xs font-medium text-[#4c1d95]">
                      (gốc: {correctAnswer})
                    </span>
                  )}
                </p>
                <span className={`text-xs font-semibold ${SEVERITY_META[severity].textClass}`}>
                  {SEVERITY_META[severity].symbol} {SEVERITY_META[severity].label}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Lần trước bạn chọn:{' '}
                <strong className="font-semibold text-rose-700">{myAnswer}</strong> → Đáp án đúng:{' '}
                <strong className="font-semibold text-emerald-700">{correctAnswer}</strong>
              </p>
            </div>

            {isListening && listeningError?.transcript && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="text-xs font-semibold text-slate-500">Transcript</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakEnglish(listeningError.transcript, 'en-US', 0.95)}
                      className="text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Nghe US
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(listeningError.transcript, 'en-GB', 0.92)}
                      className="text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Nghe UK
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(listeningError.transcript, 'en-US', 0.72)}
                      className="text-xs font-medium text-[#e86007] hover:underline"
                    >
                      Chậm 0.7x
                    </button>
                  </div>
                </div>
                <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                  {listeningError.transcript}
                </p>
              </div>
            )}

            <div className="space-y-3 text-sm">
              {analysis && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">
                    {isListening ? 'Phân tích tại sao sai' : 'Giải thích chi tiết'}
                  </h3>
                  <p className="leading-relaxed text-slate-800">{analysis}</p>
                </div>
              )}
              {evidence && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">Bằng chứng trong bài</h3>
                  <p className="italic text-[#1155c7]">{evidence}</p>
                </div>
              )}
              {listeningError?.paraphrase && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">Paraphrase</h3>
                  <p className="text-slate-800 font-medium">{listeningError.paraphrase}</p>
                </div>
              )}
              {readingError?.grammarPoint && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">Điểm ngữ pháp</h3>
                  <p className="text-slate-900 font-medium">{readingError.grammarPoint}</p>
                </div>
              )}
              {vocabulary && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">Từ vựng cần học</h3>
                  <p className="text-slate-800">{vocabulary}</p>
                </div>
              )}
              {solution && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-0.5">Chiến lược xử lý lần sau</h3>
                  <p className="leading-relaxed text-emerald-800 font-medium">{solution}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#196eef]/30 bg-[#eef6ff] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1155c7] hover:bg-[#dbeafe] transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Làm lại</span>
              </button>
              {vocabulary && (
                <button
                  type="button"
                  onClick={() => {
                    const firstWord = vocabulary.split(',')[0].trim();
                    onSendToVocab(
                      firstWord,
                      listeningError?.paraphrase || '',
                      part,
                      listeningError ? evidence || listeningError.transcript : readingError!.context || readingError!.question
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#e86007] transition-colors"
                >
                  <BookPlus className="h-4 w-4" />
                  <span>Đẩy từ vựng</span>
                </button>
              )}
              {readingError?.grammarPoint && onSendToGrammar && (
                <button
                  type="button"
                  onClick={() =>
                    onSendToGrammar(
                      readingError.grammarPoint,
                      evidence || readingError.question,
                      readingError.explanation
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  <BookPlus className="h-4 w-4" />
                  <span>Lưu ngữ pháp</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (listeningError && onEditListening) onEditListening(listeningError);
                  if (readingError && onEditReading) onEditReading(readingError);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Edit3 className="h-4 w-4" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(errorId);
                  onClose();
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Xóa</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
