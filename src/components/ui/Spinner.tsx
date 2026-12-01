import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand-600', className)} aria-hidden="true" />;
}

export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6" role="status">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50">
          <Spinner className="h-6 w-6" />
        </span>
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>
    </div>
  );
}

export function LoadingDots({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted">
      <span className="flex gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600" />
      </span>
      {label}
    </span>
  );
}
