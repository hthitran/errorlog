import type { AppState } from '../types/toeic';
import { getTodayStr } from './srs';

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob(['\uFEFF' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsv(val: unknown): string {
  const str = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function exportJsonBackup(state: AppState): void {
  triggerDownload(
    JSON.stringify(state, null, 2),
    `flow-grow-error-log-backup-${getTodayStr()}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportErrorsCsv(state: AppState): void {
  const headers = [
    'ID',
    'Section',
    'Date',
    'Source',
    'Part',
    'Question No',
    'Question Type',
    'My Answer',
    'Correct Answer',
    'Error Category',
    'Severity',
    'Review Status',
    'Analysis / Explanation',
    'Evidence',
    'Vocabulary',
    'Solution',
  ];

  const rows = [
    ...state.listeningErrors.map((e) => [
      e.id,
      'Listening',
      e.date,
      e.source,
      e.part,
      e.questionNo,
      e.questionType,
      e.myAnswer,
      e.correctAnswer,
      e.errorCategory,
      e.severity,
      e.reviewStatus,
      e.errorAnalysis,
      e.evidence,
      e.vocabulary,
      e.solution,
    ]),
    ...state.readingErrors.map((e) => [
      e.id,
      'Reading',
      e.date,
      e.source,
      e.part,
      e.questionNo,
      e.questionType,
      e.myAnswer,
      e.correctAnswer,
      e.errorCategory,
      e.severity,
      e.reviewStatus,
      e.explanation,
      e.evidence,
      e.vocabulary,
      e.solution,
    ]),
  ];

  const csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
  triggerDownload(csv, `flow-grow-error-log-errors-${getTodayStr()}.csv`, 'text/csv;charset=utf-8');
}

export function exportVocabCsv(state: AppState): void {
  const headers = [
    'Word / Phrase',
    'POS',
    'IPA',
    'Meaning',
    'Collocation',
    'Synonym / Paraphrase',
    'Antonym',
    'Word Family',
    'Example',
    'Mnemonic',
    'Source',
    'Next Review',
  ];
  const rows = state.vocabItems.map((v) => [
    v.word,
    v.pos,
    v.ipa,
    v.meaning,
    v.collocation,
    v.synonym,
    v.antonym,
    v.wordFamily,
    v.example,
    v.mnemonic,
    v.source,
    v.srs.nextReviewDate,
  ]);
  const csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
  triggerDownload(csv, `flow-grow-error-log-vocab-${getTodayStr()}.csv`, 'text/csv;charset=utf-8');
}
