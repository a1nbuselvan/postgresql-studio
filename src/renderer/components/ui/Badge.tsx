import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'fk' | 'pk' | 'muted';
  className?: string;
}

const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-[#1c1f27] text-[#b4bccb] border-[#292d38]',
  accent: 'bg-[#3b82f6]/12 text-[#7cb0ff] border-[#3b82f6]/25',
  success: 'bg-[#22c55e]/12 text-[#4ade80] border-[#22c55e]/25',
  warning: 'bg-[#f59e0b]/12 text-[#fbbf24] border-[#f59e0b]/25',
  danger: 'bg-[#ef4444]/12 text-[#f87171] border-[#ef4444]/25',
  fk: 'bg-[#818cf8]/12 text-[#a5b4fc] border-[#818cf8]/25',
  pk: 'bg-[#f59e0b]/12 text-[#fcd34d] border-[#f59e0b]/30',
  muted: 'bg-[#16181e] text-[#6d7588] border-[#22252e]',
};

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'default', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-[1px] text-[10.5px] font-medium leading-[15px] whitespace-nowrap ${styles[variant]} ${className}`}
  >
    {children}
  </span>
);
