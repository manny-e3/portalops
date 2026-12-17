import { useCallback, useEffect, useState } from 'react'
import { Server, Plus, Search, Copy, Check, KeyRound, Lock, RefreshCw, Trash2, Pencil, Zap, ShieldOff, Fingerprint } from 'lucide-react'
import { AddServerModal } from '../components/AddServerModal'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { can } from '../utils/permissions'
import { api } from '../services/api'
import { PageHeader, Panel, EmptyState, Loading, Alert, Badge, Button, Modal, Mono, TimeAgo, inputClass, table, cx } from '../components/app/ui'

/** What we know about a server's reachability, from its last test or setup callback. */
function Reachability({ server }) {
  const waitingForScript = server.setupToken && !server.setupCompletedAt && server.lastCheckOk == null
  if (waitingForScript) return <Badge tone="warn">Waiting for setup script</Badge>
  if (server.lastCheckOk === true) return <Badge tone="ok">Reachable</Badge>
  if (server.lastCheckOk === false) return <Badge tone="err">Last check failed</Badge>
  return <Badge>Not checked yet</Badge>
}

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      className="p-1 rounded text-app-subtle hover:text-app-fg hover:bg-app-hover cursor-pointer"
      aria-label={label}
      title={label}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-app-ok" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
    </button>
  )
}

