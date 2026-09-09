import dagre from 'dagre'
import type { Node, Edge } from '@xyflow/react'
import type { Workflow, WorkflowStep } from '@/lib/api'

export interface AwfNodeData extends Record<string, unknown> {
  step: WorkflowStep;
  index: number;
}

export const NODE_WIDTH = 264;
export const NODE_HEIGHT = 118;

const STATUS_EDGE_COLOR: Record<string, string> = {
  running: '#38bdf8',
  completed: '#34d399',
  failed: '#f87171',
  waiting_approval: '#fbbf24',
  pending: '#3a4152',
};

/**
 * Convert an AWF Workflow (depends_on DAG) into React Flow nodes + edges.
 * Clean-room implementation inspired by n8n's canvas UX (VueFlow) —
 * no n8n source copied (Sustainable Use License hygiene).
 */
export function awfToFlow(workflow: Workflow): { nodes: Node<AwfNodeData>[]; edges: Edge[] } {
  const stepIds = new Set(workflow.steps.map((s) => s.id))

  const nodes: Node<AwfNodeData>[] = workflow.steps.map((step, index) => ({
    id: step.id,
    type: 'awfNode',
    position: { x: 0, y: 0 },
    data: { step, index },
  }))

  const edges: Edge[] = []
  for (const step of workflow.steps) {
    for (const dep of step.depends_on ?? []) {
      if (!stepIds.has(dep)) continue
      const active = step.status === 'running' || step.status === 'waiting_approval'
      edges.push({
        id: `${dep}->${step.id}`,
        source: dep,
        target: step.id,
        animated: active,
        style: {
          stroke: STATUS_EDGE_COLOR[step.status] ?? '#3a4152',
          strokeWidth: active ? 2.5 : 1.75,
        },
      })
    }
  }

  // Chain fallback: sequential workflows designed by Architect often have
  // empty depends_on but implicit order step_1 -> step_2 -> ...
  if (edges.length === 0 && nodes.length > 1) {
    for (let i = 1; i < nodes.length; i++) {
      const prev = workflow.steps[i - 1]
      const cur = workflow.steps[i]
      edges.push({
        id: `${prev.id}->${cur.id}`,
        source: prev.id,
        target: cur.id,
        animated: cur.status === 'running',
        style: { stroke: '#3a4152', strokeWidth: 1.75 },
      })
    }
  }

  return { nodes, edges }
}

/** Left-to-right auto-layout (n8n default direction) using dagre. */
export function autoLayout(
  nodes: Node<AwfNodeData>[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
): Node<AwfNodeData>[] {
  if (nodes.length === 0) return nodes
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: direction, ranksep: 80, nodesep: 36 })

  for (const n of nodes) g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  for (const e of edges) g.setEdge(e.source, e.target)
  dagre.layout(g)

  return nodes.map((n) => {
    const p = g.node(n.id)
    return { ...n, position: { x: p.x - NODE_WIDTH / 2, y: p.y - NODE_HEIGHT / 2 } }
  })
}

export function buildCanvasGraph(workflow: Workflow): { nodes: Node<AwfNodeData>[]; edges: Edge[] } {
  const { nodes, edges } = awfToFlow(workflow)
  return { nodes: autoLayout(nodes, edges), edges }
}
