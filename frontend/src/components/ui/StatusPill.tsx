import { cn } from '@/lib/cn';

export type StepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'waiting_approval'
  | 'skipped'
  | 'draft'
  | 'paused'
  | 'cancelled';

const META: Record<string, { dot: string; pill: string; label: string }> = {
  draft: { dot: 'bg-ink-tertiary', pill: 'bg-white/5 text-ink-secondary ring-white/10', label: 'Draft' },
  pending: { dot: 'bg-ink-tertiary', pill: 'bg-white/5 text-ink-secondary ring-white/10', label: 'Pending' },
  running: { dot: 'bg-sky-400 animate-pulse-soft', pill: 'bg-sky-500/10 text-sky-300 ring-sky-500/30', label: 'Running' },
  completed: { dot: 'bg-emerald-400', pill: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30', label: 'Completed' },
  failed: { dot: 'bg-red-400', pill: 'bg-red-500/10 text-red-300 ring-red-500/30', label: 'Failed' },
  waiting_approval: { dot: 'bg-amber-300 animate-pulse-soft', pill: 'bg-amber-500/10 text-amber-200 ring-amber-500/30', label: 'Needs approval' },
  skipped: { dot: 'bg-ink-tertiary', pill: 'bg-white/5 text-ink-tertiary ring-white/10', label: 'Skipped' },
  paused: { dot: 'bg-amber-300', pill: 'bg-amber-500/10 text-amber-200 ring-amber-500/30', label: 'Paused' },
  cancelled: { dot: 'bg-ink-tertiary', pill: 'bg-white/5 text-ink-tertiary ring-white/10', label: 'Cancelled' },
};

export default function StatusPill({ status, className }: { status: string; className?: string }) {
  const m = META[status] ?? META.pending;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset',
        m.pill,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', m.dot)} aria-hidden="true" />
      {m.label === status ? status : m.label}
    </span>
  );
}
