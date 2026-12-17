import { useEffect, useState } from 'react'
import { platformApi } from '../../services/platform.api'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Pill,
  Section,
  card,
  fmtDate,
  fmtDay,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
} from './shared'

/** Funnel bars: one series (share of new workspaces reaching each stage), direct-labelled. */
function Funnel({ stages, total }) {
  return (
    <figure className={`${card} p-4 space-y-2.5`}>
      <figcaption className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
        How far new workspaces get <span className="font-normal text-zinc-500">({total} created in the period)</span>
      </figcaption>
      <ul className="space-y-2" aria-label="Onboarding funnel">
        {stages.map((s) => (
          <li key={s.key} className="grid grid-cols-[160px_1fr_90px] items-center gap-3 text-xs" title={`${s.label}: ${s.count} of ${total}`}>
            <span className="text-zinc-700 dark:text-zinc-300">{s.label}</span>
            <span className="h-[18px] rounded-r-[4px] bg-zinc-100 dark:bg-zinc-800/60 overflow-hidden">
              <span className="block h-full rounded-r-[4px] bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${s.pct}%` }} />
            </span>
            <span className="font-mono text-zinc-700 dark:text-zinc-300 text-right">
              {s.count} <span className="text-zinc-500">· {s.pct}%</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** Onboarding funnel, workspaces that stalled, and invitations nobody has accepted. */
export function GrowthTab() {
  const [days, setDays] = useState(90)
  const [stuckDays, setStuckDays] = useState(3)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    platformApi
      .getFunnel({ days, stuckDays })
      .then((res) => live && (setData(res), setError(null)))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [days, stuckDays])

  if (error) return <ErrorBox error={error} />
  if (!data) return <Loading />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center text-xs text-zinc-600 dark:text-zinc-400">
        <span>Workspaces created in the last</span>
        <select className={inputCls} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          {[30, 90, 180, 365].map((d) => (
            <option key={d} value={d}>{d} days</option>
          ))}
        </select>
        <span>· stuck after</span>
        <select className={inputCls} value={stuckDays} onChange={(e) => setStuckDays(Number(e.target.value))} aria-label="Stuck after">
          {[1, 3, 7, 14].map((d) => (
            <option key={d} value={d}>{d} day{d === 1 ? '' : 's'}</option>
          ))}
        </select>
      </div>

      <Funnel stages={data.stages} total={data.total} />

      <Section title={`Stuck before their first deploy (${data.stuckTotal})`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[760px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2">Workspace</th>
                <th className="px-4 py-2">Next step</th>
                <th className="px-4 py-2">Owner</th>
                <th className="px-4 py-2">Owner last seen</th>
                <th className="px-4 py-2">Age</th>
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {data.stuck.length === 0 ? (
                <EmptyRow colSpan={5}>No stuck workspaces.</EmptyRow>
              ) : (
                data.stuck.map((o) => (
                  <tr key={o.id} className={rowCls}>
                    <td className="px-4 py-2">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">{o.name}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{o.plan.toLowerCase()} · since {fmtDay(o.createdAt)}</div>
                    </td>
                    <td className="px-4 py-2"><Pill tone="amber">{o.nextStep}</Pill></td>
                    <td className="px-4 py-2">{o.owner ? <span className="font-mono">{o.owner.email}</span> : '—'}</td>
                    <td className="px-4 py-2 font-mono text-zinc-500">{fmtDate(o.owner?.lastLoginAt)}</td>
                    <td className="px-4 py-2 font-mono">{o.daysOld} d</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data.stuckTotal > data.stuck.length && (
          <div className="px-4 py-2 text-[11px] text-zinc-500">Showing the oldest {data.stuck.length}.</div>
        )}
      </Section>

      <Section title={`Pending invitations (${data.invitations.length})`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[640px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2">Invited</th>
                <th className="px-4 py-2">Workspace</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Waiting</th>
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {data.invitations.length === 0 ? (
                <EmptyRow colSpan={4}>No pending invitations.</EmptyRow>
              ) : (
                data.invitations.map((i) => (
                  <tr key={i.id} className={rowCls}>
                    <td className="px-4 py-2 font-mono">{i.email}</td>
                    <td className="px-4 py-2">{i.organization?.name ?? '—'}</td>
                    <td className="px-4 py-2 font-mono">{i.role}</td>
                    <td className="px-4 py-2">
                      <span className="font-mono">{i.daysWaiting ?? '—'} d</span>
                      {i.waitingLong && <span className="ml-1.5"><Pill tone="amber">Over a week</Pill></span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  )
}
