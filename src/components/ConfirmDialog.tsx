import { X } from 'lucide-react';
import { useState } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  requireReason = false,
  reasonPlaceholder = 'Enter a brief reason...',
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState('');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231010]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-dialog-title" className="font-editorial text-xl font-semibold text-ink">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-ink-muted hover:text-ink transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed">{description}</p>
        {requireReason && (
          <div className="mt-4">
            <label htmlFor="confirm-reason" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Reason (recorded for notification & audit log)
            </label>
            <textarea
              id="confirm-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onConfirm(reason.trim() || undefined);
              setReason('');
            }}
            className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