export function ServersView() {
  const { role } = useAuth()
  const { addToast } = useToast()
  const canManage = can(role, 'servers:manage')

  const [servers, setServers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [query, setQuery] = useState('')
  const [serverToEdit, setServerToEdit] = useState(null)
  const [serverToDelete, setServerToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [testingId, setTestingId] = useState(null)
  const [lastResult, setLastResult] = useState(null) // { serverId, ok, ... } from the latest test

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      const res = await api('/servers', { query: { limit: 100 } })
      setServers((Array.isArray(res) ? res : res?.items ?? []).filter(Boolean))
    } catch (err) {
      setLoadError(err.message || 'Could not load servers.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const replace = (updated) => setServers((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))

  const handleTest = async (srv) => {
    setTestingId(srv.id)
    try {
      const res = await api(`/servers/${srv.id}/test`, { method: 'POST' })
      setLastResult({ serverId: srv.id, ok: true, ...res })
      replace({ id: srv.id, lastCheckOk: true, lastCheckAt: new Date().toISOString(), ...(res.fingerprintPinned && { hostFingerprint: res.fingerprint }) })
      addToast({ type: 'success', title: `${srv.name} is reachable`, desc: `Signed in as ${res.whoami ?? srv.username}.` })
    } catch (err) {
      setLastResult({ serverId: srv.id, ok: false, code: err.code, message: err.message })
      replace({ id: srv.id, lastCheckOk: false, lastCheckAt: new Date().toISOString() })
      addToast({ type: 'error', title: `Could not reach ${srv.name}`, desc: err.message })
    } finally {
      setTestingId(null)
    }
  }

  const handleResetFingerprint = async (srv) => {
    if (!window.confirm(`Forget the pinned host key for ${srv.name}? The next successful test pins whatever key the server presents. Only do this if the server was rebuilt on purpose.`)) return
    try {
      const res = await api(`/servers/${srv.id}/reset-fingerprint`, { method: 'POST' })
      replace(res)
      setLastResult(null)
      addToast({ type: 'success', title: 'Host key forgotten', desc: 'Run a connection test to pin the new one.' })
    } catch (err) {
      addToast({ type: 'error', title: 'Could not reset the host key', desc: err.message })
    }
  }

  const confirmDelete = async () => {
    setDeleting(true)
    setDeleteError(null)
    try {
      await api(`/servers/${serverToDelete.id}`, { method: 'DELETE' })
      setServers((prev) => prev.filter((s) => s.id !== serverToDelete.id))
      addToast({ type: 'success', title: `${serverToDelete.name} deleted` })
      setServerToDelete(null)
    } catch (err) {
      setDeleteError(err.message || 'Could not delete the server.')
    } finally {
      setDeleting(false)
    }
  }

  const q = query.trim().toLowerCase()
  const shown = q ? servers.filter((s) => [s.name, s.host, s.username].some((v) => v?.toLowerCase().includes(q))) : servers
  const failing = servers.filter((s) => s.lastCheckOk === false).length

  return (
    <div>
      <PageHeader
        title="Servers"
        description="The machines PortalOps deploys to over SSH. Credentials are encrypted at rest and never shown again after you save them."
        actions={
          canManage && (
            <Button tone="primary" icon={Plus} to="/servers/new">
              Add server
            </Button>
          )
        }
      />

      {loadError && (
        <Alert tone="err" title="Could not load servers" className="mb-6" action={<Button size="sm" onClick={load}>Try again</Button>}>
          {loadError}
        </Alert>
      )}

      {loading ? (
        <Panel>
          <Loading label="Loading servers…" />
        </Panel>
      ) : servers.length === 0 && !loadError ? (
        <Panel>
          <EmptyState
            icon={Server}
            title="No servers yet"
            action={
              canManage ? (
                <Button tone="primary" icon={Plus} to="/servers/new">
                  Add server
                </Button>
              ) : null
            }
          >
            {canManage
              ? 'Add a Linux server with a one-line setup script, or connect any SSH server with a key or password.'
              : 'A workspace admin can add servers.'}
          </EmptyState>
        </Panel>
      ) : (
        <Panel
          flush
          title={`${servers.length} ${servers.length === 1 ? 'server' : 'servers'}`}
          description={failing ? `${failing} failed their last check` : undefined}
          actions={
            <>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-app-subtle" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by name or host"
                  aria-label="Filter servers"
                  className={cx(inputClass, 'h-8 pl-8 w-[220px] text-[13px]')}
                />
              </div>
              <Button size="sm" tone="ghost" icon={RefreshCw} onClick={load}>
                Refresh
              </Button>
            </>
          }
        >
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Server</th>
                  <th className={table.th}>Connection</th>
                  <th className={table.th}>Sign-in</th>
                  <th className={table.th}>Status</th>
                  <th className={table.th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[13.5px] text-app-muted">
                      No server matches “{query}”.
                    </td>
                  </tr>
                ) : (
                  shown.map((srv) => {
                    const address = `${srv.username}@${srv.host}:${srv.port}`
                    const result = lastResult?.serverId === srv.id ? lastResult : null
                    return (
                      <tr key={srv.id} className={cx(table.tr, 'align-top')}>
                        <td className={table.td}>
                          <div className="font-medium text-app-fg whitespace-nowrap">{srv.name}</div>
                          <div className="text-[12.5px] text-app-subtle whitespace-nowrap">
                            Added <TimeAgo date={srv.createdAt} />
                          </div>
                        </td>
                        <td className={table.td}>
                          <div className="flex items-center gap-1 text-app-muted">
                            <Mono>{address}</Mono>
                            <CopyButton text={address} label={`Copy ${address}`} />
                          </div>
                          <div className="flex items-center gap-1.5 text-[12.5px] text-app-subtle" title={srv.hostFingerprint ?? undefined}>
                            <Fingerprint className="w-3.5 h-3.5" aria-hidden="true" />
                            {srv.hostFingerprint ? 'Host key pinned' : 'Host key pinned on first successful test'}
                          </div>
                        </td>
                        <td className={cx(table.td, 'whitespace-nowrap')}>
                          <Badge icon={srv.authType === 'KEY' ? KeyRound : Lock}>{srv.authType === 'KEY' ? 'SSH key' : 'Password'}</Badge>
                        </td>
                        <td className={table.td}>
                          <Reachability server={srv} />
                          <div className="mt-1 text-[12.5px] text-app-subtle whitespace-nowrap">
                            {srv.lastCheckAt ? (
                              <>
                                Checked <TimeAgo date={srv.lastCheckAt} />
                              </>
                            ) : (
                              'Never tested'
                            )}
                          </div>
                          {result && (
                            <div className="mt-1 max-w-[280px] text-[12.5px] text-app-muted">
                              {result.ok
                                ? [result.whoami && `as ${result.whoami}`, result.gitVersion ?? 'git not found', result.freeDiskMb != null && `${(result.freeDiskMb / 1024).toFixed(1)} GB free`].filter(Boolean).join(' · ')
                                : result.message}
                            </div>
                          )}
                        </td>
                        <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                          {canManage && (
                            <div className="inline-flex items-center gap-1">
                              <Button size="sm" icon={Zap} loading={testingId === srv.id} onClick={() => handleTest(srv)}>
                                Test
                              </Button>
                              <Button size="icon" tone="ghost" icon={Pencil} onClick={() => setServerToEdit(srv)} aria-label={`Edit ${srv.name}`} title="Edit" />
                              {srv.hostFingerprint && (
                                <Button
                                  size="icon"
                                  tone="ghost"
                                  icon={ShieldOff}
                                  onClick={() => handleResetFingerprint(srv)}
                                  aria-label={`Forget the host key of ${srv.name}`}
                                  title="Forget pinned host key"
                                />
                              )}
                              <Button
                                size="icon"
                                tone="ghost"
                                icon={Trash2}
                                onClick={() => {
                                  setDeleteError(null)
                                  setServerToDelete(srv)
                                }}
                                aria-label={`Delete ${srv.name}`}
                                title="Delete"
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <AddServerModal
        isOpen={Boolean(serverToEdit)}
        serverToEdit={serverToEdit}
        onClose={() => setServerToEdit(null)}
        onSaveServer={(saved) => {
          replace(saved)
          addToast({ type: 'success', title: `${saved.name} saved` })
        }}
      />

      <Modal
        open={Boolean(serverToDelete)}
        onClose={() => setServerToDelete(null)}
        size="sm"
        title={`Delete ${serverToDelete?.name ?? 'server'}?`}
        footer={
          <>
            <Button onClick={() => setServerToDelete(null)}>Cancel</Button>
            <Button tone="danger" icon={Trash2} loading={deleting} onClick={confirmDelete}>
              Delete server
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-app-muted">
          PortalOps forgets this server and its stored credentials. Nothing on the machine itself changes. A server that still has deploy targets
          can't be deleted; move or delete those targets first.
        </p>
        {deleteError && (
          <Alert tone="err" className="mt-4">
            {deleteError}
          </Alert>
        )}
      </Modal>
    </div>
  )
}
