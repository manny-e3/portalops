// Platform console > Billing: what needs attention (late payments, cancellations ending, trials
// running out), then every subscription and payment across workspaces. Read-only: plans are
// changed from a workspace's page, and payments happen in Paystack.
import { useEffect, useState } from 'react'
import { AlertTriangle, CalendarClock, CreditCard, RefreshCw, Search, Wallet, XCircle } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { formatMoney } from '../BillingView'
import { WorkspaceDetail } from './WorkspaceDetail'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Pager,
  Pill,
  Section,
  btnCls,
  card,
  fmtDay,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

const STATUS_TONES = { ACTIVE: 'green', NON_RENEWING: 'amber', PAST_DUE: 'red', CANCELLED: 'zinc', SUCCESS: 'green', FAILED: 'red' }
const STATUS_LABELS = { ACTIVE: 'Active', NON_RENEWING: 'Cancelling', PAST_DUE: 'Payment late', CANCELLED: 'Ended', SUCCESS: 'Paid', FAILED: 'Failed' }
const StatusPill = ({ status }) => <Pill tone={STATUS_TONES[status] ?? 'zinc'}>{STATUS_LABELS[status] ?? status}</Pill>

const DAY = 86_400_000
/** "in 3 days", "today", "2 days ago". */
function relDays(d) {
  if (!d) return ''
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY)
  if (days === 0) return 'today'
  if (days > 0) return `in ${days} day${days === 1 ? '' : 's'}`
  return `${-days} day${days === -1 ? '' : 's'} ago`
}

function OrgLink({ org, onOpen }) {
  if (!org) return <span className="text-zinc-400">—</span>
  return (
    <button type="button" onClick={() => onOpen(org.id)} className="text-left font-medium text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer">
      {org.name}
    </button>
  )
}

function Stat({ icon: Icon, label, value, sub, tone }) {
  const tones = { red: 'text-rose-600 dark:text-rose-400', amber: 'text-amber-600 dark:text-amber-400', zinc: 'text-zinc-900 dark:text-white' }
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-center gap-2 text-[11px] font-mono uppercase text-zinc-500">
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </div>
      <div className={`mt-1.5 text-[22px] font-bold tabular-nums ${tones[tone] ?? tones.zinc}`}>{value}</div>
      {sub && <div className="text-[11px] text-zinc-500 mt-0.5">{sub}</div>}
    </div>
  )
}

