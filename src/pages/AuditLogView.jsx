import { Fragment, useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Copy, Download, Lock, RefreshCw, ScrollText, Search } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { can } from '../utils/permissions'
import { Badge, Button, CodeBlock, EmptyState, Loading, PageHeader, Panel, TimeAgo, inputClass, selectClass, table, cx } from '../components/app/ui'

const summaryOf = (it) => {
  const d = it.details || {}
  switch (it.action) {
    case 'auth.login':
      return 'Signed in'
    case 'auth.login_failed':
      return `Sign-in failed${d.reason ? ` (${d.reason})` : ''}`
    case 'auth.logout':
      return 'Signed out'
    case 'auth.password_changed':
      return 'Changed their password'
    case 'auth.refresh_reuse':
      return 'A reused session token was detected; the session was ended'
    case 'user.created':
      return `Added ${d.email || 'a member'}`
    case 'user.updated':
      return 'Changed a member'
    case 'user.deactivated':
      return 'Deactivated a member'
    case 'server.created':
      return `Added server ${d.host || d.name || ''}`.trim()
    case 'server.updated':
      return 'Changed a server'
    case 'server.deleted':
      return 'Deleted a server'
    case 'server.tested':
      return 'Tested a server connection'
    case 'server.fingerprint_reset':
      return 'Reset a server’s pinned host key'
    case 'project.created':
      return `Created project ${d.name || ''}`.trim()
    case 'project.updated':
      return 'Changed project settings'
    case 'project.deleted':
      return 'Deleted a project'
    case 'project.webhook_secret_regenerated':
      return 'Made a new webhook secret'
    case 'target.created':
      return 'Added a target'
    case 'target.updated':
      return 'Changed a target'
    case 'target.deleted':
      return 'Removed a target'
    case 'target.env_replaced':
      return 'Changed environment variables'
    case 'deploy.started':
      return 'Started a deploy'
    case 'deploy.cancelled':
      return 'Cancelled a deploy'
    case 'deploy.cancel_requested':
      return 'Asked to cancel a deploy'
    case 'deploy.rollback':
      return 'Rolled back'
    default:
      return (it.action || 'event').replace(/[._]/g, ' ')
  }
}

// Kinds map to an action prefix, which the API filters on ("deploy.*").
const KINDS = [
  ['', 'Every kind'],
  ['deploy.*', 'Deploys'],
  ['auth.*', 'Sign-in'],
  ['user.*', 'Team'],
  ['project.*', 'Projects'],
  ['target.*', 'Targets'],
  ['server.*', 'Servers'],
  ['governance.*', 'Deploy rules'],
  ['workspace.*', 'Workspace settings'],
]
const RANGES = [
  ['', 'Any time'],
  ['1', 'Last 24 hours'],
  ['7', 'Last 7 days'],
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
]
const toneOf = (action = '') =>
  action === 'auth.login_failed' || action === 'auth.refresh_reuse' ? 'err' : action.startsWith('deploy.') ? 'info' : action.startsWith('auth.') ? 'neutral' : 'accent'

