import { useEffect, useState } from 'react'
import { Eye, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api, leaveSupportSession } from '../services/api'

const left = (ms) => {
  const min = Math.max(0, Math.ceil(ms / 60000))
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`
}

/**
 * Shown while platform support views a workspace (read-only). Always visible, can't be closed;
 * ends the session on request or when the time runs out.
 */
export function SupportSessionBanner() {
  const { user } = useAuth()
  const session = user?.supportSession
  const [now, setNow] = useState(() => Date.now())
  const [ending, setEnding] = useState(false)

  useEffect(() => {
    if (!session) return
    const t = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(t)
  }, [session])

  const remaining = session ? new Date(session.expiresAt).getTime() - now : 0
  useEffect(() => {
    if (session && remaining <= 0) leaveSupportSession()
  }, [session, remaining])

  if (!session) return null

  const end = async () => {
    setEnding(true)
    await api('/support-session/end', { method: 'POST' }).catch(() => {})
    leaveSupportSession()
  }

  return (
    <div role="status" className="sticky top-0 z-40 px-4 py-2 bg-amber-400 text-amber-950 text-xs flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-500">
      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>
        <strong>Support view of {session.organizationName}</strong> · read-only · {left(remaining)} left
      </span>
      <span className="hidden md:inline text-amber-900">Reason: {session.reason}</span>
      <button
        type="button"
        onClick={end}
        disabled={ending}
        className="ml-auto h-7 px-3 rounded-[6px] bg-amber-950 text-amber-50 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
      >
        {ending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        End support view
      </button>
    </div>
  )
}
