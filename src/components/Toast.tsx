import React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  if (!toast) return null;
  const isSuccess = toast.tone !== 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 animate-pop-in flex max-w-sm items-center gap-3 rounded-xl border border-[#196eef]/20 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl"
    >
      {isSuccess ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#ff9a3c]" />
      ) : (
        <Info className="h-4 w-4 shrink-0 text-[#5aa0ff]" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng thông báo"
        className="ml-auto rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
