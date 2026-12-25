import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'xs' | 'sm' | 'md';
  children: React.ReactNode;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-[#f1f2f4] text-[#08090a] hover:bg-white active:bg-[#e2e4e8] border border-transparent',
  secondary:
    'bg-white/[0.06] text-[#e6e7ea] hover:bg-white/[0.1] active:bg-white/[0.12] border border-white/[0.08]',
  outline:
    'bg-transparent text-[#c7cbd3] hover:bg-white/[0.05] hover:text-white border border-white/[0.1]',
  ghost:
    'bg-transparent text-[#8a8f98] hover:bg-white/[0.05] hover:text-[#f1f2f4] border border-transparent',
  danger:
    'bg-[#ef4444]/12 text-[#fca5a5] hover:bg-[#ef4444]/20 border border-[#ef4444]/25',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  xs: 'h-6 px-2 text-[11px] gap-1 rounded-[5px]',
  sm: 'h-7 px-2.5 text-[12px] gap-1.5 rounded-[6px]',
  md: 'h-8 px-3.5 text-[12.5px] gap-1.5 rounded-[6px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'sm',
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors duration-100 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#3b82f6]/60 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  );
};
