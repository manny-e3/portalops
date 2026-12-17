import { useState } from 'react'
import { platformApi } from '../../services/platform.api'
import {
  DeployPill,
  EmptyRow,
  ErrorBox,
  Loading,
  Pager,
  card,
  fmtDate,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

const STATUSES = ['QUEUED', 'RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED']

/** Deployments across every workspace, newest first. */
export function DeploymentsTab() {
  const [status, setStatus] = useState('all')
  const { page, setPage, data, loading, error } = usePaged(
    (p) => platformApi.getDeployments({ page: p, pageSize: 25, status }),
    [status],
  )

  return (
    <div className="space-y-4">
      <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
        <option value="all">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s.toLowerCase()}
          </option>
        ))}
      </select>

      <ErrorBox error={error} />

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[900px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-3">Deploy</th>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Commit</th>
                <th className="px-4 py-3">Server</th>
                <th className="px-4 py-3">By</th>
                <th className="px-4 py-3">Queued</th>
                <th className="px-4 py-3">Took</th>
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {loading && !data ? (
                <tr>
                  <td colSpan={8}>
                    <Loading />
                  </td>
                </tr>
              ) : !data?.deployments?.length ? (
                <EmptyRow colSpan={8}>No deployments match.</EmptyRow>
              ) : (
                data.deployments.map((d) => (
                  <tr key={d.id} className={rowCls}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">{d.projectName}</div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {d.targetName} #{d.number} · {d.trigger?.toLowerCase()}
                      </div>
                    </td>
                    <td className="px-4 py-3">{d.organizationName}</td>
                    <td className="px-4 py-3" title={d.error ?? ''}>
                      <DeployPill status={d.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono">
                        {d.branch} {d.commitSha && <span className="text-zinc-400">@{d.commitSha.slice(0, 7)}</span>}
                      </div>
                      {d.commitMessage && <div className="text-[10px] text-zinc-400 truncate max-w-[220px]">{d.commitMessage}</div>}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-500">{d.serverHost ?? '—'}</td>
                    <td className="px-4 py-3">{d.triggeredByName}</td>
                    <td className="px-4 py-3 font-mono text-zinc-500 whitespace-nowrap">{fmtDate(d.queuedAt)}</td>
                    <td className="px-4 py-3 font-mono text-zinc-500">{d.durationSec != null ? `${d.durationSec}s` : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>
    </div>
  )
}
