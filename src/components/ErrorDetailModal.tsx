import React, { useEffect } from 'react';
import {
  BookPlus,
  Check,
  Edit3,
  Headphones,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AnswerChoice,
  ListeningError,
  ListeningPart,
  ReadingError,
  ReadingPart,
} from '../types/toeic';
import { SEVERITY_META, STATUS_META } from '../data/constants';
import { speakEnglish } from '../utils/speech';

interface ErrorDetailModalProps {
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

export const ErrorDetailModal: React.FC<ErrorDetailModalProps> = ({
  listeningError,
  readingError,
  onClose,
  onEditListening,
  onEditReading,
  onDelete,
  onSendToVocab,
  onSendToGrammar,
}) => {
  const errorId = listeningError?.id || readingError?.id || '';

  useEffect(() => {
    if (!errorId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [errorId, onClose]);

  if (!listeningError && !readingError) return null;

  const isListening = Boolean(listeningError);
  const part = listeningError?.part || readingError!.part;
  const source = listeningError?.source || readingError!.source;
  const questionNo = listeningError?.questionNo || readingError!.questionNo;
  const date = listeningError?.date || readingError!.date;
  const questionType = listeningError?.questionType || readingError!.questionType;
  const errorGroup = readingError?.errorGroup || '';
  const errorCategory = listeningError?.errorCategory || readingError!.errorCategory;
  const severity = listeningError?.severity || readingError!.severity;
  const status = listeningError?.reviewStatus || readingError!.reviewStatus;
  const myAnswer = listeningError?.myAnswer || readingError!.myAnswer;
  const correctAnswer = listeningError?.correctAnswer || readingError!.correctAnswer;
  const prompt = listeningError
    ? listeningError.questionPrompt || listeningError.questionType
    : readingError!.question;
  const analysis = listeningError ? listeningError.errorAnalysis : readingError!.explanation;
  const evidence = listeningError?.evidence || readingError?.evidence || '';
  const vocabulary = listeningError?.vocabulary || readingError?.vocabulary || '';
  const solution = listeningError?.solution || readingError?.solution || '';

  const sev = SEVERITY_META[severity];
  const st = STATUS_META[status];

  const hasOptions = Boolean(
    readingError?.options &&
      (['A', 'B', 'C', 'D'] as AnswerChoice[]).some((k) => Boolean(readingError.options?.[k]?.trim()))
  );

  const hasLeftExtra = Boolean(
    (isListening && listeningError?.transcript) ||
      (!isListening && readingError?.context && readingError.context !== readingError.question) ||
      hasOptions
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel-strong animate-pop-in w-full max-w-5xl xl:max-w-6xl max-h-[94vh] overflow-y-auto rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5"
      >
        {/* Compact Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#eef6ff] px-2 py-0.5 text-[#196eef]">
                {isListening && <Headphones className="h-3 w-3" />}
                {errorId}
              </span>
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
              <span className="text-slate-300">·</span>
              <span className={sev.textClass}>
                {sev.symbol} {sev.label}
              </span>
              <span className="text-slate-300">·</span>
              <span className={st.textClass}>
                {st.symbol} {st.label}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 className="text-base sm:text-[17px] font-bold text-slate-900 leading-snug">
                {questionNo ? `${questionNo}. ` : ''}
                {prompt}
              </h2>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
              <span>
                Dạng câu hỏi: <strong className="font-semibold text-slate-800">{questionType}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                {errorGroup ? `${errorGroup} / ` : ''}
                <strong className="font-semibold text-slate-800">{errorCategory}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Bạn chọn <strong className="font-bold text-rose-600">{myAnswer}</strong>
                {' → '}
                Đáp án đúng <strong className="font-bold text-emerald-700">{correctAnswer}</strong>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Wide 2-Column Body (optimized to show all content without scrolling on desktop) */}
        <div
          className={`grid grid-cols-1 gap-3.5 ${
            hasLeftExtra ? 'lg:grid-cols-12' : 'lg:grid-cols-1'
          }`}
        >
          {/* Left Column: Passage / Transcript / Answer Choices */}
          {hasLeftExtra && (
            <div className="lg:col-span-6 space-y-3 min-w-0">
              {/* Reading passage / context */}
              {!isListening && readingError?.context && readingError.context !== readingError.question && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                    Ngữ cảnh / Đoạn văn
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">
                    {readingError.context}
                  </p>
                </div>
              )}

              {/* Listening transcript with TTS */}
              {isListening && listeningError?.transcript && (
                <div className="rounded-xl border border-[#196eef]/20 bg-[#f4f9ff] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#1155c7]">
                      Transcript
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakEnglish(listeningError.transcript, 'en-US', 0.95)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#196eef]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>US</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(listeningError.transcript, 'en-GB', 0.92)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#196eef]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>UK</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(listeningError.transcript, 'en-US', 0.72)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#ff7b1c]/30 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#e86007] hover:bg-[#fff3e8]"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>0.7x</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">
                    {listeningError.transcript}
                  </p>
                </div>
              )}

              {/* Answer options for Reading */}
              {hasOptions && readingError?.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['A', 'B', 'C', 'D'] as AnswerChoice[]).map((letter) => {
                    const txt = readingError.options?.[letter]?.trim();
                    if (!txt) return null;
                    const isCorrect = correctAnswer === letter;
                    const isMine = myAnswer === letter && myAnswer !== correctAnswer;
                    return (
                      <div
                        key={letter}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[13px] leading-snug ${
                          isCorrect
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold'
                            : isMine
                            ? 'border-rose-300 bg-rose-50 text-rose-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold mt-0.5 ${
                            isCorrect
                              ? 'bg-emerald-600 text-white'
                              : isMine
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="flex-1 min-w-0 break-words">{txt}</span>
                        {isCorrect && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                        {isMine && <X className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Right Column: Analysis, Evidence, Paraphrase / Grammar, Vocab, Solution */}
          <div className={`${hasLeftExtra ? 'lg:col-span-6' : ''} grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start min-w-0`}>
            {analysis && (
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                  {isListening ? 'Phân tích tại sao sai' : 'Giải thích chi tiết'}
                </h3>
                <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">{analysis}</p>
              </div>
            )}

            {evidence && (
              <div className="rounded-xl border border-[#196eef]/20 bg-[#eef6ff]/60 p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#1155c7] mb-1">
                  Bằng chứng trong bài
                </h3>
                <p className="text-[13px] italic leading-snug text-[#1155c7]">{evidence}</p>
              </div>
            )}

            {listeningError?.paraphrase && (
              <div className="rounded-xl border border-[#BCA4FF]/50 bg-[#f6f3ff] p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#4c1d95] mb-1">
                  Paraphrase
                </h3>
                <p className="text-[13px] font-medium leading-snug text-slate-800">{listeningError.paraphrase}</p>
              </div>
            )}

            {readingError?.grammarPoint && (
              <div className="rounded-xl border border-[#fde68a] bg-[#fefce8] p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#854d0e] mb-1">
                  Điểm ngữ pháp
                </h3>
                <p className="text-[13px] font-semibold leading-snug text-slate-900">{readingError.grammarPoint}</p>
              </div>
            )}

            {vocabulary && (
              <div className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#c2410c] mb-1">
                  Từ vựng cần học
                </h3>
                <p className="text-[13px] leading-snug text-slate-800">{vocabulary}</p>
              </div>
            )}

            {solution && (
              <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 mb-1">
                  Chiến lược xử lý lần sau
                </h3>
                <p className="text-[13px] font-medium leading-snug text-emerald-900">{solution}</p>
              </div>
            )}
          </div>
        </div>

        {/* Compact Action Footer */}
        <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            <span>Xóa</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
