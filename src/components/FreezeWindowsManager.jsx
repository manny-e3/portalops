import { useEffect, useState } from 'react'
import { CalendarX2, Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { setStoredFreezeWindows } from '../utils/freezeWindows'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { Alert, Badge, Button, EmptyState, Field, Loading, Modal, Panel, inputClass, selectClass, cx } from './app/ui'

// Environments the API accepts. A target's environment comes from its name (governance.service).
const ENVIRONMENTS = [
  ['production', 'Production'],
  ['staging', 'Staging'],
  ['qa', 'QA and test'],
  ['preview', 'Preview'],
  ['development', 'Development'],
  ['all', 'Every target'],
]
const envLabel = (v) => ENVIRONMENTS.find(([k]) => k === v)?.[1] ?? v

// <input type="datetime-local"> wants local time without a zone.
const toLocalInput = (d) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const fmt = (v) => new Date(v).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

function statusOf(win) {
  if (!win.enabled) return { label: 'Paused', tone: 'neutral' }
  const now = Date.now()
  const start = new Date(win.startsAt).getTime()
  const end = new Date(win.endsAt).getTime()
  if (now >= start && now <= end) {
    const mins = Math.round((end - now) / 60000)
    return { label: `In force · ${mins >= 60 ? `${Math.round(mins / 60)} h` : `${mins} min`} left`, tone: 'err' }
  }
  if (now < start) return { label: 'Scheduled', tone: 'warn' }
  return { label: 'Ended', tone: 'neutral' }
}

const EMPTY_FORM = { name: '', reason: '', environment: 'production', startsAt: '', endsAt: '' }

export function FreezeWindowsManager() {
  const { addToast } = useToast()
  const { user } = useAuth()
  const canManage = can(user?.role, 'projects:manage')
  const [windows, setWindows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(false)

  const keep = (list) => {
    setWindows(list)
    setStoredFreezeWindows(list) // the deploy dialogs read this copy for their warning
  }

  useEffect(() => {
    let live = true
    api('/governance/freeze-windows')
      .then((res) => live && keep(Array.isArray(res) ? res : res?.items || []))
      .catch((err) => live && setLoadError(err.message))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [])

  const preset = (kind) => {
    const now = new Date()
    if (kind === 'weekend') {
      const fri = new Date()
      fri.setDate(fri.getDate() + ((5 - fri.getDay() + 7) % 7 || 7))
      fri.setHours(16, 0, 0, 0)
      const mon = new Date(fri)
      mon.setDate(mon.getDate() + 3)
      mon.setHours(8, 0, 0, 0)
      setForm((f) => ({ ...f, name: f.name || 'Weekend freeze', startsAt: toLocalInput(fri), endsAt: toLocalInput(mon) }))
    } else {
      setForm((f) => ({ ...f, name: f.name || 'Freeze for 24 hours', startsAt: toLocalInput(now), endsAt: toLocalInput(new Date(now.getTime() + 864e5)) }))
    }
  }

  const create = async (e) => {
    e.preventDefault()
    setFormError(null)
    if (new Date(form.endsAt) <= new Date(form.startsAt)) {
      setFormError('The end must be after the start.')
      return
    }
    setSaving(true)
    try {
      const created = await api('/governance/freeze-windows', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          ...(form.reason.trim() && { reason: form.reason.trim() }),
          environment: form.environment,
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString(),
          enabled: true,
        },
      })
      keep([created, ...windows])
      addToast({ title: 'Freeze window added', desc: created.name, type: 'success' })
      setOpen(false)
      setForm(EMPTY_FORM)
    } catch (err) {
      setFormError(err.details?.fields?.[0]?.message ?? err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (win) => {
    const prev = windows
    keep(windows.map((w) => (w.id === win.id ? { ...w, enabled: !w.enabled } : w)))
    try {
      await api(`/governance/freeze-windows/${win.id}`, { method: 'PATCH', body: { enabled: !win.enabled } })
      addToast({ title: win.enabled ? 'Freeze window paused' : 'Freeze window resumed', desc: win.name, type: 'info' })
    } catch (err) {
      keep(prev)
      addToast({ title: 'Not saved', desc: err.message, type: 'error' })
    }
  }

  const remove = async (win) => {
    if (!window.confirm(`Delete the freeze window "${win.name}"?`)) return
    const prev = windows
    keep(windows.filter((w) => w.id !== win.id))
    try {
      await api(`/governance/freeze-windows/${win.id}`, { method: 'DELETE' })
      addToast({ title: 'Freeze window deleted', desc: win.name, type: 'info' })
    } catch (err) {
      keep(prev)
      addToast({ title: 'Not deleted', desc: err.message, type: 'error' })
    }
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <Panel
      title="Freeze windows"
      description="Periods when deploys are refused, such as a launch or a holiday. Admins can still deploy by giving a reason; deploys from a Git push are refused."
      actions={
        canManage && (
          <Button
            tone="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setFormError(null)
              setOpen(true)
            }}
          >
            New freeze window
          </Button>
        )
      }
      flush
    >
      {loading ? (
        <Loading />
      ) : loadError ? (
        <div className="p-5">
          <Alert tone="err" title="Could not load freeze windows">
            {loadError}
          </Alert>
        </div>
      ) : windows.length === 0 ? (
        <EmptyState icon={CalendarX2} title="No freeze windows">
          Deploys can run at any time{canManage ? '. Add a window to block them for a set period.' : '.'}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-app-line">
          {windows.map((win) => {
            const status = statusOf(win)
            return (
              <li key={win.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-medium text-app-fg">{win.name}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <Badge>{envLabel(win.environment)}</Badge>
                  </div>
                  {win.reason && <p className="text-[13px] text-app-muted">{win.reason}</p>}
                  <p className="text-[12.5px] text-app-subtle">
                    {fmt(win.startsAt)} → {fmt(win.endsAt)}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" onClick={() => toggle(win)}>
                      {win.enabled ? 'Pause' : 'Resume'}
                    </Button>
                    <Button size="icon" tone="ghost" icon={Trash2} onClick={() => remove(win)} aria-label={`Delete ${win.name}`} className="text-app-err hover:text-app-err" />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New freeze window"
        description="Times are in your local time zone."
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button tone="primary" type="submit" form="freeze-form" loading={saving}>
              Add freeze window
            </Button>
          </>
        }
      >
        <form id="freeze-form" onSubmit={create} className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-app-muted">
            Quick fill:
            <Button size="sm" tone="ghost" onClick={() => preset('weekend')}>
              Next weekend
            </Button>
            <Button size="sm" tone="ghost" onClick={() => preset('24h')}>
              Next 24 hours
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Name">
              {(id) => <input id={id} type="text" required maxLength={191} value={form.name} onChange={set('name')} placeholder="e.g. Black Friday" className={inputClass} />}
            </Field>
            <Field label="Applies to">
              {(id) => (
                <select id={id} value={form.environment} onChange={set('environment')} className={selectClass}>
                  {ENVIRONMENTS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Starts">
              {(id) => <input id={id} type="datetime-local" required value={form.startsAt} onChange={set('startsAt')} className={inputClass} />}
            </Field>
            <Field label="Ends">
              {(id) => <input id={id} type="datetime-local" required value={form.endsAt} onChange={set('endsAt')} className={inputClass} />}
            </Field>
          </div>
          <Field label="Reason" optional hint="Shown to anyone whose deploy is refused.">
            {(id, describedBy) => (
              <input id={id} aria-describedby={describedBy} type="text" maxLength={1000} value={form.reason} onChange={set('reason')} className={cx(inputClass)} />
            )}
          </Field>
          {formError && <p className="text-[13px] text-app-err">{formError}</p>}
        </form>
      </Modal>
    </Panel>
  )
}
