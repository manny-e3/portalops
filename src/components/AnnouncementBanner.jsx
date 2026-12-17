import { useEffect, useState } from 'react'
import { AlertOctagon, AlertTriangle, Megaphone, X } from 'lucide-react'
import { api } from '../services/api'

const TONES = {
  CRITICAL: { icon: AlertOctagon, cls: 'border-app-err/40 bg-app-err-soft text-app-fg [&>svg]:text-app-err' },
  WARNING: { icon: AlertTriangle, cls: 'border-app-warn/40 bg-app-warn-soft text-app-fg [&>svg]:text-app-warn' },
  INFO: { icon: Megaphone, cls: 'border-app-line bg-app-surface text-app-fg [&>svg]:text-app-accent-text' },
}

/**
 * Notices from the platform team (GET /announcements), e.g. planned maintenance. Most severe
 * first. Closing one hides it for good (POST /announcements/:id/dismiss) unless it can't be closed.
 * Checked when the app opens and every 5 minutes.
 */
export function AnnouncementBanner() {
  const [items, setItems] = useState([])

  useEffect(() => {
    let live = true
    const load = () =>
      api('/announcements')
        .then((res) => live && setItems(res?.announcements ?? []))
        .catch(() => {})
    load()
    const timer = setInterval(load, 5 * 60 * 1000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [])

  const dismiss = (id) => {
    setItems((list) => list.filter((a) => a.id !== id))
    api(`/announcements/${id}/dismiss`, { method: 'POST' }).catch(() => {})
  }

  if (!items.length) return null
  return (
    <div className="mb-5 space-y-2">
      {items.map((a) => {
        const { icon: Icon, cls } = TONES[a.severity] ?? TONES.INFO
        return (
          <div key={a.id} role={a.severity === 'CRITICAL' ? 'alert' : 'status'} className={`px-3.5 py-2.5 rounded-lg border text-[13.5px] flex items-start gap-2.5 ${cls}`}>
            <Icon className="w-4 h-4 shrink-0 mt-px" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="font-semibold">{a.title}</span>
              <span className="ml-1.5 whitespace-pre-line">{a.body}</span>
            </div>
            {a.dismissible && (
              <button type="button" onClick={() => dismiss(a.id)} className="p-1 rounded-md text-app-subtle hover:text-app-fg hover:bg-app-hover cursor-pointer" aria-label={`Dismiss: ${a.title}`}>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
