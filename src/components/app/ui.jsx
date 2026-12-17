// Building blocks for the signed-in app. Every colour is a theme token (see index.css), so the
// same markup is right in dark and light mode. Use these instead of hard-coded hex values.
import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, CircleDashed, Info, Loader2, X, XCircle, Ban, Clock } from 'lucide-react'

export const cx = (...parts) => parts.filter(Boolean).join(' ')

// ---------------------------------------------------------------------------- Page structure

/** Title row of a page: optional breadcrumb, title, description, and actions on the right. */
export function PageHeader({ title, description, actions, breadcrumb, children }) {
  return (
    <div className="mb-6 sm:mb-8">
      {breadcrumb && <div className="mb-2 text-[13px] text-app-subtle">{breadcrumb}</div>}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-app-fg">{title}</h1>
          {description && <p className="mt-1.5 max-w-[680px] text-[14px] leading-relaxed text-app-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

/** A card. `title` and `actions` make a header row; `flush` drops the body padding (for tables). */
export function Panel({ title, description, actions, children, flush = false, className = '', bodyClassName = '', id }) {
  return (
    <section id={id} className={cx('min-w-0 rounded-xl border border-app-line bg-app-surface', className)}>
      {(title || actions) && (
        <div className="px-5 py-4 flex flex-wrap items-start justify-between gap-3 border-b border-app-line">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold text-app-fg">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-app-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cx(flush ? '' : 'p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

/** A number with a label, for summary rows. `tone` colours the value only. */
export function Stat({ label, value, hint, icon: Icon, tone, to }) {
  const tones = { ok: 'text-app-ok', warn: 'text-app-warn', err: 'text-app-err', info: 'text-app-info' }
  const body = (
    <>
      <div className="flex items-center justify-between gap-2 text-[13px] text-app-muted">
        <span>{label}</span>
        {Icon && <Icon className="w-4 h-4 text-app-subtle" aria-hidden="true" />}
      </div>
      <div className={cx('mt-2 text-[26px] font-semibold tracking-tight tabular-nums', tones[tone] ?? 'text-app-fg')}>{value}</div>
      {hint && <div className="mt-1 text-[12.5px] text-app-subtle">{hint}</div>}
    </>
  )
  const cls = 'block rounded-xl border border-app-line bg-app-surface p-5'
  return to ? (
    <Link to={to} className={cx(cls, 'hover:border-app-line-strong transition-colors')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/** Shown when a list has nothing in it: what it is, and the next step. */
export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="px-6 py-12 text-center">
      {Icon && (
        <div className="mx-auto w-11 h-11 rounded-xl bg-app-raised border border-app-line flex items-center justify-center text-app-muted">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="mt-4 text-[15px] font-semibold text-app-fg">{title}</h3>
      {children && <p className="mt-1.5 max-w-[420px] mx-auto text-[13.5px] leading-relaxed text-app-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function Spinner({ className = 'w-4 h-4' }) {
  return <Loader2 className={cx('animate-spin text-app-subtle', className)} aria-hidden="true" />
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-app-muted" role="status">
      <Spinner />
      {label}
    </div>
  )
}

/** A grey block standing in for content that is loading. */
export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={cx('rounded-md bg-app-raised animate-pulse', className)} aria-hidden="true" />
}

// ---------------------------------------------------------------------------- Messages

const ALERT = {
  info: { cls: 'bg-app-info-soft text-app-info', icon: Info },
  ok: { cls: 'bg-app-ok-soft text-app-ok', icon: CheckCircle2 },
  warn: { cls: 'bg-app-warn-soft text-app-warn', icon: AlertTriangle },
  err: { cls: 'bg-app-err-soft text-app-err', icon: XCircle },
}

/** An inline message. The body text stays in the normal text colour for readability. */
export function Alert({ tone = 'info', title, children, action, className = '' }) {
  const { cls, icon: Icon } = ALERT[tone]
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-lg border border-app-line p-3.5', className)}>
      <span className={cx('w-7 h-7 rounded-md flex items-center justify-center shrink-0', cls)}>
        <Icon className="w-4 h-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed">
        {title && <div className="font-semibold text-app-fg">{title}</div>}
        {children && <div className="text-app-muted">{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  )
}

// ---------------------------------------------------------------------------- Badges

const BADGE_TONES = {
  neutral: 'bg-app-raised text-app-muted border-app-line',
  accent: 'bg-app-accent-soft text-app-accent-text border-transparent',
  ok: 'bg-app-ok-soft text-app-ok border-transparent',
  warn: 'bg-app-warn-soft text-app-warn border-transparent',
  err: 'bg-app-err-soft text-app-err border-transparent',
  info: 'bg-app-info-soft text-app-info border-transparent',
}

export function Badge({ tone = 'neutral', icon: Icon, children, className = '' }) {
  return (
    <span className={cx('inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[12px] font-medium whitespace-nowrap', BADGE_TONES[tone], className)}>
      {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
      {children}
    </span>
  )
}

const DEPLOY_STATUS = {
  QUEUED: { tone: 'neutral', label: 'Queued', icon: Clock },
  RUNNING: { tone: 'info', label: 'Running', icon: CircleDashed },
  SUCCESS: { tone: 'ok', label: 'Succeeded', icon: CheckCircle2 },
  FAILED: { tone: 'err', label: 'Failed', icon: XCircle },
  CANCELLED: { tone: 'neutral', label: 'Cancelled', icon: Ban },
}

/** A deploy's status: colour, icon and word, so it never relies on colour alone. */
export function DeployStatus({ status }) {
  const s = DEPLOY_STATUS[status] ?? { tone: 'neutral', label: status ?? 'Unknown' }
  return (
    <Badge tone={s.tone} icon={s.icon} className={status === 'RUNNING' ? '[&>svg]:animate-spin' : ''}>
      {s.label}
    </Badge>
  )
}

// ---------------------------------------------------------------------------- Buttons

const BTN_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-app-bg disabled:opacity-50 disabled:cursor-not-allowed'
const BTN_SIZES = { sm: 'h-8 px-3 text-[13px]', md: 'h-9 px-3.5 text-[13.5px]', lg: 'h-10 px-4 text-[14px]', icon: 'h-9 w-9' }
const BTN_TONES = {
  primary: 'bg-app-accent text-app-accent-fg hover:bg-app-accent-hover font-semibold',
  secondary: 'bg-app-surface text-app-fg border border-app-line-strong hover:bg-app-hover',
  ghost: 'text-app-muted hover:text-app-fg hover:bg-app-hover',
  danger: 'bg-app-err-soft text-app-err border border-transparent hover:border-app-err/40',
}

export const buttonClass = (tone = 'secondary', size = 'md') => cx(BTN_BASE, BTN_SIZES[size], BTN_TONES[tone])

/** A button. Pass `to` to render a router link, `href` for a plain link. */
export function Button({ tone = 'secondary', size = 'md', icon: Icon, loading = false, to, href, className = '', children, type = 'button', ...rest }) {
  const cls = cx(buttonClass(tone, size), className)
  const content = (
    <>
      {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
      {children}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {content}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={cls} {...rest}>
        {content}
      </a>
    )
  }
  return (
    <button type={type} className={cls} disabled={loading || rest.disabled} {...rest}>
      {content}
    </button>
  )
}

// ---------------------------------------------------------------------------- Forms

export const inputClass =
  'w-full h-9 px-3 rounded-lg border border-app-line-strong bg-app-surface text-[14px] text-app-fg placeholder:text-app-subtle focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 disabled:bg-app-raised disabled:text-app-muted aria-[invalid=true]:border-app-err'
export const selectClass = cx(inputClass, 'pr-8 cursor-pointer')
export const textareaClass = cx(inputClass, 'h-auto py-2 leading-relaxed')

/**
 * A labelled field. Children get the generated id via render prop when they need it:
 * <Field label="Name">{(id, describedBy) => <input id={id} aria-describedby={describedBy} />}</Field>
 * or pass a plain element and an explicit `htmlFor`.
 */
export function Field({ label, hint, error, htmlFor, children, className = '', optional = false }) {
  const auto = useId()
  const id = htmlFor ?? auto
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-[13px] font-medium text-app-fg">
          {label}
          {optional && <span className="ml-1 font-normal text-app-subtle">(optional)</span>}
        </label>
      )}
      {typeof children === 'function' ? children(id, describedBy, Boolean(error)) : children}
      {hint && !error && (
        <p id={hintId} className="text-[12.5px] text-app-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-[12.5px] text-app-err">
          {error}
        </p>
      )}
    </div>
  )
}

/** An on/off switch with a visible label. */
export function Toggle({ checked, onChange, label, description, disabled = false }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-[14px] font-medium text-app-fg cursor-pointer">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[13px] text-app-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative w-10 h-[22px] rounded-full shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/50',
          checked ? 'bg-app-accent' : 'bg-app-line-strong',
        )}
      >
        <span className={cx('absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow transition-transform', checked && 'translate-x-[18px]')} />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------- Tables

export const table = {
  wrap: 'overflow-x-auto',
  table: 'w-full text-left text-[13.5px]',
  thead: 'border-b border-app-line bg-app-raised/60',
  th: 'px-4 py-2.5 text-[12px] font-medium text-app-subtle whitespace-nowrap',
  tbody: 'divide-y divide-app-line',
  tr: 'hover:bg-app-hover/60 transition-colors',
  td: 'px-4 py-3 text-app-fg align-middle',
}

// ---------------------------------------------------------------------------- Tabs

/** Tabs as links or buttons. items: [{ id, label, count? }] */
export function Tabs({ items, value, onChange, className = '' }) {
  return (
    <div role="tablist" className={cx('flex gap-1 border-b border-app-line overflow-x-auto', className)}>
      {items.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cx(
              'relative px-3 py-2.5 text-[13.5px] whitespace-nowrap cursor-pointer transition-colors',
              active ? 'text-app-fg font-medium' : 'text-app-muted hover:text-app-fg',
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-[12px] text-app-subtle tabular-nums">{t.count}</span>}
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-app-accent" />}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------- Dialogs

/**
 * A modal dialog: closes on Escape and backdrop click, keeps focus inside while open.
 * size: sm | md | lg | xl
 */
export function Modal({ open = true, onClose, title, description, children, footer, size = 'md' }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const node = ref.current
    node?.querySelector('input, select, textarea, button:not([data-close])')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
      if (e.key !== 'Tab' || !node) return
      const focusable = [...node.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'max-w-[420px]', md: 'max-w-[560px]', lg: 'max-w-[760px]', xl: 'max-w-[1040px]' }
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cx('relative w-full max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-app-line bg-app-surface shadow-2xl', widths[size])}
      >
        {title && (
          <div className="px-5 py-4 flex items-start justify-between gap-4 border-b border-app-line">
            <div className="min-w-0">
              <h2 id={titleId} className="text-[16px] font-semibold text-app-fg">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[13px] text-app-muted">{description}</p>}
            </div>
            <button type="button" data-close onClick={onClose} className={buttonClass('ghost', 'icon')} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="px-5 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 flex flex-wrap justify-end gap-2 border-t border-app-line">{footer}</div>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------- Misc

/** Relative time ("3 min ago") with the full date on hover. */
export function TimeAgo({ date, className = '' }) {
  if (!date) return <span className={cx('text-app-subtle', className)}>—</span>
  const d = new Date(date)
  const s = Math.round((Date.now() - d.getTime()) / 1000)
  const text =
    s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : s < 86400 * 30 ? `${Math.round(s / 86400)} d ago` : d.toLocaleDateString()
  return (
    <time dateTime={d.toISOString()} title={d.toLocaleString()} className={className}>
      {text}
    </time>
  )
}

/** Monospace, for commit SHAs, paths and hosts. */
export function Mono({ children, className = '' }) {
  return <span className={cx('font-mono text-[12.5px]', className)}>{children}</span>
}

/** Dark code/terminal block (dark in both themes). */
export function CodeBlock({ children, className = '' }) {
  return <pre className={cx('rounded-lg bg-app-code border border-app-line p-4 font-mono text-[12.5px] leading-relaxed text-zinc-200 overflow-x-auto', className)}>{children}</pre>
}
