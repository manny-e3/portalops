import { useCallback, useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Alert, Badge, Button, Field, Loading, Panel, Toggle, inputClass, selectClass } from '../../components/app/ui'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'

// The General and Security tabs of Settings: workspace settings saved through /workspace/settings.
// Every control here is enforced by the API (see README, "Workspace settings").

const IDLE_OPTIONS = [
  [null, 'Never (sessions last until they expire)'],
  [15, '15 minutes'],
  [30, '30 minutes'],
  [60, '1 hour'],
  [240, '4 hours'],
  [1440, '24 hours'],
]

function errorText(err) {
  const fields = err?.details?.fields
  if (Array.isArray(fields) && fields.length) return fields.map((f) => f.message).join('; ')
  return err?.message || 'Something went wrong'
}

/** Loads the workspace settings once; `save` sends a partial update and keeps the response. */
function useWorkspaceSettings() {
  const { addToast } = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    api('/workspace/settings')
      .then((d) => live && setData(d))
      .catch((err) => live && setError(errorText(err)))
    return () => {
      live = false
    }
  }, [])

  const save = useCallback(
    async (body, title) => {
      setSaving(true)
      try {
        const d = await api('/workspace/settings', { method: 'PATCH', body })
        setData(d)
        addToast({ title, desc: 'Saved. The change applies to everyone in the workspace.', type: 'success' })
        return true
      } catch (err) {
        addToast({ title: 'Not saved', desc: errorText(err), type: 'error' })
        return false
      } finally {
        setSaving(false)
      }
    },
    [addToast],
  )

  return { data, error, saving, save }
}

function Header({ title, desc, canEdit, saving, dirty }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div>
        <h2 className="text-[18px] font-semibold text-app-fg">{title}</h2>
        <p className="mt-0.5 text-[13.5px] text-app-muted">{desc}</p>
      </div>
      {canEdit ? (
        <Button type="submit" tone="primary" icon={Save} loading={saving} disabled={saving || !dirty} className="shrink-0">
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      ) : (
        <Badge className="self-start">Only admins can change these</Badge>
      )}
    </div>
  )
}

function LoadState({ error }) {
  return error ? (
    <Alert tone="err" title="Could not load workspace settings">
      {error}
    </Alert>
  ) : (
    <Panel>
      <Loading label="Loading workspace settings…" />
    </Panel>
  )
}

// Number input that means "no limit of our own" when left empty.
const toNumberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v))
const sameDraft = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// ---------------------------------------------------------------------------- General

export function GeneralSettingsSection() {
  const { user } = useAuth()
  const canEdit = user?.role === 'ADMIN'
  const { data, error, saving, save } = useWorkspaceSettings()
  const [draft, setDraft] = useState(null)

  const fromData = useCallback(
    (d) => ({
      name: d.workspace.name,
      maxConcurrentDeploys: d.settings.maxConcurrentDeploys ?? '',
      deployTimeoutMin: d.settings.deployTimeoutMin ?? '',
      logRetentionDays: d.settings.logRetentionDays ?? '',
    }),
    [],
  )
  useEffect(() => {
    if (data) setDraft(fromData(data))
  }, [data, fromData])

  if (!data || !draft) return <LoadState error={error} />
  const { ceilings } = data
  const dirty = !sameDraft(draft, fromData(data))
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }))

  const onSubmit = (e) => {
    e.preventDefault()
    const body = {
      settings: {
        maxConcurrentDeploys: toNumberOrNull(draft.maxConcurrentDeploys),
        deployTimeoutMin: toNumberOrNull(draft.deployTimeoutMin),
        logRetentionDays: toNumberOrNull(draft.logRetentionDays),
      },
    }
    if (draft.name.trim() !== data.workspace.name) body.name = draft.name.trim()
    save(body, 'General settings saved')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Header
        title="General"
        desc="Your workspace's name and the limits its deploys run under."
        canEdit={canEdit}
        saving={saving}
        dirty={dirty}
      />

      <Panel title="Workspace">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Workspace name" hint="Shown in the sidebar, in emails and to people you invite.">
            {(id, describedBy) => (
              <input
                id={id}
                aria-describedby={describedBy}
                type="text"
                value={draft.name}
                onChange={set('name')}
                disabled={!canEdit}
                minLength={2}
                maxLength={191}
                required
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Plan" hint="Change it on the Billing page.">
            {(id, describedBy) => <input id={id} aria-describedby={describedBy} type="text" value={data.workspace.plan} disabled className={inputClass} />}
          </Field>
        </div>
      </Panel>

      <Panel title="Deploy limits" description="Leave a field empty to use the most your plan and this server allow.">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            ['maxConcurrentDeploys', 'Deploys running at once', `Up to ${ceilings.maxConcurrentDeploys}. More are refused until one finishes.`],
            ['deployTimeoutMin', 'Deploy time limit (minutes)', `Up to ${ceilings.deployTimeoutMin}. A deploy that runs longer is stopped and marked failed.`],
            ['logRetentionDays', 'Keep deploy logs (days)', `Up to ${ceilings.logRetentionDays}. Older log lines are deleted overnight; deploy records stay.`],
          ].map(([key, label, hint]) => (
            <Field key={key} label={label} hint={hint}>
              {(id, describedBy) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  type="number"
                  min={1}
                  max={ceilings[key]}
                  placeholder={String(ceilings[key])}
                  value={draft[key]}
                  onChange={set(key)}
                  disabled={!canEdit}
                  className={inputClass}
                />
              )}
            </Field>
          ))}
        </div>
      </Panel>
    </form>
  )
}

