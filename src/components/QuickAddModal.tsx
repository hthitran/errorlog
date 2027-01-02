import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Check, ExternalLink, HelpCircle, Loader2, RefreshCw, Sparkles, Volume2, X } from 'lucide-react';
import type {
  AnswerChoice,
  ErrorSeverity,
  FullTestScoreEntry,
  GrammarItem,
  ListeningError,
  ListeningPart,
  PartPracticeStats,
  PracticeLogEntry,
  PracticeScope,
  ReadingError,
  ReadingErrorGroup,
  ReadingPart,
  ReviewStatus,
  ToeicPart,
  VocabItem,
} from '../types/toeic';
import {
  ALL_PARTS,
  GRAMMAR_TOPICS,
  LISTENING_CATEGORIES,
  LISTENING_PART_QUESTION_TYPES,
  LISTENING_PARTS,
  READING_CATEGORIES_BY_GROUP,
  READING_ERROR_GROUPS,
  READING_PART_QUESTION_TYPES,
  READING_PARTS,
  TOEIC_PART_QUESTION_RANGES,
  TOEIC_PART_WEIGHTS,
  TOEIC_TEST_SETS,
  VOCAB_POS_OPTIONS,
  formatPosList,
  parsePosList,
} from '../data/constants';
import { getTodayStr } from '../utils/srs';
import { speakEnglish } from '../utils/speech';
import { lookupFreeCambridgeUsIpa } from '../utils/freeIpa';
import { lookupFreeRootMnemonic } from '../utils/freeMnemonic';
import {
  breakdownDepthScore,
  getEtymonlineUrl,
  getWiktionaryUrl,
  isShallowEtymology,
  lookupOpenSourceEtymology,
} from '../utils/freeEtymology';
import { calculateFullTestScore } from '../utils/scoreConversion';
import {
  formatPracticePartsLabel,
  getPartForQuestionNumber,
  resolvePracticeTargetParts,
} from '../utils/analytics';
import { RECOMMENDED_MINUTES_BY_SCOPE } from './PracticeTimerModal';

const ROOT_TIPS: { title: string; formula: string; example: string }[] = [
  {
    title: '1. Tiền tố',
    formula: 'Nắm tiền tố chỉ thời gian/hướng: pre- (trước), post- (sau), re- (lại), dis- (lệch/không).',
    example: 'reimburse = RE (lại) + BURSE (ví tiền) → trả lại tiền.',
  },
  {
    title: '2. Gốc từ',
    formula: 'Gắn gốc Latin/Hy Lạp với một từ quen thuộc để nhớ cả họ từ.',
    example: 'expedite = EX (ra) + PED (bàn chân, như pedal) → tăng tốc, đẩy nhanh.',
  },
  {
    title: '3. Hậu tố từ loại',
    formula: 'Nhận diện đuôi từ: -tion/-ment (danh từ), -able/-ive (tính từ), -ify/-ize (động từ), -ly (trạng từ).',
    example: 'postpone → postponement (n), renovate → renovation (n).',
  },
  {
    title: '4. Ghép toàn bộ chuỗi',
    formula: 'Viết ngắn theo mẫu: THÀNH PHẦN (nghĩa) + THÀNH PHẦN (nghĩa) → nghĩa chính.',
    example: 'POST (sau) + PONE (đặt) → đặt ra sau = trì hoãn.',
  },
];

export type ModalKind = 'listening' | 'reading' | 'vocab' | 'grammar' | 'practice' | 'score';

export interface ErrorPrefillContext {
  practiceLogId: string;
  date: string;
  source: string;
  parts: ToeicPart[];
  targetPart: ToeicPart;
  wrongCount: number;
  loggedCount: number;
}

export interface QuickAddModalProps {
  open: boolean;
  kind: ModalKind;
  onChangeKind: (kind: ModalKind) => void;
  editingListening?: ListeningError | null;
  editingReading?: ReadingError | null;
  editingVocab?: VocabItem | null;
  editingGrammar?: GrammarItem | null;
  errorPrefill?: ErrorPrefillContext | null;
  partStats: PartPracticeStats[];
  practiceLogs?: PracticeLogEntry[];
  practiceInitialDate?: string;
  practiceInitialScope?: PracticeScope;
  practiceInitialDuration?: number;
  onClose: () => void;
  onSaveListening: (data: Omit<ListeningError, 'id'>, editId?: string) => void;
  onSaveReading: (data: Omit<ReadingError, 'id'>, editId?: string) => void;
  onSaveVocab: (data: Omit<VocabItem, 'id' | 'srs'>, editId?: string) => void;
  onSaveGrammar: (data: Omit<GrammarItem, 'id'>, editId?: string) => void;
  onAddPracticeLog: (entry: Omit<PracticeLogEntry, 'id'>) => void;
  onSavePracticeStats: (stats: PartPracticeStats[]) => void;
  onAddFullTestScore: (entry: Omit<FullTestScoreEntry, 'id'>, alsoLogPractice: boolean) => void;
}

