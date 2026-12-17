import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Square, Unlock, Zap } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import {
  DeployPill,
  EmptyRow,
  ErrorBox,
  Loading,
  Pill,
  ReasonDialog,
  Section,
  btnCls,
  card,
  dangerBtnCls,
  fmtDate,
  hasPlatformRole,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
} from './shared'

const ago = (sec) => (sec === null || sec === undefined ? '—' : sec < 90 ? `${sec}s` : sec < 5400 ? `${Math.round(sec / 60)} min` : `${Math.round(sec / 3600)} h`)

function QueueCard({ name, q }) {
  const c = q.counts
  return (
    <div className={`${card} p-4 space-y-2`}>
      <div className="text-[10px] font-mono uppercase text-zinc-500">{name} queue</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Waiting', (c.waiting ?? 0) + (c.prioritized ?? 0)],
          ['Running', c.active ?? 0],
          ['Failed', c.failed ?? 0],
        ].map(([label, value]) => (
          <div key={label}>
            <div className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{value}</div>
            <div className="text-[10px] text-zinc-500">{label}</div>
          </div>
        ))}
      </div>
      <div className="text-[11px] font-mono text-zinc-500">Oldest waiting: {ago(q.oldestWaitingSec)}</div>
    </div>
  )
}

/** Deploy queue and workers, plus the tools to unstick deploys and target locks. */
export function OperationsTab({ platformRole }) {
  const { addToast } = useToast()
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [action, setAction] = useState(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await platformApi.getOperations())
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stop = (d, force) =>
    setAction({
      title: force ? `Force-fail deploy #${d.number}` : `Stop deploy #${d.number}`,
      description: force
        ? 'Marks the deploy FAILED now and unlocks its target, without waiting for a worker. Use this when the worker running it is gone. If it is in fact still running on the server, the server may be left half-deployed.'
        : d.status === 'QUEUED'
          ? 'Cancels the deploy before it starts.'
          : 'Asks the worker to stop the deploy. If no worker picks this up within a minute, use Force-fail.',
      confirmLabel: force ? 'Force-fail' : 'Stop deploy',
      danger: true,
      run: async (reason) => {
        const res = await platformApi.cancelDeployment(d.id, reason, force)
        addToast({ title: `Deploy #${d.number}: ${res.status.toLowerCase()}`, type: 'success' })
        await load()
      },
    })

  const unlock = (l) =>
    setAction({
      title: `Unlock ${l.targetName}`,
      description: 'The deploy holding this lock has finished, so the target can be released for new deploys.',
      confirmLabel: 'Release lock',
      run: async (reason) => {
        await platformApi.releaseTargetLock(l.targetId, reason)
        addToast({ title: 'Target unlocked', desc: `${l.projectName} → ${l.targetName}`, type: 'success' })
        await load()
      },
    })

  if (error) return <ErrorBox error={error} />
  if (!data) return <Loading />

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" className={btnCls} onClick={load} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <QueueCard name="Deploy" q={data.queues.deploys} />
        <QueueCard name="Maintenance" q={data.queues.maintenance} />
        <div className={`${card} p-4 space-y-2`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-zinc-500">Workers</span>
            {data.workers.length ? <Pill tone="green">{data.workers.length} alive</Pill> : <Pill tone="red">None alive</Pill>}
          </div>
          {data.workers.length === 0 ? (
            <p className="text-[11px] text-rose-600 dark:text-rose-400">
              No worker has reported in 45 seconds. Start it with <code className="font-mono">npm run worker</code>.
            </p>
          ) : (
            <ul className="space-y-1 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              {data.workers.map((w) => (
                <li key={w.id}>
                  {w.host} · pid {w.pid} · {w.concurrency} at once{w.inProcess ? ' · in API process' : ''}
                  <div className="text-zinc-400">up since {fmtDate(w.startedAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Section title={`Stuck deploys (${data.stuckDeployments.length})`}>
        <p className="px-4 pt-3 text-[11px] text-zinc-500">
          Queued over {data.thresholds.queuedStuckMin} min, or running over {data.thresholds.runningStuckMin} min (the deploy timeout plus 5).
        </p>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[760px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2">Deploy</th>
                <th className="px-4 py-2">Workspace</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">For</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {data.stuckDeployments.length === 0 ? (
                <EmptyRow colSpan={5}>Nothing stuck.</EmptyRow>
              ) : (
                data.stuckDeployments.map((d) => (
                  <tr key={d.id} className={rowCls}>
                    <td className="px-4 py-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{d.projectName}</span>
                      <span className="text-zinc-400"> → {d.targetName} #{d.number}</span>
                    </td>
                    <td className="px-4 py-2">{d.organizationName ?? '—'}</td>
                    <td className="px-4 py-2"><DeployPill status={d.status} /></td>
                    <td className="px-4 py-2 font-mono">{d.minutes} min</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      {isOwner && (
                        <span className="inline-flex gap-1.5">
                          <button type="button" className={btnCls} onClick={() => stop(d, false)}>
                            <Square className="w-3.5 h-3.5" /> Stop
                          </button>
                          {d.status === 'RUNNING' && (
                            <button type="button" className={dangerBtnCls} onClick={() => stop(d, true)}>
                              <Zap className="w-3.5 h-3.5" /> Force-fail
                            </button>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={`Stale target locks (${data.staleLocks.length})`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[640px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2">Target</th>
                <th className="px-4 py-2">Workspace</th>
                <th className="px-4 py-2">Held by</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {data.staleLocks.length === 0 ? (
                <EmptyRow colSpan={4}>No stale locks.</EmptyRow>
              ) : (
                data.staleLocks.map((l) => (
                  <tr key={l.targetId} className={rowCls}>
                    <td className="px-4 py-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{l.projectName}</span>
                      <span className="text-zinc-400"> → {l.targetName}</span>
                    </td>
                    <td className="px-4 py-2">{l.organizationName ?? '—'}</td>
                    <td className="px-4 py-2 font-mono text-zinc-500">{l.deploymentId}</td>
                    <td className="px-4 py-2 text-right">
                      {isOwner && (
                        <button type="button" className={btnCls} onClick={() => unlock(l)}>
                          <Unlock className="w-3.5 h-3.5" /> Release
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid md:grid-cols-2 gap-4">
        <Section title="Recently failed jobs">
          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs">
            {data.failedJobs.length === 0 && <li className="px-4 py-6 text-center text-zinc-400">None.</li>}
            {data.failedJobs.map((j) => (
              <li key={j.id} className="px-4 py-2">
                <div className="font-mono text-zinc-500">{fmtDate(j.finishedAt)} · {j.deploymentId ?? j.id}</div>
                <div className="text-zinc-700 dark:text-zinc-300 truncate" title={j.failedReason ?? ''}>{j.failedReason ?? '—'}</div>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Scheduled jobs (UTC)">
          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs">
            {data.schedules.length === 0 && <li className="px-4 py-6 text-center text-zinc-400">None yet; the worker sets them when it starts.</li>}
            {data.schedules.map((sch) => (
              <li key={sch.name} className="px-4 py-2 flex justify-between gap-3">
                <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{sch.name}</span>
                <span className="font-mono text-zinc-500">{sch.pattern} · next {fmtDate(sch.next)}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  )
}
