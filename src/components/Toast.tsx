import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex max-w-md flex-col gap-2">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          ) : t.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-blue-600" />
          );

        const borderClass =
          t.type === 'success'
            ? 'border-emerald-200 bg-white'
            : t.type === 'error'
              ? 'border-red-200 bg-white'
              : 'border-blue-200 bg-white';

        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-4 shadow-lg ${borderClass}`}
          >
            {icon}
            <p className="flex-1 text-sm font-medium text-slate-800">{t.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Đóng thông báo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