const CHOICES: AnswerChoice[] = ['A', 'B', 'C', 'D'];
const INPUT_CLS =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none';
const LABEL_CLS = 'block text-xs font-semibold text-slate-600 mb-1';

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  kind,
  onChangeKind,
  editingListening,
  editingReading,
  editingVocab,
  editingGrammar,
  errorPrefill,
  partStats,
  practiceLogs = [],
  practiceInitialDate,
  practiceInitialScope,
  practiceInitialDuration,
  onClose,
  onSaveListening,
  onSaveReading,
  onSaveVocab,
  onSaveGrammar,
  onAddPracticeLog,
  onSavePracticeStats,
  onAddFullTestScore,
}) => {
  // Listening form
  const [lForm, setLForm] = useState({
    date: getTodayStr(),
    source: 'ETS 2024 Test 04',
    part: 'Part 3' as ListeningPart,
    questionNo: '',
    questionType: 'Detail',
    questionPrompt: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    transcript: '',
    myAnswer: 'A' as AnswerChoice,
    correctAnswer: 'B' as AnswerChoice,
    errorCategory: 'Paraphrasing',
    errorAnalysis: '',
    evidence: '',
    vocabulary: '',
    paraphrase: '',
    solution: '',
    reviewStatus: 'Unresolved' as ReviewStatus,
    severity: 'Moderate' as ErrorSeverity,
    practiceLogId: undefined as string | undefined,
  });

  // Reading form
  const [rForm, setRForm] = useState({
    date: getTodayStr(),
    source: 'ETS 2024 Test 04',
    part: 'Part 5' as ReadingPart,
    questionNo: '',
    questionType: 'Word Form',
    question: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    context: '',
    myAnswer: 'A' as AnswerChoice,
    correctAnswer: 'B' as AnswerChoice,
    errorGroup: 'Vocabulary Errors' as ReadingErrorGroup,
    errorCategory: 'Word form confusion',
    explanation: '',
    evidence: '',
    vocabulary: '',
    grammarPoint: '',
    solution: '',
    reviewStatus: 'Unresolved' as ReviewStatus,
    severity: 'Moderate' as ErrorSeverity,
    practiceLogId: undefined as string | undefined,
  });

  // Vocab form
  const [vForm, setVForm] = useState({
    word: '',
    pos: 'v.',
    ipa: '',
    meaning: '',
    collocation: '',
    synonym: '',
    antonym: '',
    wordFamily: '',
    example: '',
    clozeTarget: '',
    mnemonic: '',
    etymology: '',
    etymologyVi: '',
    etymologySource: undefined as VocabItem['etymologySource'],
    source: 'Part 5' as ToeicPart,
  });
  const exampleInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedExampleText, setSelectedExampleText] = useState('');

  // Auto Cambridge US IPA lookup state (zero API key, browser-side)
  const [ipaStatus, setIpaStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [ipaNote, setIpaNote] = useState('');
  const [ipaError, setIpaError] = useState('');
  const ipaManuallyEditedRef = useRef(false);
  const ipaAbortRef = useRef<AbortController | null>(null);
  const lastLookedUpRef = useRef('');

  // Auto mnemonic & open-source etymology lookup state (zero API key)
  const [mnemonicStatus, setMnemonicStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [mnemonicNote, setMnemonicNote] = useState('');
  const [mnemonicError, setMnemonicError] = useState('');
  const [etyStatus, setEtyStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [showMnemonicGuide, setShowMnemonicGuide] = useState(false);
  const mnemonicManuallyEditedRef = useRef(false);
  const etyManuallyEditedRef = useRef(false);
  const etyViManuallyEditedRef = useRef(false);
  const etyAbortRef = useRef<AbortController | null>(null);
  const lastMnemonicKeyRef = useRef('');
  const lastEtyWordRef = useRef('');

  // Grammar form
  const [gForm, setGForm] = useState({
    topic: GRAMMAR_TOPICS[0].name,
    title: '',
    knowledge: '',
    commonMistake: '',
    example: '',
    practiceDone: 0,
    practiceTarget: 5,
    status: 'Need Review' as GrammarItem['status'],
  });

  // Practice log & stats form
  const [practiceTab, setPracticeTab] = useState<'session' | 'manual'>('session');
  const [plForm, setPlForm] = useState({
    date: getTodayStr(),
    selectedPreset: 'ETS 2024' as string,
    customTestSet: '',
    testNo: '',
    selectedParts: [...ALL_PARTS] as ToeicPart[],
    questionsPracticed: 200,
    wrongCount: 0,
    durationMinutes: '' as string,
    notes: '',
  });
  const [pStats, setPStats] = useState<PartPracticeStats[]>(partStats);

  // Full Test Score form
  const [scoreForm, setScoreForm] = useState({
    date: getTodayStr(),
    selectedPreset: 'ETS 2024' as string,
    customTestSet: '',
    testNo: '',
    listeningCorrect: 70,
    readingCorrect: 65,
    notes: '',
    alsoLogPractice: true,
  });

  useEffect(() => {
    if (!open) return;
    if (editingListening) {
      const { id: _id, options: lOpts, ...rest } = editingListening;
      void _id;
      setLForm({
        ...rest,
        optA: lOpts?.A || '',
        optB: lOpts?.B || '',
        optC: lOpts?.C || '',
        optD: rest.part === 'Part 2' ? '' : lOpts?.D || '',
        practiceLogId: rest.practiceLogId,
      });
    } else {
      const prefillLPart: ListeningPart =
        errorPrefill && LISTENING_PARTS.includes(errorPrefill.targetPart as ListeningPart)
          ? (errorPrefill.targetPart as ListeningPart)
          : errorPrefill?.parts.find((p): p is ListeningPart => LISTENING_PARTS.includes(p as ListeningPart)) ||
            'Part 3';
      setLForm({
        date: errorPrefill?.date || getTodayStr(),
        source: errorPrefill?.source || 'ETS 2024 Test 04',
        part: prefillLPart,
        questionNo: '',
        questionType: LISTENING_PART_QUESTION_TYPES[prefillLPart][0],
        questionPrompt: '',
        optA: '',
        optB: '',
        optC: '',
        optD: '',
        transcript: '',
        myAnswer: 'A',
        correctAnswer: 'B',
        errorCategory: 'Paraphrasing',
        errorAnalysis: '',
        evidence: '',
        vocabulary: '',
        paraphrase: '',
        solution: '',
        reviewStatus: 'Unresolved',
        severity: 'Moderate',
        practiceLogId: errorPrefill?.practiceLogId,
      });
    }

    if (editingReading) {
      setRForm({
        date: editingReading.date,
        source: editingReading.source,
        part: editingReading.part,
        questionNo: editingReading.questionNo,
        questionType: editingReading.questionType,
        question: editingReading.question,
        optA: editingReading.options?.A || '',
        optB: editingReading.options?.B || '',
        optC: editingReading.options?.C || '',
        optD: editingReading.options?.D || '',
        context: editingReading.context,
        myAnswer: editingReading.myAnswer,
        correctAnswer: editingReading.correctAnswer,
        errorGroup: editingReading.errorGroup,
        errorCategory: editingReading.errorCategory,
        explanation: editingReading.explanation,
        evidence: editingReading.evidence,
        vocabulary: editingReading.vocabulary,
        grammarPoint: editingReading.grammarPoint,
        solution: editingReading.solution,
        reviewStatus: editingReading.reviewStatus,
        severity: editingReading.severity,
        practiceLogId: editingReading.practiceLogId,
      });
    } else {
      const prefillRPart: ReadingPart =
        errorPrefill && READING_PARTS.includes(errorPrefill.targetPart as ReadingPart)
          ? (errorPrefill.targetPart as ReadingPart)
          : errorPrefill?.parts.find((p): p is ReadingPart => READING_PARTS.includes(p as ReadingPart)) ||
            'Part 5';
      setRForm({
        date: errorPrefill?.date || getTodayStr(),
        source: errorPrefill?.source || 'ETS 2024 Test 04',
        part: prefillRPart,
        questionNo: '',
        questionType: READING_PART_QUESTION_TYPES[prefillRPart][0],
        question: '',
        optA: '',
        optB: '',
        optC: '',
        optD: '',
        context: '',
        myAnswer: 'A',
        correctAnswer: 'B',
        errorGroup: 'Vocabulary Errors',
        errorCategory: 'Word form confusion',
        explanation: '',
        evidence: '',
        vocabulary: '',
        grammarPoint: '',
        solution: '',
        reviewStatus: 'Unresolved',
        severity: 'Moderate',
        practiceLogId: errorPrefill?.practiceLogId,
      });
    }

    if (editingVocab) {
      const { id: _id, srs: _srs, ...rest } = editingVocab;
      void _id;
      void _srs;
      setVForm({
        ...rest,
        clozeTarget: rest.clozeTarget || '',
        etymology: rest.etymology || '',
        etymologyVi: rest.etymologyVi || '',
        etymologySource: rest.etymologySource,
      });
    } else {
      setVForm({
        word: '',
        pos: 'v.',
        ipa: '',
        meaning: '',
        collocation: '',
        synonym: '',
        antonym: '',
        wordFamily: '',
        example: '',
        clozeTarget: '',
        mnemonic: '',
        etymology: '',
        etymologyVi: '',
        etymologySource: undefined,
        source: 'Part 5',
      });
    }
    setSelectedExampleText('');

    if (editingGrammar) {
      setGForm({
        topic: editingGrammar.topic,
        title: editingGrammar.title,
        knowledge: editingGrammar.knowledge,
        commonMistake: editingGrammar.commonMistake,
        example: editingGrammar.example,
        practiceDone: editingGrammar.practiceDone,
        practiceTarget: editingGrammar.practiceTarget,
        status: editingGrammar.status,
      });
    } else {
      setGForm({
        topic: GRAMMAR_TOPICS[0].name,
        title: '',
        knowledge: '',
        commonMistake: '',
        example: '',
        practiceDone: 0,
        practiceTarget: 5,
        status: 'Need Review',
      });
    }

    const initScope = practiceInitialScope || 'Full Test (L&R)';
    const initParts = resolvePracticeTargetParts(initScope);
    const initDefaultQ = initParts.reduce((sum, p) => sum + TOEIC_PART_WEIGHTS[p], 0);
    setPracticeTab('session');
    setPlForm({
      date: practiceInitialDate || getTodayStr(),
      selectedPreset: 'ETS 2024',
      customTestSet: '',
      testNo: '',
      selectedParts: initParts,
      questionsPracticed: initDefaultQ,
      wrongCount: 0,
      durationMinutes: practiceInitialDuration && practiceInitialDuration > 0 ? String(practiceInitialDuration) : '',
      notes: '',
    });
    setPStats(partStats.map((s) => ({ ...s })));
    const initDate = practiceInitialDate || getTodayStr();
    const hasExistingFullTestLog = practiceLogs.some(
      (l) => l.date === initDate && l.testSet === 'ETS 2024' && l.part === 'Full Test (L&R)'
    );
    setScoreForm({
      date: initDate,
      selectedPreset: 'ETS 2024',
      customTestSet: '',
      testNo: '',
      listeningCorrect: 70,
      readingCorrect: 65,
      notes: '',
      alsoLogPractice: !hasExistingFullTestLog,
    });
    setIpaStatus('idle');
    setIpaNote('');
    setIpaError('');
    ipaManuallyEditedRef.current = Boolean(editingVocab?.id && editingVocab.ipa);
    lastLookedUpRef.current = editingVocab?.id && editingVocab.ipa
      ? `${editingVocab.word.trim().toLowerCase()}||${editingVocab.pos.trim().toLowerCase()}`
      : '';
    setMnemonicStatus('idle');
    setMnemonicNote('');
    setMnemonicError('');
    setEtyStatus('idle');
    setShowMnemonicGuide(false);
    mnemonicManuallyEditedRef.current = Boolean(editingVocab?.id && editingVocab.mnemonic);
    etyManuallyEditedRef.current = Boolean(editingVocab?.id && editingVocab.etymology);
    etyViManuallyEditedRef.current = Boolean(editingVocab?.id && editingVocab.etymologyVi);
    lastMnemonicKeyRef.current = editingVocab?.id && editingVocab.mnemonic
      ? `${editingVocab.word.trim().toLowerCase()}||${editingVocab.meaning.trim().toLowerCase()}`
      : '';
    lastEtyWordRef.current = editingVocab?.id && editingVocab.etymology && editingVocab.etymologyVi
      ? editingVocab.word.trim().toLowerCase()
      : '';
    return () => {
      ipaAbortRef.current?.abort();
      etyAbortRef.current?.abort();
    };
  }, [open, editingListening, editingReading, editingVocab, editingGrammar, partStats, practiceInitialDate]);

  const fetchCambridgeIpa = useCallback(async (word: string, pos: string, force = false) => {
    const cleanWord = word.trim();
    const cleanPos = pos.trim();
    if (cleanWord.length < 2 || !/[a-zA-Z]/.test(cleanWord)) {
      setIpaStatus('idle');
      setIpaNote('');
      setIpaError('');
      return;
    }

    const key = `${cleanWord.toLowerCase()}||${cleanPos.toLowerCase()}`;
    if (!force && (ipaManuallyEditedRef.current || lastLookedUpRef.current === key)) {
      return;
    }

    ipaAbortRef.current?.abort();
    const controller = new AbortController();
    ipaAbortRef.current = controller;

    setIpaStatus('loading');
    setIpaError('');
    setIpaNote('');

    try {
      const result = await lookupFreeCambridgeUsIpa(cleanWord, cleanPos, controller.signal);
      if (controller.signal.aborted) return;

      if (!result?.ipa) {
        setIpaStatus('error');
        setIpaError('Chưa tìm thấy phiên âm cho từ này. Bạn có thể tự nhập hoặc bấm Tra lại.');
        return;
      }

      lastLookedUpRef.current = key;
      ipaManuallyEditedRef.current = false;
      setVForm((prev) => {
        if (prev.word.trim().toLowerCase() !== cleanWord.toLowerCase()) return prev;
        return { ...prev, ipa: result.ipa };
      });
      setIpaNote(result.note || '');
      setIpaStatus('success');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setIpaStatus('error');
      setIpaError('Không kết nối được nguồn từ điển. Bạn vẫn có thể tự nhập IPA.');
    }
  }, []);

  // Automatically trigger debounced US IPA lookup when typing word or changing POS
  useEffect(() => {
    if (!open || kind !== 'vocab') return;
    const cleanWord = vForm.word.trim();
    if (cleanWord.length < 2 || !/[a-zA-Z]/.test(cleanWord)) {
      setIpaStatus('idle');
      setIpaNote('');
      setIpaError('');
      return;
    }
    if (ipaManuallyEditedRef.current) return;
    const key = `${cleanWord.toLowerCase()}||${vForm.pos.trim().toLowerCase()}`;
    if (lastLookedUpRef.current === key) return;

    const timer = window.setTimeout(() => {
      void fetchCambridgeIpa(cleanWord, vForm.pos, false);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [open, kind, vForm.word, vForm.pos, fetchCambridgeIpa]);

  const fetchOpenEtymology = useCallback(
    async (
      word: string,
      meaning: string,
      force = false,
      localSource?: 'local' | 'rules'
    ) => {
      const cleanWord = word.trim();
      const lower = cleanWord.toLowerCase();
      if (cleanWord.length < 2 || !/[a-zA-Z]/.test(cleanWord)) {
        setEtyStatus('idle');
        return;
      }
      if (!force && etyManuallyEditedRef.current && lastEtyWordRef.current === lower) {
        return;
      }
      if (!force && lastEtyWordRef.current === lower) {
        return;
      }

      etyAbortRef.current?.abort();
      const controller = new AbortController();
      etyAbortRef.current = controller;
      setEtyStatus('loading');

      try {
        const result = await lookupOpenSourceEtymology(cleanWord, meaning, controller.signal);
        if (controller.signal.aborted) return;

        lastEtyWordRef.current = lower;
        if (!result) {
          setEtyStatus('error');
          if (!localSource) {
            setMnemonicStatus((prev) => (prev === 'loading' ? 'error' : prev));
            setMnemonicError('Chưa tìm thấy gốc từ tự động trên Wiktionary. Bạn có thể bấm Etymonline bên dưới hoặc tự ghi ngắn.');
          }
          return;
        }

        setEtyStatus('success');
        setVForm((prev) => {
          if (prev.word.trim().toLowerCase() !== lower) return prev;
          const next = { ...prev };
          if (force || !etyManuallyEditedRef.current || !prev.etymology.trim()) {
            next.etymology = result.etymology;
            next.etymologySource = 'wiktionary';
          }
          if (result.etymologyVi && (force || !etyViManuallyEditedRef.current || !prev.etymologyVi.trim())) {
            next.etymologyVi = result.etymologyVi;
            next.etymologySource = 'wiktionary';
          }
          // Fill/upgrade mnemonic from deep Wiktionary root breakdown if no local curated entry exists
          // and never overwrite a deeper multi-morpheme split with a shallower Wiktionary surface split
          const wasShallow = isShallowEtymology(prev.etymology, prev.mnemonic);
          const wiktScore = breakdownDepthScore(result.breakdown);
          const curScore = breakdownDepthScore(prev.mnemonic);
          const deepIsBetter = Boolean(result.breakdown) && (!isShallowEtymology(result.etymology, result.breakdown) || wiktScore > curScore);
          const isDeeperOrEqual = wiktScore >= curScore || wasShallow;
          const shouldFillMnemonic =
            result.breakdown &&
            isDeeperOrEqual &&
            ((!mnemonicManuallyEditedRef.current &&
              (wasShallow && deepIsBetter
                ? true
                : localSource !== 'local' &&
                  (!prev.mnemonic.trim() || localSource === 'rules' || prev.etymologySource === 'wiktionary'))) ||
              (force && (localSource !== 'local' || (wasShallow && deepIsBetter))));
          if (shouldFillMnemonic) {
            next.mnemonic = result.breakdown;
            next.etymologySource = 'wiktionary';
          }
          return next;
        });

        if (result.breakdown && localSource !== 'local') {
          setMnemonicStatus('success');
          setMnemonicError('');
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setEtyStatus('error');
      }
    },
    []
  );

  const fetchMnemonic = useCallback(
    (
      word: string,
      pos: string,
      meaning: string,
      force = false,
      previous = ''
    ) => {
      const cleanWord = word.trim();
      const cleanMeaning = meaning.trim();
      if (cleanWord.length < 2 || !/[a-zA-Z]/.test(cleanWord)) {
        setMnemonicStatus('idle');
        setMnemonicNote('');
        setMnemonicError('');
        setEtyStatus('idle');
        return;
      }

      const key = `${cleanWord.toLowerCase()}||${cleanMeaning.toLowerCase()}`;
      if (!force && (mnemonicManuallyEditedRef.current || lastMnemonicKeyRef.current === key)) {
        return;
      }

      const result = lookupFreeRootMnemonic(
        cleanWord,
        pos.trim(),
        cleanMeaning,
        force ? previous : ''
      );

      if (result?.mnemonic) {
        lastMnemonicKeyRef.current = key;
        mnemonicManuallyEditedRef.current = false;
        setVForm((prev) => {
          if (prev.word.trim().toLowerCase() !== cleanWord.toLowerCase()) return prev;
          return {
            ...prev,
            mnemonic: result.mnemonic,
            etymologySource: prev.etymologySource === 'wiktionary' && prev.etymology ? 'wiktionary' : result.source,
          };
        });
        setMnemonicNote(result.note || '');
        setMnemonicStatus('success');
        setMnemonicError('');
      } else {
        setMnemonicStatus('loading');
        setMnemonicNote('');
        setMnemonicError('');
      }

      // Also fetch real open-source etymology from Wiktionary (CORS-enabled, zero API key)
      void fetchOpenEtymology(cleanWord, cleanMeaning, force, result?.source);
    },
    [fetchOpenEtymology]
  );

  // Auto-generate word-root mnemonic offline + enrich with open-source Wiktionary etymology
  useEffect(() => {
    if (!open || kind !== 'vocab') return;
    const cleanWord = vForm.word.trim();
    const cleanMeaning = vForm.meaning.trim();
    if (cleanWord.length < 3 || !/[a-zA-Z]/.test(cleanWord)) {
      setMnemonicStatus('idle');
      setMnemonicNote('');
      setMnemonicError('');
      setEtyStatus('idle');
      return;
    }
    if (mnemonicManuallyEditedRef.current && etyManuallyEditedRef.current) return;
    const key = `${cleanWord.toLowerCase()}||${cleanMeaning.toLowerCase()}`;
    if (lastMnemonicKeyRef.current === key && lastEtyWordRef.current === cleanWord.toLowerCase()) return;

    const timer = window.setTimeout(() => {
      fetchMnemonic(cleanWord, vForm.pos, cleanMeaning, false);
    }, 380);

    return () => window.clearTimeout(timer);
  }, [open, kind, vForm.word, vForm.pos, vForm.meaning, fetchMnemonic]);

  if (!open) return null;

  const isEditing = Boolean(editingListening?.id || editingReading?.id || editingVocab?.id || editingGrammar?.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel-strong animate-pop-in w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6"
      >
        <datalist id="toeic-test-sets-list">
          {TOEIC_TEST_SETS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-borel text-xl sm:text-2xl text-[#1155c7]">
              {kind === 'practice'
                ? 'Ghi buổi luyện tập'
                : kind === 'score'
                ? 'Chấm điểm thi thử'
                : isEditing
                ? 'Chỉnh sửa mục đã lưu'
                : 'Ghi nhận dữ liệu mới'}
            </h2>
            {kind === 'practice' && (
              <div className="mt-3 inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPracticeTab('session')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    practiceTab === 'session' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ghi buổi luyện theo ngày
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeTab('manual')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    practiceTab === 'manual' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Điều chỉnh tổng từng Part
                </button>
              </div>
            )}
            {!isEditing && kind !== 'practice' && (
              <div className="mt-3 inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'listening', label: 'Listening' },
                    { id: 'reading', label: 'Reading' },
                    { id: 'vocab', label: 'Từ vựng' },
                    { id: 'grammar', label: 'Ngữ pháp' },
                    { id: 'score', label: 'Full Test' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeKind(t.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      kind === t.id
                        ? t.id === 'score'
                          ? 'bg-[#BCA4FF] text-[#2e1065] shadow-xs'
                          : 'bg-white text-[#196eef] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* LISTENING FORM */}
        {kind === 'listening' && (
          <form
            className="mt-5 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              const { optA, optB, optC, optD, ...restLForm } = lForm;
              const isP2 = lForm.part === 'Part 2';
              const hasLOpts = Boolean(
                optA.trim() ||
                  optB.trim() ||
                  optC.trim() ||
                  (!isP2 ? optD.trim() : '')
              );
              const lOptions = hasLOpts
                ? isP2
                  ? { A: optA, B: optB, C: optC }
                  : { A: optA, B: optB, C: optC, D: optD }
                : undefined;
              onSaveListening(
                {
                  ...restLForm,
                  myAnswer: isP2 && restLForm.myAnswer === 'D' ? 'C' : restLForm.myAnswer,
                  correctAnswer: isP2 && restLForm.correctAnswer === 'D' ? 'C' : restLForm.correctAnswer,
                  options: lOptions,
                },
                editingListening?.id
              );
              onClose();
            }}
          >
            {!isEditing && errorPrefill && (
              <div className="rounded-xl border border-[#bcddff] bg-[#eef6ff] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1155c7]">
                    Ghi lỗi từ buổi luyện: {errorPrefill.source}
                  </span>
                  <span className="font-semibold text-[#e86007] tabular-nums">
                    {errorPrefill.wrongCount > 0
                      ? `Đã ghi ${errorPrefill.loggedCount}/${errorPrefill.wrongCount} câu sai`
                      : `Đã ghi ${errorPrefill.loggedCount} lỗi`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {errorPrefill.parts.map((p) => {
                    const rng = TOEIC_PART_QUESTION_RANGES[p];
                    const isListeningP = LISTENING_PARTS.includes(p as ListeningPart);
                    const active = lForm.part === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          if (isListeningP) {
                            const lp = p as ListeningPart;
                            setLForm((prev) => ({
                              ...prev,
                              part: lp,
                              questionType: LISTENING_PART_QUESTION_TYPES[lp][0],
                              myAnswer: lp === 'Part 2' && prev.myAnswer === 'D' ? 'C' : prev.myAnswer,
                              correctAnswer: lp === 'Part 2' && prev.correctAnswer === 'D' ? 'C' : prev.correctAnswer,
                            }));
                          } else {
                            const rp = p as ReadingPart;
                            setRForm((prev) => ({
                              ...prev,
                              part: rp,
                              questionType: READING_PART_QUESTION_TYPES[rp][0],
                            }));
                            onChangeKind('reading');
                          }
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors tabular-nums ${
                          active
                            ? 'border-[#196eef] bg-[#196eef] text-white'
                            : 'border-[#bcddff] bg-white text-[#1155c7] hover:bg-[#dbeafe]'
                        }`}
                      >
                        {p.replace('Part ', 'P')} ({rng.start}–{rng.end})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={LABEL_CLS}>Ngày</label>
                <input type="date" required value={lForm.date} onChange={(e) => setLForm({ ...lForm, date: e.target.value })} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Bộ đề</label>
                <input
                  type="text"
                  required
                  list="toeic-test-sets-list"
                  value={lForm.source}
                  onChange={(e) => setLForm({ ...lForm, source: e.target.value })}
                  placeholder="ETS 2024 Test 01"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Part</label>
                <select
                  value={lForm.part}
                  onChange={(e) => {
                    const part = e.target.value as ListeningPart;
                    setLForm((prev) => ({
                      ...prev,
                      part,
                      questionType: LISTENING_PART_QUESTION_TYPES[part][0],
                      myAnswer: part === 'Part 2' && prev.myAnswer === 'D' ? 'C' : prev.myAnswer,
                      correctAnswer: part === 'Part 2' && prev.correctAnswer === 'D' ? 'C' : prev.correctAnswer,
                    }));
                  }}
                  className={INPUT_CLS}
                >
                  {LISTENING_PARTS.map((p) => {
                    const rng = TOEIC_PART_QUESTION_RANGES[p];
                    return (
                      <option key={p} value={p}>{p} (câu {rng.start}–{rng.end})</option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>
                  Số câu ({TOEIC_PART_QUESTION_RANGES[lForm.part].start}–{TOEIC_PART_QUESTION_RANGES[lForm.part].end})
                </label>
                <input
                  type="text"
                  required
                  value={lForm.questionNo}
                  onChange={(e) => setLForm({ ...lForm, questionNo: e.target.value })}
                  placeholder={`vd: ${TOEIC_PART_QUESTION_RANGES[lForm.part].start}`}
                  className={INPUT_CLS}
                />
                {(() => {
                  const matched = getPartForQuestionNumber(lForm.questionNo);
                  if (!matched || matched === lForm.part) return null;
                  const rng = TOEIC_PART_QUESTION_RANGES[matched];
                  const isL = LISTENING_PARTS.includes(matched as ListeningPart);
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (isL) {
                          const lp = matched as ListeningPart;
                          setLForm((prev) => ({
                            ...prev,
                            part: lp,
                            questionType: LISTENING_PART_QUESTION_TYPES[lp][0],
                            myAnswer: lp === 'Part 2' && prev.myAnswer === 'D' ? 'C' : prev.myAnswer,
                            correctAnswer: lp === 'Part 2' && prev.correctAnswer === 'D' ? 'C' : prev.correctAnswer,
                          }));
                        } else {
                          const rp = matched as ReadingPart;
                          setRForm((prev) => ({
                            ...prev,
                            date: lForm.date,
                            source: lForm.source,
                            part: rp,
                            questionNo: lForm.questionNo,
                            questionType: READING_PART_QUESTION_TYPES[rp][0],
                            practiceLogId: lForm.practiceLogId,
                          }));
                          onChangeKind('reading');
                        }
                      }}
                      className="mt-1 text-left text-[11px] font-semibold text-[#e86007] hover:underline"
                    >
                      Thuộc {matched} ({rng.start}–{rng.end}) — bấm để đổi Part
                    </button>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Dạng câu hỏi</label>
                <input
                  type="text"
                  list="listening-qtype-list"
                  value={lForm.questionType}
                  onChange={(e) => setLForm({ ...lForm, questionType: e.target.value })}
                  placeholder="vd: Detail, Inference..."
                  className={INPUT_CLS}
                />
                <datalist id="listening-qtype-list">
                  {LISTENING_PART_QUESTION_TYPES[lForm.part].map((qt) => (
                    <option key={qt} value={qt} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={LABEL_CLS}>Nhóm lỗi</label>
                <select value={lForm.errorCategory} onChange={(e) => setLForm({ ...lForm, errorCategory: e.target.value })} className={INPUT_CLS}>
                  {LISTENING_CATEGORIES.map((c) => (
                    <option key={c.name} value={c.name}>{c.vi}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={LABEL_CLS}>Chọn</label>
                  <select value={lForm.myAnswer} onChange={(e) => setLForm({ ...lForm, myAnswer: e.target.value as AnswerChoice })} className={INPUT_CLS}>
                    {(lForm.part === 'Part 2' ? (['A', 'B', 'C'] as AnswerChoice[]) : CHOICES).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Đúng</label>
                  <select value={lForm.correctAnswer} onChange={(e) => setLForm({ ...lForm, correctAnswer: e.target.value as AnswerChoice })} className={INPUT_CLS}>
                    {(lForm.part === 'Part 2' ? (['A', 'B', 'C'] as AnswerChoice[]) : CHOICES).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Mức</label>
                  <select value={lForm.severity} onChange={(e) => setLForm({ ...lForm, severity: e.target.value as ErrorSeverity })} className={INPUT_CLS}>
                    <option value="Minor">Nhẹ</option>
                    <option value="Moderate">TB</option>
                    <option value="Major">Nặng</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>
                {lForm.part === 'Part 1' ? 'Mô tả tranh / Ghi chú câu hỏi (tùy chọn)' : 'Câu hỏi'}
              </label>
              <input
                type="text"
                required={lForm.part !== 'Part 1'}
                value={lForm.questionPrompt}
                onChange={(e) => setLForm({ ...lForm, questionPrompt: e.target.value })}
                placeholder={
                  lForm.part === 'Part 1'
                    ? 'vd: Người đàn ông đang ngồi trước màn hình máy tính'
                    : lForm.part === 'Part 2'
                    ? 'Where did you leave the shipment invoice?'
                    : 'What does the woman suggest?'
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>
                {lForm.part === 'Part 2'
                  ? 'Các đáp án A, B, C (tùy chọn)'
                  : 'Các đáp án A, B, C, D (tùy chọn)'}
              </label>
              {lForm.part === 'Part 2' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={lForm.optA}
                    onChange={(e) => setLForm({ ...lForm, optA: e.target.value })}
                    placeholder="A. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={lForm.optB}
                    onChange={(e) => setLForm({ ...lForm, optB: e.target.value })}
                    placeholder="B. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={lForm.optC}
                    onChange={(e) => setLForm({ ...lForm, optC: e.target.value })}
                    placeholder="C. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={lForm.optA}
                    onChange={(e) => setLForm({ ...lForm, optA: e.target.value })}
                    placeholder="A. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={lForm.optB}
                    onChange={(e) => setLForm({ ...lForm, optB: e.target.value })}
                    placeholder="B. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={lForm.optC}
                    onChange={(e) => setLForm({ ...lForm, optC: e.target.value })}
                    placeholder="C. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={lForm.optD}
                    onChange={(e) => setLForm({ ...lForm, optD: e.target.value })}
                    placeholder="D. (tùy chọn)"
                    className={INPUT_CLS}
                  />
                </div>
              )}
            </div>

            <div>
              <label className={LABEL_CLS}>
                Transcript {lForm.part === 'Part 3' ? '(nhập W: giọng nữ, M: giọng nam)' : '(tùy chọn)'}
              </label>
              <textarea
                rows={lForm.part === 'Part 3' || lForm.part === 'Part 4' ? 3 : 2}
                value={lForm.transcript}
                onChange={(e) => setLForm({ ...lForm, transcript: e.target.value })}
                placeholder={
                  lForm.part === 'Part 3'
                    ? 'M: Excuse me, where is the conference room?\nW: It is on the third floor... (hỗ trợ W:, M:, W1:, W2:, M2:)'
                    : 'Dán đoạn lời thoại chứa đáp án...'
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Phân tích tại sao sai *</label>
              <textarea rows={2} required value={lForm.errorAnalysis} onChange={(e) => setLForm({ ...lForm, errorAnalysis: e.target.value })} placeholder="Mình nghe nhầm từ nào hay bỏ lỡ ý tương đương gì?" className={INPUT_CLS} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Bằng chứng trong bài nghe</label>
                <input type="text" value={lForm.evidence} onChange={(e) => setLForm({ ...lForm, evidence: e.target.value })} placeholder='"Could we move it to Friday?"' className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Paraphrase</label>
                <input type="text" value={lForm.paraphrase} onChange={(e) => setLForm({ ...lForm, paraphrase: e.target.value })} placeholder="move to Friday → reschedule" className={INPUT_CLS} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Từ vựng cần học (phẩy để ngăn cách)</label>
                <input type="text" value={lForm.vocabulary} onChange={(e) => setLForm({ ...lForm, vocabulary: e.target.value })} placeholder="postpone, reschedule" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Cách xử lý lần sau *</label>
                <input type="text" required value={lForm.solution} onChange={(e) => setLForm({ ...lForm, solution: e.target.value })} placeholder="Chú ý paraphrase hành động, không dò từ giống hệt." className={INPUT_CLS} />
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2.5">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]">
                {editingListening ? 'Lưu thay đổi' : 'Lưu lỗi & lên lịch ôn'}
              </button>
            </div>
          </form>
        )}

        {/* READING FORM */}
        {kind === 'reading' && (
          <form
            className="mt-5 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              const hasOpts = rForm.optA || rForm.optB || rForm.optC || rForm.optD;
              onSaveReading(
                {
                  date: rForm.date,
                  source: rForm.source,
                  part: rForm.part,
                  questionNo: rForm.questionNo,
                  questionType: rForm.questionType,
                  question: rForm.question,
                  options: hasOpts ? { A: rForm.optA, B: rForm.optB, C: rForm.optC, D: rForm.optD } : undefined,
                  context: rForm.context || rForm.question,
                  myAnswer: rForm.myAnswer,
                  correctAnswer: rForm.correctAnswer,
                  errorGroup: rForm.errorGroup,
                  errorCategory: rForm.errorCategory,
                  explanation: rForm.explanation,
                  evidence: rForm.evidence,
                  vocabulary: rForm.vocabulary,
                  grammarPoint: rForm.grammarPoint,
                  solution: rForm.solution,
                  reviewStatus: rForm.reviewStatus,
                  severity: rForm.severity,
                  practiceLogId: rForm.practiceLogId,
                },
                editingReading?.id
              );
              onClose();
            }}
          >
            {!isEditing && errorPrefill && (
              <div className="rounded-xl border border-[#d8cbff] bg-[#f5f1ff] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#4c1d95]">
                    Ghi lỗi từ buổi luyện: {errorPrefill.source}
                  </span>
                  <span className="font-semibold text-[#e86007] tabular-nums">
                    {errorPrefill.wrongCount > 0
                      ? `Đã ghi ${errorPrefill.loggedCount}/${errorPrefill.wrongCount} câu sai`
                      : `Đã ghi ${errorPrefill.loggedCount} lỗi`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {errorPrefill.parts.map((p) => {
                    const rng = TOEIC_PART_QUESTION_RANGES[p];
                    const isListeningP = LISTENING_PARTS.includes(p as ListeningPart);
                    const active = rForm.part === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          if (isListeningP) {
                            const lp = p as ListeningPart;
                            setLForm((prev) => ({
                              ...prev,
                              part: lp,
                              questionType: LISTENING_PART_QUESTION_TYPES[lp][0],
                              myAnswer: lp === 'Part 2' && prev.myAnswer === 'D' ? 'C' : prev.myAnswer,
                              correctAnswer: lp === 'Part 2' && prev.correctAnswer === 'D' ? 'C' : prev.correctAnswer,
                            }));
                            onChangeKind('listening');
                          } else {
                            const rp = p as ReadingPart;
                            setRForm((prev) => ({
                              ...prev,
                              part: rp,
                              questionType: READING_PART_QUESTION_TYPES[rp][0],
                            }));
                          }
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors tabular-nums ${
                          active
                            ? 'border-[#5b21b6] bg-[#5b21b6] text-white'
                            : 'border-[#d8cbff] bg-white text-[#4c1d95] hover:bg-[#ede9fe]'
                        }`}
                      >
                        {p.replace('Part ', 'P')} ({rng.start}–{rng.end})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={LABEL_CLS}>Ngày</label>
                <input type="date" required value={rForm.date} onChange={(e) => setRForm({ ...rForm, date: e.target.value })} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Bộ đề</label>
                <input
                  type="text"
                  required
                  list="toeic-test-sets-list"
                  value={rForm.source}
                  onChange={(e) => setRForm({ ...rForm, source: e.target.value })}
                  placeholder="ETS 2024 Test 01"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Part</label>
                <select
                  value={rForm.part}
                  onChange={(e) => {
                    const part = e.target.value as ReadingPart;
                    setRForm({ ...rForm, part, questionType: READING_PART_QUESTION_TYPES[part][0] });
                  }}
                  className={INPUT_CLS}
                >
                  {READING_PARTS.map((p) => {
                    const rng = TOEIC_PART_QUESTION_RANGES[p];
                    return (
                      <option key={p} value={p}>{p} (câu {rng.start}–{rng.end})</option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>
                  Số câu ({TOEIC_PART_QUESTION_RANGES[rForm.part].start}–{TOEIC_PART_QUESTION_RANGES[rForm.part].end})
                </label>
                <input
                  type="text"
                  required
                  value={rForm.questionNo}
                  onChange={(e) => setRForm({ ...rForm, questionNo: e.target.value })}
                  placeholder={`vd: ${TOEIC_PART_QUESTION_RANGES[rForm.part].start}`}
                  className={INPUT_CLS}
                />
                {(() => {
                  const matched = getPartForQuestionNumber(rForm.questionNo);
                  if (!matched || matched === rForm.part) return null;
                  const rng = TOEIC_PART_QUESTION_RANGES[matched];
                  const isL = LISTENING_PARTS.includes(matched as ListeningPart);
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (isL) {
                          const lp = matched as ListeningPart;
                          setLForm((prev) => ({
                            ...prev,
                            date: rForm.date,
                            source: rForm.source,
                            part: lp,
                            questionNo: rForm.questionNo,
                            questionType: LISTENING_PART_QUESTION_TYPES[lp][0],
                            myAnswer: lp === 'Part 2' && prev.myAnswer === 'D' ? 'C' : prev.myAnswer,
                            correctAnswer: lp === 'Part 2' && prev.correctAnswer === 'D' ? 'C' : prev.correctAnswer,
                            practiceLogId: rForm.practiceLogId,
                          }));
                          onChangeKind('listening');
                        } else {
                          const rp = matched as ReadingPart;
                          setRForm((prev) => ({
                            ...prev,
                            part: rp,
                            questionType: READING_PART_QUESTION_TYPES[rp][0],
                          }));
                        }
                      }}
                      className="mt-1 text-left text-[11px] font-semibold text-[#e86007] hover:underline"
                    >
                      Thuộc {matched} ({rng.start}–{rng.end}) — bấm để đổi Part
                    </button>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Dạng câu hỏi</label>
                <input
                  type="text"
                  list="reading-qtype-list"
                  value={rForm.questionType}
                  onChange={(e) => setRForm({ ...rForm, questionType: e.target.value })}
                  placeholder="vd: Word Form, Detail..."
                  className={INPUT_CLS}
                />
                <datalist id="reading-qtype-list">
                  {READING_PART_QUESTION_TYPES[rForm.part].map((qt) => (
                    <option key={qt} value={qt} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={LABEL_CLS}>Nhóm lỗi lớn</label>
                <select
                  value={rForm.errorGroup}
                  onChange={(e) => {
                    const g = e.target.value as ReadingErrorGroup;
                    setRForm({ ...rForm, errorGroup: g, errorCategory: READING_CATEGORIES_BY_GROUP[g][0].name });
                  }}
                  className={INPUT_CLS}
                >
                  {READING_ERROR_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Lỗi cụ thể</label>
                <select value={rForm.errorCategory} onChange={(e) => setRForm({ ...rForm, errorCategory: e.target.value })} className={INPUT_CLS}>
                  {READING_CATEGORIES_BY_GROUP[rForm.errorGroup].map((c) => (
                    <option key={c.name} value={c.name}>{c.vi}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:max-w-xs">
              <div>
                <label className={LABEL_CLS}>Chọn</label>
                <select value={rForm.myAnswer} onChange={(e) => setRForm({ ...rForm, myAnswer: e.target.value as AnswerChoice })} className={INPUT_CLS}>
                  {CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Đúng</label>
                <select value={rForm.correctAnswer} onChange={(e) => setRForm({ ...rForm, correctAnswer: e.target.value as AnswerChoice })} className={INPUT_CLS}>
                  {CHOICES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Mức</label>
                <select value={rForm.severity} onChange={(e) => setRForm({ ...rForm, severity: e.target.value as ErrorSeverity })} className={INPUT_CLS}>
                  <option value="Minor">Nhẹ</option>
                  <option value="Moderate">TB</option>
                  <option value="Major">Nặng</option>
                </select>
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Câu hỏi *</label>
              <input type="text" required value={rForm.question} onChange={(e) => setRForm({ ...rForm, question: e.target.value })} placeholder="The company is looking for a highly _____ candidate." className={INPUT_CLS} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input type="text" value={rForm.optA} onChange={(e) => setRForm({ ...rForm, optA: e.target.value })} placeholder="A. (tùy chọn)" className={INPUT_CLS} />
              <input type="text" value={rForm.optB} onChange={(e) => setRForm({ ...rForm, optB: e.target.value })} placeholder="B. (tùy chọn)" className={INPUT_CLS} />
              <input type="text" value={rForm.optC} onChange={(e) => setRForm({ ...rForm, optC: e.target.value })} placeholder="C. (tùy chọn)" className={INPUT_CLS} />
              <input type="text" value={rForm.optD} onChange={(e) => setRForm({ ...rForm, optD: e.target.value })} placeholder="D. (tùy chọn)" className={INPUT_CLS} />
            </div>

            <div>
              <label className={LABEL_CLS}>Ngữ cảnh / Đoạn văn (cho Part 6–7)</label>
              <textarea rows={2} value={rForm.context} onChange={(e) => setRForm({ ...rForm, context: e.target.value })} className={INPUT_CLS} />
            </div>

            <div>
              <label className={LABEL_CLS}>Giải thích chi tiết *</label>
              <textarea rows={2} required value={rForm.explanation} onChange={(e) => setRForm({ ...rForm, explanation: e.target.value })} className={INPUT_CLS} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Điểm ngữ pháp</label>
                <input type="text" value={rForm.grammarPoint} onChange={(e) => setRForm({ ...rForm, grammarPoint: e.target.value })} placeholder="Adv + Adj + Noun" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Từ vựng cần học</label>
                <input type="text" value={rForm.vocabulary} onChange={(e) => setRForm({ ...rForm, vocabulary: e.target.value })} placeholder="qualified, candidate" className={INPUT_CLS} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Bằng chứng trong bài</label>
                <input type="text" value={rForm.evidence} onChange={(e) => setRForm({ ...rForm, evidence: e.target.value })} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Chiến lược xử lý *</label>
                <input type="text" required value={rForm.solution} onChange={(e) => setRForm({ ...rForm, solution: e.target.value })} placeholder="Xác định từ loại trước khi xét nghĩa." className={INPUT_CLS} />
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2.5">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]">
                {editingReading ? 'Lưu thay đổi' : 'Lưu lỗi & lên lịch ôn'}
              </button>
            </div>
          </form>
        )}

        {/* VOCAB FORM */}
        {kind === 'vocab' && (
          <form
            className="mt-5 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              onSaveVocab(
                {
                  ...vForm,
                  pos: formatPosList(parsePosList(vForm.pos)) || 'v.',
                  clozeTarget: vForm.clozeTarget.trim() || undefined,
                  etymology: vForm.etymology.trim() || undefined,
                  etymologyVi: vForm.etymologyVi.trim() || undefined,
                  etymologySource: vForm.etymology.trim() || vForm.etymologyVi.trim() || vForm.etymologySource ? vForm.etymologySource : undefined,
                },
                editingVocab?.id
              );
              onClose();
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>Từ / Cụm từ *</label>
                <input
                  type="text"
                  required
                  value={vForm.word}
                  onChange={(e) => {
                    ipaManuallyEditedRef.current = false;
                    etyManuallyEditedRef.current = false;
                    etyViManuallyEditedRef.current = false;
                    setVForm({ ...vForm, word: e.target.value });
                  }}
                  placeholder="vd: record, postpone, complimentary"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Nguồn</label>
                <select value={vForm.source} onChange={(e) => setVForm({ ...vForm, source: e.target.value as ToeicPart })} className={INPUT_CLS}>
                  {ALL_PARTS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            {(() => {
              const selectedPos = parsePosList(vForm.pos);
              const knownValues = new Set<string>(VOCAB_POS_OPTIONS.map((o) => o.value));
              const customPos = selectedPos.filter((p) => !knownValues.has(p));
              const allChips = [
                ...VOCAB_POS_OPTIONS.map((o) => ({ value: o.value as string, label: o.label as string })),
                ...customPos.map((c) => ({ value: c, label: c })),
              ];
              const togglePos = (val: string) => {
                const exists = selectedPos.some((p) => p.toLowerCase() === val.toLowerCase());
                if (exists && selectedPos.length === 1) return;
                const nextList = exists
                  ? selectedPos.filter((p) => p.toLowerCase() !== val.toLowerCase())
                  : [...selectedPos, val];
                ipaManuallyEditedRef.current = false;
                setVForm((prev) => ({ ...prev, pos: formatPosList(nextList) }));
              };
              return (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-semibold text-slate-600">
                      Từ loại <span className="font-normal text-slate-400">(chọn nhiều được)</span>
                    </label>
                    <span className="text-[11px] font-semibold text-[#1155c7]">
                      {selectedPos.length > 0 ? selectedPos.join(', ') : 'Chưa chọn'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {allChips.map((chip) => {
                      const active = selectedPos.some((p) => p.toLowerCase() === chip.value.toLowerCase());
                      return (
                        <button
                          key={chip.value}
                          type="button"
                          onClick={() => togglePos(chip.value)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7] font-semibold'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 stroke-[2.5]" />}
                          <span>{chip.label}</span>
                          {chip.label !== chip.value && (
                            <span className="text-[10px] opacity-65">{chip.value}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Nghĩa tiếng Việt *</label>
                <input type="text" required value={vForm.meaning} onChange={(e) => setVForm({ ...vForm, meaning: e.target.value })} placeholder="trì hoãn" className={INPUT_CLS} />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">
                    Phiên âm IPA
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!vForm.word.trim()}
                      onClick={() => speakEnglish(vForm.word.trim(), 'en-US', 0.92)}
                      title="Nghe phát âm Anh–Mỹ"
                      aria-label="Nghe phát âm Anh–Mỹ"
                      className="rounded-md p-0.5 text-[#196eef] hover:bg-[#eef6ff] disabled:opacity-40 transition-colors"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!vForm.word.trim() || ipaStatus === 'loading'}
                      onClick={() => {
                        ipaManuallyEditedRef.current = false;
                        void fetchCambridgeIpa(vForm.word, vForm.pos, true);
                      }}
                      title="Tra lại phiên âm Anh–Mỹ kiểu Cambridge"
                      aria-label="Tra lại phiên âm Anh–Mỹ kiểu Cambridge"
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-[#196eef] hover:bg-[#eef6ff] disabled:opacity-40 transition-colors"
                    >
                      {ipaStatus === 'loading' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      <span>Tra lại</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={vForm.ipa}
                  onChange={(e) => {
                    ipaManuallyEditedRef.current = true;
                    setVForm({ ...vForm, ipa: e.target.value });
                  }}
                  placeholder={ipaStatus === 'loading' ? 'Đang tra Cambridge US...' : 'Tự động điền khi gõ từ & từ loại'}
                  className={INPUT_CLS}
                />
                {ipaStatus === 'loading' && (
                  <p className="mt-1 text-xs text-[#196eef]">
                    Đang tra phiên âm Anh–Mỹ kiểu Cambridge...
                  </p>
                )}
                {ipaStatus === 'success' && ipaNote && (
                  <p className="mt-1 text-xs text-emerald-700 leading-snug">{ipaNote}</p>
                )}
                {ipaStatus === 'error' && ipaError && (
                  <p className="mt-1 text-xs text-rose-600 leading-snug">{ipaError}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Collocation</label>
                <input type="text" value={vForm.collocation} onChange={(e) => setVForm({ ...vForm, collocation: e.target.value })} placeholder="postpone a meeting" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Synonym / Paraphrase</label>
                <input type="text" value={vForm.synonym} onChange={(e) => setVForm({ ...vForm, synonym: e.target.value })} placeholder="put off, delay" className={INPUT_CLS} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Word Family</label>
                <input type="text" value={vForm.wordFamily} onChange={(e) => setVForm({ ...vForm, wordFamily: e.target.value })} placeholder="postponement (n)" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Trái nghĩa</label>
                <input type="text" value={vForm.antonym} onChange={(e) => setVForm({ ...vForm, antonym: e.target.value })} placeholder="expedite" className={INPUT_CLS} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={LABEL_CLS.replace('mb-1', 'mb-0')}>Câu ví dụ</label>
                <div className="flex items-center gap-2">
                  {vForm.example.trim() && (
                    <button
                      type="button"
                      disabled={!selectedExampleText}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (!selectedExampleText) return;
                        setVForm((prev) => ({ ...prev, clozeTarget: selectedExampleText }));
                        setSelectedExampleText('');
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        selectedExampleText
                          ? 'bg-[#196eef] text-white hover:bg-[#1155c7]'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {selectedExampleText
                        ? `Đánh dấu “${selectedExampleText.length > 22 ? `${selectedExampleText.slice(0, 22)}…` : selectedExampleText}”`
                        : 'Bôi đen từ để đánh dấu chỗ trống'}
                    </button>
                  )}
                  {vForm.clozeTarget && (
                    <button
                      type="button"
                      onClick={() => setVForm((prev) => ({ ...prev, clozeTarget: '' }))}
                      className="text-[11px] font-medium text-rose-600 hover:underline"
                    >
                      Xóa đánh dấu
                    </button>
                  )}
                </div>
              </div>
              <input
                ref={exampleInputRef}
                type="text"
                value={vForm.example}
                onChange={(e) => {
                  const nextEx = e.target.value;
                  setVForm((prev) => ({
                    ...prev,
                    example: nextEx,
                    clozeTarget:
                      prev.clozeTarget && nextEx.toLowerCase().includes(prev.clozeTarget.toLowerCase())
                        ? prev.clozeTarget
                        : '',
                  }));
                }}
                onSelect={() => {
                  const el = exampleInputRef.current;
                  if (!el) return;
                  const s = el.selectionStart ?? 0;
                  const end = el.selectionEnd ?? 0;
                  const picked = el.value.slice(s, end).trim();
                  setSelectedExampleText(picked);
                }}
                onBlur={() => {
                  window.setTimeout(() => setSelectedExampleText(''), 150);
                }}
                placeholder="We had to postpone the meeting until Friday."
                className={INPUT_CLS}
              />
              {vForm.example.trim() && vForm.clozeTarget.trim() && (() => {
                const escaped = vForm.clozeTarget
                  .trim()
                  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                  .replace(/\s+/g, '\\s+');
                const preview = vForm.example.replace(
                  new RegExp(`(?<![a-zA-Z])${escaped}(?![a-zA-Z])`, 'i'),
                  '_____'
                );
                return (
                  <p className="rounded-lg bg-[#eef6ff] px-2.5 py-1.5 text-xs text-[#1155c7]">
                    Xem trước điền từ: <span className="font-semibold">“{preview}”</span>{' '}
                    <span className="text-slate-500">(đáp án: {vForm.clozeTarget})</span>
                  </p>
                );
              })()}
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">Mẹo nhớ gốc từ</label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMnemonicGuide((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>{showMnemonicGuide ? 'Ẩn hướng dẫn' : 'Hướng dẫn'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!vForm.word.trim() || mnemonicStatus === 'loading' || etyStatus === 'loading'}
                    onClick={() => {
                      mnemonicManuallyEditedRef.current = false;
                      etyManuallyEditedRef.current = false;
                      etyViManuallyEditedRef.current = false;
                      void fetchMnemonic(vForm.word, vForm.pos, vForm.meaning, true, vForm.mnemonic);
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-[#e86007] bg-[#fff4eb] hover:bg-[#ffe8d4] disabled:opacity-40 transition-colors"
                  >
                    {mnemonicStatus === 'loading' || etyStatus === 'loading' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>{vForm.mnemonic.trim() ? 'Phân tích lại' : 'Tách gốc & Etymology'}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={vForm.mnemonic}
                onChange={(e) => {
                  mnemonicManuallyEditedRef.current = true;
                  setVForm({ ...vForm, mnemonic: e.target.value });
                }}
                placeholder={
                  mnemonicStatus === 'loading' || etyStatus === 'loading'
                    ? 'Đang tách gốc từ & tra Wiktionary...'
                    : 'vd: POST (sau) + PONE (đặt) → đặt ra sau = trì hoãn'
                }
                className={INPUT_CLS}
              />

              {/* Open-source Etymology (Wiktionary + Etymonline link) */}
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/75 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-600">Nguồn gốc (Etymology)</span>
                    {vForm.etymologySource === 'wiktionary' && (
                      <span className="rounded bg-[#eef6ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#1155c7]">
                        Wiktionary · Mở
                      </span>
                    )}
                    {etyStatus === 'loading' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#196eef]">
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        Đang tra...
                      </span>
                    )}
                  </div>
                  {vForm.word.trim() && (
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <a
                        href={getEtymonlineUrl(vForm.word)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Etymonline chặn tra cứu tự động (403/CORS) — bấm để mở trực tiếp"
                        className="inline-flex items-center gap-0.5 font-semibold text-[#1155c7] hover:underline"
                      >
                        <span>Etymonline</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={getWiktionaryUrl(vForm.word)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-slate-600 hover:text-[#1155c7] hover:underline"
                      >
                        <span>Wiktionary</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={vForm.etymologyVi}
                  onChange={(e) => {
                    etyViManuallyEditedRef.current = true;
                    setVForm({ ...vForm, etymologyVi: e.target.value });
                  }}
                  placeholder="Giải thích nguồn gốc bằng tiếng Việt (tự động dịch khi nhập từ)..."
                  className="w-full rounded-lg border border-[#bcddff] bg-[#f7fbff] px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={vForm.etymology}
                  onChange={(e) => {
                    etyManuallyEditedRef.current = true;
                    setVForm({ ...vForm, etymology: e.target.value });
                  }}
                  placeholder="Nguyên gốc tiếng Anh từ điển mở Wiktionary..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
                />
                {mnemonicStatus === 'error' && mnemonicError && (
                  <p className="text-[11px] text-amber-700 leading-snug">{mnemonicError}</p>
                )}
              </div>

              {showMnemonicGuide && (
                <div className="rounded-xl border border-[#196eef]/16 bg-[#f5faff] p-3.5 space-y-2.5 animate-pop-in">
                  <p className="text-xs font-bold text-[#1155c7]">
                    Cách ghi nhớ từ vựng TOEIC bằng gốc từ (Tiền tố · Gốc · Hậu tố)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ROOT_TIPS.map((tip) => (
                      <div
                        key={tip.title}
                        className="rounded-lg border border-slate-200/90 bg-white p-2.5 text-left"
                      >
                        <div className="text-xs font-semibold text-slate-900">{tip.title}</div>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{tip.formula}</p>
                        <p className="mt-1 text-[11px] font-medium text-[#e86007] leading-snug">{tip.example}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 flex justify-end gap-2.5">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]">
                {editingVocab?.id ? 'Lưu thay đổi' : 'Lưu từ vựng'}
              </button>
            </div>
          </form>
        )}

        {/* GRAMMAR FORM */}
        {kind === 'grammar' && (
          <form
            className="mt-5 space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              onSaveGrammar({ ...gForm, quiz: editingGrammar?.quiz }, editingGrammar?.id);
              onClose();
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Nhóm ngữ pháp (12 nhóm)</label>
                <select value={gForm.topic} onChange={(e) => setGForm({ ...gForm, topic: e.target.value })} className={INPUT_CLS}>
                  {GRAMMAR_TOPICS.map((t) => <option key={t.name} value={t.name}>{t.vi}</option>)}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Mục tiêu số câu luyện</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={gForm.practiceTarget}
                  onChange={(e) => setGForm({ ...gForm, practiceTarget: Math.max(1, Number(e.target.value) || 5) })}
                  className={INPUT_CLS}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLS}>Tiêu đề chủ điểm *</label>
              <input type="text" required value={gForm.title} onChange={(e) => setGForm({ ...gForm, title: e.target.value })} placeholder="Cấu trúc Adv + Adj + N" className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Công thức / Kiến thức cốt lõi *</label>
              <textarea rows={2} required value={gForm.knowledge} onChange={(e) => setGForm({ ...gForm, knowledge: e.target.value })} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Lỗi sai thường gặp</label>
              <input type="text" value={gForm.commonMistake} onChange={(e) => setGForm({ ...gForm, commonMistake: e.target.value })} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Ví dụ minh họa</label>
              <input type="text" value={gForm.example} onChange={(e) => setGForm({ ...gForm, example: e.target.value })} className={INPUT_CLS} />
            </div>
            <div className="pt-3 flex justify-end gap-2.5">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]">
                {editingGrammar?.id ? 'Lưu thay đổi' : 'Lưu chủ điểm'}
              </button>
            </div>
          </form>
        )}

        {/* PRACTICE LOG & STATS FORM */}
        {kind === 'practice' && practiceTab === 'session' && (
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const resolvedSet =
                plForm.selectedPreset === '__custom__'
                  ? plForm.customTestSet.trim()
                  : plForm.selectedPreset;
              if (!resolvedSet) return;
              const questions = Math.max(1, Number(plForm.questionsPracticed) || 1);
              const wrong = Math.max(0, Math.min(questions, Number(plForm.wrongCount) || 0));
              const parsedDuration = Math.round(Number(plForm.durationMinutes));
              const sortedParts = ALL_PARTS.filter((p) => plForm.selectedParts.includes(p));
              if (sortedParts.length === 0) return;
              const isFull = sortedParts.length === ALL_PARTS.length;
              const isListeningAll =
                sortedParts.length === LISTENING_PARTS.length &&
                LISTENING_PARTS.every((p) => sortedParts.includes(p));
              const isReadingAll =
                sortedParts.length === READING_PARTS.length &&
                READING_PARTS.every((p) => sortedParts.includes(p));
              const derivedPart: PracticeScope = isFull
                ? 'Full Test (L&R)'
                : isListeningAll
                ? 'Listening (P1–P4)'
                : isReadingAll
                ? 'Reading (P5–P7)'
                : sortedParts[0];
              const storeSelectedParts =
                !isFull && !isListeningAll && !isReadingAll && sortedParts.length > 1
                  ? sortedParts
                  : undefined;

              onAddPracticeLog({
                date: plForm.date,
                testSet: resolvedSet,
                testNo: plForm.testNo.trim() || undefined,
                part: derivedPart,
                selectedParts: storeSelectedParts,
                questionsPracticed: questions,
                wrongCount: wrong,
                durationMinutes: parsedDuration > 0 ? parsedDuration : undefined,
                notes: plForm.notes.trim() || undefined,
              });
              onClose();
            }}
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              Ghi nhận nhanh số câu bạn luyện hôm nay theo bộ đề — hệ thống tự hiển thị lên Lịch Practice Log và cộng vào thống kê từng Part.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Ngày luyện *</label>
                <input
                  type="date"
                  required
                  value={plForm.date}
                  onChange={(e) => setPlForm({ ...plForm, date: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Bộ đề *</label>
                <select
                  value={plForm.selectedPreset}
                  onChange={(e) => setPlForm({ ...plForm, selectedPreset: e.target.value })}
                  className={INPUT_CLS}
                >
                  {TOEIC_TEST_SETS.map((set) => (
                    <option key={set} value={set}>
                      {set}
                    </option>
                  ))}
                  <option value="__custom__">Tự nhập bộ đề khác...</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Đề số / Chi tiết (tùy chọn)</label>
                <input
                  type="text"
                  value={plForm.testNo}
                  onChange={(e) => setPlForm({ ...plForm, testNo: e.target.value })}
                  placeholder="vd: Test 03"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            {plForm.selectedPreset === '__custom__' && (
              <div>
                <label className={LABEL_CLS}>Nhập tên bộ đề tùy chỉnh *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={plForm.customTestSet}
                  onChange={(e) => setPlForm({ ...plForm, customTestSet: e.target.value })}
                  placeholder="vd: Hacker TOEIC 3, Economy Vol 5, Đề cô gửi..."
                  className={INPUT_CLS}
                />
              </div>
            )}

            {(() => {
              const sortedParts = ALL_PARTS.filter((p) => plForm.selectedParts.includes(p));
              const isFull = sortedParts.length === ALL_PARTS.length;
              const isListeningAll =
                sortedParts.length === LISTENING_PARTS.length &&
                LISTENING_PARTS.every((p) => sortedParts.includes(p));
              const isReadingAll =
                sortedParts.length === READING_PARTS.length &&
                READING_PARTS.every((p) => sortedParts.includes(p));
              const defaultTotalQ = sortedParts.reduce((sum, p) => sum + TOEIC_PART_WEIGHTS[p], 0);
              const recommendedMin = sortedParts.reduce((sum, p) => sum + RECOMMENDED_MINUTES_BY_SCOPE[p], 0);
              const selectedLabel = formatPracticePartsLabel({
                part: isFull
                  ? 'Full Test (L&R)'
                  : isListeningAll
                  ? 'Listening (P1–P4)'
                  : isReadingAll
                  ? 'Reading (P5–P7)'
                  : sortedParts[0],
                selectedParts:
                  !isFull && !isListeningAll && !isReadingAll && sortedParts.length > 1
                    ? sortedParts
                    : undefined,
              });

              const applyParts = (nextParts: ToeicPart[]) => {
                const ordered = ALL_PARTS.filter((p) => nextParts.includes(p));
                const nextTotalQ = ordered.reduce((sum, p) => sum + TOEIC_PART_WEIGHTS[p], 0);
                setPlForm((prev) => ({
                  ...prev,
                  selectedParts: ordered,
                  questionsPracticed: nextTotalQ,
                  wrongCount: Math.min(prev.wrongCount, nextTotalQ),
                }));
              };

              const togglePart = (part: ToeicPart) => {
                const exists = plForm.selectedParts.includes(part);
                if (exists && plForm.selectedParts.length === 1) return;
                applyParts(
                  exists
                    ? plForm.selectedParts.filter((p) => p !== part)
                    : [...plForm.selectedParts, part]
                );
              };

              const presets: { label: string; sub: string; active: boolean; parts: ToeicPart[] }[] = [
                { label: 'Full Test (L&R)', sub: '200 câu', active: isFull, parts: [...ALL_PARTS] },
                { label: 'Listening (P1–P4)', sub: '100 câu', active: isListeningAll, parts: [...LISTENING_PARTS] },
                { label: 'Reading (P5–P7)', sub: '100 câu', active: isReadingAll, parts: [...READING_PARTS] },
              ];

              return (
                <>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-600">
                        Chọn Part đã luyện * <span className="font-normal text-slate-400">(có thể chọn nhiều Part cùng lúc)</span>
                      </label>
                      <span className="text-[11px] font-semibold text-[#1155c7] tabular-nums">
                        {selectedLabel} · {defaultTotalQ} câu chuẩn
                      </span>
                    </div>

                    {/* Quick group shortcuts */}
                    <div className="grid grid-cols-3 gap-2">
                      {presets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyParts(preset.parts)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                            preset.active
                              ? 'border-[#196eef] bg-[#196eef] text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#196eef]/50 hover:bg-[#eef6ff]'
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">{preset.label}</div>
                          <div className={`text-[11px] tabular-nums ${preset.active ? 'text-white/85' : 'text-slate-500'}`}>
                            {preset.sub}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Individual multi-select Part 1–7 buttons */}
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {ALL_PARTS.map((p) => {
                        const active = plForm.selectedParts.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => togglePart(p)}
                            aria-pressed={active}
                            className={`relative rounded-xl border px-2 py-2 text-center transition-colors ${
                              active
                                ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7]'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {active && (
                              <span className="absolute top-1 right-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#196eef] text-white">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            <div className="text-xs font-bold leading-tight">{p.replace('Part ', 'P')}</div>
                            <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                              {TOEIC_PART_WEIGHTS[p]} câu
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={LABEL_CLS}>Số câu đã làm *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={500}
                        value={plForm.questionsPracticed}
                        onChange={(e) =>
                          setPlForm({
                            ...plForm,
                            questionsPracticed: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className={`${INPUT_CLS} tabular-nums font-semibold`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Số câu sai chưa ghi sổ</label>
                      <input
                        type="number"
                        min={0}
                        max={plForm.questionsPracticed}
                        value={plForm.wrongCount}
                        onChange={(e) =>
                          setPlForm({
                            ...plForm,
                            wrongCount: Math.max(
                              0,
                              Math.min(plForm.questionsPracticed, Number(e.target.value) || 0)
                            ),
                          })
                        }
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Để 0 nếu nhập từng lỗi riêng để tránh trùng.
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-xs font-semibold text-slate-600">Thời gian làm (phút)</label>
                        <button
                          type="button"
                          onClick={() =>
                            setPlForm({
                              ...plForm,
                              durationMinutes: String(recommendedMin),
                            })
                          }
                          className="text-[11px] font-semibold text-[#196eef] hover:underline whitespace-nowrap"
                        >
                          Chuẩn {recommendedMin}p
                        </button>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={360}
                        value={plForm.durationMinutes}
                        onChange={(e) =>
                          setPlForm({
                            ...plForm,
                            durationMinutes: e.target.value,
                          })
                        }
                        placeholder={`vd: ${recommendedMin}`}
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                      {Number(plForm.durationMinutes) > 0 && plForm.questionsPracticed > 0 ? (
                        <p className="mt-1 text-[11px] font-medium text-[#197a54] tabular-nums">
                          ~{Math.round((Number(plForm.durationMinutes) * 60) / plForm.questionsPracticed)} giây/câu
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-slate-500">Tùy chọn, dùng để đo tốc độ thật.</p>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            <div>
              <label className={LABEL_CLS}>Ghi chú buổi luyện (tùy chọn)</label>
              <input
                type="text"
                value={plForm.notes}
                onChange={(e) => setPlForm({ ...plForm, notes: e.target.value })}
                placeholder="vd: Làm bấm giờ 75p Reading, còn dư 5p soát lại Part 5"
                className={INPUT_CLS}
              />
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]"
              >
                Lưu vào Practice Log
              </button>
            </div>
          </form>
        )}

        {kind === 'practice' && practiceTab === 'manual' && (
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onSavePracticeStats(pStats);
              onClose();
            }}
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              Chỉnh sửa trực tiếp tổng số câu tích lũy theo từng Part nếu bạn muốn điều chỉnh lại mốc lịch sử trước đây.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Part</th>
                    <th className="py-2 px-3">Tổng câu đã luyện</th>
                    <th className="py-2 pl-3">Câu sai lịch sử (chưa ghi sổ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {pStats.map((row, idx) => (
                    <tr key={row.part}>
                      <td className="py-2 pr-3 font-semibold text-slate-800">{row.part}</td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          value={row.practiced}
                          onChange={(e) => {
                            const copy = [...pStats];
                            copy[idx] = { ...row, practiced: Math.max(0, Number(e.target.value) || 0) };
                            setPStats(copy);
                          }}
                          className={`${INPUT_CLS} tabular-nums`}
                        />
                      </td>
                      <td className="py-2 pl-3">
                        <input
                          type="number"
                          min={0}
                          value={row.baselineWrong}
                          onChange={(e) => {
                            const copy = [...pStats];
                            copy[idx] = { ...row, baselineWrong: Math.max(0, Number(e.target.value) || 0) };
                            setPStats(copy);
                          }}
                          className={`${INPUT_CLS} tabular-nums`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#196eef] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7]">
                Lưu số liệu
              </button>
            </div>
          </form>
        )}

        {/* FULL TEST SCORE FORM */}
        {kind === 'score' && (() => {
          const preview = calculateFullTestScore(scoreForm.listeningCorrect, scoreForm.readingCorrect);
          const resolvedScoreSet =
            scoreForm.selectedPreset === '__custom__'
              ? scoreForm.customTestSet.trim()
              : scoreForm.selectedPreset;
          const matchingLogExists = practiceLogs.some(
            (l) =>
              l.date === scoreForm.date &&
              l.testSet === resolvedScoreSet &&
              l.part === 'Full Test (L&R)'
          );

          return (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!resolvedScoreSet) return;
                onAddFullTestScore(
                  {
                    date: scoreForm.date,
                    testSet: resolvedScoreSet,
                    testNo: scoreForm.testNo.trim() || undefined,
                    listeningCorrect: Math.max(0, Math.min(100, Math.round(Number(scoreForm.listeningCorrect) || 0))),
                    readingCorrect: Math.max(0, Math.min(100, Math.round(Number(scoreForm.readingCorrect) || 0))),
                    notes: scoreForm.notes.trim() || undefined,
                  },
                  scoreForm.alsoLogPractice
                );
                onClose();
              }}
            >
              <div className="rounded-xl border border-amber-300/70 bg-[#FEF08A]/55 px-3.5 py-2.5 text-xs text-[#713f12] leading-relaxed flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-[#a16207] shrink-0 mt-0.5" />
                <span>
                  Nhập số câu Listening &amp; Reading đúng để tự động quy đổi điểm và lưu vào biểu đồ tiến độ.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLS}>Ngày làm đề *</label>
                  <input
                    type="date"
                    required
                    value={scoreForm.date}
                    onChange={(e) => setScoreForm({ ...scoreForm, date: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Bộ đề *</label>
                  <select
                    value={scoreForm.selectedPreset}
                    onChange={(e) => setScoreForm({ ...scoreForm, selectedPreset: e.target.value })}
                    className={INPUT_CLS}
                  >
                    {TOEIC_TEST_SETS.map((set) => (
                      <option key={set} value={set}>
                        {set}
                      </option>
                    ))}
                    <option value="__custom__">Tự nhập bộ đề khác...</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Đề số (tùy chọn)</label>
                  <input
                    type="text"
                    value={scoreForm.testNo}
                    onChange={(e) => setScoreForm({ ...scoreForm, testNo: e.target.value })}
                    placeholder="vd: Test 01"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              {scoreForm.selectedPreset === '__custom__' && (
                <div>
                  <label className={LABEL_CLS}>Nhập tên bộ đề tùy chỉnh *</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={scoreForm.customTestSet}
                    onChange={(e) => setScoreForm({ ...scoreForm, customTestSet: e.target.value })}
                    placeholder="vd: Hacker TOEIC 3, Economy Vol 5..."
                    className={INPUT_CLS}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border-2 border-[#F4A7D2] bg-[#F4A7D2]/20 p-3.5">
                  <label className="block text-xs font-semibold text-[#831843] mb-1.5">
                    Số câu Listening đúng (0–100) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100}
                    value={scoreForm.listeningCorrect}
                    onChange={(e) =>
                      setScoreForm({
                        ...scoreForm,
                        listeningCorrect: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className={`${INPUT_CLS} tabular-nums font-bold text-[#831843] border-[#F4A7D2] focus:border-[#db2777]`}
                  />
                  <div className="mt-2 flex items-baseline justify-between text-xs">
                    <span className="text-[#9d174d]">Mốc: {preview.listening.bandLabel} câu</span>
                    <span className="font-bold text-[#831843] tabular-nums">
                      ~{preview.listening.estimated}đ ({preview.listening.min}–{preview.listening.max})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-[#2EAD7B]/70 bg-[#2EAD7B]/12 p-3.5">
                  <label className="block text-xs font-semibold text-[#14532d] mb-1.5">
                    Số câu Reading đúng (0–100) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100}
                    value={scoreForm.readingCorrect}
                    onChange={(e) =>
                      setScoreForm({
                        ...scoreForm,
                        readingCorrect: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className={`${INPUT_CLS} tabular-nums font-bold text-[#14532d] border-[#2EAD7B]/60 focus:border-[#2EAD7B]`}
                  />
                  <div className="mt-2 flex items-baseline justify-between text-xs">
                    <span className="text-[#197a54]">Mốc: {preview.reading.bandLabel} câu</span>
                    <span className="font-bold text-[#14532d] tabular-nums">
                      ~{preview.reading.estimated}đ ({preview.reading.min}–{preview.reading.max})
                    </span>
                  </div>
                </div>
              </div>

              {/* Estimated Total Score Preview (Solid pastel lavender, no gradient) */}
              <div className="rounded-2xl border-2 border-[#BCA4FF] bg-[#BCA4FF]/22 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#BCA4FF] text-[#2e1065] shrink-0">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#4c1d95]">Tổng điểm ước tính (L + R)</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      Khung quy đổi tham khảo: {preview.totalMin} – {preview.totalMax} điểm
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-3xl font-extrabold text-[#4c1d95]">~{preview.totalEstimated}</span>
                  <span className="text-xs font-semibold text-slate-500 ml-1">/ 990</span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scoreForm.alsoLogPractice}
                  onChange={(e) => setScoreForm({ ...scoreForm, alsoLogPractice: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2EAD7B] focus:ring-[#2EAD7B]"
                />
                <span>
                  <strong className="font-semibold text-slate-900">
                    Đồng thời cộng 200 câu này vào Practice Log &amp; thống kê Part
                  </strong>
                  {matchingLogExists && (
                    <span className="block text-[11px] text-[#854d0e] mt-0.5">
                      Lưu ý: Ngày và bộ đề này đã có một buổi Full Test trong Practice Log — bỏ chọn nếu bạn không muốn tính trùng câu.
                    </span>
                  )}
                </span>
              </label>

              <div>
                <label className={LABEL_CLS}>Nhận xét nhanh sau đề (tùy chọn)</label>
                <input
                  type="text"
                  value={scoreForm.notes}
                  onChange={(e) => setScoreForm({ ...scoreForm, notes: e.target.value })}
                  placeholder="vd: Hụt 5 câu cuối Part 7, cần tăng tốc đọc bảng biểu"
                  className={INPUT_CLS}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2EAD7B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#238e64] transition-colors"
                >
                  Lưu điểm Full Test
                </button>
              </div>
            </form>
          );
        })()}
      </div>
    </div>
  );
};
