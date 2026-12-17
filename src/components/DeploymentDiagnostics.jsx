import { useState } from 'react'
import { Server, Code2, Database, GitBranch, AlertTriangle, Lightbulb, Copy, Check, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { analyzeDeploymentError } from '../utils/logDiagnostics'
import { Badge, Button, cx } from './app/ui'

const TILE = { warn: 'bg-app-warn-soft text-app-warn', info: 'bg-app-info-soft text-app-info', err: 'bg-app-err-soft text-app-err' }

const ORIGIN = {
  server: { tone: 'warn', icon: Server, label: 'Server environment' },
  project: { tone: 'info', icon: Code2, label: 'Project code or config' },
  database: { tone: 'err', icon: Database, label: 'Database' },
}

/**
 * Why a deploy failed. Uses the stored AI diagnosis when there is one, otherwise pattern matching
 * on the log (utils/logDiagnostics). `onTriggerTriage` adds a button to ask the AI (a plan feature).
 */
export function DeploymentDiagnostics({ aiDiagnosis = null, logs = [], exitCode = null, onTriggerTriage = null, isTriaging = false, triageError = null, className = '' }) {
  const [expanded, setExpanded] = useState(true)
  const [copied, setCopied] = useState(false)

  const isAi = Boolean(aiDiagnosis)
  const heuristic = isAi ? null : analyzeDeploymentError(logs, exitCode)
  const d = isAi
    ? { origin: aiDiagnosis.origin || 'project', badge: aiDiagnosis.badge, title: aiDiagnosis.title, summary: aiDiagnosis.summary, suggestedFix: aiDiagnosis.suggestedFix, highlightedLine: aiDiagnosis.highlightedLine }
    : heuristic

  if (!d && !onTriggerTriage) return null

  const origin = ORIGIN[d?.origin] ?? { tone: 'err', icon: d?.iconType === 'git' ? GitBranch : AlertTriangle, label: 'Deploy' }
  const Icon = d?.iconType === 'git' ? GitBranch : origin.icon

  return (
    <section className={cx('rounded-lg border border-app-line bg-app-surface', className)} aria-label="Failure diagnosis">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={cx('w-7 h-7 rounded-md flex items-center justify-center shrink-0', TILE[origin.tone])}>
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-[14px] font-semibold text-app-fg">{d?.title || 'The deploy failed'}</h4>
              {d && <Badge tone={origin.tone}>{d.badge || origin.label}</Badge>}
              {isAi && (
                <Badge tone="accent" icon={Sparkles}>
                  AI diagnosis
                </Badge>
              )}
            </div>
            {!d && <p className="text-[13px] text-app-muted">No known pattern matched this log.</p>}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onTriggerTriage && (
            <Button size="sm" icon={Sparkles} loading={isTriaging} onClick={onTriggerTriage}>
              {isAi ? 'Ask AI again' : 'Ask AI'}
            </Button>
          )}
          {d && (
            <Button
              size="icon"
              tone="ghost"
              icon={expanded ? ChevronUp : ChevronDown}
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Hide diagnosis details' : 'Show diagnosis details'}
            />
          )}
        </div>
      </div>

      {triageError && <p className="px-4 pb-3 text-[13px] text-app-err">{triageError}</p>}

      {expanded && d && (
        <div className="px-4 pb-4 space-y-3 text-[13.5px] leading-relaxed">
          {d.summary && <p className="text-app-muted">{d.summary}</p>}
          {d.highlightedLine && (
            <div className="flex items-start justify-between gap-2 rounded-md bg-app-code border border-app-line p-2.5">
              <code className="font-mono text-[12px] text-red-300 break-all whitespace-pre-wrap">{d.highlightedLine}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(d.highlightedLine)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
                className="shrink-0 p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Copy the error line"
              >
                {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            </div>
          )}
          {d.suggestedFix && (
            <div className="flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-app-warn shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-app-fg">
                <span className="font-medium">Try this: </span>
                <span className="text-app-muted">{d.suggestedFix}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
