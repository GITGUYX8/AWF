'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Workflow as WorkflowIcon,
  History,
  Layers,
  Terminal,
  LayoutGrid,
  List,
  Play,
  Loader2,
  CircleDot,
  ChevronRight,
  X,
} from 'lucide-react';
import PromptInput from '@/components/PromptInput';
import WorkflowPreview from '@/components/WorkflowPreview';
import WorkflowCanvas from '@/components/canvas/WorkflowCanvas';
import ExecutionLog from '@/components/ExecutionLog';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import Toasts, { type Toast } from '@/components/ui/Toasts';
import {
  Workflow,
  LogEntry,
  designWorkflow,
  executeAsyncWorkflow,
  getWorkflow,
  getLogs,
  approveStep,
  listWorkflows,
  subscribeWorkflow,
} from '@/lib/api';
import { cn } from '@/lib/cn';

let toastId = 0;

function SkeletonSteps() {
  return (
    <div className="rounded-xl2 border border-edge bg-panel p-4 shadow-panel" aria-hidden="true">
      <div className="awf-skeleton mb-3 h-5 w-48 rounded-md" />
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-xl border border-edge bg-raised/50 p-3">
            <div className="awf-skeleton h-6 w-6 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <div className="awf-skeleton h-3.5 w-2/3 rounded" />
              <div className="awf-skeleton h-3 w-1/3 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StepInspector({ workflow, stepId, onClose }: { workflow: Workflow; stepId: string; onClose: () => void }) {
  const step = workflow.steps.find((s) => s.id === stepId);
  if (!step) return null;
  return (
    <section aria-label="Step details" className="rounded-xl2 border border-edge bg-panel p-4 shadow-panel">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-tertiary">Inspector · {step.id}</p>
          <h3 className="mt-0.5 truncate text-sm font-semibold text-ink-primary">{step.name}</h3>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-ink-tertiary transition-colors hover:bg-raised hover:text-ink-primary"
          aria-label="Close step inspector"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusPill status={step.status} />
        <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary ring-1 ring-inset ring-white/10">
          {step.type}
        </span>
        {step.tool && <span className="font-mono text-[11px] text-ink-tertiary">via {step.tool}</span>}
      </div>
      {step.description && <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">{step.description}</p>}
      {step.tool_input && Object.keys(step.tool_input).length > 0 && (
        <div className="mt-3">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-tertiary">Input</p>
          <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-edge bg-base p-2.5 font-mono text-[11px] leading-relaxed text-ink-secondary">
            {JSON.stringify(step.tool_input, null, 2)}
          </pre>
        </div>
      )}
      {step.approval_config && (
        <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.07] p-2.5 text-xs text-amber-200/90">
          {step.approval_config.message || 'Requires human approval.'}
        </div>
      )}
    </section>
  );
}

export default function Home() {
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [pastWorkflows, setPastWorkflows] = useState<Workflow[]>([]);
  const [activeTab, setActiveTab] = useState<'design' | 'history'>('design');
  const [viewMode, setViewMode] = useState<'canvas' | 'list'>('canvas');
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [backendOk, setBackendOk] = useState<boolean | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const pushToast = useCallback((kind: Toast['kind'], message: string) => {
    toastId += 1;
    const id = toastId;
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    listWorkflows()
      .then((wfs) => {
        setPastWorkflows(wfs);
        setBackendOk(true);
      })
      .catch(() => setBackendOk(false));
    return () => unsubscribeRef.current?.();
  }, []);

  const applyLiveEvent = useCallback((type: string, data: Record<string, unknown>, wfId: string) => {
    setWorkflow((prev) => {
      if (!prev || prev.id !== wfId) return prev;
      const steps = prev.steps.map((s) => {
        if (s.id !== data.step_id) return s;
        switch (type) {
          case 'step_start':
            return { ...s, status: 'running' };
          case 'step_complete':
            return { ...s, status: 'completed', result: data.result };
          case 'step_failed':
            return { ...s, status: 'failed', error: data.error as string };
          case 'step_retry':
            return { ...s, status: 'running' };
          case 'waiting_approval':
            return { ...s, status: 'waiting_approval' };
          default:
            return s;
        }
      });
      return { ...prev, steps };
    });
  }, []);

  const finishExecution = useCallback(
    async (wfId: string) => {
      try {
        const [freshLogs, finalWf] = await Promise.all([getLogs(wfId), getWorkflow(wfId)]);
        setLogs(freshLogs);
        setWorkflow(finalWf);
        setPastWorkflows((prev) => {
          const others = prev.filter((w) => w.id !== wfId);
          return [finalWf, ...others].slice(0, 20);
        });
        if (finalWf.status === 'failed') pushToast('error', 'Workflow finished with failures. Check the flagged step.');
        else pushToast('success', 'Workflow completed.');
      } catch {
        /* keep last known state */
      } finally {
        setExecuting(false);
      }
    },
    [pushToast],
  );

  const handleDesign = useCallback(
    async (prompt: string) => {
      setLoading(true);
      setWorkflow(null);
      setLogs([]);
      setSelectedStepId(null);
      try {
        const wf = await designWorkflow(prompt);
        setWorkflow(wf);
        setPastWorkflows((prev) => [wf, ...prev].slice(0, 20));
        setActiveTab('design');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Design failed');
      } finally {
        setLoading(false);
      }
    },
    [pushToast],
  );

  const handleExecute = useCallback(async () => {
    if (!workflow) return;
    setExecuting(true);
    setLogs([]);
    try {
      const wf = await executeAsyncWorkflow(workflow.id);
      setWorkflow(wf);
      const unsubscribe = subscribeWorkflow(
        workflow.id,
        (type, data) => applyLiveEvent(type, data, workflow.id),
        () => finishExecution(workflow.id),
        (err) => {
          pushToast('error', err.message);
          setExecuting(false);
        },
      );
      unsubscribeRef.current = unsubscribe;
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Execution failed');
      setExecuting(false);
    }
  }, [workflow, applyLiveEvent, finishExecution, pushToast]);

  const handleApprove = useCallback(
    async (stepId: string, approved: boolean) => {
      if (!workflow) return;
      try {
        const wf = await approveStep(workflow.id, stepId, approved);
        setWorkflow(wf);
        pushToast(approved ? 'success' : 'info', approved ? 'Step approved — resuming.' : 'Step rejected.');
        if (approved) {
          const unsubscribe = subscribeWorkflow(
            workflow.id,
            (type, data) => applyLiveEvent(type, data, workflow.id),
            () => finishExecution(workflow.id),
            (err) => pushToast('error', err.message),
          );
          unsubscribeRef.current = unsubscribe;
        } else {
          setLogs(await getLogs(workflow.id));
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Approval failed');
      }
    },
    [workflow, applyLiveEvent, finishExecution, pushToast],
  );

  const loadWorkflow = useCallback(
    async (id: string) => {
      setWorkflow(null);
      setLogs([]);
      setSelectedStepId(null);
      try {
        const [wf, wfLogs] = await Promise.all([getWorkflow(id), getLogs(id)]);
        setWorkflow(wf);
        setLogs(wfLogs);
        setActiveTab('design');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Could not load workflow');
      }
    },
    [pushToast],
  );

  const progress = useMemo(() => {
    if (!workflow?.steps.length) return 0;
    return Math.round((workflow.steps.filter((s) => s.status === 'completed').length / workflow.steps.length) * 100);
  }, [workflow]);

  return (
    <div className="flex min-h-screen">
      {/* Left icon rail — n8n-style slim nav */}
      <nav aria-label="Primary" className="sticky top-0 hidden h-screen w-12 shrink-0 flex-col items-center gap-1 border-r border-edge bg-panel py-3 sm:flex">
        <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white shadow-[0_4px_16px_-4px_rgba(234,75,113,0.7)]">
          <WorkflowIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        {[
          { id: 'design' as const, icon: Layers, label: 'Design' },
          { id: 'history' as const, icon: History, label: 'History' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            title={item.label}
            aria-label={item.label}
            aria-pressed={activeTab === item.id}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
              activeTab === item.id ? 'bg-raised text-ink-primary ring-1 ring-inset ring-white/10' : 'text-ink-tertiary hover:bg-raised hover:text-ink-secondary',
            )}
          >
            <item.icon className="h-4 w-4" />
          </button>
        ))}
        <span className="mt-auto flex h-9 w-9 items-center justify-center rounded-lg text-ink-tertiary" title="Logs live below the canvas">
          <Terminal className="h-4 w-4" aria-hidden="true" />
        </span>
      </nav>

      <div className="min-w-0 flex-1">
        {/* Top execution bar */}
        <header className="sticky top-0 z-30 border-b border-edge bg-base/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white sm:hidden">
                <WorkflowIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-semibold tracking-tight text-ink-primary">AWF Studio</h1>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-tertiary ring-1 ring-inset ring-white/10">
                    MVP
                  </span>
                </div>
                <p className="hidden truncate text-xs text-ink-tertiary md:block">
                  {workflow ? `${workflow.name} · ${workflow.steps.length} steps · ${progress}%` : 'Agentic Workflow Framework'}
                </p>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span
                className="hidden items-center gap-1.5 rounded-full border border-edge bg-panel px-2.5 py-1 font-mono text-[11px] text-ink-secondary sm:flex"
                title={backendOk === false ? 'Backend unreachable' : 'Backend status'}
              >
                <CircleDot className={cn('h-3 w-3', backendOk === false ? 'text-red-400' : backendOk ? 'text-emerald-400' : 'text-ink-tertiary')} />
                {backendOk === false ? 'offline' : backendOk ? 'connected' : '…'}
              </span>
              {workflow && activeTab === 'design' && (
                <div className="flex items-center rounded-lg border border-edge bg-panel p-0.5" role="group" aria-label="View mode">
                  <button
                    onClick={() => setViewMode('canvas')}
                    className={cn('flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors', viewMode === 'canvas' ? 'bg-raised text-ink-primary ring-1 ring-inset ring-white/10' : 'text-ink-tertiary hover:text-ink-secondary')}
                    aria-pressed={viewMode === 'canvas'}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" /> Canvas
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={cn('flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors', viewMode === 'list' ? 'bg-raised text-ink-primary ring-1 ring-inset ring-white/10' : 'text-ink-tertiary hover:text-ink-secondary')}
                    aria-pressed={viewMode === 'list'}
                  >
                    <List className="h-3.5 w-3.5" /> List
                  </button>
                </div>
              )}
              {workflow && workflow.status === 'draft' && activeTab === 'design' && (
                <button
                  onClick={handleExecute}
                  disabled={executing}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-all',
                    executing ? 'cursor-wait bg-white/5 text-ink-tertiary' : 'bg-brand text-white shadow-[0_4px_16px_-4px_rgba(234,75,113,0.6)] hover:bg-brand-hover active:scale-[0.98]',
                  )}
                >
                  {executing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  {executing ? 'Running…' : 'Execute'}
                </button>
              )}
            </div>
          </div>
          {/* Mobile tabs */}
          <div className="flex gap-1 border-t border-edge/60 px-4 py-1.5 sm:hidden" role="tablist" aria-label="Sections">
            {(['design', 'history'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={activeTab === t}
                onClick={() => setActiveTab(t)}
                className={cn('rounded-md px-3 py-1.5 text-xs font-medium capitalize', activeTab === t ? 'bg-raised text-ink-primary' : 'text-ink-tertiary')}
              >
                {t}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
          <PromptInput onSubmit={handleDesign} loading={loading} />

          {activeTab === 'design' ? (
            loading ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="awf-skeleton h-[520px] rounded-xl2 border border-edge" />
                <SkeletonSteps />
              </div>
            ) : workflow ? (
              viewMode === 'canvas' ? (
                <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                  <div className="min-w-0 space-y-4">
                    <WorkflowCanvas workflow={workflow} onApprove={handleApprove} onSelectStep={setSelectedStepId} selectedStepId={selectedStepId} />
                    <ExecutionLog logs={logs} />
                  </div>
                  <div className="min-w-0 space-y-4">
                    {selectedStepId && <StepInspector workflow={workflow} stepId={selectedStepId} onClose={() => setSelectedStepId(null)} />}
                    <WorkflowPreview
                      workflow={workflow}
                      onExecute={handleExecute}
                      onApprove={handleApprove}
                      executing={executing}
                      selectedStepId={selectedStepId}
                      onSelectStep={setSelectedStepId}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                  <div className="min-w-0 space-y-4">
                    <WorkflowPreview
                      workflow={workflow}
                      onExecute={handleExecute}
                      onApprove={handleApprove}
                      executing={executing}
                      selectedStepId={selectedStepId}
                      onSelectStep={setSelectedStepId}
                    />
                    <ExecutionLog logs={logs} />
                  </div>
                  <div className="min-w-0 space-y-4">
                    {selectedStepId ? (
                      <StepInspector workflow={workflow} stepId={selectedStepId} onClose={() => setSelectedStepId(null)} />
                    ) : (
                      <div className="rounded-xl2 border border-edge bg-panel p-4 text-[13px] leading-relaxed text-ink-secondary">
                        Select any step to inspect its tool input, approval config, and result payload.
                      </div>
                    )}
                  </div>
                </div>
              )
            ) : (
              <EmptyState
                icon={WorkflowIcon}
                title="Design your first workflow"
                description="Describe the outcome in plain language. The Architect agent drafts the steps, wires dependencies, and flags approvals — then you execute with one click."
                hint="Tip: include trigger, data source, and approval rule"
              >
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-ink-tertiary">
                  <span className="rounded-full border border-edge bg-raised px-2.5 py-1">CRM → deck → approval → Slack</span>
                  <span className="rounded-full border border-edge bg-raised px-2.5 py-1">News → summary → email</span>
                </div>
              </EmptyState>
            )
          ) : (
            <section aria-label="Workflow history" className="space-y-2">
              {pastWorkflows.length === 0 ? (
                <EmptyState icon={History} title="No workflows yet" description="Designed workflows will appear here for quick reload." />
              ) : (
                pastWorkflows.map((wf) => (
                  <button
                    key={wf.id}
                    onClick={() => loadWorkflow(wf.id)}
                    className="group w-full rounded-xl border border-edge bg-panel p-3.5 text-left shadow-panel transition-all hover:-translate-y-px hover:border-edgebright"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-primary">{wf.name}</span>
                      <StatusPill status={wf.status} />
                      <ChevronRight className="h-4 w-4 text-ink-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-ink-secondary" />
                    </div>
                    <p className="mt-1 line-clamp-1 text-[13px] text-ink-secondary">{wf.description || wf.prompt}</p>
                    <p className="mt-1.5 flex items-center gap-2 font-mono text-[11px] text-ink-tertiary">
                      <span>{wf.steps.length} steps</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(wf.created_at + 'Z').toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{wf.id.slice(0, 8)}</span>
                    </p>
                  </button>
                ))
              )}
            </section>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 font-mono text-[11px] text-ink-tertiary">
            <span>AWF Studio · Architect → Executor · human-in-the-loop</span>
            <span>Ctrl+Enter designs · click a node or step to inspect</span>
          </footer>
        </main>
      </div>

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
