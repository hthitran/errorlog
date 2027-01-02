import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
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
import { speakEnglish, speakListeningTranscript } from '../utils/speech';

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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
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
  const paraphrase = listeningError?.paraphrase || '';
  const grammarPoint = readingError?.grammarPoint || '';
  const vocabulary = listeningError?.vocabulary || readingError?.vocabulary || '';
  const solution = listeningError?.solution || readingError?.solution || '';

  const sev = SEVERITY_META[severity];
  const st = STATUS_META[status];

  const activeOptions = listeningError?.options || readingError?.options;
  const optionLetters: AnswerChoice[] =
    listeningError?.part === 'Part 2' ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
  const hasOptions = Boolean(
    activeOptions && optionLetters.some((k) => Boolean(activeOptions[k]?.trim()))
  );

  const hasLeftExtra = Boolean(
    (isListening && listeningError?.transcript) ||
      (!isListening && readingError?.context && readingError.context !== readingError.question) ||
      hasOptions
  );

  const metaCards = [
    evidence
      ? {
          key: 'evidence',
          title: 'Bằng chứng trong bài',
          body: evidence,
          wrapCls: 'border-[#196eef]/20 bg-[#eef6ff]/65',
          titleCls: 'text-[#1155c7]',
          bodyCls: 'italic text-[#1155c7]',
        }
      : null,
    paraphrase
      ? {
          key: 'paraphrase',
          title: 'Paraphrase',
          body: paraphrase,
          wrapCls: 'border-[#BCA4FF]/50 bg-[#f6f3ff]',
          titleCls: 'text-[#4c1d95]',
          bodyCls: 'font-medium text-slate-800',
        }
      : null,
    grammarPoint
      ? {
          key: 'grammar',
          title: 'Điểm ngữ pháp',
          body: grammarPoint,
          wrapCls: 'border-[#fde68a] bg-[#fefce8]',
          titleCls: 'text-[#854d0e]',
          bodyCls: 'font-semibold text-slate-900',
        }
      : null,
    vocabulary
      ? {
          key: 'vocab',
          title: 'Từ vựng cần học',
          body: vocabulary,
          wrapCls: 'border-[#fed7aa] bg-[#fff7ed]',
          titleCls: 'text-[#c2410c]',
          bodyCls: 'text-slate-800',
        }
      : null,
  ].filter(Boolean) as {
    key: string;
    title: string;
    body: string;
    wrapCls: string;
    titleCls: string;
    bodyCls: string;
  }[];

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel-strong animate-pop-in w-full max-w-4xl max-h-[88vh] rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Fixed Compact Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4 bg-white/80">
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

            <h2 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 leading-snug">
              {questionNo ? `${questionNo}. ` : ''}
              {prompt}
            </h2>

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

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <div
            className={`grid grid-cols-1 gap-4 ${
              hasLeftExtra ? 'lg:grid-cols-12' : 'lg:grid-cols-1'
            }`}
          >
            {/* Left Column: Passage / Transcript / Answer Choices */}
            {hasLeftExtra && (
              <div className="lg:col-span-5 space-y-3 min-w-0">
                {!isListening && readingError?.context && readingError.context !== readingError.question && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Ngữ cảnh / Đoạn văn
                    </h3>
                    <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">
                      {readingError.context}
                    </p>
                  </div>
                )}

                {isListening && listeningError?.transcript && (
                  <div className="rounded-xl border border-[#196eef]/20 bg-[#f4f9ff] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#1155c7]">
                        Transcript
                      </h3>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakListeningTranscript(listeningError.transcript, listeningError.part, 'en-US', 0.95)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#196eef]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>US</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakListeningTranscript(listeningError.transcript, listeningError.part, 'en-GB', 0.92)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#196eef]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#196eef] hover:bg-[#dbeafe]"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>UK</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakListeningTranscript(listeningError.transcript, listeningError.part, 'en-US', 0.72)}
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

                {hasOptions && activeOptions && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Các đáp án
                    </h3>
                    {optionLetters.map((letter) => {
                      const txt = activeOptions[letter]?.trim();
                      if (!txt) return null;
                      const isCorrect = correctAnswer === letter;
                      const isMine = myAnswer === letter && myAnswer !== correctAnswer;
                      return (
                        <div
                          key={letter}
                          className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-[13px] leading-snug ${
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
                          {isListening && (
                            <button
                              type="button"
                              onClick={() => speakEnglish(txt, 'en-US', 0.95)}
                              aria-label={`Nghe đáp án ${letter}`}
                              title={`Nghe đáp án ${letter}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-[#196eef] shrink-0"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {isCorrect && <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />}
                          {isMine && <X className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Right Column: Analysis, Meta cards (no orphan gaps), Strategy */}
            <div className={`${hasLeftExtra ? 'lg:col-span-7' : ''} space-y-3 min-w-0`}>
              {analysis && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                    {isListening ? 'Phân tích tại sao sai' : 'Giải thích chi tiết'}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line">{analysis}</p>
                </div>
              )}

              {metaCards.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {metaCards.map((card, idx) => {
                    const isLoneLast = metaCards.length % 2 === 1 && idx === metaCards.length - 1;
                    return (
                      <div
                        key={card.key}
                        className={`rounded-xl border p-3.5 ${card.wrapCls} ${
                          isLoneLast ? 'sm:col-span-2' : ''
                        }`}
                      >
                        <h3 className={`text-[11px] font-semibold uppercase tracking-wide mb-1 ${card.titleCls}`}>
                          {card.title}
                        </h3>
                        <p className={`text-[13px] leading-snug break-words ${card.bodyCls}`}>{card.body}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {solution && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 p-3.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 mb-1">
                    Chiến lược xử lý lần sau
                  </h3>
                  <p className="text-[13px] font-medium leading-snug text-emerald-900">{solution}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Fixed Compact Action Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-200/80 bg-white/80 flex flex-wrap items-center gap-2">
          {vocabulary && (
            <button
              type="button"
              onClick={() => {
                const firstWord = vocabulary.split(',')[0].trim();
                onSendToVocab(
                  firstWord,
                  paraphrase,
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
          {grammarPoint && onSendToGrammar && readingError && (
            <button
              type="button"
              onClick={() =>
                onSendToGrammar(
                  grammarPoint,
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

  return createPortal(modal, document.body);
};
