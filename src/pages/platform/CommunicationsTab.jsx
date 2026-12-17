// Communications: in-app announcements (banners) and email broadcasts to workspace admins.
// Everyone with a platform role can read; only OWNER publishes, and every change needs a reason.
import { useEffect, useState } from 'react'
import { Archive, Loader2, Mail, Megaphone, Plus, Send } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import {
  EmptyRow,
  ErrorBox,
  Modal,
  Pager,
  Pill,
  ReasonDialog,
  Section,
  btnCls,
  fmtDate,
  hasPlatformRole,
  inputCls,
  primaryBtnCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'
import { PLANS } from './PlanCard'

const SEVERITY_TONE = { INFO: 'teal', WARNING: 'amber', CRITICAL: 'red' }
const STATUS_TONE = { live: 'green', scheduled: 'amber', ended: 'zinc', archived: 'zinc' }
const BROADCAST_TONE = { QUEUED: 'amber', SENDING: 'teal', SENT: 'green', FAILED: 'red' }

const fieldLabel = 'block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 mb-1'
const textareaCls =
  'w-full px-3 py-2 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0F131A] text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#005459]'

const audienceText = (type, audience) => {
  if (type === 'ALL') return 'Everyone'
  const n = Array.isArray(audience) ? audience.length : 0
  return type === 'PLANS' ? `Plans: ${(audience ?? []).join(', ')}` : `${n} workspace${n === 1 ? '' : 's'}`
}

/** Pick everyone, some plans, or some workspaces (searched by name). */
function AudiencePicker({ value, onChange }) {
  const { audienceType, audience } = value
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [names, setNames] = useState({})

  useEffect(() => {
    if (audienceType !== 'WORKSPACES' || !search.trim()) {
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
  }, [search, audienceType])

  const toggle = (item) => onChange({ audienceType, audience: audience.includes(item) ? audience.filter((a) => a !== item) : [...audience, item] })

  return (
    <div className="space-y-2">
      <select
        value={audienceType}
        onChange={(e) => onChange({ audienceType: e.target.value, audience: [] })}
        className={`${inputCls} w-full`}
        aria-label="Audience"
      >
        <option value="ALL">Every workspace</option>
        <option value="PLANS">Workspaces on some plans</option>
        <option value="WORKSPACES">Chosen workspaces</option>
      </select>
      {audienceType === 'PLANS' && (
        <div className="flex flex-wrap gap-3">
          {PLANS.map((p) => (
            <label key={p} className="inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
              <input type="checkbox" checked={audience.includes(p)} onChange={() => toggle(p)} />
              {p}
            </label>
          ))}
        </div>
      )}
      {audienceType === 'WORKSPACES' && (
        <div className="space-y-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search workspaces by name" className={`${inputCls} w-full`} aria-label="Search workspaces" />
          {results.length > 0 && (
            <div className="border border-zinc-200 dark:border-zinc-700 rounded-[6px] divide-y divide-zinc-200 dark:divide-zinc-800 max-h-40 overflow-y-auto">
              {results.map((o) => (
                <label key={o.id} className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audience.includes(o.id)}
                    onChange={() => {
                      setNames((n) => ({ ...n, [o.id]: o.name }))
                      toggle(o.id)
                    }}
                  />
                  {o.name}
                </label>
              ))}
            </div>
          )}
          {audience.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {audience.map((id) => (
                <button key={id} type="button" onClick={() => toggle(id)} className={btnCls} title="Remove">
                  {names[id] ?? id} ×
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const toLocalInput = (d) => {
  if (!d) return ''
  const date = new Date(d)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function AnnouncementForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ title: '', body: '', severity: 'INFO', dismissible: true, startsAt: '', endsAt: '' })
  const [aud, setAud] = useState({ audienceType: 'ALL', audience: [] })
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await platformApi.createAnnouncement({
        title: form.title.trim(),
        body: form.body.trim(),
        severity: form.severity,
        dismissible: form.dismissible,
        ...(form.startsAt && { startsAt: new Date(form.startsAt).toISOString() }),
        ...(form.endsAt && { endsAt: new Date(form.endsAt).toISOString() }),
        audienceType: aud.audienceType,
        ...(aud.audienceType !== 'ALL' && { audience: aud.audience }),
        reason: reason.trim(),
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err.details?.[0] ? `${err.details[0].field.replace('body.', '')}: ${err.details[0].message}` : err.message)
    } finally {
      setBusy(false)
    }
  }

  const ready = form.title.trim().length >= 3 && form.body.trim() && reason.trim().length >= 5 && (aud.audienceType === 'ALL' || aud.audience.length)
  return (
    <Modal title="New announcement" onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <ErrorBox error={error} />
        <label className="block">
          <span className={fieldLabel}>Title</span>
          <input value={form.title} onChange={set('title')} maxLength={200} className={`${inputCls} w-full`} placeholder="Planned maintenance on Saturday" autoFocus />
        </label>
        <label className="block">
          <span className={fieldLabel}>Message</span>
          <textarea value={form.body} onChange={set('body')} maxLength={2000} rows={3} className={textareaCls} placeholder="Deploys will pause from 02:00 to 04:00 UTC." />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={fieldLabel}>Severity</span>
            <select value={form.severity} onChange={set('severity')} className={`${inputCls} w-full`}>
              <option value="INFO">Info</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </label>
          <label className="flex items-end gap-2 text-xs text-zinc-700 dark:text-zinc-300 pb-2">
            <input type="checkbox" checked={form.dismissible} onChange={set('dismissible')} />
            People can close it
          </label>
          <label className="block">
            <span className={fieldLabel}>Starts (blank = now)</span>
            <input type="datetime-local" value={form.startsAt} onChange={set('startsAt')} className={`${inputCls} w-full`} />
          </label>
          <label className="block">
            <span className={fieldLabel}>Ends (blank = until archived)</span>
            <input type="datetime-local" value={form.endsAt} onChange={set('endsAt')} min={form.startsAt || toLocalInput(new Date())} className={`${inputCls} w-full`} />
          </label>
        </div>
        <div>
          <span className={fieldLabel}>Who sees it</span>
          <AudiencePicker value={aud} onChange={setAud} />
        </div>
        <label className="block">
          <span className={fieldLabel}>
            Reason <span className="font-normal text-zinc-500">(kept in the audit log)</span>
          </span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={`${inputCls} w-full`} placeholder="e.g. Database upgrade, change #482" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={primaryBtnCls} disabled={busy || !ready}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Publish
          </button>
        </div>
      </form>
    </Modal>
  )
}

function BroadcastForm({ onClose, onSaved }) {
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [aud, setAud] = useState({ audienceType: 'ALL', audience: [] })
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setPreview(null)
    if (aud.audienceType !== 'ALL' && !aud.audience.length) return
    let live = true
    platformApi
      .previewBroadcast({ audienceType: aud.audienceType, ...(aud.audienceType !== 'ALL' && { audience: aud.audience }) })
      .then((res) => live && setPreview(res))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [aud])

  const submit = async (e) => {
    e.preventDefault()
    if (!window.confirm(`Send this email to ${preview?.recipients ?? 'the'} workspace admin${preview?.recipients === 1 ? '' : 's'}? It cannot be recalled.`)) return
    setBusy(true)
    setError(null)
    try {
      await platformApi.createBroadcast({
        subject: subject.trim(),
        body: body.trim(),
        audienceType: aud.audienceType,
        ...(aud.audienceType !== 'ALL' && { audience: aud.audience }),
        reason: reason.trim(),
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err.details?.[0] ? `${err.details[0].field.replace('body.', '')}: ${err.details[0].message}` : err.message)
    } finally {
      setBusy(false)
    }
  }

  const ready = subject.trim().length >= 3 && body.trim().length >= 10 && reason.trim().length >= 5 && preview?.recipients > 0
  return (
    <Modal title="Email workspace admins" onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <ErrorBox error={error} />
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Goes to every active, verified admin of the chosen workspaces. Suspended workspaces are skipped.
        </p>
        <div>
          <span className={fieldLabel}>Who gets it</span>
          <AudiencePicker value={aud} onChange={setAud} />
          <p className="text-[11px] font-mono text-zinc-500 mt-1.5" aria-live="polite">
            {preview ? `${preview.recipients} admin${preview.recipients === 1 ? '' : 's'} in ${preview.workspaces} workspace${preview.workspaces === 1 ? '' : 's'}` : '…'}
          </p>
        </div>
        <label className="block">
          <span className={fieldLabel}>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} className={`${inputCls} w-full`} autoFocus />
        </label>
        <label className="block">
          <span className={fieldLabel}>Message (plain text; a blank line starts a new paragraph)</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} rows={7} className={textareaCls} />
        </label>
        <label className="block">
          <span className={fieldLabel}>
            Reason <span className="font-normal text-zinc-500">(kept in the audit log)</span>
          </span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={`${inputCls} w-full`} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={primaryBtnCls} disabled={busy || !ready}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Announcements({ canPublish }) {
  const { addToast } = useToast()
  const [status, setStatus] = useState('all')
  const [creating, setCreating] = useState(false)
  const [action, setAction] = useState(null)
  const { page, setPage, data, error, reload } = usePaged((p) => platformApi.getAnnouncements({ page: p, pageSize: 10, status }), [status])

  const archive = (a) =>
    setAction({
      title: `Archive "${a.title}"`,
      description: 'It stops showing at once and cannot be edited afterwards.',
      confirmLabel: 'Archive',
      danger: true,
      run: async (reason) => {
        await platformApi.archiveAnnouncement(a.id, reason)
        addToast({ title: 'Announcement archived', type: 'success' })
        reload()
      },
    })

  return (
    <Section
      title="Announcements"
      action={
        <div className="flex items-center gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="Filter announcements">
            <option value="all">All</option>
            <option value="live">Live</option>
            <option value="scheduled">Scheduled</option>
            <option value="ended">Ended</option>
            <option value="archived">Archived</option>
          </select>
          {canPublish && (
            <button type="button" className={primaryBtnCls} onClick={() => setCreating(true)}>
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          )}
        </div>
      }
    >
      <ErrorBox error={error} />
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2.5">Announcement</th>
              <th className="px-4 py-2.5">Audience</th>
              <th className="px-4 py-2.5">When</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Closed by</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {!data?.announcements?.length ? (
              <EmptyRow colSpan={6}>
                <Megaphone className="w-5 h-5 mx-auto mb-2 opacity-60" aria-hidden="true" />
                No announcements{status !== 'all' ? ` that are ${status}` : ''}.
              </EmptyRow>
            ) : (
              data.announcements.map((a) => (
                <tr key={a.id} className={rowCls}>
                  <td className="px-4 py-2.5 max-w-sm">
                    <div className="flex items-center gap-1.5">
                      <Pill tone={SEVERITY_TONE[a.severity]}>{a.severity}</Pill>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">{a.title}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">{a.body}</div>
                  </td>
                  <td className="px-4 py-2.5">{audienceText(a.audienceType, a.audience)}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                    {fmtDate(a.startsAt)}
                    <br />→ {a.endsAt ? fmtDate(a.endsAt) : 'until archived'}
                  </td>
                  <td className="px-4 py-2.5"><Pill tone={STATUS_TONE[a.status]}>{a.status}</Pill></td>
                  <td className="px-4 py-2.5 font-mono">{a.dismissible ? a.dismissals : 'can’t close'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {canPublish && a.status !== 'archived' && (
                      <button type="button" className={btnCls} onClick={() => archive(a)}>
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      {creating && (
        <AnnouncementForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            addToast({ title: 'Announcement published', type: 'success' })
            reload()
          }}
        />
      )}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </Section>
  )
}

function Broadcasts({ canSend }) {
  const { addToast } = useToast()
  const [creating, setCreating] = useState(false)
  const { page, setPage, data, error, reload } = usePaged((p) => platformApi.getBroadcasts({ page: p, pageSize: 10 }), [])

  // Refresh while one is still going out.
  const pending = data?.broadcasts?.some((b) => b.status === 'QUEUED' || b.status === 'SENDING')
  useEffect(() => {
    if (!pending) return
    const t = setInterval(reload, 5000)
    return () => clearInterval(t)
  }, [pending, reload])

  return (
    <Section
      title="Email broadcasts"
      action={
        canSend && (
          <button type="button" className={primaryBtnCls} onClick={() => setCreating(true)}>
            <Mail className="w-3.5 h-3.5" />
            New email
          </button>
        )
      }
    >
      <ErrorBox error={error} />
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2.5">Subject</th>
              <th className="px-4 py-2.5">Audience</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Sent</th>
              <th className="px-4 py-2.5">By</th>
              <th className="px-4 py-2.5">Created</th>
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {!data?.broadcasts?.length ? (
              <EmptyRow colSpan={6}>No emails sent yet.</EmptyRow>
            ) : (
              data.broadcasts.map((b) => (
                <tr key={b.id} className={rowCls}>
                  <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{b.subject}</td>
                  <td className="px-4 py-2.5">{audienceText(b.audienceType, b.audience)}</td>
                  <td className="px-4 py-2.5">
                    <Pill tone={BROADCAST_TONE[b.status]}>{b.status}</Pill>
                    {b.error && <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{b.error}</div>}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {b.sent} / {b.recipients}
                    {b.failed > 0 && <span className="text-rose-600 dark:text-rose-400"> · {b.failed} failed</span>}
                  </td>
                  <td className="px-4 py-2.5">{b.createdBy?.name ?? '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{fmtDate(b.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      {creating && (
        <BroadcastForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            addToast({ title: 'Email queued', desc: 'The worker sends it in the background.', type: 'success' })
            reload()
          }}
        />
      )}
    </Section>
  )
}

export function CommunicationsTab({ platformRole }) {
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  return (
    <div className="space-y-5">
      <Announcements canPublish={isOwner} />
      <Broadcasts canSend={isOwner} />
    </div>
  )
}
