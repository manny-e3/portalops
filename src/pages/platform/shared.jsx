// Building blocks shared by the platform console tabs.
import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react'

// ---- Platform roles (mirrors api/middlewares/requirePlatformRole.js)

const LEVELS = { READONLY: 1, SUPPORT: 2, OWNER: 3 }
export const PLATFORM_ROLES = ['READONLY', 'SUPPORT', 'OWNER']
export const hasPlatformRole = (platformRole, min) => (LEVELS[platformRole] ?? 0) >= LEVELS[min]

// ---- Formatting

export const fmtDate = (d) => (d ? new Date(d).toLocaleString() : '—')
export const fmtDay = (d) => (d ? new Date(d).toLocaleDateString() : '—')

// ---- Styles

export const card = 'rounded-xl bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 shadow-2xs'
export const tableCls = 'w-full text-left text-xs'
export const theadCls =
  'bg-zinc-50 dark:bg-[#0F131A] border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 font-mono uppercase text-[10px]'
export const tbodyCls = 'divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-zinc-700 dark:text-zinc-300'
export const rowCls = 'hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors'
export const inputCls =
  'h-[34px] px-3 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0F131A] text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#005459]'
export const btnCls =
  'h-[32px] px-3 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#141820] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50'
export const primaryBtnCls =
  'h-[32px] px-3.5 rounded-[6px] bg-[#005459] hover:bg-[#0B5459] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50'
export const dangerBtnCls =
  'h-[32px] px-3 rounded-[6px] border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50'

// ---- Small pieces

export function Pill({ tone = 'zinc', children }) {
  const tones = {
    zinc: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700',
    green: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60',
    red: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/60',
    amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/60',
    teal: 'bg-[#E2F0FD] dark:bg-teal-950/50 text-[#005459] dark:text-teal-300 border-[#BEDDF7] dark:border-teal-800/60',
  }
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold uppercase ${tones[tone]}`}>
      {children}
    </span>
  )
}

export const ActivePill = ({ active }) => <Pill tone={active ? 'green' : 'red'}>{active ? 'Active' : 'Suspended'}</Pill>

const DEPLOY_TONES = { SUCCESS: 'green', FAILED: 'red', RUNNING: 'teal', QUEUED: 'amber', CANCELLED: 'zinc' }
export const DeployPill = ({ status }) => <Pill tone={DEPLOY_TONES[status] ?? 'zinc'}>{status}</Pill>

export function ErrorBox({ error }) {
  if (!error) return null
  return (
    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{error}</span>
    </div>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center gap-2 py-10 justify-center text-xs text-zinc-500 font-mono">
      <Loader2 className="w-4 h-4 animate-spin text-[#005459]" />
      <span>{label}</span>
    </div>
  )
}

export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-zinc-400">
        {children}
      </td>
    </tr>
  )
}

export function Section({ title, action, children }) {
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

// ---- Paging

/** Loads a paged list. fetcher(page) must return { page, pageSize, total, ... }. Reloads when deps change. */
export function usePaged(fetcher, deps) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [nonce, setNonce] = useState(0)

  // A filter change goes back to page 1.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), deps)

  useEffect(() => {
    let live = true
    setLoading(true)
    setError(null)
    fetcher(page)
      .then((res) => live && setData(res))
      .catch((err) => live && setError(err.message || 'Could not load this list'))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, nonce, ...deps])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { page, setPage, data, loading, error, reload }
}

export function Pager({ page, pageSize, total, onPage }) {
  if (!total) return null
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-t border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-500">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btnCls} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span>
          {page} / {pages}
        </span>
        <button type="button" className={btnCls} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

// ---- Dialogs

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${wide ? 'max-w-5xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto ${card} bg-white dark:bg-[#141820]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-white dark:bg-[#141820]">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer" aria-label="Close">
            <X className="w-4 h-4 text-zinc-500" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

/**
 * Asks why before a platform action. The reason is required (5+ characters) and goes into the
 * audit log. action: { title, description, confirmLabel, danger, run(reason) }.
 */
export function ReasonDialog({ action, onClose }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (!action) return null

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await action.run(reason.trim())
      onClose()
    } catch (err) {
      setError(err.message || 'That did not work')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={action.title} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-4">
        {action.description && <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{action.description}</p>}
        <ErrorBox error={error} />
        <label className="block">
          <span className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
            Reason <span className="font-normal text-zinc-500">(kept in the audit log)</span>
          </span>
          <textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="e.g. Ticket #1234: customer asked us to…"
            className="w-full px-3 py-2 rounded-[6px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0F131A] text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#005459]"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={action.danger ? dangerBtnCls : primaryBtnCls} disabled={busy || reason.trim().length < 5}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {action.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
