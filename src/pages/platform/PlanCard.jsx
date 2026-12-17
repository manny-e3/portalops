import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { ErrorBox, Modal, Pill, Section, btnCls, fmtDay, inputCls, primaryBtnCls } from './shared'

export const PLANS = ['FREE', 'TRIAL', 'PRO', 'ENTERPRISE']
const LIMIT_ROWS = [
  ['projects', 'Projects'],
  ['servers', 'Servers'],
  ['members', 'Members'],
  ['concurrentDeploys', 'Deploys at once'],
]
const PLAN_TONES = { FREE: 'zinc', TRIAL: 'amber', PRO: 'teal', ENTERPRISE: 'green' }
export const PlanPill = ({ plan }) => <Pill tone={PLAN_TONES[plan] ?? 'zinc'}>{plan}</Pill>

function UsageRow({ label, used, max }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0
  const full = max !== null && used >= max
  return (
    <div className="grid grid-cols-[120px_1fr_90px] items-center gap-3 text-xs">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <span className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        {max !== null && <span className={`block h-full rounded-full ${full ? 'bg-rose-500' : 'bg-[#257de0] dark:bg-[#338ced]'}`} style={{ width: `${pct}%` }} />}
      </span>
      <span className="font-mono text-right text-zinc-700 dark:text-zinc-300">
        {used} / {max ?? '∞'}
        {full && <span className="sr-only"> (at the limit)</span>}
      </span>
    </div>
  )
}

function ChangePlan({ org, plan, onClose, onSaved }) {
  const { addToast } = useToast()
  const [form, setForm] = useState({
    plan: plan.plan,
    trialEndsAt: plan.trialEndsAt ? plan.trialEndsAt.slice(0, 10) : '',
    overrides: Object.fromEntries(LIMIT_ROWS.map(([k]) => [k, plan.overrides?.[k] ?? ''])),
    ai: plan.overrides?.aiFeatures === undefined ? 'plan' : String(plan.overrides.aiFeatures),
    reason: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const limits = {}
    for (const [k] of LIMIT_ROWS) {
      const v = String(form.overrides[k]).trim()
      if (v === 'none') limits[k] = null
      else if (v !== '') limits[k] = Number(v)
    }
    if (form.ai !== 'plan') limits.aiFeatures = form.ai === 'true'
    try {
      await platformApi.setOrganizationPlan(org.id, {
        plan: form.plan,
        ...(form.plan === 'TRIAL' && form.trialEndsAt && { trialEndsAt: new Date(`${form.trialEndsAt}T23:59:59Z`).toISOString() }),
        limits: Object.keys(limits).length ? limits : null,
        reason: form.reason.trim(),
      })
      addToast({ title: 'Plan changed', desc: `${org.name}: ${form.plan}`, type: 'success' })
      onSaved()
      onClose()
    } catch (err) {
      setError(err.details?.fields?.map((f) => `${f.field.replace('body.', '')}: ${f.message}`).join('; ') || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Plan for ${org.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-xs">
        <ErrorBox error={error} />
        <label className="block space-y-1">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">Plan</span>
          <select className={`${inputCls} w-full`} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
            {PLANS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        {form.plan === 'TRIAL' && (
          <label className="block space-y-1">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Trial ends</span>
            <input type="date" className={`${inputCls} w-full`} value={form.trialEndsAt} onChange={(e) => setForm({ ...form, trialEndsAt: e.target.value })} />
            <span className="text-[11px] text-zinc-500">Empty: keeps a running trial, or starts a new 14-day one.</span>
          </label>
        )}
        <fieldset className="space-y-1.5">
          <legend className="font-semibold text-zinc-700 dark:text-zinc-300">Overrides <span className="font-normal text-zinc-500">(empty = the plan's value, "none" = no limit)</span></legend>
          <div className="grid grid-cols-2 gap-2">
            {LIMIT_ROWS.map(([k, label]) => (
              <label key={k} className="space-y-0.5">
                <span className="text-zinc-500">{label}</span>
                <input
                  className={`${inputCls} w-full font-mono`}
                  value={form.overrides[k]}
                  placeholder={String(plan.limits[k] ?? 'none')}
                  onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, [k]: e.target.value } })}
                />
              </label>
            ))}
            <label className="space-y-0.5">
              <span className="text-zinc-500">AI features</span>
              <select className={`${inputCls} w-full`} value={form.ai} onChange={(e) => setForm({ ...form, ai: e.target.value })}>
                <option value="plan">As the plan</option>
                <option value="true">On</option>
                <option value="false">Off</option>
              </select>
            </label>
          </div>
        </fieldset>
        <textarea
          className={`${inputCls} w-full h-auto py-2`}
          rows={2}
          placeholder="Reason (kept in the audit log)"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
        />
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryBtnCls} disabled={busy || form.reason.trim().length < 5}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save plan
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Plan, trial and usage against limits, in the workspace detail. */
export function PlanCard({ org, plan, history, canEdit, onChanged }) {
  const [editing, setEditing] = useState(false)
  if (!plan) return null
  const last = history?.at(-1)

  return (
    <Section
      title="Plan and usage"
      action={canEdit && <button type="button" className={btnCls} onClick={() => setEditing(true)}>Change plan</button>}
    >
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <PlanPill plan={plan.plan} />
          {plan.trialExpired && <Pill tone="red">Trial ended · on Free limits</Pill>}
          {plan.trialDaysLeft !== null && <span className="text-zinc-500">{plan.trialDaysLeft} day{plan.trialDaysLeft === 1 ? '' : 's'} left (ends {fmtDay(plan.trialEndsAt)})</span>}
          {plan.overrides && <Pill>custom limits</Pill>}
          <span className="text-zinc-500">AI features {plan.limits.aiFeatures ? 'on' : 'off'}</span>
        </div>
        <div className="space-y-2">
          {LIMIT_ROWS.map(([k, label]) => (
            <UsageRow key={k} label={label} used={plan.usage[k]} max={plan.limits[k]} />
          ))}
        </div>
        {last && (
          <div className="text-[11px] font-mono text-zinc-500">
            Last daily snapshot {fmtDay(last.day)}: {last.deploys} deploys, {last.deploysFailed} failed · {history.length} days recorded
          </div>
        )}
      </div>
      {editing && <ChangePlan org={org} plan={plan} onClose={() => setEditing(false)} onSaved={onChanged} />}
    </Section>
  )
}
