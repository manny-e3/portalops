import { useMemo } from 'react'
import { CheckCircle2, XCircle, Loader2, ChevronRight, Clock } from 'lucide-react'
import { cx } from './app/ui'

// The steps the deploy job reports as SYSTEM lines, in the order it runs them. Only steps that
// actually appear in a deploy's log are shown: a deploy without pre-deploy commands has no such step.
const KNOWN_STEPS = [
  { id: 'connect', label: 'Connect', match: (l) => l.startsWith('Connecting to ') },
  { id: 'fetch', label: 'Fetch code', match: (l) => l.startsWith('Fetching ') },
  { id: 'env', label: 'Write .env', match: (l) => l === 'Writing .env' },
  { id: 'pre', label: 'Pre-deploy', match: (l) => l === 'Pre-deploy commands' },
  { id: 'laravel', label: 'Laravel setup', match: (l) => l.startsWith('Configuring Laravel') },
  { id: 'composer', label: 'Composer', match: (l) => l.startsWith('Installing Composer') },
  { id: 'post', label: 'Post-deploy', match: (l) => l === 'Post-deploy commands' },
  { id: 'health', label: 'Health check', match: (l) => l.startsWith('Health check ') },
  { id: 'done', label: 'Finished', match: (l) => l === 'Deploy finished' },
]

/** Steps seen in the log, in the order they first appeared. */
export function stepsFromLogs(logs) {
  const seen = []
  for (const entry of logs) {
    if (entry.stream !== 'SYSTEM') continue
    const line = String(entry.line ?? entry.text ?? '').trim()
    const step = KNOWN_STEPS.find((s) => s.match(line))
    if (step && !seen.some((s) => s.id === step.id)) seen.push(step)
  }
  return seen
}

/**
 * The steps of a deploy so far. Props `strategy`, `canaryPercent` and `framework` are accepted for
 * older callers and ignored: the engine has no canary or per-framework stages.
 */
export function PipelineStepper({ status = 'RUNNING', logs = [], activeStage = null, onStageClick = null, className = '' }) {
  const s = String(status || 'QUEUED').toUpperCase()
  const steps = useMemo(() => stepsFromLogs(logs), [logs])

  if (s === 'QUEUED' || steps.length === 0) {
    return (
      <div className={cx('flex items-center gap-2 text-[12.5px] text-app-muted', className)}>
        {s === 'QUEUED' ? (
          <>
            <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Waiting for a worker
          </>
        ) : s === 'RUNNING' ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Starting
          </>
        ) : (
          'No steps were recorded for this deploy.'
        )}
      </div>
    )
  }

  return (
    <ol className={cx('flex items-center gap-1 overflow-x-auto', className)} aria-label="Deploy steps">
      {steps.map((step, i) => {
        const last = i === steps.length - 1
        const state = s === 'SUCCESS' || !last ? 'done' : s === 'RUNNING' ? 'current' : s === 'FAILED' ? 'failed' : 'stopped'
        const Icon = { done: CheckCircle2, current: Loader2, failed: XCircle, stopped: XCircle }[state]
        const selected = activeStage === step.id
        const Tag = onStageClick ? 'button' : 'span'
        return (
          <li key={step.id} className="flex items-center gap-1 shrink-0">
            <Tag
              {...(onStageClick && { type: 'button', onClick: () => onStageClick(step.id) })}
              className={cx(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-[12px] font-medium whitespace-nowrap',
                state === 'done' && 'border-transparent bg-app-ok-soft text-app-ok',
                state === 'current' && 'border-transparent bg-app-info-soft text-app-info',
                state === 'failed' && 'border-transparent bg-app-err-soft text-app-err',
                state === 'stopped' && 'border-app-line bg-app-raised text-app-muted',
                selected && 'ring-2 ring-app-accent/50',
                onStageClick && 'cursor-pointer',
              )}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <Icon className={cx('w-3.5 h-3.5', state === 'current' && 'animate-spin')} aria-hidden="true" />
              {step.label}
              <span className="sr-only">{{ done: '(done)', current: '(running)', failed: '(failed here)', stopped: '(stopped here)' }[state]}</span>
            </Tag>
            {!last && <ChevronRight className="w-3.5 h-3.5 text-app-subtle shrink-0" aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}
