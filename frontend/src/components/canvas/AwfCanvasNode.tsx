'use client';

import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  UserCheck,
  GitBranch,
  Layers,
  Cog,
  Mail,
  Globe,
  MessageSquare,
  FileText,
  Webhook,
} from 'lucide-react';
import type { AwfNodeData } from '@/lib/workflowToCanvas';
import { cn } from '@/lib/cn';

const STATUS_RING: Record<string, string> = {
  running: 'border-sky-500/70 shadow-[0_0_0_1px_rgba(56,189,248,0.4),0_0_24px_-4px_rgba(56,189,248,0.45)]',
  completed: 'border-emerald-500/50',
  failed: 'border-red-500/70 shadow-[0_0_0_1px_rgba(239,68,68,0.35)]',
  waiting_approval: 'border-amber-400/70 shadow-[0_0_0_1px_rgba(251,191,36,0.4),0_0_24px_-6px_rgba(251,191,36,0.5)]',
  pending: 'border-edgebright',
  skipped: 'border-edge opacity-70',
};

const STATUS_DOT: Record<string, string> = {
  running: 'bg-sky-400 animate-pulse-soft',
  completed: 'bg-emerald-400',
  failed: 'bg-red-400',
  waiting_approval: 'bg-amber-300 animate-pulse-soft',
  pending: 'bg-ink-tertiary',
  skipped: 'bg-ink-tertiary',
};

const STATUS_TEXT: Record<string, string> = {
  running: 'text-sky-300',
  completed: 'text-emerald-300',
  failed: 'text-red-300',
  waiting_approval: 'text-amber-200',
  pending: 'text-ink-tertiary',
  skipped: 'text-ink-tertiary',
};

/** Tint the type glyph so scans read like n8n's per-integration color chips. */
function typeChip(type: string, tool: string): string {
  const t = `${type} ${tool}`.toLowerCase();
  if (t.includes('approval') || t.includes('slack') || t.includes('email') || t.includes('mail'))
    return 'bg-violet-500/15 text-violet-300';
  if (t.includes('condition') || t.includes('branch') || t.includes('router'))
    return 'bg-amber-500/15 text-amber-300';
  if (t.includes('parallel') || t.includes('sub_')) return 'bg-sky-500/15 text-sky-300';
  if (t.includes('http') || t.includes('webhook') || t.includes('scrape') || t.includes('news'))
    return 'bg-emerald-500/15 text-emerald-300';
  if (t.includes('ppt') || t.includes('powerpoint') || t.includes('pdf') || t.includes('file') || t.includes('report'))
    return 'bg-orange-500/15 text-orange-300';
  return 'bg-white/5 text-ink-secondary';
}

function TypeIcon({ type, tool }: { type: string; tool: string }) {
  const cls = 'h-4 w-4';
  const t = `${type} ${tool}`.toLowerCase();
  if (t.includes('approval')) return <UserCheck className={cls} />;
  if (t.includes('condition') || t.includes('branch')) return <GitBranch className={cls} />;
  if (t.includes('parallel') || t.includes('sub_')) return <Layers className={cls} />;
  if (t.includes('mail') || t.includes('email')) return <Mail className={cls} />;
  if (t.includes('slack') || t.includes('chat') || t.includes('message')) return <MessageSquare className={cls} />;
  if (t.includes('http') || t.includes('webhook') || t.includes('scrape') || t.includes('news'))
    return <Globe className={cls} />;
  if (t.includes('ppt') || t.includes('pdf') || t.includes('file') || t.includes('report'))
    return <FileText className={cls} />;
  if (t.includes('webhook')) return <Webhook className={cls} />;
  return <Cog className={cls} />;
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-3 w-3 text-emerald-300" />;
    case 'failed':
      return <XCircle className="h-3 w-3 text-red-300" />;
    case 'running':
      return <Loader2 className="h-3 w-3 animate-spin text-sky-300" />;
    case 'waiting_approval':
      return <Clock className="h-3 w-3 text-amber-200" />;
    default:
      return <Clock className="h-3 w-3 text-ink-tertiary" />;
  }
}

function AwfCanvasNode({ data, selected }: NodeProps) {
  const { step, index } = data as unknown as AwfNodeData;
  const ring = STATUS_RING[step.status] ?? STATUS_RING.pending;
  const dot = STATUS_DOT[step.status] ?? STATUS_DOT.pending;
  const statusText = STATUS_TEXT[step.status] ?? STATUS_TEXT.pending;

  return (
    <div
      className={cn(
        'w-[264px] rounded-xl border bg-raised text-left shadow-node transition-all hover:-translate-y-px hover:shadow-pop',
        ring,
        selected && 'outline outline-2 outline-brand outline-offset-2',
      )}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-ink-tertiary hover:!bg-brand" />
      {/* Header: type chip + name + status dot */}
      <div className="flex items-center gap-2.5 px-3 pt-3">
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-white/10',
            typeChip(step.type, step.tool ?? ''),
          )}
        >
          <TypeIcon type={step.type} tool={step.tool ?? ''} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-tight text-ink-primary" title={step.name}>
            <span className="mr-1.5 font-mono text-[10px] font-normal text-ink-tertiary">
              {String((index ?? 0) + 1).padStart(2, '0')}
            </span>
            {step.name}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-tertiary">
            {step.tool || step.type}
            {step.depends_on?.length ? ` · ← ${step.depends_on.length} dep${step.depends_on.length > 1 ? 's' : ''}` : ' · start'}
          </p>
        </div>
        <span className={cn('h-2 w-2 shrink-0 rounded-full', dot)} title={step.status} aria-label={`Status: ${step.status}`} />
      </div>
      {/* Footer: type badge + live status */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <span className="rounded-md bg-base px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary ring-1 ring-inset ring-white/5">
          {step.type}
        </span>
        <span className={cn('flex items-center gap-1 text-[11px] font-medium capitalize', statusText)}>
          <StatusIcon status={step.status} />
          {step.status.replace('_', ' ')}
        </span>
      </div>
      {step.error && (
        <p className="mx-3 mb-3 rounded-lg border border-red-500/20 bg-red-500/10 px-2 py-1.5 text-[11px] leading-snug text-red-300 clamp-2">
          {step.error}
        </p>
      )}
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-ink-tertiary hover:!bg-brand" />
    </div>
  );
}

export default memo(AwfCanvasNode);
