'use client'

import { LogEntry } from '@/lib/api'
import { useEffect, useRef } from 'react'
import { Info, AlertTriangle, CheckCircle, UserCheck } from 'lucide-react'

interface Props {
  logs: LogEntry[]
}

const levelConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  info: { icon: <Info className="w-3 h-3" />, color: 'text-blue-400' },
  warning: { icon: <AlertTriangle className="w-3 h-3" />, color: 'text-yellow-400' },
  error: { icon: <AlertTriangle className="w-3 h-3" />, color: 'text-red-400' },
  approval: { icon: <UserCheck className="w-3 h-3" />, color: 'text-green-400' },
}

export default function ExecutionLog({ logs }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs.length])

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-3 max-h-80 overflow-y-auto font-mono text-xs">
      {logs.length === 0 ? (
        <p className="text-gray-500 text-center py-4">No logs yet</p>
      ) : (
        <div className="space-y-1">
          {logs.map((log) => {
            const cfg = levelConfig[log.level] || levelConfig.info
            return (
              <div key={log.id} className="flex items-start gap-2 text-gray-400">
                <span className={`mt-0.5 shrink-0 ${cfg.color}`}>{cfg.icon}</span>
                <span className="text-gray-600 shrink-0">
                  {log.created_at ? new Date(log.created_at + 'Z').toLocaleTimeString() : ''}
                </span>
                {log.step_id && <span className="text-gray-600 shrink-0">[{log.step_id}]</span>}
                <span className="text-gray-300">{log.message}</span>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>
      )}
    </div>
  )
}
