import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (kind: ToastKind, title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let toastSeq = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (kind: ToastKind, title: string, description?: string) => {
      const id = toastSeq++;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, description }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-lg border bg-white dark:bg-[#0F1F35] border-[#E3DACB] dark:border-[#1E3554] shadow-lg shadow-[#0B192C]/10 dark:shadow-black/40 page-enter"
          >
            {t.kind === 'success' && (
              <CheckCircle2 className="w-4.5 h-4.5 text-[#1B5E4A] dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            {t.kind === 'error' && (
              <AlertCircle className="w-4.5 h-4.5 text-[#9E3E3E] dark:text-rose-400 shrink-0 mt-0.5" />
            )}
            {t.kind === 'info' && (
              <Info className="w-4.5 h-4.5 text-[#B68D40] dark:text-[#DFC48C] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#0B192C] dark:text-[#F1ECE4]">{t.title}</p>
              {t.description && (
                <p className="text-xs text-[#5B6472] dark:text-[#9CA8B8] mt-0.5 leading-relaxed">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-[#7E8794] hover:text-[#0B192C] dark:hover:text-white transition-colors shrink-0 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
