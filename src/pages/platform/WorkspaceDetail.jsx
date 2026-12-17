import { useCallback, useEffect, useState } from 'react'
import { Ban, Loader2, MessageSquarePlus, UserCheck } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { AuditTable } from './AuditTab'
import { UserDetail } from './UserDetail'
import { PlanCard } from './PlanCard'
import { BillingSection, SupportSessionsSection, ViewAsIcon, viewAsAction } from './WorkspaceCommercial'
import {
  ActivePill,
  DeployPill,
  EmptyRow,
  ErrorBox,
  Loading,
  Modal,
  Pill,
  ReasonDialog,
  Section,
  btnCls,
  dangerBtnCls,
  fmtDate,
  fmtDay,
  hasPlatformRole,
  inputCls,
  primaryBtnCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
} from './shared'

function Stat({ label, value }) {
  return (
    <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="text-[10px] font-mono uppercase text-zinc-500">{label}</div>
      <div className="text-lg font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">{value}</div>
    </div>
  )
}

/** Everything about one workspace, for platform staff. Never shows secrets. */
export function WorkspaceDetail({ id, platformRole, onClose, onChanged }) {
  const { addToast } = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [action, setAction] = useState(null)
  const [note, setNote] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [openUserId, setOpenUserId] = useState(null)

  const load = useCallback(
    () =>
      platformApi
        .getOrganization(id)
        .then(setData)
        .catch((err) => setError(err.message)),
    [id],
  )

  useEffect(() => {
    load()
  }, [load])

  const org = data?.organization
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  const isSupport = hasPlatformRole(platformRole, 'SUPPORT')

  const toggleStatus = () =>
    setAction({
      title: org.isActive ? `Suspend ${org.name}` : `Reactivate ${org.name}`,
      description: org.isActive
        ? 'Every member is signed out at once and cannot sign in until the workspace is reactivated. Deploy webhooks stop being accepted.'
        : 'Members can sign in again.',
      confirmLabel: org.isActive ? 'Suspend workspace' : 'Reactivate',
      danger: org.isActive,
      run: async (reason) => {
        await platformApi.setOrganizationStatus(org.id, !org.isActive, reason)
        addToast({ title: org.isActive ? 'Workspace suspended' : 'Workspace reactivated', desc: org.name, type: 'success' })
        await load()
        onChanged?.()
      },
    })

  const addNote = async (e) => {
    e.preventDefault()
    setSavingNote(true)
    try {
      await platformApi.addOrganizationNote(id, note.trim())
      setNote('')
      await load()
    } catch (err) {
      addToast({ title: 'Note not saved', desc: err.message, type: 'error' })
    } finally {
      setSavingNote(false)
    }
  }

  return (
    <Modal title={org ? `Workspace: ${org.name}` : 'Workspace'} onClose={onClose} wide>
      {error ? (
        <ErrorBox error={error} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
              <ActivePill active={org.isActive} />
              {org.slug && <span>{org.slug}</span>}
              <span>· created {fmtDay(org.createdAt)}</span>
              <span>· {org.id}</span>
            </div>
            <div className="flex gap-2">
            {isSupport && (
              <button type="button" className={btnCls} onClick={() => setAction(viewAsAction(org, addToast, load))}>
                <ViewAsIcon className="w-3.5 h-3.5" />
                View as workspace
              </button>
            )}
            {isOwner && (
              <button type="button" className={org.isActive ? dangerBtnCls : primaryBtnCls} onClick={toggleStatus}>
                {org.isActive ? <Ban className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                {org.isActive ? 'Suspend workspace' : 'Reactivate workspace'}
              </button>
            )}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Stat label="Members" value={org._count.users} />
            <Stat label="Projects" value={org._count.projects} />
            <Stat label="Servers" value={org._count.servers} />
            <Stat label="Deploys (30 days)" value={data.usage.deploys30d.total} />
            <Stat
              label="Failed (30 days)"
              value={data.usage.deploys30d.FAILED ?? 0}
            />
          </div>
          <div className="text-[11px] text-zinc-500 font-mono flex flex-wrap gap-3">
            <span>{data.usage.activeApiTokens} active API tokens</span>
            <span>
              Chat notifications:{' '}
              {data.usage.notificationChannels.length
                ? data.usage.notificationChannels
                    .map((c) => `${c.kind.toLowerCase()}${c.enabled ? '' : ' (off)'}${c.lastDeliveryStatus && c.lastDeliveryStatus !== 'ok' ? ' ⚠' : ''}`)
                    .join(', ')
                : 'none'}
            </span>
          </div>

          <PlanCard
            org={org}
            plan={data.plan}
            history={data.usageHistory}
            canEdit={isOwner}
            onChanged={() => {
              load()
              onChanged?.()
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <BillingSection billing={data.billing} />
            <SupportSessionsSection sessions={data.supportSessions} canEnd={isSupport} onChanged={load} />
          </div>

          {!org.isActive && org.suspendedReason && (
            <div className="text-xs p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
              Suspended {fmtDate(org.suspendedAt)}: “{org.suspendedReason}”
            </div>
          )}

          <Section title={`Members (${data.members.length})`}>
            <div className="overflow-x-auto">
              <table className={`${tableCls} min-w-[640px]`}>
                <thead className={theadCls}>
                  <tr>
                    <th className="px-4 py-2">Person</th>
                    <th className="px-4 py-2">Role</th>
                    <th className="px-4 py-2">2FA</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Last sign-in</th>
                  </tr>
                </thead>
                <tbody className={tbodyCls}>
                  {data.members.length === 0 ? (
                    <EmptyRow colSpan={5}>No members.</EmptyRow>
                  ) : (
                    data.members.map((m) => (
                      <tr key={m.id} className={`${rowCls} cursor-pointer`} onClick={() => setOpenUserId(m.id)}>
                        <td className="px-4 py-2">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">{m.name}</div>
                          <div className="text-[10px] font-mono text-zinc-400">{m.email}</div>
                        </td>
                        <td className="px-4 py-2 font-mono">
                          {m.role}
                          {m.platformRole && <span className="ml-1.5"><Pill tone="amber">{m.platformRole}</Pill></span>}
                        </td>
                        <td className="px-4 py-2">{m.mfaEnabled ? <Pill tone="green">On</Pill> : <Pill>Off</Pill>}</td>
                        <td className="px-4 py-2">
                          <ActivePill active={m.isActive} />
                          {!m.isEmailVerified && <span className="ml-1.5"><Pill tone="amber">Unconfirmed</Pill></span>}
                        </td>
                        <td className="px-4 py-2 font-mono text-zinc-500">{fmtDate(m.lastLoginAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Section>

          <div className="grid md:grid-cols-2 gap-4">
            <Section title={`Projects (${data.projects.length})`}>
              <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs">
                {data.projects.length === 0 && <li className="px-4 py-6 text-center text-zinc-400">No projects.</li>}
                {data.projects.map((p) => (
                  <li key={p.id} className="px-4 py-2.5">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</div>
                    <div className="text-[10px] font-mono text-zinc-400 truncate">
                      {p.repoUrl} · {p.defaultBranch} · {p.targetCount} target{p.targetCount === 1 ? '' : 's'}
                      {p.autoDeploy && ' · auto-deploy'}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title={`Servers (${data.servers.length})`}>
              <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs">
                {data.servers.length === 0 && <li className="px-4 py-6 text-center text-zinc-400">No servers.</li>}
                {data.servers.map((s) => (
                  <li key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">{s.name}</div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                        {s.username}@{s.host}:{s.port} · {s.authType.toLowerCase()} · {s.targetCount} target{s.targetCount === 1 ? '' : 's'}
                      </div>
                    </div>
                    {s.lastCheckOk === null ? (
                      <Pill>Unchecked</Pill>
                    ) : (
                      <Pill tone={s.lastCheckOk ? 'green' : 'red'}>{s.lastCheckOk ? 'Reachable' : 'Unreachable'}</Pill>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <Section title="Recent deployments">
            <div className="overflow-x-auto">
              <table className={`${tableCls} min-w-[640px]`}>
                <thead className={theadCls}>
                  <tr>
                    <th className="px-4 py-2">Deploy</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Branch</th>
                    <th className="px-4 py-2">By</th>
                    <th className="px-4 py-2">Queued</th>
                  </tr>
                </thead>
                <tbody className={tbodyCls}>
                  {data.recentDeployments.length === 0 ? (
                    <EmptyRow colSpan={5}>No deployments yet.</EmptyRow>
                  ) : (
                    data.recentDeployments.map((d) => (
                      <tr key={d.id} className={rowCls}>
                        <td className="px-4 py-2">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{d.projectName}</span>
                          <span className="text-zinc-400"> → {d.targetName} #{d.number}</span>
                        </td>
                        <td className="px-4 py-2">
                          <DeployPill status={d.status} />
                        </td>
                        <td className="px-4 py-2 font-mono">{d.branch}</td>
                        <td className="px-4 py-2">{d.triggeredByName}</td>
                        <td className="px-4 py-2 font-mono text-zinc-500">{fmtDate(d.queuedAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Support notes">
            <div className="p-4 space-y-3">
              {isSupport && (
                <form onSubmit={addNote} className="flex gap-2">
                  <input
                    className={`${inputCls} flex-1`}
                    placeholder="Add a note for other platform staff (not visible to the workspace)"
                    value={note}
                    maxLength={5000}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <button type="submit" className={btnCls} disabled={savingNote || !note.trim()}>
                    {savingNote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquarePlus className="w-3.5 h-3.5" />}
                    Add
                  </button>
                </form>
              )}
              {data.notes.length === 0 ? (
                <div className="text-xs text-zinc-400">No notes yet.</div>
              ) : (
                <ul className="space-y-2">
                  {data.notes.map((n) => (
                    <li key={n.id} className="text-xs p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                      <div className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">{n.body}</div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-1">
                        {n.author?.name ?? 'Former staff'} · {fmtDate(n.createdAt)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Section>

          <Section title="Recent activity">
            <AuditTable logs={data.recentAudit} compact />
          </Section>
        </div>
      )}

      <ReasonDialog action={action} onClose={() => setAction(null)} />
      {openUserId && (
        <UserDetail id={openUserId} platformRole={platformRole} onClose={() => setOpenUserId(null)} onChanged={load} />
      )}
    </Modal>
  )
}
