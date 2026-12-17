// The hero's picture of the product: a deploy as the console shows it. The log lines are the
// ones the deploy engine prints for a Laravel app; the project, commit and timings are examples.
import { useEffect, useState } from 'react'
import { CheckCircle2, CircleDot, GitBranch, GitCommit, Server } from 'lucide-react'

const LINES = [
  { t: 'sys', text: 'Deploying commit 8e3f1a2c9d41: Fix rounding on checkout totals' },
  { t: 'step', text: 'Fetching main' },
  { t: 'out', text: 'HEAD is now at 8e3f1a2 Fix rounding on checkout totals' },
  { t: 'step', text: 'Writing .env' },
  { t: 'step', text: 'Installing Composer Dependencies' },
  { t: 'out', text: 'Generating optimized autoload files' },
  { t: 'step', text: 'Configuring Laravel Environment & Guardrails' },
  { t: 'step', text: 'Post-deploy commands' },
  { t: 'cmd', text: 'php artisan migrate --force' },
  { t: 'out', text: 'INFO  Nothing to migrate.' },
  { t: 'ok', text: 'Deploy finished' },
]

const STYLE = {
  sys: 'text-zinc-500',
  step: 'text-[#00DF8F]',
  out: 'text-zinc-400',
  cmd: 'text-zinc-200',
  ok: 'text-[#00DF8F] font-semibold',
}

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function useReducedMotion() {
  const [reduced] = useState(prefersReducedMotion)
  return reduced
}

export function ProductPreview() {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(LINES.length)

  // Play the log once, line by line (skipped for people who prefer less motion).
  useEffect(() => {
    if (reduced) return
    setShown(1)
    let n = 1
    const id = setInterval(() => {
      n += 1
      setShown(n)
      if (n >= LINES.length) clearInterval(id)
    }, 420)
    return () => clearInterval(id)
  }, [reduced])

  const done = shown >= LINES.length

  return (
    <div className="relative" role="img" aria-label="Example of a deploy in the PortalOps console: commit 8e3f1a2 on branch main deployed to the Production target, with the live log.">
      <div aria-hidden="true" className="absolute -inset-8 rounded-[40px] bg-[#00DF8F]/[0.06] blur-3xl" />
      <div className="relative rounded-2xl border border-white/[0.1] bg-[#0A1215] shadow-2xl shadow-black/50 overflow-hidden">
        {/* Header: project and target */}
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-start justify-between gap-4">
          <div>
            <div className="text-[15px] font-semibold text-white">shop-api</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-zinc-500">
              <span className="inline-flex items-center gap-1"><GitBranch className="w-3.5 h-3.5" />main</span>
              <span className="inline-flex items-center gap-1 font-mono"><GitCommit className="w-3.5 h-3.5" />8e3f1a2</span>
              <span className="inline-flex items-center gap-1"><Server className="w-3.5 h-3.5" />Production · deploy@app-01</span>
            </div>
          </div>
          <span
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border ${done ? 'bg-[#00DF8F]/10 border-[#00DF8F]/30 text-[#00DF8F]' : 'bg-sky-400/10 border-sky-400/30 text-sky-300'}`}
          >
            {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleDot className="w-3.5 h-3.5 animate-pulse" />}
            {done ? 'Succeeded' : 'Running'}
          </span>
        </div>

        {/* Steps */}
        <div className="px-5 py-3 border-b border-white/[0.07] grid grid-cols-4 gap-2 text-[11.5px]">
          {['Queued', 'Fetch', 'Build', 'Live'].map((s, i) => {
            const reached = done || shown > [0, 1, 4, 99][i]
            return (
              <div key={s}>
                <div className={`h-1 rounded-full ${reached ? 'bg-[#00DF8F]' : 'bg-white/10'}`} />
                <div className={`mt-1.5 ${reached ? 'text-zinc-300' : 'text-zinc-600'}`}>{s}</div>
              </div>
            )
          })}
        </div>

        {/* Log */}
        <div className="h-[290px] px-5 py-4 font-mono text-[12px] leading-[1.85] overflow-hidden bg-[#05090B]">
          {LINES.slice(0, shown).map((l, i) => (
            <div key={i} className={`${STYLE[l.t]} truncate`}>
              {l.t === 'step' ? '▸ ' : l.t === 'cmd' ? '$ ' : ''}
              {l.text}
            </div>
          ))}
          {!done && <span className="inline-block w-2 h-4 align-middle bg-zinc-500 animate-pulse" />}
        </div>
      </div>
      <p className="relative mt-3 text-center text-[12px] text-zinc-600">Example deploy. Log steps as the engine prints them for a Laravel app.</p>
    </div>
  )
}
