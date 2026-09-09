'use client';

import { useState } from 'react';
import { CornerDownLeft, Loader2, Send, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Props {
  onSubmit: (prompt: string) => Promise<void>;
  loading: boolean;
}

const EXAMPLES = [
  'Friday 5pm pipeline → deck → approval → Slack',
  'Scrape AI news → summarize → email team',
  'Welcome email to new signups',
];

export default function PromptInput({ onSubmit, loading }: Props) {
  const [prompt, setPrompt] = useState('');

  const canSubmit = prompt.trim().length > 0 && !loading;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (canSubmit) onSubmit(prompt.trim());
  };

  return (
    <section aria-label="Describe your workflow" className="rounded-xl2 border border-edge bg-panel shadow-panel">
      <div className="flex items-center justify-between border-b border-edge/70 px-4 py-2.5">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-primary">
          <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Describe your workflow
        </p>
        <p className="hidden items-center gap-1 font-mono text-[11px] text-ink-tertiary sm:flex">
          <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
          Ctrl + Enter to design
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 pt-3">
        <label htmlFor="awf-prompt" className="sr-only">
          Workflow description
        </label>
        <textarea
          id="awf-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSubmit();
          }}
          placeholder="Every Friday at 5pm, pull the deal pipeline from our CRM, format it into a PowerPoint deck, and email it to the partners for approval. If approved, post to Slack."
          className="min-h-[96px] w-full resize-y rounded-xl border border-edge bg-base px-3.5 py-3 text-sm leading-relaxed text-ink-primary placeholder:text-ink-tertiary focus:border-brand/60 focus:ring-2 focus:ring-brand/20"
          rows={4}
          disabled={loading}
          aria-busy={loading}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-ink-tertiary">Try</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={loading}
              onClick={() => setPrompt(ex)}
              className="rounded-full border border-edge bg-raised px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:border-edgebright hover:text-ink-primary disabled:opacity-50"
            >
              {ex}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="font-mono text-[11px] tabular-nums text-ink-tertiary" aria-live="polite">
              {prompt.length}/2000
            </span>
            <button
              type="submit"
              disabled={!canSubmit}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-all',
                canSubmit
                  ? 'bg-brand text-white shadow-[0_4px_16px_-4px_rgba(234,75,113,0.6)] hover:bg-brand-hover active:scale-[0.98]'
                  : 'cursor-not-allowed bg-white/5 text-ink-tertiary',
              )}
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {loading ? 'Designing…' : 'Design workflow'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
