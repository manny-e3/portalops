import { useCallback, useEffect, useState } from 'react'
import { Ban, Copy, Pencil, RotateCcw, Search, Trash2, UserCheck, UserPlus, Users } from 'lucide-react'
import { InviteUserModal, ROLES, RolePicker } from '../components/InviteUserModal'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { can } from '../utils/permissions'
import { api } from '../services/api'
import { Alert, Badge, Button, EmptyState, Field, Loading, Modal, PageHeader, Panel, Tabs, TimeAgo, inputClass, selectClass, table, cx } from '../components/app/ui'

const ROLE_TONE = { ADMIN: 'accent', DEPLOYER: 'info', VIEWER: 'neutral' }
const roleLabel = (r) => ROLES.find((x) => x.id === r)?.label ?? r

const initials = (u) =>
  (u.name || u.email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

// An older invite that is still waiting to be accepted has an invite token; new members are active at once.
const statusOf = (u) => (u.inviteToken ? 'Invited' : u.isActive ? 'Active' : 'Deactivated')
const STATUS_TONE = { Active: 'ok', Invited: 'warn', Deactivated: 'neutral' }

function inviteLinkFor(u, organizationName, inviterName) {
  if (!u.inviteToken) return null
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  const q = new URLSearchParams({ token: u.inviteToken, email: u.email, role: u.role, org: organizationName || '', inviter: inviterName || '' })
  return `${window.location.origin}${base}/accept-invite?${q}`
}

export function UsersView() {
  const { user: currentUser, role, organizationName } = useAuth()
  const { addToast } = useToast()
  const canManage = can(role, 'users:manage')
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', roleTitle: '', role: 'DEPLOYER' })
  const [savingEdit, setSavingEdit] = useState(false)
  const [deleting, setDeleting] = useState(null)

  // Every member, following the cursor (the API returns up to 100 at a time).
  const load = useCallback(async () => {
    try {
      const all = []
      let cursor
      do {
        const res = await api('/users', { query: { limit: 100, ...(cursor && { cursor }) } })
        all.push(...(res?.items ?? []))
        cursor = res?.nextCursor
      } while (cursor)
      setUsers(all)
      setLoadError(null)
    } catch (err) {
      setLoadError(err.status === 403 ? 'Only workspace admins can see and manage the team.' : err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const isYou = (u) => u.id === currentUser?.id || u.email?.toLowerCase() === currentUser?.email?.toLowerCase()

  const handleAddUser = async (form) => {
    const res = await api('/users/invite', {
      method: 'POST',
      body: { email: form.email, role: form.role, ...(form.name && { name: form.name }), ...(form.roleTitle && { roleTitle: form.roleTitle }) },
    })
    if (res?.user) setUsers((prev) => [res.user, ...prev.filter((u) => u.id !== res.user.id)])
    addToast(
      res?.emailSent
        ? { title: 'Member added', desc: `Sign-in details were emailed to ${form.email}.`, type: 'success' }
        : { title: 'Member added, but the email failed', desc: `${form.email} has an account, but the sign-in email could not be sent. Check the mail settings.`, type: 'error' },
    )
    return res
  }

  const act = async (id, fn) => {
    setBusyId(id)
    try {
      await fn()
    } catch (err) {
      addToast({ title: 'That did not work', desc: err.message, type: 'error' })
    } finally {
      setBusyId(null)
    }
  }

  const resend = (u) =>
    act(u.id, async () => {
      const res = await api('/users/resend-invite', { method: 'POST', body: { email: u.email } })
      addToast({ title: res?.emailSent ? 'Invitation resent' : 'Invitation renewed', desc: u.email, type: res?.emailSent ? 'success' : 'info' })
      await load()
    })

  const revoke = (u) => {
    if (!window.confirm(`Cancel the invitation for ${u.email}? Their link stops working.`)) return
    act(u.id, async () => {
      await api(`/users/${u.id}`, { method: 'DELETE' })
      setUsers((prev) => prev.filter((x) => x.id !== u.id))
      addToast({ title: 'Invitation cancelled', desc: u.email, type: 'info' })
    })
  }

  const toggleActive = (u) =>
    act(u.id, async () => {
      const next = !u.isActive
      await api(`/users/${u.id}`, { method: 'PATCH', body: { isActive: next } })
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, isActive: next } : x)))
      addToast({
        title: next ? 'Member reactivated' : 'Member deactivated',
        desc: next ? `${u.name || u.email} can sign in again.` : `${u.name || u.email} is signed out and can’t sign in.`,
        type: 'success',
      })
    })

  const openEdit = (u) => {
    setEditing(u)
    setEditForm({ name: u.name || '', roleTitle: u.roleTitle || '', role: u.role || 'DEPLOYER' })
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    setSavingEdit(true)
    try {
      const updated = await api(`/users/${editing.id}`, {
        method: 'PATCH',
        body: { name: editForm.name.trim(), roleTitle: editForm.roleTitle.trim() || null, role: editForm.role },
      })
      setUsers((prev) => prev.map((x) => (x.id === editing.id ? { ...x, ...updated } : x)))
      addToast({ title: 'Member updated', desc: editForm.name.trim(), type: 'success' })
      setEditing(null)
    } catch (err) {
      addToast({ title: 'Not saved', desc: err.message, type: 'error' })
    } finally {
      setSavingEdit(false)
    }
  }

  const confirmDelete = () =>
    act(deleting.id, async () => {
      await api(`/users/${deleting.id}?permanent=true`, { method: 'DELETE' })
      setUsers((prev) => prev.filter((x) => x.id !== deleting.id))
      addToast({ title: 'Member deleted', desc: deleting.name || deleting.email, type: 'success' })
      setDeleting(null)
    })

  const copyLink = (link) => {
    navigator.clipboard?.writeText(link)
    addToast({ title: 'Invite link copied', type: 'success' })
  }

  const q = query.trim().toLowerCase()
  const counts = { all: users.length, ADMIN: 0, DEPLOYER: 0, VIEWER: 0 }
  users.forEach((u) => (counts[u.role] = (counts[u.role] ?? 0) + 1))
  const shown = users.filter(
    (u) =>
      (tab === 'all' || u.role === tab) &&
      (statusFilter === 'all' || statusOf(u) === statusFilter) &&
      (!q || [u.name, u.email, u.roleTitle].some((v) => (v || '').toLowerCase().includes(q))),
  )

  return (
    <div>
      <PageHeader
        title="Team"
        description={`Who can sign in to ${organizationName || 'this workspace'}, and what each person may do.`}
        actions={
          canManage && (
            <Button tone="primary" icon={UserPlus} onClick={() => setInviteOpen(true)}>
              Add member
            </Button>
          )
        }
      />

      {loadError ? (
        <Alert tone="err" title="The team could not be loaded">
          {loadError}
        </Alert>
      ) : (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          <Panel flush>
            <div className="px-4 pt-3 flex flex-wrap items-end justify-between gap-3 border-b border-app-line">
              <Tabs
                className="border-b-0"
                value={tab}
                onChange={setTab}
                items={[
                  { id: 'all', label: 'Everyone', count: counts.all },
                  { id: 'ADMIN', label: 'Admins', count: counts.ADMIN },
                  { id: 'DEPLOYER', label: 'Deployers', count: counts.DEPLOYER },
                  { id: 'VIEWER', label: 'Viewers', count: counts.VIEWER },
                ]}
              />
              <div className="flex items-center gap-2 pb-3">
                <div className="relative w-[220px]">
                  <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-app-subtle" aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search name or email"
                    aria-label="Search members"
                    className={cx(inputClass, 'pl-8')}
                  />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status" className={cx(selectClass, 'max-w-[150px]')}>
                  <option value="all">Any status</option>
                  <option value="Active">Active</option>
                  <option value="Invited">Invited</option>
                  <option value="Deactivated">Deactivated</option>
                </select>
              </div>
            </div>

            {loading ? (
              <Loading label="Loading the team…" />
            ) : shown.length === 0 ? (
              <EmptyState icon={Users} title={users.length ? 'No one matches' : 'No members yet'}>
                {users.length ? 'Try another search or filter.' : 'Add the people who deploy with you.'}
              </EmptyState>
            ) : (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.thead}>
                    <tr>
                      <th className={table.th}>Member</th>
                      <th className={table.th}>Role</th>
                      <th className={table.th}>Status</th>
                      <th className={table.th}>Last sign-in</th>
                      <th className={table.th}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className={table.tbody}>
                    {shown.map((u) => {
                      const status = statusOf(u)
                      const you = isYou(u)
                      const link = canManage && status === 'Invited' ? inviteLinkFor(u, organizationName, currentUser?.name) : null
                      const busy = busyId === u.id
                      return (
                        <tr key={u.id} className={table.tr}>
                          <td className={table.td}>
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-8 h-8 rounded-full bg-app-raised border border-app-line flex items-center justify-center text-[12px] font-semibold text-app-muted shrink-0" aria-hidden="true">
                                {initials(u)}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium truncate">{u.name || u.email}</span>
                                  {you && <Badge>You</Badge>}
                                </div>
                                <div className="text-[12.5px] text-app-subtle truncate">
                                  {u.email}
                                  {u.roleTitle && ` · ${u.roleTitle}`}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className={table.td}>
                            <Badge tone={ROLE_TONE[u.role]}>{roleLabel(u.role)}</Badge>
                          </td>
                          <td className={table.td}>
                            <Badge tone={STATUS_TONE[status]}>{status}</Badge>
                          </td>
                          <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>
                            {u.lastLoginAt ? <TimeAgo date={u.lastLoginAt} /> : <span className="text-app-subtle">Never</span>}
                          </td>
                          <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                            {canManage && !you && (
                              <div className="inline-flex items-center gap-0.5">
                                {link && <Button size="icon" tone="ghost" icon={Copy} onClick={() => copyLink(link)} aria-label={`Copy invite link for ${u.email}`} title="Copy invite link" />}
                                {status === 'Invited' && (
                                  <>
                                    <Button size="icon" tone="ghost" icon={RotateCcw} loading={busy} onClick={() => resend(u)} aria-label={`Resend invitation to ${u.email}`} title="Resend invitation" />
                                    <Button size="icon" tone="ghost" icon={Trash2} disabled={busy} onClick={() => revoke(u)} aria-label={`Cancel invitation for ${u.email}`} title="Cancel invitation" className="hover:text-app-err" />
                                  </>
                                )}
                                {status !== 'Invited' && (
                                  <>
                                    <Button size="icon" tone="ghost" icon={Pencil} disabled={busy} onClick={() => openEdit(u)} aria-label={`Edit ${u.name || u.email}`} title="Edit" />
                                    <Button
                                      size="icon"
                                      tone="ghost"
                                      icon={u.isActive ? Ban : UserCheck}
                                      loading={busy}
                                      onClick={() => toggleActive(u)}
                                      aria-label={`${u.isActive ? 'Deactivate' : 'Reactivate'} ${u.name || u.email}`}
                                      title={u.isActive ? 'Deactivate' : 'Reactivate'}
                                    />
                                    <Button size="icon" tone="ghost" icon={Trash2} disabled={busy} onClick={() => setDeleting(u)} aria-label={`Delete ${u.name || u.email}`} title="Delete" className="hover:text-app-err" />
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Roles" description="What each role may do in this workspace.">
            <ul className="space-y-4">
              {ROLES.map((r) => (
                <li key={r.id}>
                  <Badge tone={ROLE_TONE[r.id]}>{r.label}</Badge>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-app-muted">{r.summary}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      <InviteUserModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} onInviteUser={handleAddUser} />

      <Modal
        open={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title="Edit member"
        description={editing?.email}
        footer={
          <>
            <Button onClick={() => setEditing(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button tone="primary" type="submit" form="edit-member-form" loading={savingEdit}>
              Save
            </Button>
          </>
        }
      >
        <form id="edit-member-form" onSubmit={saveEdit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Name">
              {(id) => (
                <input id={id} type="text" required minLength={1} maxLength={191} value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} />
              )}
            </Field>
            <Field label="Job title" optional>
              {(id) => <input id={id} type="text" maxLength={191} value={editForm.roleTitle} onChange={(e) => setEditForm((f) => ({ ...f, roleTitle: e.target.value }))} className={inputClass} />}
            </Field>
          </div>
          <RolePicker value={editForm.role} onChange={(r) => setEditForm((f) => ({ ...f, role: r }))} disabled={savingEdit} name="edit-role" />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => busyId !== deleting?.id && setDeleting(null)}
        title="Delete member"
        size="sm"
        footer={
          <>
            <Button onClick={() => setDeleting(null)} disabled={busyId === deleting?.id}>
              Cancel
            </Button>
            <Button tone="danger" icon={Trash2} onClick={confirmDelete} loading={busyId === deleting?.id}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-app-fg">
          Delete <strong className="font-semibold">{deleting?.name || deleting?.email}</strong> for good?
        </p>
        <p className="mt-2 text-[13px] text-app-muted">
          They are signed out and their account is removed. Their past deploys and audit entries stay, without their name. To keep the account, deactivate it instead.
        </p>
      </Modal>
    </div>
  )
}
