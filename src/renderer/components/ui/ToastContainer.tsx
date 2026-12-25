import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import type { ToastMessage } from '@shared/types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const iconMap = {
  success: <CheckCircle2 className="h-4 w-4 text-[#4ade80] shrink-0" />,
  error: <AlertCircle className="h-4 w-4 text-[#f87171] shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-[#fbbf24] shrink-0" />,
  info: <Info className="h-4 w-4 text-[#60a5fa] shrink-0" />,
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-9 right-4 z-[70] flex flex-col gap-2 max-w-[360px]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-fade-in flex items-start gap-2.5 rounded-[8px] border border-[#2c3140] bg-[#16181f]/95 backdrop-blur px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.55)]"
        >
          <div className="mt-0.5">{iconMap[toast.type]}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-medium text-[#e6e8ed]">{toast.title}</div>
            {toast.description && (
              <div className="mt-0.5 text-[11.5px] text-[#8d95a8] break-words">{toast.description}</div>
            )}
          </div>
          <button
            onClick={() => onDismiss(toast.id)}
            className="text-[#626a7c] hover:text-[#e6e8ed] cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
