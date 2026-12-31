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

export function exportJsonBackup(state: AppState): void {
  triggerDownload(
    JSON.stringify(state, null, 2),
    `flow-grow-error-log-backup-${getTodayStr()}.json`,
    'application/json;charset=utf-8'
  );
}