const download = (name, type, text) => {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

export function AuditLogView() {
  const { role } = useAuth()
  const { addToast } = useToast()
  const canViewAudit = can(role, 'audit:view')

  const [items, setItems] = useState([])
  const [members, setMembers] = useState([])
  const [kind, setKind] = useState('')
  const [range, setRange] = useState('7')
  const [userId, setUserId] = useState('')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [history, setHistory] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchPage = useCallback(async () => {
    if (!canViewAudit) return
    setLoading(true)
    try {
      const res = await api('/audit-logs', {
        query: {
          limit: 50,
          ...(cursor && { cursor }),
          ...(kind && { action: kind }),
          ...(userId && { userId }),
          ...(range && { from: new Date(Date.now() - Number(range) * 864e5).toISOString() }),
        },
      })
      setItems(res?.items ?? [])
      setNextCursor(res?.nextCursor ?? null)
      setError(null)
    } catch (err) {
      setError(err.message)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [canViewAudit, cursor, kind, userId, range])

  useEffect(() => {
    fetchPage()
  }, [fetchPage])

  // Members for the "who" filter. Audit and team are both admin-only.
  useEffect(() => {
    if (!canViewAudit) return
    api('/users', { query: { limit: 100 } })
      .then((res) => setMembers(res?.items ?? []))
      .catch(() => setMembers([]))
  }, [canViewAudit])

  const resetPaging = () => {
    setCursor(null)
    setHistory([])
  }
  const filter = (setter) => (e) => {
    setter(e.target.value)
    resetPaging()
  }

  if (!canViewAudit) {
    return (
      <div>
        <PageHeader title="Audit log" />
        <Panel>
          <EmptyState icon={Lock} title="Only admins can see the audit log">
            Ask a workspace admin if you need to know who changed something.
          </EmptyState>
        </Panel>
      </div>
    )
  }

  const q = search.trim().toLowerCase()
  const shown = q
    ? items.filter((it) => [summaryOf(it), it.action, it.user?.name, it.user?.email, it.entity, it.entityId, it.ip].some((v) => String(v ?? '').toLowerCase().includes(q)))
    : items

  const exportJson = () => download(`audit-log-${Date.now()}.json`, 'application/json', JSON.stringify(items, null, 2))
  const exportCsv = () => {
    const rows = items.map((it) => [it.createdAt, it.action, summaryOf(it), it.user?.email ?? 'system', it.entity, it.entityId, it.ip].map(csvCell).join(','))
    download(`audit-log-${Date.now()}.csv`, 'text/csv', ['time,action,summary,who,entity,entity_id,ip', ...rows].join('\n'))
  }

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Who did what in this workspace: sign-ins, deploys, and every change to servers, projects, the team and settings."
        actions={
          <>
            <Button icon={RefreshCw} onClick={fetchPage} disabled={loading} aria-label="Refresh">
              Refresh
            </Button>
            <Button icon={Download} onClick={exportCsv} disabled={!items.length}>
              CSV
            </Button>
            <Button icon={Download} onClick={exportJson} disabled={!items.length}>
              JSON
            </Button>
          </>
        }
      />

      <Panel flush>
        <div className="p-4 flex flex-wrap items-center gap-2 border-b border-app-line">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-app-subtle" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search this page"
              aria-label="Search this page"
              className={cx(inputClass, 'pl-8')}
            />
          </div>
          <select value={kind} onChange={filter(setKind)} aria-label="Kind of event" className={cx(selectClass, 'max-w-[190px]')}>
            {KINDS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select value={userId} onChange={filter(setUserId)} aria-label="Who" className={cx(selectClass, 'max-w-[200px]')}>
            <option value="">Anyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || m.email}
              </option>
            ))}
          </select>
          <select value={range} onChange={filter(setRange)} aria-label="Time range" className={cx(selectClass, 'max-w-[160px]')}>
            {RANGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <Loading label="Loading the audit log…" />
        ) : error ? (
          <p className="px-5 py-6 text-[13.5px] text-app-err">The audit log could not be loaded: {error}</p>
        ) : shown.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nothing here">
            {items.length ? 'No entry on this page matches your search.' : 'No events match these filters. Try a longer time range.'}
          </EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>When</th>
                  <th className={table.th}>Who</th>
                  <th className={table.th}>What</th>
                  <th className={table.th}>On</th>
                  <th className={table.th}>IP</th>
                  <th className={table.th}>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {shown.map((it) => {
                  const open = expanded === it.id
                  const who = it.user?.name || it.user?.email || 'System'
                  return (
                    <Fragment key={it.id}>
                      <tr className={cx(table.tr, open && 'bg-app-hover/60')}>
                        <td className={cx(table.td, 'whitespace-nowrap text-app-muted')}>
                          <TimeAgo date={it.createdAt} />
                        </td>
                        <td className={cx(table.td, 'whitespace-nowrap')}>
                          {who}
                        </td>
                        <td className={table.td}>
                          <div className="flex items-center gap-2">
                            <Badge tone={toneOf(it.action)} className="font-mono">
                              {it.action}
                            </Badge>
                            <span className="text-app-fg">{summaryOf(it)}</span>
                          </div>
                        </td>
                        <td className={cx(table.td, 'whitespace-nowrap font-mono text-[12.5px] text-app-muted')}>
                          {it.entity ? `${it.entity}${it.entityId ? ` ${String(it.entityId).slice(0, 10)}` : ''}` : '—'}
                        </td>
                        <td className={cx(table.td, 'whitespace-nowrap font-mono text-[12.5px] text-app-subtle')}>{it.ip || '—'}</td>
                        <td className={cx(table.td, 'text-right')}>
                          <Button
                            size="icon"
                            tone="ghost"
                            icon={open ? ChevronDown : ChevronRight}
                            onClick={() => setExpanded(open ? null : it.id)}
                            aria-expanded={open}
                            aria-label={open ? 'Hide details' : 'Show details'}
                          />
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={6} className="px-4 pb-4 pt-1 bg-app-hover/60">
                            <div className="flex items-center justify-between mb-2 text-[12.5px] text-app-muted">
                              <span>{new Date(it.createdAt).toLocaleString()}</span>
                              <Button
                                size="sm"
                                tone="ghost"
                                icon={Copy}
                                onClick={() => {
                                  navigator.clipboard?.writeText(JSON.stringify(it, null, 2))
                                  addToast({ title: 'Copied', desc: 'Entry copied as JSON', type: 'success' })
                                }}
                              >
                                Copy JSON
                              </Button>
                            </div>
                            <CodeBlock>{JSON.stringify(it.details ?? {}, null, 2)}</CodeBlock>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-app-line flex items-center justify-between gap-3 text-[13px] text-app-muted">
          <span>Page {history.length + 1}</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!history.length || loading}
              onClick={() => {
                const prev = [...history]
                setCursor(prev.pop() ?? null)
                setHistory(prev)
              }}
            >
              Newer
            </Button>
            <Button
              size="sm"
              disabled={!nextCursor || loading}
              onClick={() => {
                setHistory((h) => [...h, cursor])
                setCursor(nextCursor)
              }}
            >
              Older
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
