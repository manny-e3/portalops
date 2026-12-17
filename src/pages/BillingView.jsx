import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, CreditCard, ExternalLink, Minus, Receipt } from 'lucide-react'
import { api } from '../services/api'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { Alert, Badge, Button, EmptyState, Loading, PageHeader, Panel, Skeleton, table, cx } from '../components/app/ui'

export const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount / 100)
  } catch {
    return `${currency} ${(amount / 100).toFixed(2)}`
  }
}
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const perWord = (interval) => (interval === 'annually' ? 'year' : interval === 'weekly' ? 'week' : 'month')

const PLAN_NAMES = { FREE: 'Free', TRIAL: 'Trial', PRO: 'Pro', ENTERPRISE: 'Enterprise' }
const STATUS = {
  ACTIVE: { label: 'Active', tone: 'ok' },
  NON_RENEWING: { label: 'Cancelled, paid until the date below', tone: 'warn' },
  PAST_DUE: { label: 'Payment failed: update your card', tone: 'err' },
  CANCELLED: { label: 'Ended', tone: 'neutral' },
}
const LIMIT_LABELS = { projects: 'Projects', servers: 'Servers', members: 'Members', concurrentDeploys: 'Deploys at once' }

function Usage({ plan }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {Object.entries(LIMIT_LABELS).map(([key, label]) => {
        const max = plan.limits[key]
        const used = plan.usage?.[key] ?? 0
        const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0
        return (
          <div key={key} className="rounded-lg border border-app-line bg-app-raised/50 p-3.5">
            <dt className="text-[12.5px] text-app-muted">{label}</dt>
            <dd className="mt-1 text-[18px] font-semibold tabular-nums text-app-fg">
              {used} <span className="text-[13px] font-normal text-app-subtle">/ {max === null ? 'no limit' : max}</span>
            </dd>
            {max !== null && (
              <div className="mt-2 h-1.5 rounded-full bg-app-line overflow-hidden" aria-hidden="true">
                <div className={cx('h-full rounded-full', pct >= 100 ? 'bg-app-err' : pct >= 80 ? 'bg-app-warn' : 'bg-app-accent')} style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        )
      })}
    </dl>
  )
}

// ---------------------------------------------------------------------------- Plan comparison

const limitText = (n, noun) => (n === null || n === undefined ? `Unlimited ${noun}` : `${n} ${n === 1 ? noun.replace(/s$/, '') : noun}`)

function LimitRow({ ok = true, children }) {
  return (
    <li className="flex gap-2 text-[13.5px]">
      {ok ? <Check className="w-4 h-4 mt-0.5 shrink-0 text-app-accent-text" aria-hidden="true" /> : <Minus className="w-4 h-4 mt-0.5 shrink-0 text-app-subtle" aria-hidden="true" />}
      <span className={ok ? 'text-app-fg' : 'text-app-subtle'}>{children}</span>
    </li>
  )
}

/**
 * The four plans with the limits the API enforces (GET /pricing). The Pro price is shown only when
 * Paystack returned one; nothing here is hard-coded.
 */
function PlanComparison({ pricing, current, isAdmin, billing, busy, onUpgrade }) {
  if (!pricing) {
    return (
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[300px] rounded-xl" />
        ))}
      </div>
    )
  }
  const { plans, proPrice, trialDays } = pricing
  const sub = billing?.subscription
  const hasOpenSub = sub && ['ACTIVE', 'NON_RENEWING', 'PAST_DUE'].includes(sub.status)

  const proAction = () => {
    if (!isAdmin || current === 'PRO' || current === 'ENTERPRISE') return null
    if (billing?.canSubscribe) {
      return (
        <Button tone="primary" icon={CreditCard} className="w-full" onClick={onUpgrade} loading={busy === 'checkout'} disabled={Boolean(busy)}>
          Upgrade to Pro
        </Button>
      )
    }
    if (hasOpenSub) return null
    return (
      <div className="space-y-2">
        <Button tone="primary" icon={CreditCard} className="w-full" disabled>
          Upgrade to Pro
        </Button>
        <p className="text-[12.5px] text-app-muted">
          {billing && !billing.enabled ? 'Card payment isn’t set up on this server yet. ' : 'The Pro price couldn’t be loaded just now. '}
          <a href="/contact?category=support&subject=Upgrade%20to%20Pro" className="text-app-accent-text underline">
            Contact us
          </a>{' '}
          to upgrade.
        </p>
      </div>
    )
  }

  const tiers = [
    { id: 'FREE', blurb: 'For a side project or a single small site.', price: 'Free', per: null },
    { id: 'TRIAL', blurb: `Every new workspace starts here for ${trialDays} days. No card needed.`, price: 'Free', per: `${trialDays} days` },
    {
      id: 'PRO',
      blurb: 'For teams shipping several apps to several servers.',
      price: proPrice ? formatMoney(proPrice.amount, proPrice.currency) : null,
      per: proPrice ? `per workspace / ${perWord(proPrice.interval)}` : null,
      action: proAction(),
    },
    {
      id: 'ENTERPRISE',
      blurb: 'No limits, with terms and billing arranged with our team.',
      price: 'Custom',
      per: 'by agreement',
      action:
        isAdmin && current !== 'ENTERPRISE' ? (
          <Button href="/contact?category=enterprise&subject=Enterprise%20plan" className="w-full">
            Contact sales
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {tiers.filter((t) => plans?.[t.id]).map((t) => {
        const plan = plans[t.id]
        const isCurrent = t.id === current
        return (
          <section
            key={t.id}
            aria-label={`${PLAN_NAMES[t.id]} plan`}
            className={cx('flex flex-col rounded-xl border bg-app-surface p-5', isCurrent ? 'border-app-accent ring-1 ring-app-accent/40' : 'border-app-line')}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold text-app-fg">{PLAN_NAMES[t.id]}</h3>
              {isCurrent && <Badge tone="accent">Your plan</Badge>}
            </div>
            <p className="mt-1 min-h-[40px] text-[13px] text-app-muted">{t.blurb}</p>
            <div className="mt-4 min-h-[36px] flex items-baseline gap-1.5">
              {t.price ? (
                <>
                  <span className="text-[24px] font-semibold tracking-tight text-app-fg">{t.price}</span>
                  {t.per && <span className="text-[12.5px] text-app-subtle">{t.per}</span>}
                </>
              ) : (
                <span className="text-[13px] text-app-muted">Price not available yet</span>
              )}
            </div>
            <ul className="mt-4 pt-4 border-t border-app-line space-y-2 flex-1">
              <LimitRow>{limitText(plan.projects, 'projects')}</LimitRow>
              <LimitRow>{limitText(plan.servers, 'servers')}</LimitRow>
              <LimitRow>{limitText(plan.members, 'members')}</LimitRow>
              <LimitRow>{plan.concurrentDeploys === null ? 'No limit on deploys at once' : `${plan.concurrentDeploys} deploys at once`}</LimitRow>
              <LimitRow ok={plan.aiFeatures}>AI failure diagnosis and release notes</LimitRow>
            </ul>
            {t.action && <div className="mt-5">{t.action}</div>}
          </section>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------- Page

/**
 * Workspace billing: plan, usage, plan comparison, the Pro subscription through Paystack, and payments.
 * Paystack sends the admin back here with ?reference=…, which is then verified.
 * Members without billing rights see their plan, usage and the comparison, without buttons.
 */
export function BillingView() {
  const { addToast } = useToast()
  const { user } = useAuth()
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(user?.role)
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [memberPlan, setMemberPlan] = useState(null)
  const [pricing, setPricing] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const verified = useRef(false)

  const load = useCallback(async () => {
    try {
      if (isAdmin) setData(await api('/billing'))
      else setMemberPlan((await api('/workspace/plan'))?.plan ?? null)
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [isAdmin])

  useEffect(() => {
    let live = true
    api('/pricing')
      .then((d) => live && setPricing(d))
      .catch(() => live && setPricing(false))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const reference = params.get('reference') || params.get('trxref')
    if (reference && !verified.current && isAdmin) {
      verified.current = true
      setParams({}, { replace: true })
      setBusy('verify')
      api('/billing/verify', { method: 'POST', body: { reference } })
        .then((res) => {
          setData(res.billing)
          addToast(
            res.status === 'success'
              ? { title: 'Payment received', desc: 'Your workspace is on Pro.', type: 'success' }
              : { title: 'Payment not completed', desc: 'Nothing was charged. You can try again.', type: 'error' },
          )
        })
        .catch((err) => addToast({ title: 'Could not check the payment', desc: err.message, type: 'error' }))
        .finally(() => setBusy(null))
      return
    }
    load()
  }, [params, setParams, load, addToast, isAdmin])

  const run = async (what, fn) => {
    setBusy(what)
    try {
      await fn()
    } catch (err) {
      addToast({ title: 'That did not work', desc: err.message, type: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const subscribe = () =>
    run('checkout', async () => {
      const { authorizationUrl } = await api('/billing/checkout', { method: 'POST' })
      window.location.assign(authorizationUrl)
    })
  const manage = () =>
    run('manage', async () => {
      const { link } = await api('/billing/manage-link', { method: 'POST' })
      window.open(link, '_blank', 'noopener')
    })
  const cancel = () => {
    if (!window.confirm('Cancel the Pro subscription? Pro stays until the end of the period you paid for; then the workspace moves to Free.')) return
    run('cancel', async () => {
      setData(await api('/billing/cancel', { method: 'POST' }))
      addToast({ title: 'Subscription cancelled', desc: 'No further charges.', type: 'success' })
    })
  }

  const header = <PageHeader title="Billing" description="Your workspace’s plan, what it allows, and payments." />

  if (error) {
    return (
      <div>
        {header}
        <Alert tone="err" title="Billing could not be loaded">
          {error}
        </Alert>
      </div>
    )
  }
  const plan = isAdmin ? data?.plan : memberPlan
  if (!plan) {
    return (
      <div>
        {header}
        <Panel>
          <Loading label={busy === 'verify' ? 'Checking your payment…' : 'Loading billing…'} />
        </Panel>
      </div>
    )
  }

  const sub = data?.subscription
  const payments = data?.payments ?? []
  const current = plan.effectivePlan ?? plan.plan
  const status = sub ? STATUS[sub.status] : null

  return (
    <div className="space-y-6">
      {header}

      <Panel
        title={`${PLAN_NAMES[current] ?? current} plan`}
        description={
          plan.trialDaysLeft !== null && plan.trialDaysLeft !== undefined
            ? `Trial: ${plan.trialDaysLeft} day${plan.trialDaysLeft === 1 ? '' : 's'} left. Afterwards the workspace moves to Free unless you upgrade.`
            : plan.trialExpired
              ? 'Your trial has ended, so the Free limits apply.'
              : plan.plan === 'ENTERPRISE'
                ? 'Arranged with our team.'
                : 'What your workspace is using, against its limits.'
        }
      >
        <Usage plan={plan} />
        {data?.priceError && <p className="mt-4 text-[13px] text-app-err">The Pro price could not be loaded: {data.priceError}</p>}
      </Panel>

      {sub && (
        <Panel
          title="Subscription"
          actions={
            <>
              {sub.canManage && sub.status !== 'CANCELLED' && (
                <Button size="sm" icon={ExternalLink} onClick={manage} loading={busy === 'manage'} disabled={Boolean(busy)}>
                  Update card
                </Button>
              )}
              {sub.canManage && ['ACTIVE', 'PAST_DUE'].includes(sub.status) && (
                <Button size="sm" tone="danger" onClick={cancel} loading={busy === 'cancel'} disabled={Boolean(busy)}>
                  Cancel subscription
                </Button>
              )}
            </>
          }
        >
          <div className="flex flex-wrap items-center gap-3 text-[14px]">
            <span className="font-medium text-app-fg">
              {PLAN_NAMES[sub.plan]} · {formatMoney(sub.amount, sub.currency)} {sub.interval}
            </span>
            {status && <Badge tone={status.tone}>{status.label}</Badge>}
          </div>
          <p className="mt-1 text-[13px] text-app-muted">
            {sub.status === 'ACTIVE' ? 'Renews' : 'Paid until'} {fmtDay(sub.currentPeriodEnd)}
          </p>
        </Panel>
      )}

      <section aria-labelledby="plans-h" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="plans-h" className="text-[16px] font-semibold text-app-fg">
              Plans
            </h2>
            <p className="text-[13px] text-app-muted">
              {isAdmin ? 'Compare what each plan allows. Payment is by card through Paystack.' : 'Compare what each plan allows. Ask a workspace admin to upgrade.'}
            </p>
          </div>
        </div>
        {pricing === false ? (
          <Alert tone="err">The plans could not be loaded just now.</Alert>
        ) : (
          <PlanComparison pricing={pricing} current={current} isAdmin={isAdmin} billing={data} busy={busy} onUpgrade={subscribe} />
        )}
      </section>

      {isAdmin && (
        <Panel title="Payments" flush>
          {payments.length === 0 ? (
            <EmptyState icon={Receipt} title="No payments yet">
              Card payments for this workspace show here with their Paystack reference.
            </EmptyState>
          ) : (
            <div className={table.wrap}>
              <table className={table.table}>
                <thead className={table.thead}>
                  <tr>
                    <th className={table.th}>Date</th>
                    <th className={table.th}>Amount</th>
                    <th className={table.th}>Status</th>
                    <th className={table.th}>Method</th>
                    <th className={table.th}>Reference</th>
                  </tr>
                </thead>
                <tbody className={table.tbody}>
                  {payments.map((p) => (
                    <tr key={p.id} className={table.tr}>
                      <td className={cx(table.td, 'whitespace-nowrap')}>{fmtDay(p.paidAt ?? p.createdAt)}</td>
                      <td className={cx(table.td, 'tabular-nums')}>{formatMoney(p.amount, p.currency)}</td>
                      <td className={table.td}>
                        <Badge tone={p.status === 'SUCCESS' ? 'ok' : 'err'}>{p.status === 'SUCCESS' ? 'Paid' : 'Failed'}</Badge>
                      </td>
                      <td className={cx(table.td, 'capitalize text-app-muted')}>{p.channel ?? '—'}</td>
                      <td className={cx(table.td, 'font-mono text-[12.5px] text-app-subtle')}>{p.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}