// ---------------------------------------------------------------------------- Security

export function SecuritySettingsSection() {
  const { user } = useAuth()
  const canEdit = user?.role === 'ADMIN'
  const { data, error, saving, save } = useWorkspaceSettings()
  const [draft, setDraft] = useState(null)

  const fromData = useCallback(
    (d) => ({
      protectedBranches: d.settings.protectedBranches,
      autoRollback: d.settings.autoRollback,
      requireMfa: d.settings.requireMfa,
      sessionIdleMinutes: d.settings.sessionIdleMinutes,
    }),
    [],
  )
  useEffect(() => {
    if (data) setDraft(fromData(data))
  }, [data, fromData])

  if (!data || !draft) return <LoadState error={error} />
  const dirty = !sameDraft(draft, fromData(data))
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }))
  const idleOptions = IDLE_OPTIONS.some(([v]) => v === draft.sessionIdleMinutes)
    ? IDLE_OPTIONS
    : [...IDLE_OPTIONS, [draft.sessionIdleMinutes, `${draft.sessionIdleMinutes} minutes`]]
  const turningOnMfa = draft.requireMfa && !data.settings.requireMfa

  const onSubmit = (e) => {
    e.preventDefault()
    if (turningOnMfa && !confirm('Members without two-factor sign-in will be sent to their profile to turn it on before they can do anything else. Continue?')) return
    save({ settings: draft }, 'Security settings saved')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Header
        title="Security"
        desc="Rules for production deploys and for how members sign in."
        canEdit={canEdit}
        saving={saving}
        dirty={dirty}
      />

      <Panel title="Production deploys" bodyClassName="p-5 space-y-5">
        <Toggle
          label="Protect production branches"
          description={
            <>
              Deploys to a production target only take the project's default branch, <code className="font-mono text-app-fg">main</code>,{' '}
              <code className="font-mono text-app-fg">master</code> or <code className="font-mono text-app-fg">release/*</code>. Rollbacks are always
              allowed.
            </>
          }
          checked={draft.protectedBranches}
          onChange={set('protectedBranches')}
          disabled={!canEdit}
        />
        <Toggle
          label="Roll back automatically when a deploy fails"
          description="When a deploy fails, the target is redeployed at the commit of its last successful deploy. The rollback shows in Deployments and the audit log."
          checked={draft.autoRollback}
          onChange={set('autoRollback')}
          disabled={!canEdit}
        />
      </Panel>

      <Panel title="Sign-in" bodyClassName="p-5 space-y-5">
        <Toggle
          label="Require two-factor sign-in for all members"
          description={
            user?.mfaEnabled || data.settings.requireMfa
              ? 'Members without it are sent to their profile to turn it on and can do nothing else until they do.'
              : 'Turn on two-factor sign-in for yourself first (Profile → Security), so you are not locked out.'
          }
          checked={draft.requireMfa}
          onChange={set('requireMfa')}
          disabled={!canEdit}
        />
        <Field
          className="max-w-[360px]"
          label="Sign out after inactivity"
          hint="Members who are away this long are asked to sign in again. It is checked every 15 minutes, so it can take up to 15 minutes longer."
        >
          {(id, describedBy) => (
            <select
              id={id}
              aria-describedby={describedBy}
              value={draft.sessionIdleMinutes ?? ''}
              onChange={(e) => set('sessionIdleMinutes')(e.target.value === '' ? null : Number(e.target.value))}
              disabled={!canEdit}
              className={selectClass}
            >
              {idleOptions.map(([v, label]) => (
                <option key={String(v)} value={v ?? ''}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </Panel>
    </form>
  )
}
