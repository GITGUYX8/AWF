'use client';

import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface Toast {
  id: number;
  kind: 'error' | 'success' | 'info';
  message: string;
}

const ICON = {
  error: <AlertTriangle className="h-3.5 w-3.5 text-red-300" />,
  success: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />,
  info: <Info className="h-3.5 w-3.5 text-sky-300" />,
};

export default function Toasts({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  useEffect(() => {
    if (toasts.length === 0) return;
    const t = setTimeout(() => onDismiss(toasts[0].id), 4500);
    return () => clearTimeout(t);
  }, [toasts, onDismiss]);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-80 flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-edge bg-raised/95 p-3 shadow-pop backdrop-blur"
        >
          <span className="mt-0.5 shrink-0">{ICON[t.kind]}</span>
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink-primary">{t.message}</p>
          <button
            onClick={() => onDismiss(t.id)}
            className="rounded p-0.5 text-ink-tertiary transition-colors hover:text-ink-primary"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
