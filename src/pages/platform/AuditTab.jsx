import { useEffect, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Pager,
  Pill,
  btnCls,
  card,
  fmtDate,
  hasPlatformRole,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

const ACTOR_TONES = { USER: 'zinc', API_TOKEN: 'teal', SYSTEM: 'amber' }

/** Short one-line summary of an entry's details (reason first, when there is one). */
function detailsLine(details) {
  if (!details || typeof details !== 'object') return ''
  const { reason, ...rest } = details
  const parts = Object.entries(rest)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${v}`)
  return [reason && `“${reason}”`, ...parts].filter(Boolean).join(' · ')
}

export function AuditTable({ logs, compact = false }) {
  return (
    <div className="overflow-x-auto">
      <table className={`${tableCls} ${compact ? 'min-w-[640px]' : 'min-w-[900px]'}`}>
        <thead className={theadCls}>
          <tr>
            <th className="px-4 py-2.5">When</th>
            <th className="px-4 py-2.5">Who</th>
            {!compact && <th className="px-4 py-2.5">Workspace</th>}
            <th className="px-4 py-2.5">Action</th>
            <th className="px-4 py-2.5">Details</th>
          </tr>
        </thead>
        <tbody className={tbodyCls}>
          {!logs?.length ? (
            <EmptyRow colSpan={compact ? 4 : 5}>Nothing recorded.</EmptyRow>
          ) : (
            logs.map((l) => (
              <tr key={l.id} className={rowCls}>
                <td className="px-4 py-2 font-mono text-zinc-500 whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-1.5">
                    {l.actorType !== 'USER' && <Pill tone={ACTOR_TONES[l.actorType]}>{l.actorType.replace('_', ' ')}</Pill>}
                    <span className="truncate max-w-[180px]">{l.user?.email ?? (l.actorType === 'SYSTEM' ? 'system' : '—')}</span>
                  </div>
                </td>
                {!compact && <td className="px-4 py-2">{l.organization?.name ?? '—'}</td>}
                <td className="px-4 py-2 font-mono whitespace-nowrap">
                  {l.isPlatformAction && (
                    <span className="mr-1.5">
                      <Pill tone="amber">Platform</Pill>
                    </span>
                  )}
                  {l.action}
                </td>
                <td className="px-4 py-2 text-zinc-500 max-w-[360px] truncate" title={JSON.stringify(l.details ?? {})}>
                  {detailsLine(l.details)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

const EMPTY = { organizationId: 'all', action: '', actorType: 'all', platformOnly: false, from: '', to: '' }

/** Every workspace's audit trail, filtered, paged and exportable as CSV. */
export function AuditTab({ platformRole }) {
  const { addToast } = useToast()
  const [draft, setDraft] = useState(EMPTY)
  const [filters, setFilters] = useState(EMPTY)
  const [workspaces, setWorkspaces] = useState([])
  const [exporting, setExporting] = useState(false)
  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  useEffect(() => {
    platformApi
      .getOrganizations({ pageSize: 100 })
      .then((res) => setWorkspaces(res.organizations))
      .catch(() => {})
  }, [])

  const toQuery = (f) => ({
    organizationId: f.organizationId,
    action: f.action.trim(),
    actorType: f.actorType,
    platformOnly: f.platformOnly ? 'true' : undefined,
    from: f.from ? new Date(f.from).toISOString() : undefined,
    // Include the whole "to" day.
    to: f.to ? new Date(`${f.to}T23:59:59.999`).toISOString() : undefined,
  })

  const { page, setPage, data, loading, error } = usePaged(
    (p) => platformApi.getAuditLogs({ page: p, pageSize: 50, ...toQuery(filters) }),
    [filters],
  )

  const exportCsv = async () => {
    setExporting(true)
    try {
      const headers = await platformApi.exportAuditLogs(toQuery(filters))
      const rows = headers.get('X-Export-Rows')
      const truncated = headers.get('X-Export-Truncated') === 'true'
      addToast({
        title: 'Audit log exported',
        desc: truncated ? `First ${rows} entries (the limit). Narrow the filters for the rest.` : `${rows} entries`,
        type: truncated ? 'warning' : 'success',
      })
    } catch (err) {
      addToast({ title: 'Export failed', desc: err.message, type: 'error' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <form
        className={`${card} p-3 flex flex-wrap items-end gap-2`}
        onSubmit={(e) => {
          e.preventDefault()
          setFilters(draft)
        }}
      >
        <label className="text-[10px] font-mono uppercase text-zinc-500 space-y-1">
          <span className="block">Workspace</span>
          <select className={inputCls} value={draft.organizationId} onChange={set('organizationId')}>
            <option value="all">All</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-mono uppercase text-zinc-500 space-y-1">
          <span className="block">Action</span>
          <input className={`${inputCls} w-[170px] font-mono normal-case`} placeholder="deploy.* or auth.login" value={draft.action} onChange={set('action')} />
        </label>
        <label className="text-[10px] font-mono uppercase text-zinc-500 space-y-1">
          <span className="block">Actor</span>
          <select className={inputCls} value={draft.actorType} onChange={set('actorType')}>
            <option value="all">Anyone</option>
            <option value="USER">People</option>
            <option value="API_TOKEN">API tokens</option>
            <option value="SYSTEM">System</option>
          </select>
        </label>
        <label className="text-[10px] font-mono uppercase text-zinc-500 space-y-1">
          <span className="block">From</span>
          <input type="date" className={inputCls} value={draft.from} onChange={set('from')} />
        </label>
        <label className="text-[10px] font-mono uppercase text-zinc-500 space-y-1">
          <span className="block">To</span>
          <input type="date" className={inputCls} value={draft.to} onChange={set('to')} />
        </label>
        <label className="flex items-center gap-1.5 h-[34px] text-xs text-zinc-600 dark:text-zinc-300">
          <input type="checkbox" checked={draft.platformOnly} onChange={set('platformOnly')} />
          Platform actions only
        </label>
        <div className="flex gap-2 ml-auto">
          <button type="button" className={btnCls} onClick={() => { setDraft(EMPTY); setFilters(EMPTY) }}>
            Clear
          </button>
          <button type="submit" className={btnCls}>
            Apply
          </button>
          {hasPlatformRole(platformRole, 'SUPPORT') && (
            <button type="button" className={btnCls} onClick={exportCsv} disabled={exporting} title="Up to 10,000 entries matching the filters">
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Export CSV
            </button>
          )}
        </div>
      </form>

      <ErrorBox error={error} />

      <div className={`${card} overflow-hidden`}>
        {loading && !data ? <Loading /> : <AuditTable logs={data?.logs} />}
        {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>
    </div>
  )
}
