import { useEffect } from 'react'
import { SUPPORT_SESSION_KEY } from '../services/api'

/**
 * Opened by the platform console in a new tab as /support-view#token=…: keeps the support session
 * token in this tab only (the URL fragment never reaches a server), then loads the workspace.
 */
export function SupportViewStart() {
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
    if (token && token.startsWith('dpss_')) sessionStorage.setItem(SUPPORT_SESSION_KEY, token)
    window.history.replaceState(null, '', '/support-view')
    window.location.replace(token ? '/dashboard' : '/platform-admin')
  }, [])
  return (
    <div className="min-h-screen flex items-center justify-center bg-app-bg text-[13px] text-app-muted" role="status">Opening support view…</div>
  )
}
