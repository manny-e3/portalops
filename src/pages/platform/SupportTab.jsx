// Support inbox: contact-form messages. READONLY reads; SUPPORT and OWNER assign, note, reply, close.
import { useEffect, useState } from 'react'
import { Loader2, Mail, MessageSquare, Search, Send, StickyNote } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useAuth } from '../../context/AuthContext'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Modal,
  Pager,
  Pill,
  btnCls,
  card,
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

const STATUS = {
  OPEN: { label: 'Open', tone: 'amber' },
  IN_PROGRESS: { label: 'In progress', tone: 'teal' },
  CLOSED: { label: 'Closed', tone: 'zinc' },
}
const StatusPill = ({ status }) => <Pill tone={STATUS[status]?.tone}>{STATUS[status]?.label ?? status}</Pill>

const textareaCls =
  'w-full px-3 py-2 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0F131A] text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#005459]'

const EVENT = {
  NOTE: { icon: StickyNote, label: 'Internal note', cls: 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900' },
  REPLY: { icon: Send, label: 'Reply sent', cls: 'bg-[#E2F0FD]/50 dark:bg-teal-950/20 border-[#BEDDF7] dark:border-teal-900' },
}

function MessageDetail({ id, platformRole, onClose, onChanged }) {
  const { user } = useAuth()
  const [m, setM] = useState(null)
  const [error, setError] = useState(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(null)
  const canAct = hasPlatformRole(platformRole, 'SUPPORT')

  useEffect(() => {
    platformApi
      .getSupportMessage(id)
      .then((res) => setM(res.message))
      .catch((err) => setError(err.message))
  }, [id])

  const run = async (what, fn) => {
    setBusy(what)
    setError(null)
    try {
      const res = await fn()
      if (res?.message) setM(res.message)
      else setM((await platformApi.getSupportMessage(id)).message)
      onChanged()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(null)
    }
  }

  const send = async (kind, close = false) => {
    const body = text.trim()
    if (!body) return
    const ok = await run(kind, () => (kind === 'note' ? platformApi.addSupportNote(id, body) : platformApi.replySupportMessage(id, body, close)))
    if (ok) setText('')
  }

  return (
    <Modal title={m ? m.subject : 'Support message'} onClose={onClose} wide>
      <ErrorBox error={error} />
      {!m ? (
        !error && <Loading />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-1">
          <div className="lg:col-span-2 space-y-3">
            <div className={`p-4 ${card}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mb-2">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">{m.name}</span>
                <span className="font-mono">&lt;{m.email}&gt;</span>
                <span>·</span>
                <span>{fmtDate(m.createdAt)}</span>
                <Pill>{m.category}</Pill>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">{m.message}</p>
            </div>

            {m.events.map((e) => {
              const look = EVENT[e.kind]
              if (!look) {
                return (
                  <div key={e.id} className="text-[11px] text-zinc-500 font-mono px-1">
                    {fmtDate(e.createdAt)} · {e.author?.name ?? 'Someone'}: {e.body}
                  </div>
                )
              }
              const Icon = look.icon
              return (
                <div key={e.id} className={`p-3 rounded-lg border ${look.cls}`}>
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mb-1">
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-semibold">{look.label}</span>
                    <span>· {e.author?.name ?? 'Someone'} · {fmtDate(e.createdAt)}</span>
                  </div>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">{e.body}</p>
                </div>
              )
            })}

            {canAct && (
              <div className="space-y-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  maxLength={10000}
                  placeholder={`Write a reply to ${m.name}, or an internal note for the team`}
                  className={textareaCls}
                  aria-label="Reply or note"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" className={btnCls} disabled={!text.trim() || busy} onClick={() => send('note')}>
                    {busy === 'note' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <StickyNote className="w-3.5 h-3.5" />}
                    Add internal note
                  </button>
                  <button type="button" className={btnCls} disabled={!text.trim() || busy} onClick={() => send('reply', true)}>
                    Reply and close
                  </button>
                  <button type="button" className={primaryBtnCls} disabled={!text.trim() || busy} onClick={() => send('reply')}>
                    {busy === 'reply' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    Send reply by email
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500">Replies go to {m.email}. Notes stay inside the platform team.</p>
              </div>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <div className={`p-4 space-y-3 ${card}`}>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Status</span>
                <StatusPill status={m.status} />
              </div>
              {canAct && (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(STATUS)
                    .filter(([s]) => s !== m.status)
                    .map(([s, { label }]) => (
                      <button key={s} type="button" className={btnCls} disabled={!!busy} onClick={() => run('status', () => platformApi.updateSupportMessage(id, { status: s }))}>
                        Mark {label.toLowerCase()}
                      </button>
                    ))}
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <span className="text-zinc-500">Assigned to</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{m.assignedTo?.name ?? 'Nobody'}</span>
              </div>
              {canAct && (
                <div className="flex gap-1.5">
                  {m.assignedTo?.id !== user?.id && (
                    <button type="button" className={btnCls} disabled={!!busy} onClick={() => run('assign', () => platformApi.updateSupportMessage(id, { assignedToId: user.id }))}>
                      Assign to me
                    </button>
                  )}
                  {m.assignedTo && (
                    <button type="button" className={btnCls} disabled={!!busy} onClick={() => run('assign', () => platformApi.updateSupportMessage(id, { assignedToId: null }))}>
                      Unassign
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className={`p-4 space-y-2 ${card}`}>
              <div className="text-zinc-500">Account</div>
              {m.user ? (
                <div className="text-zinc-800 dark:text-zinc-200">
                  {m.user.name} {!m.user.isActive && <Pill tone="red">Suspended</Pill>}
                </div>
              ) : (
                <div className="text-zinc-500">No account with this email</div>
              )}
              {m.organization && (
                <div className="text-zinc-800 dark:text-zinc-200">
                  {m.organization.name} <Pill>{m.organization.plan}</Pill> {!m.organization.isActive && <Pill tone="red">Suspended</Pill>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

export function SupportTab({ platformRole }) {
  const [status, setStatus] = useState('OPEN')
  const [assigned, setAssigned] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  const { page, setPage, data, loading, error, reload } = usePaged(
    (p) => platformApi.getSupportMessages({ page: p, status, assigned, search: query }),
    [status, assigned, query],
  )
  const counts = data?.counts

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[6px] border border-zinc-200 dark:border-zinc-700 overflow-hidden" role="group" aria-label="Status">
          {[['OPEN', 'Open'], ['IN_PROGRESS', 'In progress'], ['CLOSED', 'Closed'], ['all', 'All']].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              aria-pressed={status === value}
              className={`h-[32px] px-3 text-xs font-medium cursor-pointer ${status === value ? 'bg-[#005459] text-white' : 'bg-white dark:bg-[#141820] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'}`}
            >
              {label}
              {counts && value !== 'all' && <span className="ml-1.5 font-mono opacity-80">{counts[value]}</span>}
            </button>
          ))}
        </div>
        <select value={assigned} onChange={(e) => setAssigned(e.target.value)} className={inputCls} aria-label="Assigned to">
          <option value="all">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Not assigned</option>
        </select>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or subject" className={`${inputCls} pl-8 w-64`} aria-label="Search" />
        </div>
      </div>

      <ErrorBox error={error} />
      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={tableCls}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-2.5">From</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Workspace</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Assigned</th>
                <th className="px-4 py-2.5">Received</th>
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {loading && !data ? (
                <EmptyRow colSpan={6}>Loading…</EmptyRow>
              ) : !data?.messages.length ? (
                <EmptyRow colSpan={6}>
                  <MessageSquare className="w-5 h-5 mx-auto mb-2 opacity-60" aria-hidden="true" />
                  No messages here.
                </EmptyRow>
              ) : (
                data.messages.map((m) => (
                  <tr key={m.id} className={`${rowCls} cursor-pointer`} onClick={() => setOpenId(m.id)}>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{m.name}</div>
                      <div className="font-mono text-[11px] text-zinc-500">{m.email}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <button type="button" className="text-left hover:underline cursor-pointer" onClick={() => setOpenId(m.id)}>
                        {m.subject}
                      </button>
                      <div className="text-[11px] text-zinc-500">{m.category}{m._count.events ? ` · ${m._count.events} update${m._count.events === 1 ? '' : 's'}` : ''}</div>
                    </td>
                    <td className="px-4 py-2.5">{m.organization?.name ?? <span className="text-zinc-400">—</span>}</td>
                    <td className="px-4 py-2.5"><StatusPill status={m.status} /></td>
                    <td className="px-4 py-2.5">{m.assignedTo?.name ?? <span className="text-zinc-400">Nobody</span>}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{fmtDate(m.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>

      {openId && <MessageDetail id={openId} platformRole={platformRole} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  )
}
