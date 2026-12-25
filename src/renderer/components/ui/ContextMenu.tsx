import React, { useEffect, useRef } from 'react';
import type { ContextMenuItem } from '@shared/types';

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, items, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('blur', onClose);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  const clampedX = Math.min(x, window.innerWidth - 220);
  const clampedY = Math.min(y, window.innerHeight - Math.max(items.length * 30 + 16, 120));

  return (
    <div
      ref={ref}
      style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
      className="fixed z-[60] min-w-[196px] rounded-[8px] border border-[#2c313f] bg-[#16181f] py-1 shadow-[0_14px_38px_rgba(0,0,0,0.65)] animate-fade-in"
    >
      {items.map((item) => (
        <React.Fragment key={item.id}>
          <button
            disabled={item.disabled}
            onClick={() => {
              item.onSelect();
              onClose();
            }}
            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${
              item.danger
                ? 'text-[#f87171] hover:bg-[#ef4444]/12'
                : 'text-[#cfd4df] hover:bg-[#222633] hover:text-white'
            }`}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="ml-4 font-mono text-[10px] text-[#6a7284]">{item.shortcut}</span>
            )}
          </button>
          {item.dividerAfter && <div className="my-1 border-t border-[#232732]" />}
        </React.Fragment>
      ))}
    </div>
  );
};
