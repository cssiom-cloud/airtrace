import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'lg:max-w-[560px]',
  footer,
  children,
}: ModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print modal-backdrop-enter fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px] flex items-end lg:items-center justify-center p-0 lg:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal-panel-enter w-full ${maxWidthClass} max-h-[92dvh] bg-canvas rounded-t-[20px] lg:rounded-[20px] border border-subtle shadow-xl flex flex-col overflow-hidden`}
      >
        <header className="px-4 py-3.5 bg-card border-b border-subtle flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold leading-[1.5] text-ink">{title}</h2>
            {subtitle && (
              <p className="text-[12px] leading-[1.5] text-ink-secondary mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-canvas border border-subtle flex items-center justify-center text-ink hover:bg-muted active:scale-[0.97] transition-transform duration-100 shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">{children}</div>

        {footer && (
          <footer className="px-4 py-3.5 bg-card border-t border-subtle shrink-0">{footer}</footer>
        )}
      </div>
    </div>
  );
}
