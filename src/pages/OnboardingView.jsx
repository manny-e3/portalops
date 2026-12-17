import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react'
import { SlipwayLogo } from '../components/SlipwayLogo'
import { ROLES } from '../components/InviteUserModal'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { Alert, Button, Field, inputClass, selectClass, cx } from '../components/app/ui'

const emptyMember = () => ({ name: '', email: '', role: 'DEPLOYER' })

/**
 * First run after sign-up: name the workspace (PATCH /workspace/settings) and add the team
 * (POST /users/invite, which creates each account and emails a temporary password).
 */
export function OnboardingView() {
  const navigate = useNavigate()
  const { user, organizationName, refreshUser } = useAuth()

  const [step, setStep] = useState(1)
  const [orgName, setOrgName] = useState(organizationName || '')
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState(null)
  const [members, setMembers] = useState([emptyMember()])
  const [adding, setAdding] = useState(false)
  const [results, setResults] = useState([])

  const saveWorkspace = async (e) => {
    e.preventDefault()
    setNameError(null)
    const next = orgName.trim()
    if (next && next !== organizationName) {
      setSavingName(true)
      try {
        await api('/workspace/settings', { method: 'PATCH', body: { name: next } })
        await refreshUser?.().catch(() => {})
      } catch (err) {
        setNameError(err.message)
        setSavingName(false)
        return
      }
      setSavingName(false)
    }
    setStep(2)
  }

  const setMember = (idx, field, value) => setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)))

  const addTeam = async (e) => {
    e.preventDefault()
    const list = members.filter((m) => m.email.trim())
    if (!list.length) {
      setStep(3)
      return
    }
    setAdding(true)
    const out = []
    for (const m of list) {
      const email = m.email.trim().toLowerCase()
      try {
        const res = await api('/users/invite', { method: 'POST', body: { email, role: m.role, ...(m.name.trim() && { name: m.name.trim() }) } })
        out.push({ email, name: res?.user?.name || m.name || email, role: m.role, ok: true, emailSent: Boolean(res?.emailSent) })
      } catch (err) {
        out.push({ email, name: m.name || email, role: m.role, ok: false, error: err.message })
      }
    }
    setResults(out)
    setAdding(false)
    setStep(3)
  }

  const finish = () => {
    localStorage.setItem('deploy_portal_onboarding_completed', 'true')
    navigate('/dashboard', { replace: true })
  }

  const steps = ['Workspace', 'Team', 'Done']

  return (
    <div className="min-h-screen bg-app-bg flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[640px] rounded-2xl border border-app-line bg-app-surface shadow-xl">
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-app-line">
          <SlipwayLogo size="md" />
          <ol className="mt-5 flex items-center gap-2" aria-label="Steps">
            {steps.map((label, i) => {
              const n = i + 1
              const done = step > n
              const current = step === n
              return (
                <li key={label} className="flex items-center gap-2 flex-1 last:flex-none" aria-current={current ? 'step' : undefined}>
                  <span
                    className={cx(
                      'w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-semibold shrink-0',
                      done ? 'bg-app-accent text-app-accent-fg' : current ? 'bg-app-accent-soft text-app-accent-text ring-1 ring-app-accent' : 'bg-app-raised text-app-subtle border border-app-line',
                    )}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : n}
                  </span>
                  <span className={cx('text-[13px]', current ? 'font-medium text-app-fg' : 'text-app-muted')}>{label}</span>
                  {n < steps.length && <span className={cx('h-px flex-1', done ? 'bg-app-accent' : 'bg-app-line')} />}
                </li>
              )
            })}
          </ol>
        </div>

        {step === 1 && (
          <form onSubmit={saveWorkspace} className="p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-app-fg">Welcome{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
              <p className="mt-1 text-[14px] text-app-muted">Name your workspace. Your team sees it in the sidebar and in emails.</p>
            </div>
            <Field label="Workspace name" error={nameError}>
              {(id, describedBy, invalid) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="text"
                  required
                  minLength={2}
                  maxLength={191}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Acme Studio"
                  className={inputClass}
                />
              )}
            </Field>
            <div className="pt-5 border-t border-app-line flex justify-end">
              <Button type="submit" tone="primary" size="lg" loading={savingName}>
                Continue <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={addTeam} className="p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-app-fg">Add your team</h1>
              <p className="mt-1 text-[14px] text-app-muted">
                Each person gets an email with a temporary password and can sign in straight away. You can also do this later from Team.
              </p>
            </div>

            <div className="space-y-3">
              {members.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.3fr_130px_auto] gap-2 items-center">
                  <input type="text" placeholder="Name" aria-label={`Name ${idx + 1}`} value={m.name} onChange={(e) => setMember(idx, 'name', e.target.value)} className={inputClass} />
                  <input type="email" placeholder="Email" aria-label={`Email ${idx + 1}`} value={m.email} onChange={(e) => setMember(idx, 'email', e.target.value)} className={inputClass} />
                  <select value={m.role} aria-label={`Role ${idx + 1}`} onChange={(e) => setMember(idx, 'role', e.target.value)} className={selectClass}>
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="icon"
                    tone="ghost"
                    icon={Trash2}
                    onClick={() => setMembers((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyMember()]))}
                    aria-label={`Remove row ${idx + 1}`}
                  />
                </div>
              ))}
              <Button size="sm" tone="ghost" icon={Plus} onClick={() => setMembers((prev) => [...prev, emptyMember()])}>
                Add another
              </Button>
            </div>

            <ul className="rounded-lg border border-app-line bg-app-raised/50 p-3.5 space-y-1.5 text-[13px] text-app-muted">
              {ROLES.map((r) => (
                <li key={r.id}>
                  <strong className="font-medium text-app-fg">{r.label}:</strong> {r.summary}
                </li>
              ))}
            </ul>

            <div className="pt-5 border-t border-app-line flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
              <Button tone="ghost" icon={ArrowLeft} onClick={() => setStep(1)}>
                Back
              </Button>
              <div className="flex flex-col-reverse sm:flex-row gap-2">
                <Button tone="ghost" onClick={() => setStep(3)} disabled={adding}>
                  Skip for now
                </Button>
                <Button type="submit" tone="primary" size="lg" loading={adding}>
                  Add team
                </Button>
              </div>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-app-ok-soft text-app-ok flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-app-fg">You’re set up</h1>
              <p className="mt-1 text-[14px] text-app-muted">
                You’re the admin of {organizationName || orgName || 'your workspace'}. Next, add a server and a project from the dashboard.
              </p>
            </div>

            {results.length > 0 && (
              <ul className="rounded-lg border border-app-line divide-y divide-app-line">
                {results.map((r) => (
                  <li key={r.email} className="px-4 py-3 flex items-start gap-3 text-[13.5px]">
                    {r.ok ? (
                      <CheckCircle2 className={cx('w-4 h-4 mt-0.5 shrink-0', r.emailSent ? 'text-app-ok' : 'text-app-warn')} aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-app-err" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-app-fg truncate">
                        {r.name} <span className="font-normal text-app-muted">· {r.email}</span>
                      </div>
                      <div className={cx('text-[12.5px]', r.ok ? (r.emailSent ? 'text-app-muted' : 'text-app-warn') : 'text-app-err')}>
                        {r.ok ? (r.emailSent ? 'Added. Sign-in details emailed.' : 'Added, but the email could not be sent.') : `Not added: ${r.error}`}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {results.some((r) => !r.ok || !r.emailSent) && <Alert tone="warn">You can retry or manage these people from the Team page.</Alert>}

            <Button tone="primary" size="lg" className="w-full" onClick={finish}>
              Go to the dashboard
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
