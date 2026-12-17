// Platform settings, feature flags, payments and plans. Everyone with a platform role can read; OWNER changes,
// each change with a reason. Other API processes pick a change up within 30 seconds.
import { useCallback, useEffect, useState } from 'react'
import { Flag, Plus, Save, SlidersHorizontal, X } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { PaymentsSettings } from './PaymentsSettings'
import { ErrorBox, Loading, Modal, Pill, ReasonDialog, Section, btnCls, fmtDate, hasPlatformRole, inputCls, primaryBtnCls } from './shared'

const fieldLabel = 'block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 mb-1'

const MODES = [
  { value: 'open', label: 'Open', desc: 'Anyone can sign up and create a workspace.' },
  { value: 'invite_only', label: 'Invite only', desc: 'Only people invited to a workspace can join. Google and GitHub sign-up are off too.' },
  { value: 'closed', label: 'Closed', desc: 'No new accounts at all. Invitations still work.' },
]

const LIMITS = [
  { key: 'login', label: 'Sign-in attempts', unit: 'per 15 min, per IP and email' },
  { key: 'forgotPassword', label: 'Password reset requests', unit: 'per 15 min, per IP and email' },
  { key: 'register', label: 'Sign-ups', unit: 'per 15 min, per IP' },
  { key: 'mfa', label: '2FA code attempts', unit: 'per 15 min, per IP' },
  { key: 'api', label: 'API requests', unit: 'per minute, per person or token' },
]

function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${checked ? 'bg-[#005459]' : 'bg-zinc-300 dark:bg-zinc-700'} ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </button>
  )
}

