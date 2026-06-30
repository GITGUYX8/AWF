'use client'

import { useState } from 'react'
import { Send, Loader2 } from 'lucide-react'

interface Props {
  onSubmit: (prompt: string) => Promise<void>
  loading: boolean
}

export default function PromptInput({ onSubmit, loading }: Props) {
  const [prompt, setPrompt] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (prompt.trim() && !loading) {
      onSubmit(prompt.trim())
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="relative">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your workflow...&#10;&#10;Example: Every Friday at 5pm, pull deal pipeline from our CRM, format it into a PowerPoint deck, and email it to the partners for approval. If approved, post to Slack."
          className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 pr-12 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          rows={4}
          disabled={loading}
        />
        <button
          type="submit"
          disabled={!prompt.trim() || loading}
          className="absolute bottom-3 right-3 p-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white rounded-lg transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </form>
  )
}
