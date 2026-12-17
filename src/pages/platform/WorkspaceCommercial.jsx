// Workspace detail extras: billing (subscription and payments) and read-only support sessions.
import { Eye } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { formatMoney } from '../BillingView'
import { EmptyRow, Pill, Section, btnCls, fmtDate, fmtDay, rowCls, tableCls, tbodyCls, theadCls } from './shared'

const SUB_TONE = { ACTIVE: 'green', NON_RENEWING: 'amber', PAST_DUE: 'red', CANCELLED: 'zinc' }

export function BillingSection({ billing }) {
  if (!billing) return null
  const { subscription: sub, payments } = billing
  return (
    <Section title="Billing">
      <div className="px-4 py-3 text-xs text-zinc-700 dark:text-zinc-300 border-b border-zinc-200 dark:border-zinc-800">
        {sub ? (
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={SUB_TONE[sub.status]}>{sub.status.replace('_', ' ')}</Pill>
            <span className="font-semibold">
              {sub.plan} · {formatMoney(sub.amount, sub.currency)} {sub.interval}
            </span>
            <span className="text-zinc-500">
              · {sub.status === 'ACTIVE' ? 'renews' : 'paid until'} {fmtDay(sub.currentPeriodEnd)}
            </span>
          </div>
        ) : (
          <span className="text-zinc-500">No subscription. Plan changes made here are not billed.</span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2">Paid</th>
              <th className="px-4 py-2">Amount</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Reference</th>
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {!payments.length ? (
              <EmptyRow colSpan={4}>No payments.</EmptyRow>
            ) : (
              payments.slice(0, 6).map((p) => (
                <tr key={p.id} className={rowCls}>
                  <td className="px-4 py-2">{fmtDay(p.paidAt ?? p.createdAt)}</td>
                  <td className="px-4 py-2 font-mono">{formatMoney(p.amount, p.currency)}</td>
                  <td className="px-4 py-2"><Pill tone={p.status === 'SUCCESS' ? 'green' : 'red'}>{p.status}</Pill></td>
                  <td className="px-4 py-2 font-mono text-[11px] text-zinc-500">{p.reference}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

export function SupportSessionsSection({ sessions, canEnd, onChanged }) {
  return (
    <Section title="Support views">
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2">Staff</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2">Started</th>
              <th className="px-4 py-2">Until</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {!sessions?.length ? (
              <EmptyRow colSpan={5}>No one from support has viewed this workspace.</EmptyRow>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} className={rowCls}>
                  <td className="px-4 py-2">{s.staff?.name ?? '—'}</td>
                  <td className="px-4 py-2 max-w-xs truncate" title={s.reason}>{s.reason}</td>
                  <td className="px-4 py-2 font-mono text-[11px]">{fmtDate(s.startedAt)}</td>
                  <td className="px-4 py-2 font-mono text-[11px]">
                    {s.active ? <Pill tone="amber">active</Pill> : fmtDate(s.endedAt ?? s.expiresAt)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {s.active && canEnd && (
                      <button type="button" className={btnCls} onClick={() => platformApi.endSupportSession(s.id).then(onChanged, (err) => window.alert(err.message))}>
                        End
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
  )
}

/** Asks for a reason, opens the session, and opens the workspace in a new tab. */
export function viewAsAction(org, addToast, onDone) {
  return {
    title: `View ${org.name} as support`,
    description:
      'Opens the workspace in a new tab, read-only, for 1 hour. You see what a viewer sees: no env values, SSH keys, webhook URLs or tokens, and no changes. Its admins are emailed and it goes in their audit log.',
    confirmLabel: 'Open support view',
    run: async (reason) => {
      const { token } = await platformApi.startSupportSession(org.id, reason, 60)
      const url = `/support-view#token=${encodeURIComponent(token)}`
      const tab = window.open(url, '_blank')
      if (!tab) window.location.assign(url) // pop-up blocked: open it here instead
      addToast({ title: 'Support view opened', desc: `${org.name}, for 1 hour`, type: 'success' })
      onDone?.()
    },
  }
}

export const ViewAsIcon = Eye