function RegistrationCard({ setting, canEdit, ask }) {
  return (
    <Section title="Who can sign up">
      <div className="p-4 space-y-2" role="radiogroup" aria-label="Who can sign up">
        {MODES.map((m) => (
          <label key={m.value} className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs ${setting.value === m.value ? 'border-[#005459] bg-[#E2F0FD]/40 dark:bg-teal-950/20' : 'border-zinc-200 dark:border-zinc-800'} ${canEdit ? 'cursor-pointer' : ''}`}>
            <input
              type="radio"
              name="registrationMode"
              className="mt-0.5"
              checked={setting.value === m.value}
              disabled={!canEdit}
              onChange={() =>
                ask({
                  title: `Sign-up: ${m.label}`,
                  description: m.desc,
                  confirmLabel: 'Change',
                  danger: m.value !== 'open',
                  run: (reason) => platformApi.setSetting('registrationMode', m.value, reason),
                })
              }
            />
            <span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">{m.label}</span>
              <span className="block text-zinc-500 mt-0.5">{m.desc}</span>
            </span>
          </label>
        ))}
      </div>
    </Section>
  )
}

function DomainsCard({ setting, canEdit, ask }) {
  const [text, setText] = useState(setting.value.join('\n'))
  useEffect(() => setText(setting.value.join('\n')), [setting.value])
  const list = text.split(/[\s,]+/).map((d) => d.trim().toLowerCase()).filter(Boolean)
  const changed = list.join('\n') !== setting.value.join('\n')

  return (
    <Section
      title="Blocked email domains"
      action={
        canEdit && (
          <button
            type="button"
            className={primaryBtnCls}
            disabled={!changed}
            onClick={() =>
              ask({
                title: 'Save blocked domains',
                description: `${list.length} domain${list.length === 1 ? '' : 's'}. Sign-ups from them and their subdomains will be refused.`,
                confirmLabel: 'Save',
                run: (reason) => platformApi.setSetting('blockedEmailDomains', list, reason),
              })
            }
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        )
      }
    >
      <div className="p-4 space-y-2">
        <p className="text-xs text-zinc-500">{setting.description}</p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          readOnly={!canEdit}
          rows={5}
          placeholder={'example.com\nmailinator.net'}
          aria-label="Blocked domains, one per line"
          className="w-full px-3 py-2 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0F131A] text-xs font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#005459]"
        />
      </div>
    </Section>
  )
}

function LimitsCard({ setting, canEdit, ask }) {
  const [values, setValues] = useState(setting.value)
  useEffect(() => setValues(setting.value), [setting.value])
  const changed = LIMITS.some(({ key }) => Number(values[key]) !== setting.value[key])
  const valid = LIMITS.every(({ key }) => Number.isInteger(Number(values[key])) && Number(values[key]) >= 1)

  return (
    <Section
      title="Rate limits"
      action={
        canEdit && (
          <div className="flex gap-2">
            {!setting.isDefault && (
              <button type="button" className={btnCls} onClick={() => setValues(setting.default)}>
                Defaults
              </button>
            )}
            <button
              type="button"
              className={primaryBtnCls}
              disabled={!changed || !valid}
              onClick={() =>
                ask({
                  title: 'Save rate limits',
                  description: 'New limits apply to the next request in this API process and within 30 seconds in the others.',
                  confirmLabel: 'Save',
                  run: (reason) =>
                    platformApi.setSetting('rateLimits', Object.fromEntries(LIMITS.map(({ key }) => [key, Number(values[key])])), reason),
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
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {LIMITS.map(({ key, label, unit }) => (
          <label key={key} className="block">
            <span className={fieldLabel}>{label}</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={values[key]}
                readOnly={!canEdit}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                className={`${inputCls} w-28 font-mono`}
              />
              <span className="text-[11px] text-zinc-500">
                {unit}
                {setting.default[key] !== Number(values[key]) && ` · default ${setting.default[key]}`}
              </span>
            </div>
          </label>
        ))}
      </div>
    </Section>
  )
}

function OverrideDialog({ flag, onClose, ask }) {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [org, setOrg] = useState(null)
  const [enabled, setEnabled] = useState(!flag.enabled)

  useEffect(() => {
    if (!search.trim()) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      platformApi
        .getOrganizations({ search: search.trim(), pageSize: 8 })
        .then((res) => setResults(res.organizations ?? []))
        .catch(() => setResults([]))
    }, 250)
    return () => clearTimeout(t)
  }, [search])

  return (
    <Modal title={`${flag.label}: workspace override`} onClose={onClose}>
      <div className="space-y-3.5">
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          The platform value is <strong>{flag.enabled ? 'on' : 'off'}</strong>. An override sets it for one workspace.
        </p>
        {org ? (
          <div className="flex items-center justify-between text-xs p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{org.name}</span>
            <button type="button" className={btnCls} onClick={() => setOrg(null)}>
              Change
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search workspaces by name" className={`${inputCls} w-full`} aria-label="Search workspaces" />
            {results.map((o) => (
              <button key={o.id} type="button" onClick={() => setOrg(o)} className="block w-full text-left px-2.5 py-1.5 text-xs rounded hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer text-zinc-700 dark:text-zinc-300">
                {o.name}
              </button>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
          <Switch checked={enabled} onChange={setEnabled} label={`${flag.label} for this workspace`} />
          {enabled ? 'On' : 'Off'} for this workspace
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={primaryBtnCls}
            disabled={!org}
            onClick={() => {
              onClose()
              ask({
                title: `${flag.label} ${enabled ? 'on' : 'off'} for ${org.name}`,
                confirmLabel: 'Set override',
                run: (reason) => platformApi.setFeatureFlagOverride(flag.key, org.id, enabled, reason),
              })
            }}
          >
            Continue
          </button>
        </div>
      </div>
    </Modal>
  )
}

function FlagsCard({ flags, canEdit, ask }) {
  const [overrideFor, setOverrideFor] = useState(null)
  return (
    <Section title="Feature flags">
      <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {flags.map((f) => (
          <div key={f.key} className="p-4 space-y-2.5">
            <div className="flex items-start gap-3">
              <Switch
                checked={f.enabled}
                disabled={!canEdit}
                label={f.label}
                onChange={(next) =>
                  ask({
                    title: `${f.label}: ${next ? 'on' : 'off'} for every workspace`,
                    description: `Workspaces with an override keep their own value.${next ? '' : ` ${f.description}`}`,
                    confirmLabel: next ? 'Turn on' : 'Turn off',
                    danger: !next,
                    run: (reason) => platformApi.setFeatureFlag(f.key, next, reason),
                  })
                }
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{f.label}</span>
                  <code className="text-[10px] text-zinc-500">{f.key}</code>
                  {!f.isDefault && f.enabled !== f.default && <Pill tone="amber">changed</Pill>}
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">{f.description}</p>
              </div>
              {canEdit && (
                <button type="button" className={btnCls} onClick={() => setOverrideFor(f)}>
                  <Plus className="w-3.5 h-3.5" />
                  Override
                </button>
              )}
            </div>
            {f.overrides.length > 0 && (
              <div className="ml-12 flex flex-wrap gap-1.5">
                {f.overrides.map((o) => (
                  <span key={o.organizationId} className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-700 dark:text-zinc-300">
                    {o.organization?.name ?? o.organizationId}
                    <Pill tone={o.enabled ? 'green' : 'red'}>{o.enabled ? 'on' : 'off'}</Pill>
                    {canEdit && (
                      <button
                        type="button"
                        className="p-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        aria-label={`Remove override for ${o.organization?.name}`}
                        onClick={() =>
                          ask({
                            title: `Remove override for ${o.organization?.name}`,
                            description: `The workspace goes back to the platform value (${f.enabled ? 'on' : 'off'}).`,
                            confirmLabel: 'Remove',
                            run: (reason) => platformApi.setFeatureFlagOverride(f.key, o.organizationId, null, reason),
                          })
                        }
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {overrideFor && <OverrideDialog flag={overrideFor} onClose={() => setOverrideFor(null)} ask={ask} />}
    </Section>
  )
}

export function SettingsTab({ platformRole }) {
  const { addToast } = useToast()
  const canEdit = hasPlatformRole(platformRole, 'OWNER')
  const [settings, setSettings] = useState(null)
  const [flags, setFlags] = useState(null)
  const [error, setError] = useState(null)
  const [action, setAction] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(async () => {
    try {
      const [s, f] = await Promise.all([platformApi.getSettings(), platformApi.getFeatureFlags()])
      setSettings(Object.fromEntries(s.settings.map((x) => [x.key, x])))
      setFlags(f.flags)
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Every change goes through the reason dialog, then reloads.
  const ask = (a) =>
    setAction({
      ...a,
      run: async (reason) => {
        await a.run(reason)
        addToast({ title: 'Saved', desc: a.title, type: 'success' })
        await load()
        setReloadKey((k) => k + 1)
      },
    })

  if (error) return <ErrorBox error={error} />
  if (!settings || !flags) return <Loading label="Loading settings…" />

  return (
    <div className="space-y-5">
      {!canEdit && (
        <p className="text-xs text-zinc-500 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          Only platform owners can change these.
        </p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <RegistrationCard setting={settings.registrationMode} canEdit={canEdit} ask={ask} />
        <DomainsCard setting={settings.blockedEmailDomains} canEdit={canEdit} ask={ask} />
      </div>
      <LimitsCard setting={settings.rateLimits} canEdit={canEdit} ask={ask} />
      <FlagsCard flags={flags} canEdit={canEdit} ask={ask} />
      <PaymentsSettings canEdit={canEdit} ask={ask} reloadKey={reloadKey} />
      {settings.registrationMode.updatedAt && (
        <p className="text-[11px] text-zinc-500 font-mono flex items-center gap-1.5">
          <Flag className="w-3 h-3" aria-hidden="true" />
          Sign-up mode last changed {fmtDate(settings.registrationMode.updatedAt)}. Every change is in the audit log.
        </p>
      )}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  )
}
