import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { ParaphraseItem, ToeicPart, VocabItem, VocabMastery } from '../types/toeic';
import { ALL_PARTS } from '../data/constants';
import { formatShortDate, getTodayStr, getVocabMastery, isVocabDue } from '../utils/srs';
import { speakEnglish } from '../utils/speech';
import { lookupFreeRootMnemonic } from '../utils/freeMnemonic';
import {
  breakdownDepthScore,
  getEtymonlineUrl,
  isShallowEtymology,
  lookupOpenSourceEtymology,
  translateEtymologyStructureVi,
} from '../utils/freeEtymology';
import { SeaCreatureSticker } from './SeaCreatureSticker';

const PAGE_SIZE = 50;

interface VocabBankViewProps {
  vocabItems: VocabItem[];
  paraphrases: ParaphraseItem[];
  onAddVocab: () => void;
  onEditVocab: (item: VocabItem) => void;
  onDeleteVocab: (id: string) => void;
  onPatchVocab?: (id: string, patch: Partial<VocabItem>) => void;
  onAddParaphrase: (item: Omit<ParaphraseItem, 'id'>) => void;
  onUpdateParaphrase?: (id: string, item: Omit<ParaphraseItem, 'id'>) => void;
  onDeleteParaphrase: (id: string) => void;
  onOpenFlashcards: (unit?: string) => void;
  onOpenParaphraseGame: () => void;
}

const MASTERY_META: Record<VocabMastery, { label: string; textClass: string }> = {
  New: { label: 'Từ mới', textClass: 'text-slate-600' },
  Learning: { label: 'Đang học', textClass: 'text-[#e86007]' },
  Reviewing: { label: 'Đang củng cố', textClass: 'text-[#1155c7]' },
  Mastered: { label: 'Thành thạo', textClass: 'text-emerald-700' },
};

