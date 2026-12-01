import type { ElementType, ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Card } from './Card';

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: ElementType;
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-display text-lg font-bold text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}