/** A short list under "Needs attention". */
function AttentionList({ title, icon: Icon, empty, rows, columns }) {
  return (
    <Section
      title={
        <span className="inline-flex items-center gap-2">
          <Icon className="w-4 h-4 text-zinc-500" aria-hidden="true" />
          {title}
          <span className="font-mono text-[11px] text-zinc-500">{rows.length}</span>
        </span>
      }
    >
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              {columns.map((c) => (
                <th key={c.label} className="px-4 py-2">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {!rows.length ? (
              <EmptyRow colSpan={columns.length}>{empty}</EmptyRow>
            ) : (
              rows.map((r, i) => (
                <tr key={r.id ?? r.organization?.id ?? i} className={rowCls}>
                  {columns.map((c) => (
                    <td key={c.label} className="px-4 py-2">{c.render(r)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

function Overview({ data, onOpen }) {
  const { counts, collected30d, failedPayments30d, pastDue, endingSoon, trialsEnding } = data
  const collected = collected30d.length ? collected30d.map((c) => formatMoney(c.amount, c.currency)).join(' + ') : formatMoney(0, 'NGN')
  const paymentsCount = collected30d.reduce((n, c) => n + c.payments, 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={CreditCard} label="Paying subscriptions" value={counts.ACTIVE + counts.NON_RENEWING + counts.PAST_DUE} sub={`${counts.ACTIVE} active · ${counts.NON_RENEWING} cancelling`} />
        <Stat icon={AlertTriangle} label="Payment late" value={counts.PAST_DUE} sub="Move to Free 7 days after the missed renewal" tone={counts.PAST_DUE ? 'red' : undefined} />
        <Stat icon={Wallet} label="Collected, 30 days" value={collected} sub={`${paymentsCount} payment${paymentsCount === 1 ? '' : 's'}`} />
        <Stat icon={XCircle} label="Failed payments, 30 days" value={failedPayments30d} tone={failedPayments30d ? 'amber' : undefined} />
      </div>

      <AttentionList
        title="Payment late"
        icon={AlertTriangle}
        empty="No workspace is behind on payment."
        rows={pastDue}
        columns={[
          { label: 'Workspace', render: (r) => <OrgLink org={r.organization} onOpen={onOpen} /> },
          { label: 'Amount', render: (r) => <span className="font-mono">{formatMoney(r.amount, r.currency)}</span> },
          { label: 'Renewal missed', render: (r) => <span className="font-mono text-[11px]">{fmtDay(r.currentPeriodEnd)}</span> },
          {
            label: 'Moves to Free',
            render: (r) => (
              <span className="font-mono text-[11px] text-rose-600 dark:text-rose-400">
                {fmtDay(r.dropsToFreeAt)} ({relDays(r.dropsToFreeAt)})
              </span>
            ),
          },
          { label: 'Billing email', render: (r) => <span className="font-mono text-[11px]">{r.customerEmail ?? '—'}</span> },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AttentionList
          title="Cancelling in the next 14 days"
          icon={CalendarClock}
          empty="No cancellations ending soon."
          rows={endingSoon}
          columns={[
            { label: 'Workspace', render: (r) => <OrgLink org={r.organization} onOpen={onOpen} /> },
            { label: 'Cancelled', render: (r) => <span className="font-mono text-[11px]">{fmtDay(r.cancelledAt)}</span> },
            { label: 'Pro ends', render: (r) => <span className="font-mono text-[11px]">{fmtDay(r.currentPeriodEnd)} ({relDays(r.currentPeriodEnd)})</span> },
          ]}
        />
        <AttentionList
          title="Trials ending in the next 7 days"
          icon={CalendarClock}
          empty="No trials end this week."
          rows={trialsEnding}
          columns={[
            { label: 'Workspace', render: (r) => <OrgLink org={r.organization} onOpen={onOpen} /> },
            { label: 'Members', render: (r) => <span className="font-mono">{r.members}</span> },
            { label: 'Trial ends', render: (r) => <span className="font-mono text-[11px]">{fmtDay(r.trialEndsAt)} ({relDays(r.trialEndsAt)})</span> },
          ]}
        />
      </div>
    </div>
  )
}

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function Subscriptions({ onOpen }) {
  const [status, setStatus] = useState('all')
  const [plan, setPlan] = useState('all')
  const [search, setSearch] = useState('')
  const query = useDebounced(search.trim())
  const { page, setPage, data, loading, error } = usePaged(
    (p) => platformApi.getSubscriptions({ page: p, status, plan, search: query }),
    [status, plan, query],
  )

  return (
    <Section
      title="Subscriptions"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="Status">
            <option value="all">Any status</option>
            {['ACTIVE', 'NON_RENEWING', 'PAST_DUE', 'CANCELLED'].map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={inputCls} aria-label="Plan">
            <option value="all">Any plan</option>
            {['PRO', 'ENTERPRISE', 'FREE', 'TRIAL'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Workspace or billing email" className={`${inputCls} pl-8 w-56`} aria-label="Search subscriptions" />
          </div>
        </div>
      }
    >
      {error && <div className="p-3"><ErrorBox error={error} /></div>}
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2.5">Workspace</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Amount</th>
              <th className="px-4 py-2.5">Renews / ends</th>
              <th className="px-4 py-2.5">Billing email</th>
              <th className="px-4 py-2.5">Since</th>
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {loading && !data ? (
              <EmptyRow colSpan={7}>Loading…</EmptyRow>
            ) : !data?.subscriptions.length ? (
              <EmptyRow colSpan={7}>No subscriptions match.</EmptyRow>
            ) : (
              data.subscriptions.map((s) => (
                <tr key={s.id} className={rowCls}>
                  <td className="px-4 py-2.5"><OrgLink org={s.organization} onOpen={onOpen} /></td>
                  <td className="px-4 py-2.5"><Pill tone="teal">{s.plan}</Pill></td>
                  <td className="px-4 py-2.5"><StatusPill status={s.status} /></td>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">{formatMoney(s.amount, s.currency)} <span className="text-zinc-500">/{s.interval}</span></td>
                  <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                    {s.status === 'CANCELLED' ? '—' : fmtDay(s.currentPeriodEnd)}
                    {s.dropsToFreeAt && <div className="text-rose-600 dark:text-rose-400">Free from {fmtDay(s.dropsToFreeAt)}</div>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{s.customerEmail ?? '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{fmtDay(s.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </Section>
  )
}

function Payments({ onOpen }) {
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const query = useDebounced(search.trim())
  const { page, setPage, data, loading, error } = usePaged(
    (p) => platformApi.getPayments({ page: p, status, search: query }),
    [status, query],
  )

  return (
    <Section
      title="Payments"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="Payment status">
            <option value="all">Paid and failed</option>
            <option value="SUCCESS">Paid</option>
            <option value="FAILED">Failed</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Workspace or reference" className={`${inputCls} pl-8 w-56`} aria-label="Search payments" />
          </div>
        </div>
      }
    >
      {error && <div className="p-3"><ErrorBox error={error} /></div>}
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Workspace</th>
              <th className="px-4 py-2.5">Amount</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Reference</th>
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {loading && !data ? (
              <EmptyRow colSpan={7}>Loading…</EmptyRow>
            ) : !data?.payments.length ? (
              <EmptyRow colSpan={7}>No payments match.</EmptyRow>
            ) : (
              data.payments.map((p) => (
                <tr key={p.id} className={rowCls}>
                  <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{fmtDay(p.paidAt ?? p.createdAt)}</td>
                  <td className="px-4 py-2.5"><OrgLink org={p.organization} onOpen={onOpen} /></td>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">{formatMoney(p.amount, p.currency)}</td>
                  <td className="px-4 py-2.5"><StatusPill status={p.status} /></td>
                  <td className="px-4 py-2.5">{p.plan ?? '—'}</td>
                  <td className="px-4 py-2.5">{p.channel ?? '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{p.reference}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </Section>
  )
}

export function BillingTab({ platformRole }) {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState(null)
  const [nonce, setNonce] = useState(0)
  const [openOrg, setOpenOrg] = useState(null)

  useEffect(() => {
    let live = true
    setError(null)
    platformApi
      .getBillingOverview()
      .then((d) => live && setOverview(d))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [nonce])

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">
          Plans are changed from a workspace's page; payments and refunds happen in Paystack.
        </p>
        <button type="button" className={btnCls} onClick={() => setNonce((n) => n + 1)}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>
      <ErrorBox error={error} />
      {!overview && !error ? <Loading /> : overview && <Overview data={overview} onOpen={setOpenOrg} />}
      <Subscriptions key={`s${nonce}`} onOpen={setOpenOrg} />
      <Payments key={`p${nonce}`} onOpen={setOpenOrg} />
      {openOrg && <WorkspaceDetail id={openOrg} platformRole={platformRole} onClose={() => setOpenOrg(null)} onChanged={() => setNonce((n) => n + 1)} />}
    </div>
  )
}
