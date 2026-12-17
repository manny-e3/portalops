// Platform settings: the Paystack connection, the Pro plan's price, and what each plan allows.
// Everyone with a platform role can see them; owners change them, each change with a reason.
// The secret key is write-only: the API only ever answers with "sk_live_…abcd".
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Copy, CreditCard, KeyRound, Layers, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { ErrorBox, Loading, Modal, Pill, Section, btnCls, dangerBtnCls, fmtDate, inputCls, primaryBtnCls } from './shared'

const fieldLabel = 'block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 mb-1'
const hintCls = 'text-[11px] text-zinc-500 leading-relaxed'

const INTERVAL_LABELS = { monthly: 'month', quarterly: 'quarter', biannually: 'six months', annually: 'year' }

/** 2500000 NGN (kobo) → "₦25,000.00" */
export const money = (amount, currency) => {
  if (amount === null || amount === undefined) return '—'
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'NGN' }).format(amount / 100)
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency ?? ''}`
  }
}

/** "25,000" or "25000.50" → 2500050 minor units; null when it isn't a price. */
const toMinor = (text) => {
  const n = Number(String(text).replace(/,/g, '').trim())
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <span className={fieldLabel}>{label}</span>
      <div className="flex gap-2">
        <input readOnly value={value} className={`${inputCls} flex-1 font-mono`} aria-label={label} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className={btnCls}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {
              /* the field can still be selected and copied by hand */
            }
          }}
          aria-label={`Copy ${label}`}
        >
          {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

const sourceLabel = (s) => (s === 'console' ? 'Saved here' : s === 'env' ? 'From the server .env' : 'Not set')

// ---- Paystack connection

function ConnectionCard({ status, canEdit, ask }) {
  const [key, setKey] = useState('')
  const validKey = /^sk_(test|live)_[A-Za-z0-9]{16,}$/.test(key.trim())

  return (
    <Section
      title="Payments · Paystack"
      action={
        status.configured ? (
          <Pill tone="green">Checkout on{status.mode === 'test' ? ' · test mode' : ''}</Pill>
        ) : (
          <Pill tone="amber">Checkout off</Pill>
        )
      }
    >
      <div className="p-4 space-y-4">
        <dl className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <dt className="text-zinc-500">Secret key</dt>
            <dd className="mt-1 font-mono text-zinc-900 dark:text-zinc-100">{status.keyHint ?? 'None'}</dd>
            <dd className="mt-1 text-[11px] text-zinc-500">
              {sourceLabel(status.keySource)}
              {status.mode && <> · {status.mode === 'live' ? 'live' : 'test'} key</>}
            </dd>
          </div>
          <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <dt className="text-zinc-500">Pro plan on Paystack</dt>
            <dd className="mt-1 font-mono text-zinc-900 dark:text-zinc-100">{status.proPlanCode ?? 'None'}</dd>
            <dd className="mt-1 text-[11px] text-zinc-500">{sourceLabel(status.planSource)}</dd>
          </div>
        </dl>

        {!status.configured && (
          <p className={hintCls}>
            Workspaces can only pay online once a secret key and a Pro plan are both set. Until then the Billing page tells them to contact you.
          </p>
        )}

        {canEdit && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!validKey) return
              const secretKey = key.trim()
              ask({
                title: status.keySource === 'console' ? 'Replace the Paystack key' : 'Save the Paystack key',
                description:
                  'The key is checked with Paystack, then stored encrypted. Nobody can read it back, here or in the API. ' +
                  (secretKey.startsWith('sk_live_') ? 'This is a live key: workspaces will be charged real money.' : 'This is a test key: no real money moves.'),
                confirmLabel: 'Save key',
                run: async (reason) => {
                  await platformApi.savePaymentKey(secretKey, reason)
                  setKey('')
                },
              })
            }}
          >
            <label className="block">
              <span className={fieldLabel}>{status.keySource === 'console' ? 'Replace the secret key' : 'Secret key'}</span>
              <div className="flex gap-2">
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="sk_live_…"
                  className={`${inputCls} flex-1 font-mono`}
                />
                <button type="submit" className={primaryBtnCls} disabled={!validKey}>
                  <KeyRound className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </label>
            <p className={hintCls}>
              Paystack dashboard → Settings → API Keys &amp; Webhooks. Use the <strong>secret</strong> key, not the public one.
            </p>
            {status.keySource === 'console' && (
              <button
                type="button"
                className={dangerBtnCls}
                onClick={() =>
                  ask({
                    title: 'Remove the saved key',
                    description: status.envKeySet
                      ? 'The key from the server .env file will be used again.'
                      : 'There is no key in the server .env file, so online payment stops until a key is saved again.',
                    confirmLabel: 'Remove',
                    danger: true,
                    run: (reason) => platformApi.removePaymentKey(reason),
                  })
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove saved key
              </button>
            )}
          </form>
        )}

        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
          <p className={hintCls}>
            In Paystack, set the <strong>webhook URL</strong> below so renewals, failed payments and cancellations reach PortalOps. The callback URL
            is sent with each checkout; nothing to set for it.
          </p>
          <CopyField label="Webhook URL" value={status.webhookUrl} />
          <CopyField label="Callback URL" value={status.callbackUrl} />
        </div>
        {status.updatedAt && <p className="text-[11px] text-zinc-500 font-mono">Last changed here {fmtDate(status.updatedAt)}. Every change is in the audit log.</p>}
      </div>
    </Section>
  )
}

// ---- The Pro plan and its price

function NewPlanDialog({ status, onClose, ask }) {
  const [name, setName] = useState('PortalOps Pro')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState(status.currencies[0])
  const [interval, setInterval] = useState('monthly')
  const amount = toMinor(price)

  return (
    <Modal title="Create the Pro plan on Paystack" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!amount || name.trim().length < 2) return
          onClose()
          ask({
            title: 'Create the Pro plan',
            description: `${name.trim()}: ${money(amount, currency)} a ${INTERVAL_LABELS[interval]}. It becomes the plan workspaces subscribe to.`,
            confirmLabel: 'Create',
            run: (reason) => platformApi.createProPlan({ name: name.trim(), amount, currency, interval, reason }),
          })
        }}
      >
        <label className="block">
          <span className={fieldLabel}>Name (shown on Paystack receipts)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputCls} w-full`} />
        </label>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <label className="block">
            <span className={fieldLabel}>Price</span>
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="25000" className={`${inputCls} w-full`} />
          </label>
          <label className="block">
            <span className={fieldLabel}>Currency</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls}>
              {status.currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={fieldLabel}>Renews every</span>
          <select value={interval} onChange={(e) => setInterval(e.target.value)} className={`${inputCls} w-full`}>
            {status.intervals.map((i) => (
              <option key={i} value={i}>
                {INTERVAL_LABELS[i]}
              </option>
            ))}
          </select>
        </label>
        <p className={hintCls}>Your Paystack account must accept the currency you pick.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btnCls} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={primaryBtnCls} disabled={!amount || name.trim().length < 2}>
            Continue
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ProPriceCard({ status, canEdit, ask, reloadKey }) {
  const [pricing, setPricing] = useState(null)
  const [error, setError] = useState(null)
  const [price, setPrice] = useState('')
  const [updateExisting, setUpdateExisting] = useState(false)
  const [picked, setPicked] = useState('')
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    if (!status.keyHint) {
      setPricing({ current: null, plans: [], error: null })
      return
    }
    try {
      const p = await platformApi.getPaymentPricing()
      setPricing(p)
      setPrice(p.current ? String(p.current.amount / 100) : '')
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [status.keyHint])

  useEffect(() => {
    load()
  }, [load, reloadKey])

  if (error) return <ErrorBox error={error} />
  if (!pricing) return <Loading label="Reading plans from Paystack…" />

  const current = pricing.current
  const amount = toMinor(price)
  const priceChanged = current && amount && amount !== current.amount
  const others = pricing.plans.filter((p) => p.planCode !== current?.planCode && status.intervals.includes(p.interval))

  return (
    <Section
      title="Pro price"
      action={
        canEdit &&
        status.keyHint && (
          <button type="button" className={btnCls} onClick={() => setCreating(true)}>
            <Plus className="w-3.5 h-3.5" />
            New Pro plan
          </button>
        )
      }
    >
      <div className="p-4 space-y-4">
        {!status.keyHint ? (
          <p className={hintCls}>Save a Paystack secret key first. The price lives on a Paystack plan, so it is read from and changed on Paystack.</p>
        ) : (
          <>
            <ErrorBox error={pricing.error} />
            {current ? (
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] text-zinc-500">{current.name}</div>
                  <div className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {money(current.amount, current.currency)}
                    <span className="text-xs font-normal text-zinc-500"> / {INTERVAL_LABELS[current.interval] ?? current.interval}</span>
                  </div>
                  {current.activeSubscriptions !== null && (
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {current.activeSubscriptions} active subscription{current.activeSubscriptions === 1 ? '' : 's'} on Paystack
                    </div>
                  )}
                </div>
                <Pill tone="teal">{current.planCode}</Pill>
              </div>
            ) : (
              <p className={hintCls}>No Pro plan is chosen. Create one, or pick one you already made on Paystack.</p>
            )}

            {canEdit && current && (
              <form
                className="space-y-2 pt-3 border-t border-zinc-200 dark:border-zinc-800"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!priceChanged) return
                  ask({
                    title: 'Change the Pro price',
                    description: `${money(current.amount, current.currency)} → ${money(amount, current.currency)} a ${INTERVAL_LABELS[current.interval] ?? current.interval}. ${
                      updateExisting
                        ? 'Existing subscribers pay the new price from their next renewal.'
                        : 'Existing subscribers keep their current price; new subscribers pay the new one.'
                    }`,
                    confirmLabel: 'Change price',
                    danger: updateExisting,
                    run: (reason) => platformApi.updateProPrice({ amount, updateExisting, reason }),
                  })
                }}
              >
                <label className="block">
                  <span className={fieldLabel}>New price ({current.currency})</span>
                  <div className="flex gap-2">
                    <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputCls} flex-1 tabular-nums`} />
                    <button type="submit" className={primaryBtnCls} disabled={!priceChanged}>
                      <Save className="w-3.5 h-3.5" />
                      Save price
                    </button>
                  </div>
                </label>
                <label className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                  <input type="checkbox" className="mt-0.5" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
                  <span>
                    Also change existing subscribers' price
                    <span className="block text-[11px] text-zinc-500">Off: only new subscribers pay the new price.</span>
                  </span>
                </label>
                <p className={hintCls}>To change the currency or how often it renews, create a new Pro plan. Existing subscribers stay on their old plan.</p>
              </form>
            )}

            {canEdit && others.length > 0 && (
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <span className={fieldLabel}>Use another plan from your Paystack account</span>
                <div className="flex gap-2">
                  <select value={picked} onChange={(e) => setPicked(e.target.value)} className={`${inputCls} flex-1`} aria-label="Paystack plan">
                    <option value="">Choose a plan…</option>
                    {others.map((p) => (
                      <option key={p.planCode} value={p.planCode}>
                        {p.name} · {money(p.amount, p.currency)} / {INTERVAL_LABELS[p.interval] ?? p.interval} · {p.planCode}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={btnCls}
                    disabled={!picked}
                    onClick={() => {
                      const plan = others.find((p) => p.planCode === picked)
                      ask({
                        title: 'Switch the Pro plan',
                        description: `New subscribers will pay ${money(plan.amount, plan.currency)} a ${INTERVAL_LABELS[plan.interval]} (${plan.name}). Existing subscribers stay on the plan they have.`,
                        confirmLabel: 'Switch',
                        run: async (reason) => {
                          await platformApi.chooseProPlan(picked, reason)
                          setPicked('')
                        },
                      })
                    }}
                  >
                    Use this plan
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {creating && <NewPlanDialog status={status} onClose={() => setCreating(false)} ask={ask} />}
    </Section>
  )
}

// ---- What each plan allows

const PLAN_ORDER = ['FREE', 'TRIAL', 'PRO', 'ENTERPRISE']
const PLAN_LABELS = { FREE: 'Free', TRIAL: 'Trial', PRO: 'Pro', ENTERPRISE: 'Enterprise' }
const COUNTS = [
  { key: 'projects', label: 'Projects', min: 0 },
  { key: 'servers', label: 'Servers', min: 0 },
  { key: 'members', label: 'Members', min: 1 },
  { key: 'concurrentDeploys', label: 'Deploys at once', min: 1 },
]

// In the form a count is text: '' means no limit.
const toForm = (plans) =>
  Object.fromEntries(
    PLAN_ORDER.map((p) => [p, { ...Object.fromEntries(COUNTS.map(({ key }) => [key, plans[p][key] === null ? '' : String(plans[p][key])])), aiFeatures: plans[p].aiFeatures }]),
  )
const fromForm = (form) =>
  Object.fromEntries(
    PLAN_ORDER.map((p) => [p, { ...Object.fromEntries(COUNTS.map(({ key }) => [key, form[p][key].trim() === '' ? null : Number(form[p][key])])), aiFeatures: form[p].aiFeatures }]),
  )

function PlanCatalogCard({ catalog, canEdit, ask }) {
  const [form, setForm] = useState(() => toForm(catalog.plans))
  const [trialDays, setTrialDays] = useState(String(catalog.trialDays))
  useEffect(() => {
    setForm(toForm(catalog.plans))
    setTrialDays(String(catalog.trialDays))
  }, [catalog])

  const value = { trialDays: Number(trialDays), plans: fromForm(form) }
  const valid =
    Number.isInteger(value.trialDays) &&
    value.trialDays >= 1 &&
    value.trialDays <= 90 &&
    PLAN_ORDER.every((p) => COUNTS.every(({ key, min }) => value.plans[p][key] === null || (Number.isInteger(value.plans[p][key]) && value.plans[p][key] >= min)))
  const changed = JSON.stringify(value) !== JSON.stringify({ trialDays: catalog.trialDays, plans: catalog.plans })

  const setCell = (plan, key, v) => setForm((f) => ({ ...f, [plan]: { ...f[plan], [key]: v } }))

  return (
    <Section
      title="Plans · what each allows"
      action={
        canEdit && (
          <div className="flex gap-2">
            {!catalog.isDefault && (
              <button
                type="button"
                className={btnCls}
                onClick={() =>
                  ask({
                    title: 'Go back to the default plans',
                    description: 'Every plan gets its original limits, and the trial goes back to 14 days.',
                    confirmLabel: 'Reset',
                    run: (reason) => platformApi.resetPlanCatalog(reason),
                  })
                }
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Defaults
              </button>
            )}
            <button
              type="button"
              className={primaryBtnCls}
              disabled={!changed || !valid}
              onClick={() =>
                ask({
                  title: 'Save plan limits',
                  description:
                    'Applies to every workspace on these plans within 30 seconds. Nothing is deleted if a workspace is now over a limit; it just cannot add more.',
                  confirmLabel: 'Save',
                  run: (reason) => platformApi.setPlanCatalog(value, reason),
                })
              }
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        )
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-50 dark:bg-[#0F131A] border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 text-[11px]">
            <tr>
              <th className="px-4 py-2 font-medium">Limit</th>
              {PLAN_ORDER.map((p) => (
                <th key={p} className="px-3 py-2 font-medium">
                  {PLAN_LABELS[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-zinc-700 dark:text-zinc-300">
            {COUNTS.map(({ key, label, min }) => (
              <tr key={key}>
                <th scope="row" className="px-4 py-2 font-medium whitespace-nowrap">
                  {label}
                </th>
                {PLAN_ORDER.map((p) => {
                  const v = form[p][key]
                  const bad = v.trim() !== '' && !(Number.isInteger(Number(v)) && Number(v) >= min)
                  return (
                    <td key={p} className="px-3 py-1.5">
                      <input
                        inputMode="numeric"
                        value={v}
                        readOnly={!canEdit}
                        onChange={(e) => setCell(p, key, e.target.value)}
                        placeholder="No limit"
                        aria-label={`${label} on ${PLAN_LABELS[p]}`}
                        aria-invalid={bad || undefined}
                        className={`${inputCls} w-24 tabular-nums ${bad ? 'border-rose-400 dark:border-rose-700' : ''}`}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr>
              <th scope="row" className="px-4 py-2 font-medium whitespace-nowrap">
                AI features
              </th>
              {PLAN_ORDER.map((p) => (
                <td key={p} className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={form[p].aiFeatures}
                    disabled={!canEdit}
                    onChange={(e) => setCell(p, 'aiFeatures', e.target.checked)}
                    aria-label={`AI features on ${PLAN_LABELS[p]}`}
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-end gap-4">
        <label className="block">
          <span className={fieldLabel}>Trial length (days)</span>
          <input
            inputMode="numeric"
            value={trialDays}
            readOnly={!canEdit}
            onChange={(e) => setTrialDays(e.target.value)}
            className={`${inputCls} w-24 tabular-nums`}
          />
        </label>
        <p className={`${hintCls} flex-1 min-w-[220px]`}>
          Empty means no limit. New trials get the new length; running trials keep their end date. A workspace's own overrides (set on the
          workspace) still win. The public pricing page and each workspace's Billing page show these numbers.
        </p>
      </div>
    </Section>
  )
}

/** The Payments and Plans block of the platform Settings tab. */
export function PaymentsSettings({ canEdit, ask, reloadKey }) {
  const [status, setStatus] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    Promise.all([platformApi.getPaymentStatus(), platformApi.getPlanCatalog()])
      .then(([s, c]) => {
        if (!live) return
        setStatus(s)
        setCatalog(c)
        setError(null)
      })
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [reloadKey])

  if (error) return <ErrorBox error={error} />
  if (!status || !catalog) return <Loading label="Loading payment settings…" />

  return (
    <div className="space-y-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        <CreditCard className="w-4 h-4" aria-hidden="true" />
        Payments and plans
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <ConnectionCard status={status} canEdit={canEdit} ask={ask} />
        <ProPriceCard status={status} canEdit={canEdit} ask={ask} reloadKey={reloadKey} />
      </div>
      <PlanCatalogCard catalog={catalog} canEdit={canEdit} ask={ask} />
      <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
        <Layers className="w-3 h-3" aria-hidden="true" />
        Enterprise is arranged by hand: set it on the workspace, with any limits you agree.
      </p>
    </div>
  )
}
