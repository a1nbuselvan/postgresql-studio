import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-2xl',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-fade-in w-full ${widthClass} max-h-[88vh] flex flex-col rounded-[10px] border border-[#2a2f3b] bg-[#14161c] shadow-[0_24px_64px_rgba(0,0,0,0.6)] overflow-hidden`}
      >
        <div className="flex items-start justify-between border-b border-[#20242d] px-5 py-3.5 shrink-0">
          <div>
            <h2 className="text-[14px] font-semibold text-[#e6e8ed] tracking-[-0.01em]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12px] text-[#7c8496]">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-[6px] p-1 text-[#7c8496] hover:bg-[#1e212a] hover:text-[#e6e8ed] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[#20242d] bg-[#111318] px-5 py-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
