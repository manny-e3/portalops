// Reports: revenue (MRR, subscribers, payments per month) and usage per workspace over a period.
import { useEffect, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { formatMoney } from '../BillingView'
import { ColumnChart } from './ColumnChart'
import { PlanPill } from './PlanCard'
import { EmptyRow, ErrorBox, Loading, Pill, Section, btnCls, card, hasPlatformRole, inputCls, rowCls, tableCls, tbodyCls, theadCls } from './shared'

const DAY_MS = 24 * 60 * 60 * 1000
const PERIODS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last 12 months' },
]
const SUB_TONE = { ACTIVE: 'green', NON_RENEWING: 'amber', PAST_DUE: 'red', CANCELLED: 'zinc' }

function Kpi({ label, children, note }) {
  return (
    <div className={`p-4 ${card}`}>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">{children}</div>
      {note && <div className="text-[11px] text-zinc-500 mt-1 font-mono">{note}</div>}
    </div>
  )
}

function Revenue({ data }) {
  const [currency, setCurrency] = useState(data.currencies[0] ?? null)
  const months = currency ? data.perMonth[currency] : []
  const monthLabel = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' })
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Monthly recurring revenue" note="active and paid-up cancelled subscriptions">
          {data.mrr.length ? data.mrr.map((m) => <div key={m.currency}>{formatMoney(m.amount, m.currency)}</div>) : '—'}
        </Kpi>
        <Kpi label="Paying workspaces" note={`${data.subscribers.NON_RENEWING} cancelled, still paid`}>
          {data.paying}
        </Kpi>
        <Kpi label="Payment failed" note="past due, Free after 7 days">
          <span className={data.subscribers.PAST_DUE ? 'text-rose-600 dark:text-rose-400' : ''}>{data.subscribers.PAST_DUE}</span>
        </Kpi>
        <Kpi label="Ended (30 days)" note="subscriptions that stopped">
          {data.churned30d}
        </Kpi>
      </div>
      {currency && (
        <div className={`${card} p-4 space-y-2`}>
          {data.currencies.length > 1 && (
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls} aria-label="Currency">
              {data.currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
          <ColumnChart
            title={`Payments received per month (${currency})`}
            unit={currency}
            data={months.map((m) => ({
              label: monthLabel(m.month),
              value: Math.round(m.amount / 100),
              detail: `${m.payments} payment${m.payments === 1 ? '' : 's'}`,
            }))}
          />
        </div>
      )}
    </div>
  )
}

export function ReportsTab({ platformRole }) {
  const { addToast } = useToast()
  const [days, setDays] = useState(30)
  const [revenue, setRevenue] = useState(null)
  const [usage, setUsage] = useState(null)
  const [error, setError] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    platformApi.getRevenueReport().then(setRevenue).catch((err) => setError(err.message))
  }, [])

  const query = () => ({ from: new Date(Date.now() - days * DAY_MS).toISOString() })
  useEffect(() => {
    let live = true
    setUsage(null)
    platformApi
      .getUsageReport({ from: new Date(Date.now() - days * DAY_MS).toISOString() })
      .then((res) => live && setUsage(res))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [days])

  const exportCsv = async () => {
    setExporting(true)
    try {
      await platformApi.exportUsageReport(query())
    } catch (err) {
      addToast({ title: 'Export failed', desc: err.message, type: 'error' })
    } finally {
      setExporting(false)
    }
  }

  const t = usage?.totals
  return (
    <div className="space-y-6">
      <ErrorBox error={error} />
      {revenue ? <Revenue data={revenue} /> : !error && <Loading label="Loading revenue…" />}

      <Section
        title="Usage by workspace"
        action={
          <div className="flex items-center gap-2">
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={inputCls} aria-label="Period">
              {PERIODS.map((p) => (
                <option key={p.days} value={p.days}>
                  {p.label}
                </option>
              ))}
            </select>
            {hasPlatformRole(platformRole, 'SUPPORT') && (
              <button type="button" className={btnCls} onClick={exportCsv} disabled={exporting || !usage}>
                {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                CSV
              </button>
            )}
          </div>
        }
      >
        {t && (
          <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-500 flex flex-wrap gap-x-4 gap-y-1">
            <span>{t.workspaces} workspaces</span>
            <span>{t.members} members</span>
            <span>{t.projects} projects</span>
            <span>{t.servers} servers</span>
            <span>
              {t.deploys} deploys{t.deploys ? `, ${Math.round(((t.deploys - t.deploysFailed) / t.deploys) * 100)}% not failed` : ''}
            </span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className={tableCls}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2.5">Workspace</th>
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5 text-right">Members</th>
                <th className="px-4 py-2.5 text-right">Projects</th>
                <th className="px-4 py-2.5 text-right">Servers</th>
                <th className="px-4 py-2.5 text-right">Deploys</th>
                <th className="px-4 py-2.5 text-right">Failed</th>
                <th className="px-4 py-2.5 text-right">Success</th>
                <th className="px-4 py-2.5 text-right">Paid in period</th>
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {!usage ? (
                <EmptyRow colSpan={9}>Loading…</EmptyRow>
              ) : !usage.rows.length ? (
                <EmptyRow colSpan={9}>No workspaces yet.</EmptyRow>
              ) : (
                usage.rows.map((r) => (
                  <tr key={r.organization.id} className={rowCls}>
                    <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {r.organization.name}
                      {!r.isActive && <span className="ml-1.5"><Pill tone="red">suspended</Pill></span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        <PlanPill plan={r.plan} />
                        {r.subscription && <Pill tone={SUB_TONE[r.subscription.status]}>{r.subscription.status.replace('_', ' ')}</Pill>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.members}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.projects}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.servers}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.deploys}</td>
                    <td className={`px-4 py-2.5 text-right font-mono ${r.deploysFailed ? 'text-rose-600 dark:text-rose-400' : ''}`}>{r.deploysFailed}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.successRate === null ? '—' : `${r.successRate}%`}</td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {r.revenue.length ? r.revenue.map((x) => <div key={x.currency}>{formatMoney(x.amount, x.currency)}</div>) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  )
}
