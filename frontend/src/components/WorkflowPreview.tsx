'use client'

import { Workflow, statusColors } from '@/lib/api'
import { CheckCircle, XCircle, Clock, Play, AlertTriangle, Loader2 } from 'lucide-react'

interface Props {
  workflow: Workflow
  onExecute?: () => void
  onApprove?: (stepId: string, approved: boolean) => void
  executing?: boolean
}

const stepIcons: Record<string, React.ReactNode> = {
  completed: <CheckCircle className="w-4 h-4 text-green-400" />,
  failed: <XCircle className="w-4 h-4 text-red-400" />,
  running: <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />,
  waiting_approval: <Clock className="w-4 h-4 text-yellow-400" />,
  pending: <Clock className="w-4 h-4 text-gray-500" />,
}

export default function WorkflowPreview({ workflow, onExecute, onApprove, executing }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{workflow.name}</h2>
          <p className="text-sm text-gray-400">{workflow.description}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[workflow.status] || 'bg-gray-600'} text-white`}>
            {workflow.status}
          </span>
          {workflow.status === 'draft' && onExecute && (
            <button
              onClick={onExecute}
              disabled={executing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 rounded-lg text-sm transition-colors"
            >
              {executing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3 h-3" />}
              Execute
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {workflow.steps.map((step, i) => (
          <div
            key={step.id}
            className={`flex items-start gap-3 p-3 rounded-lg border ${
              step.status === 'running'
                ? 'border-blue-500/50 bg-blue-500/10'
                : step.status === 'failed'
                ? 'border-red-500/50 bg-red-500/10'
                : step.status === 'waiting_approval'
                ? 'border-yellow-500/50 bg-yellow-500/10'
                : 'border-gray-800 bg-gray-900/50'
            }`}
          >
            <div className="mt-0.5">{stepIcons[step.status] || <Clock className="w-4 h-4 text-gray-500" />}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{step.name}</span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">{step.type}</span>
                {step.tool && <span className="text-xs text-gray-500">via {step.tool}</span>}
              </div>
              {step.description && <p className="text-xs text-gray-500 mt-0.5">{step.description}</p>}
              {step.error && <p className="text-xs text-red-400 mt-1">{step.error}</p>}
              {step.result !== null && step.status === 'completed' && (
                <details className="mt-1">
                  <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-300">Result</summary>
                  <pre className="text-xs text-gray-400 mt-1 bg-gray-950 p-2 rounded overflow-x-auto max-h-24">
                    {typeof step.result === 'string' ? step.result : JSON.stringify(step.result, null, 2)}
                  </pre>
                </details>
              )}
              {step.type === 'approval' && step.status === 'waiting_approval' && onApprove && (
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => onApprove(step.id, true)}
                    className="flex items-center gap-1 px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-xs transition-colors"
                  >
                    <CheckCircle className="w-3 h-3" /> Approve
                  </button>
                  <button
                    onClick={() => onApprove(step.id, false)}
                    className="flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-xs transition-colors"
                  >
                    <XCircle className="w-3 h-3" /> Reject
                  </button>
                </div>
              )}
            </div>
            {step.depends_on.length > 0 && (
              <div className="text-xs text-gray-600 shrink-0">
                after: {step.depends_on.map((d) => d.replace('step_', 's')).join(', ')}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
