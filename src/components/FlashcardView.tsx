import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { ParaphraseItem, VocabItem } from '../types/toeic';
import {
  getTodayStr,
  getVocabMastery,
  isVocabDue,
  previewIntervalLabel,
  type SrsQuality,
} from '../utils/srs';
import { playSoftSound, speakEnglish } from '../utils/speech';
import { translateEtymologyStructureVi } from '../utils/freeEtymology';
import { PixelFishMascot } from './PixelFishMascot';
import { SeaCreatureSticker } from './SeaCreatureSticker';

export type FlashcardMode = 'flashcard' | 'cloze' | 'match' | 'audio';

const SESSION_BATCH_SIZE = 20;

interface FlashcardViewProps {
  vocabItems: VocabItem[];
  paraphrases: ParaphraseItem[];
  initialMode?: FlashcardMode;
  initialUnit?: string;
  onRateVocab: (id: string, quality: SrsQuality) => void;
  onCelebrate: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getClozeTarget(item: VocabItem): string {
  return (item.clozeTarget?.trim() || item.word).trim();
}

function normalizeAnswer(str: string): string {
  return str.trim().replace(/\s+/g, ' ').toLowerCase();
}

function maskWordInSentence(sentence: string, target: string): string {
  if (!sentence || !target) return `The word means: _____`;
  const cleanTarget = target.trim();
  const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const exactRegex = new RegExp(`(?<![a-zA-Z])${escaped}(?![a-zA-Z])`, 'i');
  if (exactRegex.test(sentence)) return sentence.replace(exactRegex, '_____');
  // Fallback for inflected single-word forms (e.g., postpone -> postponed)
  if (!/\s/.test(cleanTarget)) {
    const inflectRegex = new RegExp(`\\b${escaped}[a-z]*\\b`, 'i');
    if (inflectRegex.test(sentence)) return sentence.replace(inflectRegex, '_____');
  }
  return `${sentence} (_____)`;
}

export const FlashcardView: React.FC<FlashcardViewProps> = ({
  vocabItems,
  paraphrases,
  initialMode = 'flashcard',
  initialUnit = 'ALL',
  onRateVocab,
  onCelebrate,
}) => {
  const [mode, setMode] = useState<FlashcardMode>(initialMode);
  const [deckFilter, setDeckFilter] = useState<'DUE' | 'ALL' | 'HARD'>('DUE');
  const [unitFilter, setUnitFilter] = useState<string>(initialUnit);
  const [soundOn, setSoundOn] = useState(true);

  const today = getTodayStr();

  const availableUnits = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    for (const v of vocabItems) {
      if (v.unit) counts.set(v.unit, (counts.get(v.unit) || 0) + 1);
      else unassigned++;
    }
    const ordered = [...counts.keys()].sort();
    return { ordered, counts, unassigned };
  }, [vocabItems]);

  const scopedVocab = useMemo(() => {
    if (unitFilter === 'ALL') return vocabItems;
    if (unitFilter === 'UNASSIGNED') return vocabItems.filter((v) => !v.unit);
    return vocabItems.filter((v) => v.unit === unitFilter);
  }, [vocabItems, unitFilter]);

  const stats = useMemo(() => {
    const due = scopedVocab.filter((v) => isVocabDue(v.srs, today)).length;
    const mastered = scopedVocab.filter((v) => getVocabMastery(v.srs) === 'Mastered').length;
    const hard = scopedVocab.filter((v) => v.srs.lapses > 0 || v.srs.easeFactor < 2.35).length;
    return { due, mastered, hard, total: scopedVocab.length };
  }, [scopedVocab, today]);

  // --- FLASHCARD STATE ---
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [combo, setCombo] = useState(0);
  const [sessionDone, setSessionDone] = useState(0);
  const [mascotMood, setMascotMood] = useState<'idle' | 'cheer'>('idle');

  const buildQueue = useCallback(
    (filter: 'DUE' | 'ALL' | 'HARD', pool: VocabItem[] = scopedVocab) => {
      let list = pool;
      if (filter === 'DUE') list = pool.filter((v) => isVocabDue(v.srs, today));
      else if (filter === 'HARD') list = pool.filter((v) => v.srs.lapses > 0 || v.srs.easeFactor < 2.35);
      setQueueIds(shuffle(list.map((v) => v.id)).slice(0, SESSION_BATCH_SIZE));
      setFlipped(false);
      setShowHint(false);
      setSessionDone(0);
      setCombo(0);
    },
    [scopedVocab, today]
  );

  useEffect(() => {
    buildQueue(deckFilter, scopedVocab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckFilter, unitFilter]);

  // Keep queue in sync on first load
  useEffect(() => {
    if (queueIds.length === 0 && sessionDone === 0 && scopedVocab.length > 0 && deckFilter === 'DUE') {
      const due = scopedVocab.filter((v) => isVocabDue(v.srs, today)).map((v) => v.id);
      if (due.length > 0) setQueueIds(shuffle(due).slice(0, SESSION_BATCH_SIZE));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedVocab.length]);

  const currentCard = queueIds.length > 0 ? vocabItems.find((v) => v.id === queueIds[0]) || null : null;

  const triggerCheer = useCallback(() => {
    setMascotMood('cheer');
    window.setTimeout(() => setMascotMood('idle'), 700);
  }, []);

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setFlipped((f) => !f);
    playSoftSound('flip', soundOn);
  }, [currentCard, soundOn]);

  const handleRate = useCallback(
    (quality: SrsQuality) => {
      if (!currentCard || !flipped) return;
      onRateVocab(currentCard.id, quality);

      const rest = queueIds.slice(1);
      if (quality === 1) {
        // Re-insert soon for active recall within the same session
        const insertAt = Math.min(2, rest.length);
        rest.splice(insertAt, 0, currentCard.id);
        setQueueIds(rest);
        setCombo(0);
        playSoftSound('oops', soundOn);
      } else {
        setQueueIds(rest);
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setSessionDone((d) => d + 1);
        triggerCheer();
        if (rest.length === 0 || nextCombo % 5 === 0) {
          playSoftSound('celebrate', soundOn);
          onCelebrate();
        } else {
          playSoftSound('good', soundOn);
        }
      }
      setFlipped(false);
      setShowHint(false);
    },
    [currentCard, flipped, queueIds, combo, soundOn, onRateVocab, onCelebrate, triggerCheer]
  );

  // Keyboard shortcuts for Flashcard mode
  useEffect(() => {
    if (mode !== 'flashcard' || !currentCard) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key.toLowerCase() === 'a') {
        speakEnglish(currentCard.word, 'en-US');
      } else if (e.key.toLowerCase() === 'h' && !flipped) {
        setShowHint(true);
      } else if (flipped) {
        if (e.key === '1') handleRate(1);
        else if (e.key === '2') handleRate(3);
        else if (e.key === '3') handleRate(4);
        else if (e.key === '4') handleRate(5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, currentCard, flipped, handleFlip, handleRate]);

  // --- CLOZE RECALL STATE ---
  const [clozeList, setClozeList] = useState<VocabItem[]>([]);
  const [clozeIdx, setClozeIdx] = useState(0);
  const [clozeInput, setClozeInput] = useState('');
  const [clozeResult, setClozeResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [clozeHint, setClozeHint] = useState(false);

  const startCloze = useCallback(() => {
    const pool = scopedVocab.length > 0 ? scopedVocab : vocabItems;
    setClozeList(shuffle(pool).slice(0, 8));
    setClozeIdx(0);
    setClozeInput('');
    setClozeResult('idle');
    setClozeHint(false);
  }, [scopedVocab, vocabItems]);

  // --- PARAPHRASE MATCH STATE ---
  interface MatchTile {
    uid: string;
    pairId: string;
    side: 'left' | 'right';
    text: string;
  }
  const [matchTiles, setMatchTiles] = useState<MatchTile[]>([]);
  const [selectedTile, setSelectedTile] = useState<MatchTile | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<string[]>([]);
  const [matchStart, setMatchStart] = useState<number>(Date.now());
  const [matchElapsed, setMatchElapsed] = useState<number>(0);

  const startMatch = useCallback(() => {
    const picked = shuffle(paraphrases).slice(0, 6);
    const lefts: MatchTile[] = picked.map((p) => ({
      uid: `L-${p.id}`,
      pairId: p.id,
      side: 'left',
      text: p.expression,
    }));
    const rights: MatchTile[] = picked.map((p) => ({
      uid: `R-${p.id}`,
      pairId: p.id,
      side: 'right',
      text: p.paraphrase.split('/')[0].trim(),
    }));
    setMatchTiles(shuffle([...lefts, ...rights]));
    setSelectedTile(null);
    setMatchedPairs([]);
    setWrongPair([]);
    setMatchStart(Date.now());
    setMatchElapsed(0);
  }, [paraphrases]);

  useEffect(() => {
    if (mode !== 'match' || matchTiles.length === 0 || matchedPairs.length === matchTiles.length / 2) return;
    const timer = window.setInterval(() => {
      setMatchElapsed(Math.floor((Date.now() - matchStart) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [mode, matchTiles.length, matchedPairs.length, matchStart]);

  // --- AUDIO QUIZ STATE ---
  const [audioList, setAudioList] = useState<VocabItem[]>([]);
  const [audioIdx, setAudioIdx] = useState(0);
  const [audioOptions, setAudioOptions] = useState<VocabItem[]>([]);
  const [audioPicked, setAudioPicked] = useState<string | null>(null);
  const [audioScore, setAudioScore] = useState(0);

  const setupAudioQuestion = useCallback(
    (list: VocabItem[], idx: number) => {
      const target = list[idx];
      if (!target) return;
      const distractors = shuffle(vocabItems.filter((v) => v.id !== target.id)).slice(0, 3);
      setAudioOptions(shuffle([target, ...distractors]));
      setAudioPicked(null);
      window.setTimeout(() => speakEnglish(target.word, 'en-US', 0.92), 180);
    },
    [vocabItems]
  );

  const startAudioQuiz = useCallback(() => {
    const pool = scopedVocab.length > 0 ? scopedVocab : vocabItems;
    const list = shuffle(pool).slice(0, 8);
    setAudioList(list);
    setAudioIdx(0);
    setAudioScore(0);
    setupAudioQuestion(list, 0);
  }, [scopedVocab, vocabItems, setupAudioQuestion]);

  const switchMode = (next: FlashcardMode) => {
    setMode(next);
    if (next === 'cloze') startCloze();
    if (next === 'match') startMatch();
    if (next === 'audio') startAudioQuiz();
  };

  useEffect(() => {
    if (initialMode === 'match') startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const handleClozeCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const item = clozeList[clozeIdx];
    if (!item || clozeResult !== 'idle') return;
    if (!clozeInput.trim()) return;
    const target = getClozeTarget(item);
    const isOk = normalizeAnswer(clozeInput) === normalizeAnswer(target);
    setClozeResult(isOk ? 'correct' : 'wrong');
    onRateVocab(item.id, isOk ? 4 : 1);
    playSoftSound(isOk ? 'good' : 'oops', soundOn);
    if (isOk) {
      speakEnglish(target);
      if (clozeIdx + 1 === clozeList.length) onCelebrate();
    }
  };

  const handleTileClick = (tile: MatchTile) => {
    if (matchedPairs.includes(tile.pairId) || wrongPair.length > 0) return;
    if (selectedTile?.uid === tile.uid) {
      setSelectedTile(null);
      return;
    }
    if (!selectedTile) {
      setSelectedTile(tile);
      playSoftSound('pop', soundOn);
      return;
    }
    if (selectedTile.pairId === tile.pairId && selectedTile.side !== tile.side) {
      const nextMatched = [...matchedPairs, tile.pairId];
      setMatchedPairs(nextMatched);
      setSelectedTile(null);
      playSoftSound(nextMatched.length === matchTiles.length / 2 ? 'celebrate' : 'good', soundOn);
      if (nextMatched.length === matchTiles.length / 2) onCelebrate();
    } else {
      setWrongPair([selectedTile.uid, tile.uid]);
      setSelectedTile(null);
      playSoftSound('oops', soundOn);
      window.setTimeout(() => setWrongPair([]), 450);
    }
  };

  const handleAudioPick = (choice: VocabItem) => {
    const target = audioList[audioIdx];
    if (!target || audioPicked) return;
    setAudioPicked(choice.id);
    const isOk = choice.id === target.id;
    onRateVocab(target.id, isOk ? 4 : 1);
    if (isOk) {
      setAudioScore((s) => s + 1);
      playSoftSound(audioIdx + 1 === audioList.length ? 'celebrate' : 'good', soundOn);
      if (audioIdx + 1 === audioList.length) onCelebrate();
    } else {
      playSoftSound('oops', soundOn);
    }
  };

  const totalSession = sessionDone + queueIds.length;
  const sessionPct = totalSession > 0 ? Math.round((sessionDone / totalSession) * 100) : 100;

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Mode Switcher */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#d8cbff] p-5">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="jellyLav" size={26} float />
          <SeaCreatureSticker kind="shell" size={18} />
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">06. Flashcards</h1>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              Đến hạn: <strong className="text-[#e86007]">{stats.due.toLocaleString('vi-VN')}</strong> · Hay quên:{' '}
              <strong className="text-slate-900">{stats.hard.toLocaleString('vi-VN')}</strong> · Thành thạo:{' '}
              <strong className="text-emerald-700">{stats.mastered.toLocaleString('vi-VN')}/{stats.total.toLocaleString('vi-VN')}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'flashcard', label: 'Lật thẻ' },
                  { id: 'cloze', label: 'Điền từ' },
                  { id: 'match', label: 'Ghép thẻ Paraphrase' },
                  { id: 'audio', label: 'Nghe chọn nghĩa' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchMode(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === m.id ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label={soundOn ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
              title={soundOn ? 'Đang bật hiệu ứng âm thanh' : 'Đang tắt hiệu ứng âm thanh'}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:text-[#196eef] transition-colors"
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </section>

      {/* MODE 1: 3D FLASHCARD */}
      {mode === 'flashcard' && (
        <section className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col items-center">
          {/* Deck filter + Unit filter + progress */}
          <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-2.5 mb-4">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'DUE', label: `Cần ôn (${stats.due.toLocaleString('vi-VN')})` },
                  { id: 'HARD', label: `Hay quên (${stats.hard.toLocaleString('vi-VN')})` },
                  { id: 'ALL', label: `Tất cả (${stats.total.toLocaleString('vi-VN')})` },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDeckFilter(d.id)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    deckFilter === d.id
                      ? 'bg-[#eef6ff] text-[#1155c7] font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600 tabular-nums">
              {availableUnits.ordered.length > 0 && (
                <select
                  value={unitFilter}
                  onChange={(e) => setUnitFilter(e.target.value)}
                  aria-label="Lọc bộ thẻ theo Unit"
                  className="max-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-[#196eef] focus:outline-none"
                >
                  <option value="ALL">Tất cả Unit</option>
                  {availableUnits.ordered.map((u) => (
                    <option key={u} value={u}>
                      {u} ({availableUnits.counts.get(u) || 0})
                    </option>
                  ))}
                  {availableUnits.unassigned > 0 && (
                    <option value="UNASSIGNED">Tự thêm / Khác ({availableUnits.unassigned})</option>
                  )}
                </select>
              )}
              {combo >= 2 && <span className="text-[#e86007] font-semibold">Combo {combo}×</span>}
              <span>
                {sessionDone}/{totalSession} thẻ
              </span>
            </div>
          </div>

          <div className="w-full max-w-xl h-2 rounded-full bg-slate-100 overflow-hidden mb-6">
            <div
              className="h-full rounded-full bg-[#196eef] transition-all duration-300"
              style={{ width: `${sessionPct}%` }}
            />
          </div>

          {!currentCard ? (
            <div className="py-12 text-center flex flex-col items-center max-w-md">
              <PixelFishMascot size={78} mood={stats.total === 0 ? 'idle' : 'cheer'} />
              <h2 className="font-borel text-2xl text-[#1155c7] mt-4">
                {stats.total === 0 ? 'Chưa có thẻ từ vựng nào' : 'Hoàn thành xuất sắc!'}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {stats.total === 0
                  ? 'Hãy tự nhập từ vựng rút ra từ lỗi sai của bạn ở mục Kho từ vựng hoặc đẩy trực tiếp từ Sổ lỗi Listening/Reading để luyện Flashcards.'
                  : sessionDone > 0
                  ? stats.due > 0 && deckFilter === 'DUE'
                    ? `Bạn vừa hoàn thành lượt ${sessionDone} thẻ! Còn ${stats.due.toLocaleString('vi-VN')} thẻ đến hạn trong bộ lọc này.`
                    : `Bạn vừa ôn xong ${sessionDone} thẻ từ vựng. Thuật toán thông minh đã tự động hẹn lịch nhắc lại đúng lúc bạn sắp quên.`
                  : 'Không có thẻ nào trong bộ lọc này. Bạn có thể chọn “Tất cả” hoặc đổi Unit để ôn củng cố thêm.'}
              </p>
              {stats.total > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (stats.due > 0 && deckFilter === 'DUE') {
                      buildQueue('DUE', scopedVocab);
                    } else {
                      setDeckFilter('ALL');
                      buildQueue('ALL', scopedVocab);
                    }
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>
                    {stats.due > 0 && deckFilter === 'DUE'
                      ? `Học tiếp ${Math.min(SESSION_BATCH_SIZE, stats.due)} thẻ`
                      : 'Ôn lại toàn bộ bộ thẻ'}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* 3D Flip Card */}
              <div className="perspective-1200 w-full max-w-xl">
                <div
                  onClick={handleFlip}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleFlip();
                  }}
                  aria-label="Lật thẻ flashcard"
                  className={`flashcard-inner preserve-3d relative w-full min-h-[340px] cursor-pointer select-none ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* FRONT */}
                  <div className="backface-hidden absolute inset-0 rounded-2xl border border-[#196eef]/20 bg-white p-7 sm:p-9 shadow-md flex flex-col justify-between">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {currentCard.unit ? `${currentCard.unit.split('·')[0].trim()} · ` : ''}
                        {currentCard.source} · {getVocabMastery(currentCard.srs)}
                      </span>
                      <span>Bấm thẻ hoặc Space để lật</span>
                    </div>

                    <div className="text-center my-auto py-4">
                      <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                        {currentCard.word}
                      </h2>
                      <p className="mt-2 text-base text-slate-500">
                        ({currentCard.pos}) {currentCard.ipa}
                      </p>

                      <div
                        className="mt-5 inline-flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => speakEnglish(currentCard.word, 'en-US')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef6ff] px-3.5 py-1.5 text-xs font-semibold text-[#1155c7] hover:bg-[#d9ebff] transition-colors"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>US</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakEnglish(currentCard.word, 'en-GB')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef6ff] px-3.5 py-1.5 text-xs font-semibold text-[#1155c7] hover:bg-[#d9ebff] transition-colors"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>UK</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakEnglish(currentCard.word, 'en-US', 0.68)}
                          className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 transition-colors"
                        >
                          0.7x
                        </button>
                      </div>

                      {showHint && currentCard.collocation && (
                        <p className="mt-4 text-sm text-[#e86007] font-medium animate-pop-in">
                          Gợi ý cụm từ: {currentCard.collocation}
                        </p>
                      )}
                    </div>

                    <div
                      className="flex items-center justify-between text-xs text-slate-500"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setShowHint((h) => !h)}
                        className="inline-flex items-center gap-1 font-medium text-[#196eef] hover:underline"
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        <span>{showHint ? 'Ẩn gợi ý' : 'Xem gợi ý (H)'}</span>
                      </button>
                      <span className="tabular-nums">EF {currentCard.srs.easeFactor}</span>
                    </div>
                  </div>

                  {/* BACK */}
                  <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-2xl border border-[#ff7b1c]/30 bg-[#fffcfa] p-7 sm:p-9 shadow-md flex flex-col justify-between overflow-y-auto">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-[#1155c7]">
                        {currentCard.word} ({currentCard.pos})
                      </span>
                      <PixelFishMascot size={30} mood={mascotMood} />
                    </div>

                    <div className="space-y-3 my-auto py-2">
                      <p className="text-2xl font-bold text-slate-900">{currentCard.meaning}</p>

                      {currentCard.collocation && (
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-900">Collocation:</span> {currentCard.collocation}
                        </p>
                      )}
                      {currentCard.synonym && (
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-900">Paraphrase:</span>{' '}
                          <span className="text-[#1155c7] font-medium">{currentCard.synonym}</span>
                        </p>
                      )}
                      {currentCard.example && (
                        <p className="text-sm italic text-slate-700 pt-1">“{currentCard.example}”</p>
                      )}
                      {currentCard.mnemonic && (
                        <div className="rounded-xl bg-[#fff3e8] px-3.5 py-2.5 text-xs leading-relaxed text-slate-800">
                          <strong className="text-[#e86007]">Mẹo nhớ:</strong> {currentCard.mnemonic}
                        </div>
                      )}
                      {(currentCard.etymologyVi || currentCard.etymology) && (
                        <div className="rounded-xl bg-[#eef6ff] px-3.5 py-2 text-[11px] leading-relaxed text-slate-700 space-y-0.5">
                          <p>
                            <strong className="text-[#1155c7]">Giải thích gốc từ:</strong>{' '}
                            {currentCard.etymologyVi || translateEtymologyStructureVi(currentCard.etymology || '')}
                          </p>
                          {currentCard.etymology && (
                            <p className="text-[10px] text-slate-500 italic">{currentCard.etymology}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-slate-500">
                      Đánh giá độ nhớ phía dưới để hệ thống lên lịch ôn tối ưu
                    </div>
                  </div>
                </div>
              </div>

              {/* Rating Buttons */}
              <div className="mt-6 w-full max-w-xl">
                {!flipped ? (
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="w-full rounded-xl bg-[#196eef] py-3 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors"
                  >
                    Lật xem đáp án (Space)
                  </button>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { q: 1 as SrsQuality, key: '1', label: 'Quên rồi', cls: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100' },
                        { q: 3 as SrsQuality, key: '2', label: 'Khó', cls: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' },
                        { q: 4 as SrsQuality, key: '3', label: 'Nhớ tốt', cls: 'border-[#196eef]/30 bg-[#eef6ff] text-[#1155c7] hover:bg-[#d9ebff]' },
                        { q: 5 as SrsQuality, key: '4', label: 'Rất dễ', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
                      ]
                    ).map((btn) => (
                      <button
                        key={btn.q}
                        type="button"
                        onClick={() => handleRate(btn.q)}
                        className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${btn.cls}`}
                      >
                        <div className="text-sm font-bold">{btn.key}. {btn.label}</div>
                        <div className="text-xs opacity-80 tabular-nums mt-0.5">
                          {previewIntervalLabel(currentCard.srs, btn.q)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-3 text-center text-xs text-slate-500">
                  Phím tắt: Space lật thẻ · A nghe phát âm · H gợi ý · 1–4 đánh giá
                </p>
              </div>
            </>
          )}
        </section>
      )}

      {/* MODE 2: CLOZE RECALL */}
      {mode === 'cloze' && (
        <section className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col items-center">
          {clozeList.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={72} mood="idle" />
              <h2 className="font-borel text-2xl text-[#1155c7] mt-3">Chưa có từ vựng để điền từ</h2>
              <p className="text-sm text-slate-600 mt-1">
                Hãy thêm từ vào Kho từ vựng trước để luyện tập chế độ Điền từ nhé.
              </p>
            </div>
          ) : clozeIdx >= clozeList.length ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={72} mood="cheer" />
              <h2 className="font-borel text-2xl text-[#1155c7] mt-3">Xong vòng điền từ!</h2>
              <p className="text-sm text-slate-600 mt-1">
                Kết quả gõ từ đã được đồng bộ thẳng vào lịch ôn tập.
              </p>
              <button
                type="button"
                onClick={startCloze}
                className="mt-4 rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7]"
              >
                Luyện vòng mới
              </button>
            </div>
          ) : (() => {
            const currentItem = clozeList[clozeIdx];
            const target = getClozeTarget(currentItem);
            return (
              <div className="w-full max-w-xl space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                  <span>Điền từ vào ngữ cảnh TOEIC</span>
                  <span>Câu {clozeIdx + 1}/{clozeList.length}</span>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
                  <p className="text-lg font-medium leading-relaxed text-slate-900">
                    “{maskWordInSentence(currentItem.example, target)}”
                  </p>
                  <p className="text-sm text-[#1155c7] font-semibold">
                    Nghĩa: {currentItem.meaning} ({currentItem.pos})
                  </p>
                  {clozeHint && (
                    <p className="text-xs text-[#e86007] font-medium">
                      Gợi ý chữ cái: {target.slice(0, 2)}... ({target.length} ký tự)
                    </p>
                  )}
                </div>

                <form onSubmit={handleClozeCheck} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    key={currentItem.id}
                    type="text"
                    autoFocus
                    disabled={clozeResult !== 'idle'}
                    value={clozeInput}
                    onChange={(e) => setClozeInput(e.target.value)}
                    placeholder="Gõ từ tiếng Anh còn thiếu..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-[#196eef] focus:outline-none"
                  />
                  {clozeResult === 'idle' ? (
                    <button
                      type="submit"
                      disabled={!clozeInput.trim()}
                      className="rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7] disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                    >
                      Kiểm tra
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setClozeIdx((i) => i + 1);
                        setClozeInput('');
                        setClozeResult('idle');
                        setClozeHint(false);
                      }}
                      className="rounded-xl bg-[#ff7b1c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007]"
                    >
                      Câu tiếp theo →
                    </button>
                  )}
                </form>

                {clozeResult === 'idle' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setClozeHint(true)}
                      className="text-xs font-medium text-[#196eef] hover:underline"
                    >
                      Hiện gợi ý chữ cái đầu
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setClozeIdx((i) => i + 1);
                        setClozeInput('');
                        setClozeResult('idle');
                        setClozeHint(false);
                      }}
                      className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
                    >
                      Bỏ qua câu này
                    </button>
                  </div>
                )}

                {clozeResult !== 'idle' && (
                  <div className="flex items-start gap-2.5 text-sm animate-pop-in">
                    {clozeResult === 'correct' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className={`font-semibold ${clozeResult === 'correct' ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {clozeResult === 'correct'
                          ? `Chính xác! ${target}`
                          : `Đáp án đúng là: ${target}`}
                        {normalizeAnswer(target) !== normalizeAnswer(currentItem.word) && (
                          <span className="ml-1.5 font-normal text-xs text-slate-500">
                            (từ gốc: {currentItem.word})
                          </span>
                        )}
                      </p>
                      {currentItem.mnemonic && (
                        <p className="text-xs text-slate-600 mt-1">Mẹo nhớ: {currentItem.mnemonic}</p>
                      )}
                      {(currentItem.etymologyVi || currentItem.etymology) && (
                        <p className="text-[11px] text-[#1155c7] mt-1">
                          Giải thích gốc từ: {currentItem.etymologyVi || translateEtymologyStructureVi(currentItem.etymology || '')}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* MODE 3: PARAPHRASE MATCH GAME */}
      {mode === 'match' && (
        <section className="glass-panel rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Ghép thẻ Paraphrase TOEIC</h2>
              <p className="text-xs text-slate-500">Chọn 2 thẻ có nghĩa tương đương nhau nhanh nhất có thể</p>
            </div>
            <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
              <span className="text-[#196eef]">
                {matchedPairs.length}/{matchTiles.length / 2} cặp
              </span>
              <span className="text-slate-700">{matchElapsed}s</span>
              <button
                type="button"
                onClick={startMatch}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#196eef] hover:text-[#196eef]"
              >
                Ván mới
              </button>
            </div>
          </div>

          {matchTiles.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={74} mood="idle" />
              <h3 className="font-borel text-2xl text-[#1155c7] mt-3">Chưa có cặp paraphrase nào</h3>
              <p className="text-sm text-slate-600 mt-1">
                Hãy thêm các cặp từ tương đương ở mục Kho từ vựng → Paraphrase để chơi ghép thẻ nhé.
              </p>
            </div>
          ) : matchedPairs.length === matchTiles.length / 2 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={76} mood="cheer" />
              <h3 className="font-borel text-2xl text-[#1155c7] mt-3">Quá đỉnh! ({matchElapsed} giây)</h3>
              <p className="text-sm text-slate-600 mt-1">Bạn đã ghép chuẩn toàn bộ {matchedPairs.length} cặp paraphrase.</p>
              <button
                type="button"
                onClick={startMatch}
                className="mt-4 rounded-xl bg-[#ff7b1c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007]"
              >
                Chơi ván tiếp theo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {matchTiles.map((tile) => {
                const isMatched = matchedPairs.includes(tile.pairId);
                const isSelected = selectedTile?.uid === tile.uid;
                const isWrong = wrongPair.includes(tile.uid);
                return (
                  <button
                    key={tile.uid}
                    type="button"
                    disabled={isMatched}
                    onClick={() => handleTileClick(tile)}
                    className={`min-h-[82px] rounded-xl border p-3.5 text-center text-sm font-semibold transition-all ${
                      isMatched
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 opacity-50'
                        : isWrong
                        ? 'border-rose-400 bg-rose-50 text-rose-700 animate-shake'
                        : isSelected
                        ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7] ring-2 ring-[#196eef]/25'
                        : tile.side === 'left'
                        ? 'border-slate-200 bg-white text-slate-900 hover:border-[#196eef]/50'
                        : 'border-[#ff7b1c]/25 bg-[#fffaf5] text-slate-800 hover:border-[#ff7b1c]/60'
                    }`}
                  >
                    {tile.text}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* MODE 4: AUDIO QUIZ */}
      {mode === 'audio' && (
        <section className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col items-center">
          {audioList.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={74} mood="idle" />
              <h2 className="font-borel text-2xl text-[#1155c7] mt-3">Chưa có từ vựng để nghe</h2>
              <p className="text-sm text-slate-600 mt-1">
                Hãy thêm ít nhất 1 từ vào Kho từ vựng để luyện Nghe chọn nghĩa nhé.
              </p>
            </div>
          ) : audioIdx >= audioList.length ? (
            <div className="py-10 text-center flex flex-col items-center">
              <PixelFishMascot size={74} mood="cheer" />
              <h2 className="font-borel text-2xl text-[#1155c7] mt-3">
                Đúng {audioScore}/{audioList.length} câu!
              </h2>
              <p className="text-sm text-slate-600 mt-1">Phản xạ nghe từ vựng của bạn đang lên tay rất nhanh.</p>
              <button
                type="button"
                onClick={startAudioQuiz}
                className="mt-4 rounded-xl bg-[#196eef] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1155c7]"
              >
                Luyện vòng mới
              </button>
            </div>
          ) : (
            <div className="w-full max-w-xl space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>Nghe phát âm &amp; chọn nghĩa đúng</span>
                <span>
                  Câu {audioIdx + 1}/{audioList.length} · Điểm {audioScore}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
                <button
                  type="button"
                  onClick={() => speakEnglish(audioList[audioIdx].word, 'en-US', 0.92)}
                  className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#196eef] text-white hover:bg-[#1155c7] transition-colors shadow-md"
                  aria-label="Phát âm lại"
                >
                  <Volume2 className="h-7 w-7" />
                </button>
                <div className="mt-3 flex items-center justify-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => speakEnglish(audioList[audioIdx].word, 'en-GB', 0.92)}
                    className="font-medium text-[#196eef] hover:underline"
                  >
                    Nghe giọng UK
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(audioList[audioIdx].word, 'en-US', 0.68)}
                    className="font-medium text-[#e86007] hover:underline"
                  >
                    Nghe chậm 0.7x
                  </button>
                </div>
                {audioPicked && (
                  <p className="mt-4 text-xl font-bold text-slate-900 animate-pop-in">
                    {audioList[audioIdx].word}{' '}
                    <span className="text-sm font-normal text-slate-500">{audioList[audioIdx].ipa}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {audioOptions.map((opt) => {
                  const target = audioList[audioIdx];
                  const isPicked = audioPicked === opt.id;
                  const isCorrect = opt.id === target.id;
                  let cls = 'border-slate-200 bg-white text-slate-800 hover:border-[#196eef]';
                  if (audioPicked) {
                    if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                    else if (isPicked) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                    else cls = 'border-slate-200 bg-white/70 text-slate-400';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(audioPicked)}
                      onClick={() => handleAudioPick(opt)}
                      className={`rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                    >
                      {opt.meaning}
                    </button>
                  );
                })}
              </div>

              {audioPicked && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const next = audioIdx + 1;
                      setAudioIdx(next);
                      if (next < audioList.length) setupAudioQuestion(audioList, next);
                    }}
                    className="rounded-xl bg-[#ff7b1c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e86007]"
                  >
                    Câu tiếp theo →
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
