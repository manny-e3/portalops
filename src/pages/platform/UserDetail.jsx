import { useCallback, useEffect, useState } from 'react'
import { Ban, KeyRound, LogOut, Mail, MailCheck, ShieldOff, UserCheck } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { AuditTable } from './AuditTab'
import {
  ActivePill,
  EmptyRow,
  ErrorBox,
  Loading,
  Modal,
  PLATFORM_ROLES,
  Pill,
  ReasonDialog,
  Section,
  btnCls,
  dangerBtnCls,
  fmtDate,
  hasPlatformRole,
  inputCls,
  primaryBtnCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
} from './shared'

/** One person across the platform: sessions, API tokens, history, and support actions. */
export function UserDetail({ id, platformRole, onClose, onChanged }) {
  const { user: me } = useAuth()
  const { addToast } = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [action, setAction] = useState(null)
  const [newRole, setNewRole] = useState('')

  const load = useCallback(
    () =>
      platformApi
        .getUser(id)
        .then((res) => {
          setData(res)
          setNewRole(res.user.platformRole ?? '')
        })
        .catch((err) => setError(err.message)),
    [id],
  )

  useEffect(() => {
    load()
  }, [load])

  const u = data?.user
  const isSelf = u?.id === me?.id
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  const isSupport = hasPlatformRole(platformRole, 'SUPPORT')

  const after = async (title, desc) => {
    addToast({ title, desc, type: 'success' })
    await load()
    onChanged?.()
  }

  const supportAction = (kind, title, description, confirmLabel, danger = false) =>
    setAction({
      title,
      description,
      confirmLabel,
      danger,
      run: async (reason) => {
        const res = await platformApi.userAction(u.id, kind, reason)
        await after(title, res.message)
      },
    })

  const toggleStatus = () =>
    setAction({
      title: u.isActive ? `Suspend ${u.email}` : `Reactivate ${u.email}`,
      description: u.isActive ? 'They are signed out everywhere and cannot sign in until reactivated.' : 'They can sign in again.',
      confirmLabel: u.isActive ? 'Suspend' : 'Reactivate',
      danger: u.isActive,
      run: async (reason) => {
        await platformApi.setUserStatus(u.id, !u.isActive, reason)
        await after(u.isActive ? 'User suspended' : 'User reactivated', u.email)
      },
    })

  const changeRole = () => {
    const to = newRole || null
    setAction({
      title: to ? `Make ${u.email} a platform ${to}` : `Remove ${u.email}'s platform role`,
      description: to
        ? 'Platform staff can see every workspace. They must turn on two-factor sign-in before the console opens for them.'
        : 'They lose access to the platform console at once.',
      confirmLabel: to ? 'Change role' : 'Remove role',
      danger: !to,
      run: async (reason) => {
        await platformApi.setPlatformRole(u.id, to, reason)
        await after('Platform role changed', `${u.email}: ${to ?? 'none'}`)
      },
    })
  }

  return (
    <Modal title={u ? u.name : 'Person'} onClose={onClose} wide>
      {error ? (
        <ErrorBox error={error} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
              <dt className="text-zinc-500">Email</dt>
              <dd className="font-mono text-zinc-900 dark:text-zinc-100">{u.email}</dd>
              <dt className="text-zinc-500">Workspace</dt>
              <dd>{u.organization ? `${u.organization.name}${u.organization.isActive ? '' : ' (suspended)'}` : '—'}</dd>
              <dt className="text-zinc-500">Workspace role</dt>
              <dd className="font-mono">{u.role}</dd>
              <dt className="text-zinc-500">Status</dt>
              <dd className="flex gap-1.5">
                <ActivePill active={u.isActive} />
                {!u.isEmailVerified && <Pill tone="amber">Email unconfirmed</Pill>}
                {u.invitePending && <Pill tone="amber">Invite pending</Pill>}
              </dd>
            </dl>
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
              <dt className="text-zinc-500">Sign-in methods</dt>
              <dd className="font-mono">{u.signInMethods.join(', ') || '—'}</dd>
              <dt className="text-zinc-500">Two-factor</dt>
              <dd>{u.mfaEnabled ? <Pill tone="green">On since {fmtDate(u.mfaEnabledAt)}</Pill> : <Pill>Off</Pill>}</dd>
              <dt className="text-zinc-500">Platform role</dt>
              <dd>{u.platformRole ? <Pill tone="amber">{u.platformRole}</Pill> : '—'}</dd>
              <dt className="text-zinc-500">Last sign-in</dt>
              <dd className="font-mono">{fmtDate(u.lastLoginAt)}</dd>
              <dt className="text-zinc-500">Joined</dt>
              <dd className="font-mono">{fmtDate(u.createdAt)}</dd>
            </dl>
          </div>

          {(isSupport || isOwner) && (
            <Section title="Actions">
              <div className="p-4 space-y-3">
                {isSelf && <div className="text-[11px] text-zinc-500">This is you: status, role and 2FA changes are made from your own profile.</div>}
                <div className="flex flex-wrap gap-2">
                  {isSupport && (
                    <>
                      <button
                        type="button"
                        className={btnCls}
                        onClick={() =>
                          supportAction('force-logout', 'Sign out everywhere', 'Ends every session on every device. They can sign in again.', 'Sign out')
                        }
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign out everywhere
                      </button>
                      <button
                        type="button"
                        className={btnCls}
                        disabled={!u.isActive}
                        onClick={() =>
                          supportAction('password-reset', 'Send password reset', `Emails a reset link (valid 1 hour) to ${u.email}.`, 'Send link')
                        }
                      >
                        <Mail className="w-3.5 h-3.5" /> Send password reset
                      </button>
                      {!u.isEmailVerified && (
                        <button
                          type="button"
                          className={btnCls}
                          onClick={() =>
                            supportAction('resend-verification', 'Resend confirmation email', `Sends a new confirmation link to ${u.email}.`, 'Send')
                          }
                        >
                          <MailCheck className="w-3.5 h-3.5" /> Resend confirmation
                        </button>
                      )}
                      <button
                        type="button"
                        className={btnCls}
                        disabled={!data.apiTokens.some((t) => !t.revokedAt)}
                        onClick={() =>
                          supportAction(
                            'revoke-tokens',
                            'Revoke API tokens',
                            'Every API token this person created stops working at once. CI jobs using them will fail.',
                            'Revoke all',
                            true,
                          )
                        }
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Revoke API tokens
                      </button>
                    </>
                  )}
                  {isOwner && !isSelf && (
                    <>
                      {u.mfaEnabled && (
                        <button
                          type="button"
                          className={dangerBtnCls}
                          onClick={() =>
                            supportAction(
                              'mfa-reset',
                              'Reset two-factor sign-in',
                              'Turns 2FA off and signs them out, for someone who lost their phone and recovery codes. Check who you are talking to first.',
                              'Reset 2FA',
                              true,
                            )
                          }
                        >
                          <ShieldOff className="w-3.5 h-3.5" /> Reset 2FA
                        </button>
                      )}
                      <button type="button" className={u.isActive ? dangerBtnCls : primaryBtnCls} onClick={toggleStatus}>
                        {u.isActive ? <Ban className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {u.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
                    </>
                  )}
                </div>
                {isOwner && !isSelf && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] text-zinc-500">Platform role</span>
                    <select className={inputCls} value={newRole} onChange={(e) => setNewRole(e.target.value)} aria-label="Platform role">
                      <option value="">None</option>
                      {PLATFORM_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button type="button" className={btnCls} disabled={(u.platformRole ?? '') === newRole} onClick={changeRole}>
                      Apply
                    </button>
                  </div>
                )}
              </div>
            </Section>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <Section title={`Active sessions (${data.sessions.length})`}>
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className="px-4 py-2">Started</th>
                    <th className="px-4 py-2">Expires</th>
                  </tr>
                </thead>
                <tbody className={tbodyCls}>
                  {data.sessions.length === 0 ? (
                    <EmptyRow colSpan={2}>Not signed in anywhere.</EmptyRow>
                  ) : (
                    data.sessions.map((s) => (
                      <tr key={s.id} className={rowCls}>
                        <td className="px-4 py-2 font-mono">{fmtDate(s.createdAt)}</td>
                        <td className="px-4 py-2 font-mono text-zinc-500">{fmtDate(s.expiresAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </Section>
            <Section title={`API tokens (${data.apiTokens.length})`}>
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className="px-4 py-2">Token</th>
                    <th className="px-4 py-2">Last used</th>
                    <th className="px-4 py-2">State</th>
                  </tr>
                </thead>
                <tbody className={tbodyCls}>
                  {data.apiTokens.length === 0 ? (
                    <EmptyRow colSpan={3}>No API tokens.</EmptyRow>
                  ) : (
                    data.apiTokens.map((t) => {
                      const expired = t.expiresAt && new Date(t.expiresAt) < new Date()
                      return (
                        <tr key={t.id} className={rowCls}>
                          <td className="px-4 py-2">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">{t.name}</div>
                            <div className="text-[10px] font-mono text-zinc-400">
                              {t.prefix}… · {t.scope.toLowerCase().replace('_', ':')}
                            </div>
                          </td>
                          <td className="px-4 py-2 font-mono text-zinc-500">{fmtDate(t.lastUsedAt)}</td>
                          <td className="px-4 py-2">
                            {t.revokedAt ? <Pill tone="red">Revoked</Pill> : expired ? <Pill>Expired</Pill> : <Pill tone="green">Active</Pill>}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </Section>
          </div>

          <Section title="Recent activity (by or about this person)">
            <AuditTable logs={data.recentAudit} compact />
          </Section>
        </div>
      )}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </Modal>
  )
}
