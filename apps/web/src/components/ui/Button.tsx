import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-primary text-on-primary text-button font-bold',
  outline: 'bg-surface border-[1.5px] border-outline text-ink text-input font-semibold',
  secondary: 'bg-surface border border-outline text-ink text-[13px] leading-[18px] font-bold',
  soft: 'bg-surface-low text-ink',
};

const sizes = {
  md: 'h-[48px] w-full',
  sm: 'h-9',
  icon: 'size-10 shrink-0',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`flex cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? 'لطفاً صبر کنید…' : children}
    </button>
  );
}
