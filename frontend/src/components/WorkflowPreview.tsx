'use client';

import { useState } from 'react';
import { Workflow } from '@/lib/api';
import { CheckCircle2, XCircle, Clock, Play, Loader2, ChevronDown, Copy, Check } from 'lucide-react';
import StatusPill from '@/components/ui/StatusPill';
import { cn } from '@/lib/cn';

interface Props {
  workflow: Workflow;
  onExecute?: () => void;
  onApprove?: (stepId: string, approved: boolean) => void;
  executing?: boolean;
  selectedStepId?: string | null;
  onSelectStep?: (stepId: string | null) => void;
}

const STEP_STATUS_STYLE: Record<string, string> = {
  running: 'border-sky-500/40 bg-sky-500/[0.06]',
  failed: 'border-red-500/40 bg-red-500/[0.06]',
  waiting_approval: 'border-amber-400/40 bg-amber-400/[0.06]',
  completed: 'border-edge bg-panel',
  pending: 'border-edge bg-panel',
};

function StepIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-emerald-300" />;
    case 'failed':
      return <XCircle className="h-4 w-4 text-red-300" />;
    case 'running':
      return <Loader2 className="h-4 w-4 animate-spin text-sky-300" />;
    case 'waiting_approval':
      return <Clock className="h-4 w-4 text-amber-200" />;
    default:
      return <Clock className="h-4 w-4 text-ink-tertiary" />;
  }
}

function ResultBlock({ result }: { result: unknown }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = typeof result === 'string' ? result : JSON.stringify(result, null, 2);

  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-edge bg-base">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-2.5 py-1.5 text-xs text-ink-secondary transition-colors hover:text-ink-primary"
        aria-expanded={open}
      >
        <span className="font-mono text-[11px] uppercase tracking-wider">Result</span>
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-edge">
          <div className="flex justify-end px-2 pt-1.5">
            <button
              onClick={() => {
                navigator.clipboard?.writeText(text).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-ink-tertiary hover:text-ink-primary"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-32 overflow-auto px-2.5 pb-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
            {text}
          </pre>
        </div>
      )}
    </div>
  );
}

export default function WorkflowPreview({ workflow, onExecute, onApprove, executing, selectedStepId, onSelectStep }: Props) {
  const canExecute = workflow.status === 'draft' && !executing;

  return (
    <section aria-label="Workflow steps" className="rounded-xl2 border border-edge bg-panel shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-edge/70 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold text-ink-primary">{workflow.name}</h2>
            <StatusPill status={workflow.status} />
          </div>
          {workflow.description && (
            <p className="mt-1 line-clamp-2 max-w-2xl text-[13px] leading-relaxed text-ink-secondary">{workflow.description}</p>
          )}
          <p className="mt-1 font-mono text-[11px] text-ink-tertiary">
            {workflow.steps.length} steps · {workflow.id.slice(0, 8)}
          </p>
        </div>
        {workflow.status === 'draft' && onExecute && (
          <button
            onClick={onExecute}
            disabled={!canExecute}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium transition-all',
              canExecute
                ? 'bg-brand text-white shadow-[0_4px_16px_-4px_rgba(234,75,113,0.6)] hover:bg-brand-hover active:scale-[0.98]'
                : 'cursor-not-allowed bg-white/5 text-ink-tertiary',
            )}
          >
            {executing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {executing ? 'Executing…' : 'Execute'}
          </button>
        )}
      </div>

      <ol className="space-y-0 px-4 py-3">
        {workflow.steps.map((step, i) => {
          const selected = selectedStepId === step.id;
          return (
            <li key={step.id} className="relative flex gap-3">
              {/* Timeline rail */}
              <div className="flex flex-col items-center" aria-hidden="true">
                <span
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[11px]',
                    step.status === 'completed' && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
                    step.status === 'running' && 'border-sky-500/40 bg-sky-500/10 text-sky-300',
                    step.status === 'failed' && 'border-red-500/40 bg-red-500/10 text-red-300',
                    step.status === 'waiting_approval' && 'border-amber-400/40 bg-amber-400/10 text-amber-200',
                    (step.status === 'pending' || !step.status) && 'border-edge bg-raised text-ink-tertiary',
                  )}
                >
                  {i + 1}
                </span>
                {i < workflow.steps.length - 1 && <span className="w-px flex-1 bg-edge" />}
              </div>

              <button
                onClick={() => onSelectStep?.(selected ? null : step.id)}
                className={cn(
                  'mb-2.5 flex-1 rounded-xl border p-3 text-left transition-all hover:border-edgebright',
                  STEP_STATUS_STYLE[step.status] ?? STEP_STATUS_STYLE.pending,
                  selected && 'ring-2 ring-brand/60',
                )}
                aria-pressed={selected}
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 shrink-0">
                    <StepIcon status={step.status} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[13px] font-medium text-ink-primary">{step.name}</span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary ring-1 ring-inset ring-white/10">
                        {step.type}
                      </span>
                      {step.tool && (
                        <span className="font-mono text-[11px] text-ink-tertiary">via {step.tool}</span>
                      )}
                    </div>
                    {step.description && (
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{step.description}</p>
                    )}
                    {step.error && (
                      <p className="mt-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-2 py-1.5 text-xs leading-snug text-red-300">
                        {step.error}
                      </p>
                    )}
                    {step.result !== null && step.status === 'completed' && <ResultBlock result={step.result} />}
                    {step.type === 'approval' && step.status === 'waiting_approval' && onApprove && (
                      <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onApprove(step.id, true)}
                          className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Approve
                        </button>
                        <button
                          onClick={() => onApprove(step.id, false)}
                          className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
