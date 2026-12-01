import { Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

const markSizes = {
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-10 w-10 rounded-2xl',
  lg: 'h-12 w-12 rounded-2xl',
};

const iconSizes = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

const textSizes = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl',
};

export function Logo({ className, showWordmark = true, size = 'md', inverted = false }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'relative grid shrink-0 place-items-center bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-[0_8px_20px_rgba(109,40,217,0.28)]',
          markSizes[size],
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" className={cn(iconSizes[size])}>
          <path d="M12 4 21 8.5 12 13 3 8.5 12 4Z" fill="currentColor" opacity="0.95" />
          <path d="M6.5 11v4.2c0 1.9 2.6 3.3 5.5 3.3s5.5-1.4 5.5-3.3V11L12 13.9 6.5 11Z" fill="currentColor" opacity="0.65" />
          <path d="M21 9v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <Sparkles className="absolute -end-1 -top-1 h-3 w-3 rounded-full bg-white p-0.5 text-brand-600 shadow-sm" />
      </span>
      {showWordmark ? (
        <span className={cn('font-display font-extrabold tracking-tight', inverted ? 'text-white' : 'text-ink', textSizes[size])}>
          Exposé <span className={inverted ? 'text-brand-200' : 'text-brand-600'}>AI</span>
        </span>
      ) : null}
    </span>
  );
}
