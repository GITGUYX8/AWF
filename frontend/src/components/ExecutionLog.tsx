'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LogEntry } from '@/lib/api';
import { Info, AlertTriangle, UserCheck, Copy, Check, Pause, Play, Terminal } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { cn } from '@/lib/cn';

interface Props {
  logs: LogEntry[];
}

type Filter = 'all' | 'info' | 'warning' | 'error' | 'approval';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'info', label: 'Info' },
  { id: 'warning', label: 'Warnings' },
  { id: 'error', label: 'Errors' },
  { id: 'approval', label: 'Approvals' },
];

const LEVEL_META: Record<string, { icon: React.ReactNode; dot: string; text: string }> = {
  info: { icon: <Info className="h-3 w-3" />, dot: 'bg-sky-400', text: 'text-sky-300' },
  warning: { icon: <AlertTriangle className="h-3 w-3" />, dot: 'bg-amber-300', text: 'text-amber-200' },
  error: { icon: <AlertTriangle className="h-3 w-3" />, dot: 'bg-red-400', text: 'text-red-300' },
  approval: { icon: <UserCheck className="h-3 w-3" />, dot: 'bg-emerald-400', text: 'text-emerald-300' },
};

export default function ExecutionLog({ logs }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(
    () => (filter === 'all' ? logs : logs.filter((l) => l.level === filter)),
    [logs, filter],
  );

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [visible.length, autoScroll]);

  const copyAll = () => {
    const text = visible.map((l) => `[${l.created_at ?? ''}][${l.step_id ?? '-'}][${l.level}] ${l.message}`).join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section aria-label="Execution log" className="overflow-hidden rounded-xl2 border border-edge bg-panel shadow-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-edge/70 px-4 py-2.5">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-primary">
          <Terminal className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
          Execution log
        </p>
        <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary ring-1 ring-inset ring-white/10">
          {visible.length}
        </span>
        <div className="ml-2 flex items-center gap-1" role="group" aria-label="Filter logs by level">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                filter === f.id ? 'bg-raised text-ink-primary ring-1 ring-inset ring-white/10' : 'text-ink-tertiary hover:text-ink-secondary',
              )}
              aria-pressed={filter === f.id}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => setAutoScroll((v) => !v)}
            title={autoScroll ? 'Pause auto-scroll' : 'Resume auto-scroll'}
            className="rounded-md p-1.5 text-ink-tertiary transition-colors hover:bg-raised hover:text-ink-primary"
            aria-pressed={autoScroll}
          >
            {autoScroll ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={copyAll}
            disabled={visible.length === 0}
            title="Copy visible logs"
            className="rounded-md p-1.5 text-ink-tertiary transition-colors hover:bg-raised hover:text-ink-primary disabled:opacity-40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto bg-base/60 p-2 font-mono text-xs" role="log" aria-live="off">
        {visible.length === 0 ? (
          <div className="p-2">
            <EmptyState
              icon={Terminal}
              title={logs.length === 0 ? 'No logs yet' : `No ${filter} logs`}
              description={logs.length === 0 ? 'Run the workflow to stream step-by-step output here.' : 'Try a different filter.'}
              className="border-0 bg-transparent py-8"
            />
          </div>
        ) : (
          <div className="space-y-px">
            {visible.map((log) => {
              const meta = LEVEL_META[log.level] ?? LEVEL_META.info;
              return (
                <div key={log.id} className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.03]">
                  <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', meta.dot)} aria-hidden="true" />
                  <span className="shrink-0 tabular-nums text-ink-tertiary">
                    {log.created_at ? new Date(log.created_at + 'Z').toLocaleTimeString() : '--:--:--'}
                  </span>
                  <span className={cn('flex shrink-0 items-center gap-1 uppercase tracking-wide', meta.text)} style={{ fontSize: 10 }}>
                    {meta.icon}
                    {log.level}
                  </span>
                  {log.step_id && (
                    <span className="shrink-0 rounded bg-white/5 px-1 py-px text-[10px] text-ink-secondary ring-1 ring-inset ring-white/10">
                      {log.step_id.replace('step_', 's')}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 break-words leading-relaxed text-ink-primary/90">{log.message}</span>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
    </section>
  );
}
