'use client';

import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Props {
  icon: LucideIcon;
  title: string;
  description?: string;
  hint?: string;
  className?: string;
  children?: React.ReactNode;
}

export default function EmptyState({ icon: Icon, title, description, hint, className, children }: Props) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl2 border border-dashed border-edgebright bg-panel/60 px-6 py-14 text-center',
        className,
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-raised ring-1 ring-inset ring-white/10">
        <Icon className="h-5 w-5 text-ink-secondary" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm font-medium text-ink-primary">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-secondary">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
      {hint && <p className="mt-3 font-mono text-[11px] text-ink-tertiary">{hint}</p>}
    </div>
  );
}