export const VocabBankView: React.FC<VocabBankViewProps> = ({
  vocabItems,
  paraphrases,
  onAddVocab,
  onEditVocab,
  onDeleteVocab,
  onPatchVocab,
  onAddParaphrase,
  onUpdateParaphrase,
  onDeleteParaphrase,
  onOpenFlashcards,
  onOpenParaphraseGame,
}) => {
  const [subTab, setSubTab] = useState<'vocab' | 'paraphrase'>('vocab');
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [masteryFilter, setMasteryFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadingEtyId, setLoadingEtyId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const batchStopRef = useRef(false);

  // Quick-add / edit paraphrase form
  const [showParaForm, setShowParaForm] = useState(false);
  const [editingParaId, setEditingParaId] = useState<string | null>(null);
  const [paraExpr, setParaExpr] = useState('');
  const [paraEq, setParaEq] = useState('');
  const [paraPart, setParaPart] = useState<ParaphraseItem['part']>('Part 3');
  const [paraContext, setParaContext] = useState('');
  const paraFormRef = useRef<HTMLFormElement | null>(null);

  const missingEtyItems = useMemo(
    () =>
      vocabItems.filter(
        (v) =>
          !v.etymology?.trim() ||
          !v.etymologyVi?.trim() ||
          !v.mnemonic?.trim() ||
          isShallowEtymology(v.etymology, v.mnemonic)
      ),
    [vocabItems]
  );

  const enrichSingleVocab = async (item: VocabItem) => {
    if (!onPatchVocab) return;
    setLoadingEtyId(item.id);
    try {
      const local = lookupFreeRootMnemonic(item.word, item.pos, item.meaning);
      const open = await lookupOpenSourceEtymology(item.word, item.meaning);
      const patch: Partial<VocabItem> = {};
      const wasShallow = isShallowEtymology(item.etymology, item.mnemonic);
      const localMnemonic = local?.mnemonic || '';
      const openBreakdown = open?.breakdown || '';
      const bestAuto =
        breakdownDepthScore(localMnemonic) > breakdownDepthScore(openBreakdown)
          ? localMnemonic
          : openBreakdown || localMnemonic;

      if (!item.mnemonic?.trim()) {
        if (bestAuto) patch.mnemonic = bestAuto;
      } else if (
        bestAuto &&
        bestAuto !== item.mnemonic &&
        (wasShallow || breakdownDepthScore(bestAuto) > breakdownDepthScore(item.mnemonic))
      ) {
        patch.mnemonic = bestAuto;
      }
      if (open?.etymology) {
        patch.etymology = open.etymology;
        patch.etymologySource = 'wiktionary';
      } else if (local?.source && !item.etymologySource) {
        patch.etymologySource = local.source;
      }
      if (open?.etymologyVi) {
        patch.etymologyVi = open.etymologyVi;
      }
      if (Object.keys(patch).length > 0) {
        onPatchVocab(item.id, patch);
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setLoadingEtyId(null);
    }
  };

  const handleBatchEnrich = async () => {
    if (!onPatchVocab) return;
    if (batchProgress) {
      batchStopRef.current = true;
      return;
    }
    const queue = missingEtyItems.slice(0, 60);
    if (queue.length === 0) return;
    batchStopRef.current = false;
    setBatchProgress({ done: 0, total: queue.length });
    for (let i = 0; i < queue.length; i++) {
      if (batchStopRef.current) break;
      await enrichSingleVocab(queue[i]);
      setBatchProgress({ done: i + 1, total: queue.length });
      if (i + 1 < queue.length && !batchStopRef.current) {
        await new Promise((r) => window.setTimeout(r, 800));
      }
    }
    setBatchProgress(null);
  };

  const today = getTodayStr();
  const dueCount = useMemo(
    () => vocabItems.filter((v) => isVocabDue(v.srs, today)).length,
    [vocabItems, today]
  );

  const unitCounts = useMemo(() => {
    const map = new Map<string, number>();
    let unassigned = 0;
    for (const v of vocabItems) {
      if (v.unit) map.set(v.unit, (map.get(v.unit) || 0) + 1);
      else unassigned++;
    }
    return { map, unassigned };
  }, [vocabItems]);

  const availableUnits = useMemo(() => {
    return [...unitCounts.map.keys()].sort();
  }, [unitCounts]);

  const filteredVocab = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocabItems.filter((v) => {
      if (unitFilter === 'UNASSIGNED' && v.unit) return false;
      if (unitFilter !== 'ALL' && unitFilter !== 'UNASSIGNED' && v.unit !== unitFilter) return false;
      if (sourceFilter !== 'ALL' && v.source !== sourceFilter) return false;
      const mastery = getVocabMastery(v.srs);
      if (masteryFilter === 'DUE' && !isVocabDue(v.srs, today)) return false;
      if (masteryFilter !== 'ALL' && masteryFilter !== 'DUE' && mastery !== masteryFilter) return false;
      if (!q) return true;
      return (
        v.word.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        v.collocation.toLowerCase().includes(q) ||
        v.synonym.toLowerCase().includes(q) ||
        (v.unit ? v.unit.toLowerCase().includes(q) : false)
      );
    });
  }, [vocabItems, search, unitFilter, sourceFilter, masteryFilter, today]);

  const totalPages = Math.max(1, Math.ceil(filteredVocab.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageEnd = Math.min(filteredVocab.length, pageStart + PAGE_SIZE);
  const pagedVocab = useMemo(
    () => filteredVocab.slice(pageStart, pageEnd),
    [filteredVocab, pageStart, pageEnd]
  );

  const filteredPara = useMemo(() => {
    const q = search.trim().toLowerCase();
    return paraphrases.filter((p) => {
      if (!q) return true;
      return (
        p.expression.toLowerCase().includes(q) ||
        p.paraphrase.toLowerCase().includes(q) ||
        p.context.toLowerCase().includes(q)
      );
    });
  }, [paraphrases, search]);

  const resetParaForm = () => {
    setEditingParaId(null);
    setParaExpr('');
    setParaEq('');
    setParaPart('Part 3');
    setParaContext('');
    setShowParaForm(false);
  };

  const handleStartEditPara = (item: ParaphraseItem) => {
    setEditingParaId(item.id);
    setParaExpr(item.expression);
    setParaEq(item.paraphrase);
    setParaPart(item.part);
    setParaContext(item.context || '');
    setShowParaForm(true);
    window.setTimeout(() => {
      paraFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const handleSavePara = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paraExpr.trim() || !paraEq.trim()) return;
    const payload = {
      expression: paraExpr.trim(),
      paraphrase: paraEq.trim(),
      part: paraPart,
      context: paraContext.trim(),
    };
    if (editingParaId && onUpdateParaphrase) {
      onUpdateParaphrase(editingParaId, payload);
    } else {
      onAddParaphrase(payload);
    }
    resetParaForm();
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Sub-tab switcher */}
      <section className="glass-panel relative rounded-2xl border-2 border-[#d8cbff] p-5">
        <div className="hidden sm:flex items-end gap-1 absolute -top-4 right-6 z-20 pointer-events-none">
          <SeaCreatureSticker kind="seahorse" size={26} float />
          <SeaCreatureSticker kind="starfishOrange" size={18} />
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-borel text-2xl sm:text-[26px] text-[#1155c7]">03. Kho từ vựng</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Lưu từ vựng, cụm từ, họ từ và mẹo nhớ — tự động đồng bộ sang thẻ ghi nhớ
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSubTab('vocab')}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'vocab' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Từ vựng ({vocabItems.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('paraphrase')}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'paraphrase' ? 'bg-white text-[#196eef] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paraphrase ({paraphrases.length})
              </button>
            </div>
            {subTab === 'vocab' ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenFlashcards(unitFilter !== 'UNASSIGNED' ? unitFilter : 'ALL')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors whitespace-nowrap shrink-0"
                >
                  <Layers className="h-4 w-4" />
                  <span>
                    {unitFilter !== 'ALL' && unitFilter !== 'UNASSIGNED'
                      ? `Ôn ${unitFilter.split('·')[0].trim()}`
                      : `Ôn tập (${dueCount.toLocaleString('vi-VN')})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onAddVocab}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm từ</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenParaphraseGame}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff7b1c] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#e86007] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Chơi ghép đôi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showParaForm && editingParaId) {
                      resetParaForm();
                    } else if (showParaForm) {
                      resetParaForm();
                    } else {
                      setEditingParaId(null);
                      setParaExpr('');
                      setParaEq('');
                      setParaPart('Part 3');
                      setParaContext('');
                      setShowParaForm(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#196eef] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm cặp từ</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & filters */}
        <div className="mt-4 pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={subTab === 'vocab' ? 'Tìm từ, nghĩa, collocation, từ đồng nghĩa, unit...' : 'Tìm cụm từ hoặc paraphrase...'}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#196eef] focus:outline-none"
            />
          </div>

          {subTab === 'vocab' && (
            <>
              {availableUnits.length > 0 && (
                <select
                  value={unitFilter}
                  onChange={(e) => {
                    setUnitFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Lọc theo Unit"
                  className="max-w-[260px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
                >
                  <option value="ALL">Tất cả Unit ({vocabItems.length.toLocaleString('vi-VN')})</option>
                  {availableUnits.map((u) => (
                    <option key={u} value={u}>
                      {u} ({unitCounts.map.get(u) || 0})
                    </option>
                  ))}
                  {unitCounts.unassigned > 0 && (
                    <option value="UNASSIGNED">Tự thêm / Khác ({unitCounts.unassigned})</option>
                  )}
                </select>
              )}
              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Lọc theo Part"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
              >
                <option value="ALL">Tất cả Part</option>
                {ALL_PARTS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select
                value={masteryFilter}
                onChange={(e) => {
                  setMasteryFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Lọc theo độ thuộc"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#196eef] focus:outline-none"
              >
                <option value="ALL">Tất cả mức độ</option>
                <option value="DUE">Đến hạn hôm nay ({dueCount.toLocaleString('vi-VN')})</option>
                <option value="New">Từ mới</option>
                <option value="Learning">Đang học</option>
                <option value="Reviewing">Đang củng cố</option>
                <option value="Mastered">Thành thạo</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setHideMeaning((h) => !h);
                  setRevealedIds({});
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  hideMeaning
                    ? 'border-[#196eef] bg-[#eef6ff] text-[#1155c7]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {hideMeaning ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                <span>{hideMeaning ? 'Đang ẩn nghĩa (Gợi nhớ)' : 'Ẩn nghĩa để tự nhớ'}</span>
              </button>
              {onPatchVocab && missingEtyItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleBatchEnrich()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#ff7b1c]/35 bg-[#fff4eb] px-3 py-2 text-sm font-semibold text-[#c2410c] hover:bg-[#ffe8d4] transition-colors whitespace-nowrap shrink-0"
                >
                  {batchProgress ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Đang bổ sung {batchProgress.done}/{batchProgress.total} (Dừng)</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Bổ sung Etymology ({missingEtyItems.length})</span>
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>

        {/* Inline add/edit paraphrase form */}
        {subTab === 'paraphrase' && showParaForm && (
          <form
            ref={paraFormRef}
            onSubmit={handleSavePara}
            className="mt-4 pt-4 border-t border-slate-200/80 space-y-2.5"
          >
            {editingParaId && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1155c7]">Đang sửa cặp paraphrase</span>
                <button
                  type="button"
                  onClick={resetParaForm}
                  className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Hủy sửa
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={paraExpr}
                onChange={(e) => setParaExpr(e.target.value)}
                placeholder="Cụm gốc (vd: postpone)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#196eef] focus:outline-none"
              />
              <input
                type="text"
                required
                value={paraEq}
                onChange={(e) => setParaEq(e.target.value)}
                placeholder="Paraphrase (vd: put off / delay)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#196eef] focus:outline-none"
              />
              <input
                type="text"
                value={paraContext}
                onChange={(e) => setParaContext(e.target.value)}
                placeholder="Ví dụ ngắn (tùy chọn)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#196eef] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={paraPart}
                  onChange={(e) => setParaPart(e.target.value as ParaphraseItem['part'])}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-[#196eef] focus:outline-none"
                >
                  {ALL_PARTS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                  <option value="Listening">Listening</option>
                  <option value="Reading">Reading</option>
                </select>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#196eef] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1155c7] transition-colors whitespace-nowrap"
                >
                  {editingParaId ? 'Cập nhật' : 'Lưu cặp'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Main Content */}
      {subTab === 'vocab' ? (
        <section className="glass-panel rounded-2xl overflow-hidden">
          {filteredVocab.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-base font-semibold text-slate-800">Không tìm thấy từ vựng phù hợp</p>
              <p className="text-sm text-slate-500 mt-1">Thêm từ mới hoặc điều chỉnh bộ lọc phía trên.</p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto md:overflow-x-visible">
              <table className="w-full table-fixed text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="w-[21%] py-2.5 pl-3.5 pr-2">Từ / Phiên âm</th>
                    <th className="w-[21%] py-2.5 px-2">Nghĩa tiếng Việt</th>
                    <th className="w-[17%] py-2.5 px-2">Collocation</th>
                    <th className="w-[16%] py-2.5 px-2">Synonym / Paraphrase</th>
                    <th className="w-[14%] py-2.5 px-2">Nguồn · Ôn tiếp</th>
                    <th className="w-[11%] py-2.5 pl-1 pr-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {pagedVocab.map((v) => {
                    const mastery = getVocabMastery(v.srs);
                    const meta = MASTERY_META[mastery];
                    const due = isVocabDue(v.srs, today);
                    const isHidden = hideMeaning && !revealedIds[v.id];
                    const isExpanded = expandedId === v.id;

                    return (
                      <React.Fragment key={v.id}>
                        <tr className="hover:bg-[#eef6ff]/45 transition-colors align-top">
                          <td className="py-2.5 pl-3.5 pr-2 break-words">
                            <div className="flex items-start gap-1.5">
                              <button
                                type="button"
                                onClick={() => speakEnglish(v.word, 'en-US')}
                                aria-label={`Phát âm ${v.word}`}
                                className="rounded-lg p-1 text-[#196eef] hover:bg-[#eef6ff] transition-colors shrink-0"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                              </button>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 leading-snug">
                                  {v.word} <span className="font-normal text-[11px] text-slate-500">({v.pos})</span>
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">{v.ipa || '—'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 break-words">
                            {isHidden ? (
                              <button
                                type="button"
                                onClick={() => toggleReveal(v.id)}
                                className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-[#eef6ff] hover:text-[#196eef] transition-colors"
                              >
                                Bấm xem nghĩa
                              </button>
                            ) : (
                              <span className="text-slate-800 font-medium leading-snug">{v.meaning}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-slate-700 break-words leading-snug">{v.collocation || '—'}</td>
                          <td className="py-2.5 px-2 text-slate-700 break-words leading-snug">{v.synonym || '—'}</td>
                          <td className="py-2.5 px-2 tabular-nums break-words">
                            <div className={`text-[11px] font-semibold ${meta.textClass}`}>
                              {meta.label} · {v.source.replace('Part ', 'P')}
                            </div>
                            <div className={`text-[11px] ${due ? 'text-[#e86007] font-medium' : 'text-slate-500'}`}>
                              {due ? 'Đến hạn hôm nay' : formatShortDate(v.srs.nextReviewDate)}
                            </div>
                            {v.unit && (
                              <div className="text-[11px] text-slate-400 mt-0.5 truncate" title={v.unit}>
                                {v.unit.split('·')[0].trim()}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pl-1 pr-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : v.id)}
                                aria-label="Xem mẹo nhớ và ví dụ"
                                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              >
                                {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditVocab(v)}
                                aria-label="Sửa từ"
                                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteVocab(v.id)}
                                aria-label="Xóa từ"
                                className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[#f7fbff]">
                            <td colSpan={6} className="px-6 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                <div>
                                  <div className="text-xs font-semibold text-slate-500">Word Family &amp; Trái nghĩa</div>
                                  <p className="mt-1 text-slate-800">{v.wordFamily || '—'}</p>
                                  {v.antonym && v.antonym !== '—' && (
                                    <p className="mt-0.5 text-xs text-slate-500">Trái nghĩa: {v.antonym}</p>
                                  )}
                                </div>
                                <div>
                                  <div className="text-xs font-semibold text-slate-500">Câu ví dụ TOEIC</div>
                                  <p className="mt-1 text-slate-800 italic">“{v.example || 'Chưa có ví dụ'}”</p>
                                  <div className="mt-1.5 flex items-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => speakEnglish(v.example || v.word, 'en-US')}
                                      className="text-xs font-medium text-[#196eef] hover:underline"
                                    >
                                      Nghe US
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => speakEnglish(v.example || v.word, 'en-GB')}
                                      className="text-xs font-medium text-[#196eef] hover:underline"
                                    >
                                      Nghe UK
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => speakEnglish(v.word, 'en-US', 0.7)}
                                      className="text-xs font-medium text-[#e86007] hover:underline"
                                    >
                                      Đọc chậm
                                    </button>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-xs font-semibold text-[#e86007]">Mẹo nhớ gốc từ &amp; Etymology</div>
                                    <div className="flex items-center gap-2 text-[11px]">
                                      {onPatchVocab && (
                                        <button
                                          type="button"
                                          disabled={loadingEtyId === v.id}
                                          onClick={() => void enrichSingleVocab(v)}
                                          className="inline-flex items-center gap-1 font-semibold text-[#1155c7] hover:underline disabled:opacity-50"
                                        >
                                          {loadingEtyId === v.id ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <RefreshCw className="h-3 w-3" />
                                          )}
                                          <span>Tra gốc từ</span>
                                        </button>
                                      )}
                                      <a
                                        href={getEtymonlineUrl(v.word)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Etymonline chặn tra cứu tự động (403/CORS) — bấm để mở trực tiếp"
                                        className="inline-flex items-center gap-0.5 font-semibold text-[#1155c7] hover:underline"
                                      >
                                        <span>Etymonline</span>
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    </div>
                                  </div>
                                  <p className="text-slate-800">{v.mnemonic || 'Bấm "Tra gốc từ" hoặc nút Sửa để tự tách gốc từ.'}</p>
                                  {(v.etymologyVi || v.etymology) && (
                                    <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-xs leading-relaxed space-y-1">
                                      <p className="text-slate-800">
                                        <span className="font-semibold text-[#1155c7]">Giải thích gốc từ: </span>
                                        {v.etymologyVi || translateEtymologyStructureVi(v.etymology || '')}
                                      </p>
                                      {v.etymology && (
                                        <p className="text-[11px] text-slate-500 italic">
                                          Gốc EN: {v.etymology}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/60 px-5 py-3 text-xs text-slate-600 tabular-nums">
                <span>
                  Hiển thị <strong className="text-slate-900">{(pageStart + 1).toLocaleString('vi-VN')}–{pageEnd.toLocaleString('vi-VN')}</strong> /{' '}
                  <strong className="text-slate-900">{filteredVocab.length.toLocaleString('vi-VN')}</strong> từ
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        setExpandedId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:border-[#196eef] hover:text-[#1155c7] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Trước</span>
                    </button>
                    <span className="px-1 font-medium text-slate-700">
                      Trang {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        setExpandedId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:border-[#196eef] hover:text-[#1155c7] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                    >
                      <span>Sau</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="glass-panel rounded-2xl overflow-hidden">
          <div className="w-full overflow-x-auto md:overflow-x-visible">
            <table className="w-full table-fixed text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="w-[24%] py-2.5 pl-4 pr-2">Cách nói trong bài</th>
                  <th className="w-[24%] py-2.5 px-2">Diễn đạt tương đương</th>
                  <th className="w-[30%] py-2.5 px-2">Ngữ cảnh ví dụ</th>
                  <th className="w-[11%] py-2.5 px-2">Part</th>
                  <th className="w-[11%] py-2.5 pl-1 pr-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filteredPara.map((p) => (
                  <tr
                    key={p.id}
                    className={`transition-colors align-top ${
                      editingParaId === p.id ? 'bg-[#eef6ff]/80' : 'hover:bg-[#eef6ff]/45'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2 font-semibold text-slate-900 break-words">
                      <button
                        type="button"
                        onClick={() => speakEnglish(p.expression)}
                        className="inline-flex items-start gap-1.5 text-left hover:text-[#196eef] transition-colors"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#196eef] shrink-0 mt-0.5" />
                        <span>{p.expression}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-2 font-medium text-[#1155c7] break-words">{p.paraphrase}</td>
                    <td className="py-2.5 px-2 text-slate-600 break-words">{p.context || '—'}</td>
                    <td className="py-2.5 px-2 text-slate-600">{p.part}</td>
                    <td className="py-2.5 pl-1 pr-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {onUpdateParaphrase && (
                          <button
                            type="button"
                            onClick={() => handleStartEditPara(p)}
                            aria-label="Sửa paraphrase"
                            title="Sửa paraphrase"
                            className="rounded-lg p-1 text-slate-400 hover:bg-[#eef6ff] hover:text-[#196eef] transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (editingParaId === p.id) resetParaForm();
                            onDeleteParaphrase(p.id);
                          }}
                          aria-label="Xóa paraphrase"
                          title="Xóa paraphrase"
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
