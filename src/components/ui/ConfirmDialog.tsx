import { useState } from 'react';
import { Modal } from './Modal';
import { useI18n } from '../../i18n';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  requireTypedWord?: string;
  typedPrompt?: string;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  destructive = true,
  requireTypedWord,
  typedPrompt,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');

  const canConfirm = !requireTypedWord || typed.trim() === requireTypedWord;

  const handleClose = () => {
    setTyped('');
    onClose();
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    setTyped('');
    onConfirm();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      maxWidthClass="lg:max-w-[420px]"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 py-2 rounded-[8px] border border-subtle bg-card text-ink text-[12.5px] font-semibold hover:bg-muted active:scale-[0.97]"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className={`min-h-[44px] px-4 py-2 rounded-[8px] text-[12.5px] font-semibold active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none ${
              destructive
                ? 'bg-danger-solid text-on-danger hover:opacity-90'
                : 'bg-accent text-on-accent hover:bg-accent-hover'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[12.5px] leading-[1.65] text-ink-secondary">{description}</p>
        {requireTypedWord && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-semibold text-ink">
              {typedPrompt || requireTypedWord}
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTypedWord}
              className="w-full min-h-[44px] px-3 py-2 rounded-[8px] bg-card border border-subtle text-[12.5px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
