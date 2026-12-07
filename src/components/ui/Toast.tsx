import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'error' | 'info';
}

export function ToastStack({ items }: { items: ToastItem[] }) {
  if (items.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-20 lg:bottom-6 right-4 left-4 lg:left-auto z-[60] flex flex-col gap-2 items-center lg:items-end pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {items.map((item) => {
        const Icon =
          item.tone === 'error'
            ? AlertCircle
            : item.tone === 'info'
              ? Info
              : CheckCircle2;
        return (
          <div
            key={item.id}
            className="panel-enter pointer-events-auto max-w-md px-3.5 py-2.5 rounded-[10px] bg-ink text-canvas shadow-lg flex items-center gap-2 text-[13px] leading-[1.5]"
          >
            <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{item.message}</span>
          </div>
        );
      })}
    </div>
  );
}
