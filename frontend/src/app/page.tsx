'use client'

import { useState, useEffect, useCallback } from 'react'
import { Cpu, History, RefreshCw } from 'lucide-react'
import PromptInput from '@/components/PromptInput'
import WorkflowPreview from '@/components/WorkflowPreview'
import ExecutionLog from '@/components/ExecutionLog'
import {
  Workflow,
  LogEntry,
  designWorkflow,
  executeWorkflow,
  getLogs,
  approveStep,
  listWorkflows,
} from '@/lib/api'

export default function Home() {
  const [workflow, setWorkflow] = useState<Workflow | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [pastWorkflows, setPastWorkflows] = useState<Workflow[]>([])
  const [activeTab, setActiveTab] = useState<'design' | 'history'>('design')

  useEffect(() => {
    listWorkflows().then(setPastWorkflows).catch(() => {})
  }, [])

  const handleDesign = useCallback(async (prompt: string) => {
    setLoading(true)
    setWorkflow(null)
    setLogs([])
    try {
      const wf = await designWorkflow(prompt)
      setWorkflow(wf)
      setPastWorkflows((prev) => [wf, ...prev].slice(0, 20))
      setActiveTab('design')
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Design failed')
    } finally {
      setLoading(false)
    }
  }, [])

  const handleExecute = useCallback(async () => {
    if (!workflow) return
    setExecuting(true)
    try {
      const wf = await executeWorkflow(workflow.id)
      setWorkflow(wf)
      const fetchedLogs = await getLogs(workflow.id)
      setLogs(fetchedLogs)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Execution failed')
    } finally {
      setExecuting(false)
    }
  }, [workflow])

  const handleApprove = useCallback(async (stepId: string, approved: boolean) => {
    if (!workflow) return
    try {
      const wf = await approveStep(workflow.id, stepId, approved)
      setWorkflow(wf)
      const fetchedLogs = await getLogs(workflow.id)
      setLogs(fetchedLogs)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Approval failed')
    }
  }, [workflow])

  const loadWorkflow = useCallback(async (id: string) => {
    setWorkflow(null)
    setLogs([])
    try {
      const res = await fetch(`http://localhost:8000/api/workflows/${id}`)
      const data = await res.json()
      setWorkflow(data.workflow)
      const logsRes = await fetch(`http://localhost:8000/api/workflows/${id}/logs`)
      const logsData = await logsRes.json()
      setLogs(logsData.logs || [])
      setActiveTab('design')
    } catch (err) {
      console.error(err)
    }
  }, [])

  return (
    <main className="min-h-screen">
      <header className="border-b border-gray-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-400" />
            <h1 className="text-lg font-bold">AWF</h1>
            <span className="text-xs text-gray-500 bg-gray-900 px-2 py-0.5 rounded-full">Agentic Workflow Framework</span>
          </div>
          <div className="text-xs text-gray-500">v0.1.0 / MVP</div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-6">
          <h2 className="text-sm font-medium text-gray-400 mb-3">Describe your workflow</h2>
          <PromptInput onSubmit={handleDesign} loading={loading} />
        </div>

        <div className="flex gap-2 border-b border-gray-800">
          <button
            onClick={() => setActiveTab('design')}
            className={`px-4 py-2 text-sm border-b-2 transition-colors ${
              activeTab === 'design'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            Workflow
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm border-b-2 transition-colors ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            History
          </button>
        </div>

        {activeTab === 'design' ? (
          workflow ? (
            <div className="space-y-4">
              <WorkflowPreview
                workflow={workflow}
                onExecute={handleExecute}
                onApprove={handleApprove}
                executing={executing}
              />
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-2">Execution Log</h3>
                <ExecutionLog logs={logs} />
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-gray-600">
              <Cpu className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">Enter a prompt above to design your first workflow</p>
              <p className="text-xs mt-2 text-gray-700">
                The Architect Agent will analyze your request and build a multi-step workflow
              </p>
            </div>
          )
        ) : (
          <div className="space-y-2">
            {pastWorkflows.length === 0 ? (
              <p className="text-center py-8 text-gray-600 text-sm">No workflows yet</p>
            ) : (
              pastWorkflows.map((wf) => (
                <button
                  key={wf.id}
                  onClick={() => loadWorkflow(wf.id)}
                  className="w-full text-left p-3 rounded-lg border border-gray-800 bg-gray-900/30 hover:bg-gray-900 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{wf.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium text-white ${
                      wf.status === 'completed' ? 'bg-green-600' :
                      wf.status === 'failed' ? 'bg-red-600' :
                      wf.status === 'running' ? 'bg-blue-600' : 'bg-gray-600'
                    }`}>{wf.status}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-1">{wf.description || wf.prompt}</p>
                  <p className="text-xs text-gray-700 mt-1">{new Date(wf.created_at + 'Z').toLocaleString()}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </main>
  )
}
