'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ArrowRightLeft, CheckCircle2, Rows3, Columns3, XCircle } from 'lucide-react';
import type { Workflow } from '@/lib/api';
import { autoLayout, buildCanvasGraph, type AwfNodeData } from '@/lib/workflowToCanvas';
import AwfCanvasNode from './AwfCanvasNode';
import StatusPill from '@/components/ui/StatusPill';
import { cn } from '@/lib/cn';

const nodeTypes = { awfNode: AwfCanvasNode };

interface Props {
  workflow: Workflow;
  onApprove?: (stepId: string, approved: boolean) => void;
  onSelectStep?: (stepId: string | null) => void;
  selectedStepId?: string | null;
}

const CANVAS_BG = '#14171e';

const LEGEND = [
  { label: 'Pending', dot: 'bg-ink-tertiary' },
  { label: 'Running', dot: 'bg-sky-400' },
  { label: 'Completed', dot: 'bg-emerald-400' },
  { label: 'Approval', dot: 'bg-amber-300' },
  { label: 'Failed', dot: 'bg-red-400' },
];

export default function WorkflowCanvas({ workflow, onApprove, onSelectStep, selectedStepId }: Props) {
  const [direction, setDirection] = useState<'LR' | 'TB'>('LR');
  const initial = useMemo(() => buildCanvasGraph(workflow), [workflow.id]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<AwfNodeData>>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initial.edges);

  // Rebuild layout on new workflow / direction change; patch statuses live otherwise.
  useEffect(() => {
    const rebuilt = buildCanvasGraph(workflow);
    const laidOut = { ...rebuilt, nodes: autoLayout(rebuilt.nodes, rebuilt.edges, direction) };
    setNodes((prev) => {
      const sameShape =
        prev.length === laidOut.nodes.length && prev.every((p, i) => p.id === laidOut.nodes[i].id);
      if (sameShape && direction === 'LR') {
        const statusById = new Map(workflow.steps.map((s, i) => [s.id, { ...s, index: i }]));
        return prev.map((p) => {
          const entry = statusById.get(p.id);
          if (!entry) return p;
          const prevStep = (p.data as AwfNodeData).step;
          if (prevStep.status === entry.status && prevStep.error === entry.error) return p;
          return { ...p, data: { ...p.data, step: entry } };
        });
      }
      return laidOut.nodes.map((n) => ({ ...n, selected: n.id === selectedStepId }));
    });
    setEdges(laidOut.edges);
  }, [workflow, direction, setNodes, setEdges, selectedStepId]);

  const waitingNode = useMemo(
    () => workflow.steps.find((s) => s.type === 'approval' && s.status === 'waiting_approval'),
    [workflow],
  );

  const done = workflow.steps.filter((s) => s.status === 'completed').length;
  const progress = workflow.steps.length ? Math.round((done / workflow.steps.length) * 100) : 0;

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node<AwfNodeData>) => {
      setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === node.id })));
      onSelectStep?.(node.id);
    },
    [setNodes, onSelectStep],
  );

  const onPaneClick = useCallback(() => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
    onSelectStep?.(null);
  }, [setNodes, onSelectStep]);

  return (
    <div className="overflow-hidden rounded-xl2 border border-edge bg-panel shadow-panel">
      {/* Canvas header — n8n-style execution bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-edge/70 bg-panel px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-ink-primary">{workflow.name}</p>
            <StatusPill status={workflow.status} />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div
              className="h-1 w-32 overflow-hidden rounded-full bg-white/5"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Workflow progress"
            >
              <div className="h-full rounded-full bg-gradient-to-r from-brand to-amber-400 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="font-mono text-[11px] tabular-nums text-ink-tertiary">
              {done}/{workflow.steps.length} steps · {progress}%
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center rounded-lg border border-edge bg-base p-0.5" role="group" aria-label="Canvas layout">
            <button
              onClick={() => setDirection('LR')}
              title="Horizontal layout"
              className={cn(
                'rounded-md p-1.5 transition-colors',
                direction === 'LR' ? 'bg-raised text-ink-primary' : 'text-ink-tertiary hover:text-ink-secondary',
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setDirection('TB')}
              title="Vertical layout"
              className={cn(
                'rounded-md p-1.5 transition-colors',
                direction === 'TB' ? 'bg-raised text-ink-primary' : 'text-ink-tertiary hover:text-ink-secondary',
              )}
            >
              <Rows3 className="h-3.5 w-3.5" />
            </button>
          </div>
          {waitingNode && onApprove && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5">
              <span className="max-w-40 truncate text-xs text-amber-200">Approval: {waitingNode.name}</span>
              <button
                onClick={() => onApprove(waitingNode.id, true)}
                className="flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-3 w-3" /> Approve
              </button>
              <button
                onClick={() => onApprove(waitingNode.id, false)}
                className="flex items-center gap-1 rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-red-500"
              >
                <XCircle className="h-3 w-3" /> Reject
              </button>
            </div>
          )}
        </div>
      </div>

      <div style={{ background: CANVAS_BG }} className="relative h-[460px] w-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.2}
          maxZoom={1.5}
          colorMode="dark"
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#2a2f3a" />
          <Controls position="bottom-left" />
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            style={{ background: '#1a1e27', border: '1px solid #262c38' }}
            maskColor="rgba(20,23,30,0.7)"
          />
        </ReactFlow>

        {/* Status legend overlay */}
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-3 rounded-lg border border-edge/80 bg-base/85 px-2.5 py-1.5 backdrop-blur">
          {LEGEND.map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
              <span className={cn('h-1.5 w-1.5 rounded-full', l.dot)} />
              {l.label}
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1 rounded-lg border border-edge/80 bg-base/85 px-2 py-1.5 font-mono text-[11px] text-ink-tertiary backdrop-blur">
          <ArrowRightLeft className="h-3 w-3" />
          drag to pan · scroll to zoom
        </div>
      </div>
    </div>
  );
}
