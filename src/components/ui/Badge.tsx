import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type BadgeVariant = 'brand' | 'green' | 'amber' | 'rose' | 'slate' | 'outline' | 'blue';

const styles: Record<BadgeVariant, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  outline: 'bg-transparent text-muted ring-line',
  blue: 'bg-sky-50 text-sky-700 ring-sky-100',
};

export function Badge({
  variant = 'brand',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
