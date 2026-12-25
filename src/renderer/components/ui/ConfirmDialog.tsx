import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import type { ConfirmDialogState } from '@shared/types';

interface ConfirmDialogProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ dialog, onClose }) => {
  if (!dialog) return null;

  return (
    <Modal
      open={Boolean(dialog)}
      onClose={onClose}
      title={dialog.title}
      widthClass="max-w-md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {dialog.cancelLabel ?? 'Cancel'}
          </Button>
          <Button
            variant={dialog.danger ? 'danger' : 'primary'}
            onClick={() => {
              dialog.onConfirm();
              onClose();
            }}
          >
            {dialog.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border ${
            dialog.danger
              ? 'bg-[#ef4444]/10 border-[#ef4444]/25 text-[#f87171]'
              : 'bg-[#f59e0b]/10 border-[#f59e0b]/25 text-[#fbbf24]'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="space-y-2 text-[12.5px] leading-relaxed text-[#b2b9c8]">
          <p>{dialog.description}</p>
          {dialog.detail && (
            <pre className="rounded-[6px] border border-[#242833] bg-[#0e0f13] px-3 py-2 font-mono text-[11px] text-[#8d96aa] whitespace-pre-wrap break-all">
              {dialog.detail}
            </pre>
          )}
        </div>
      </div>
    </Modal>
  );
};
