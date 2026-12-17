// Platform console > Support access: every read-only "view as workspace" session, across all
// workspaces. Staff end their own sessions; platform owners can end anyone's.
import { useEffect, useState } from 'react'
import { Eye, RefreshCw } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { WorkspaceDetail } from './WorkspaceDetail'
import {
  EmptyRow,
  ErrorBox,
  Pager,
  Pill,
  btnCls,
  card,
  dangerBtnCls,
  fmtDate,
  hasPlatformRole,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

/** "45 min", "1 h 20 min". */
function duration(from, to) {
  const min = Math.max(0, Math.round((new Date(to) - new Date(from)) / 60_000))
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`
}

export function SupportAccessTab({ platformRole }) {
  const { user } = useAuth()
  const { addToast } = useToast()
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  const [state, setState] = useState('all')
  const [staffId, setStaffId] = useState('all')
  const [staff, setStaff] = useState([])
  const [openOrg, setOpenOrg] = useState(null)
  const [ending, setEnding] = useState(null)

  // Everyone with a platform role, for the staff filter.
  useEffect(() => {
    let live = true
    platformApi
      .getUsers({ platformRole: 'any', pageSize: 100 })
      .then((res) => live && setStaff(res?.users ?? []))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const active = state === 'active' ? true : state === 'ended' ? false : undefined
  const { page, setPage, data, loading, error, reload } = usePaged(
    (p) => platformApi.getSupportSessions({ page: p, active, staffId }),
    [state, staffId],
  )

  const end = async (s) => {
    if (!window.confirm(`End ${s.staff?.name ?? 'this'}'s support view of ${s.organization?.name}? Their tab stops working at once.`)) return
    setEnding(s.id)
    try {
      await platformApi.endSupportSession(s.id)
      addToast({ title: 'Support view ended', desc: `${s.organization?.name} is no longer being viewed.`, type: 'success' })
      reload()
    } catch (err) {
      addToast({ title: 'Could not end it', desc: err.message, type: 'error' })
    } finally {
      setEnding(null)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-zinc-500 max-w-3xl">
        Each time staff open a workspace as support, it is read-only and limited in time, the workspace's admins are emailed,
        and it is recorded here and in the audit log. You can end your own; platform owners can end anyone's.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[6px] border border-zinc-200 dark:border-zinc-700 overflow-hidden" role="group" aria-label="Status">
          {[['all', 'All'], ['active', 'Open now'], ['ended', 'Ended']].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setState(value)}
              aria-pressed={state === value}
              className={`h-[32px] px-3 text-xs font-medium cursor-pointer ${state === value ? 'bg-[#005459] text-white' : 'bg-white dark:bg-[#141820] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={inputCls} aria-label="Staff member">
          <option value="all">All staff</option>
          {staff.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}{u.id === user?.id ? ' (you)' : ''}
            </option>
          ))}
        </select>
        <button type="button" className={btnCls} onClick={reload}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <ErrorBox error={error} />
      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={tableCls}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2.5">Staff</th>
                <th className="px-4 py-2.5">Workspace</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Started</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {loading && !data ? (
                <EmptyRow colSpan={6}>Loading…</EmptyRow>
              ) : !data?.sessions.length ? (
                <EmptyRow colSpan={6}>
                  <Eye className="w-5 h-5 mx-auto mb-2 opacity-60" aria-hidden="true" />
                  {state === 'active' ? 'No one is viewing a workspace right now.' : 'No support views yet.'}
                </EmptyRow>
              ) : (
                data.sessions.map((s) => {
                  const canEnd = s.active && (s.staff?.id === user?.id || isOwner)
                  return (
                    <tr key={s.id} className={rowCls}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{s.staff?.name ?? '—'}</div>
                        <div className="font-mono text-[11px] text-zinc-500">{s.staff?.email}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        {s.organization ? (
                          <button type="button" onClick={() => setOpenOrg(s.organization.id)} className="text-left font-medium hover:underline cursor-pointer">
                            {s.organization.name}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-2.5 max-w-sm">
                        <div className="line-clamp-2" title={s.reason}>{s.reason}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{fmtDate(s.startedAt)}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {s.active ? (
                          <>
                            <Pill tone="amber">Open</Pill>
                            <div className="mt-1 text-zinc-500">until {new Date(s.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          </>
                        ) : (
                          <>
                            <Pill tone="zinc">{s.endedAt ? 'Ended' : 'Expired'}</Pill>
                            <div className="mt-1 text-zinc-500">{duration(s.startedAt, s.endedAt ?? s.expiresAt)}</div>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {canEnd && (
                          <button type="button" className={dangerBtnCls} disabled={ending === s.id} onClick={() => end(s)}>
                            End
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>

      {openOrg && <WorkspaceDetail id={openOrg} platformRole={platformRole} onClose={() => setOpenOrg(null)} onChanged={reload} />}
    </div>
  )
}
