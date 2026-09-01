const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

export interface WorkflowStep {
  id: string
  name: string
  description: string
  type: string
  tool: string
  tool_input: Record<string, unknown>
  depends_on: string[]
  status: string
  result: unknown
  error: string | null
  approval_config: { assigned_to: string[]; message: string } | null
  approval_status: string | null
}

export interface Workflow {
  id: string
  name: string
  description: string
  prompt: string
  steps: WorkflowStep[]
  status: string
  created_at: string
  updated_at: string
  execution_log: Record<string, unknown>[]
}

export interface LogEntry {
  id: number
  workflow_id: string
  step_id: string
  level: string
  message: string
  data: string
  created_at: string
}

export async function designWorkflow(prompt: string): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/design`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  })
  if (!res.ok) throw new Error((await res.json()).detail || 'Design failed')
  const data = await res.json()
  return data.workflow
}

export async function executeWorkflow(workflowId: string): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/${workflowId}/execute`, {
    method: 'POST',
  })
  if (!res.ok) throw new Error((await res.json()).detail || 'Execution failed')
  const data = await res.json()
  return data.workflow
}

export async function executeAsyncWorkflow(workflowId: string): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/${workflowId}/execute-async`, {
    method: 'POST',
  })
  if (!res.ok) throw new Error((await res.json()).detail || 'Execution failed')
  const data = await res.json()
  return data.workflow
}

export function subscribeWorkflow(
  workflowId: string,
  onEvent: (type: string, data: Record<string, unknown>) => void,
  onDone: () => void,
  onError: (err: Error) => void,
): () => void {
  const url = `${API_BASE}/workflows/${workflowId}/stream`
  const source = new EventSource(url)

  source.addEventListener('step_start', (e) => onEvent('step_start', JSON.parse(e.data)))
  source.addEventListener('step_complete', (e) => onEvent('step_complete', JSON.parse(e.data)))
  source.addEventListener('step_failed', (e) => onEvent('step_failed', JSON.parse(e.data)))
  source.addEventListener('step_retry', (e) => onEvent('step_retry', JSON.parse(e.data)))
  source.addEventListener('waiting_approval', (e) => onEvent('waiting_approval', JSON.parse(e.data)))
  source.addEventListener('workflow_started', (e) => onEvent('workflow_started', JSON.parse(e.data)))
  source.addEventListener('workflow_done', () => {
    source.close()
    onDone()
  })
  source.addEventListener('error', (e) => {
    source.close()
    onError(new Error('SSE connection failed'))
  })

  return () => source.close()
}

export async function designAndExecute(prompt: string): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/design-and-execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  })
  if (!res.ok) throw new Error((await res.json()).detail || 'Failed')
  const data = await res.json()
  return data.workflow
}

export async function getWorkflow(id: string): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/${id}`)
  if (!res.ok) throw new Error('Not found')
  const data = await res.json()
  return data.workflow
}

export async function listWorkflows(): Promise<Workflow[]> {
  const res = await fetch(`${API_BASE}/workflows`)
  if (!res.ok) return []
  const data = await res.json()
  return data.workflows
}

export async function getLogs(workflowId: string): Promise<LogEntry[]> {
  const res = await fetch(`${API_BASE}/workflows/${workflowId}/logs`)
  if (!res.ok) return []
  const data = await res.json()
  return data.logs
}

export async function approveStep(
  workflowId: string,
  stepId: string,
  approved: boolean,
  comment?: string
): Promise<Workflow> {
  const res = await fetch(`${API_BASE}/workflows/${workflowId}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step_id: stepId, approved, comment }),
  })
  if (!res.ok) throw new Error('Approval failed')
  const data = await res.json()
  return data.workflow
}

export const statusColors: Record<string, string> = {
  draft: 'bg-gray-600',
  running: 'bg-blue-500',
  completed: 'bg-green-500',
  failed: 'bg-red-500',
  paused: 'bg-yellow-500',
  cancelled: 'bg-gray-400',
  pending: 'bg-gray-600',
  waiting_approval: 'bg-yellow-500',
}
