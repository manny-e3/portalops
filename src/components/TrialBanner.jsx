import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, Clock, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const LABELS = { projects: 'projects', servers: 'servers', members: 'members' }

/**
 * Workspace plan notice, from GET /workspace/plan: trial days left, an ended trial, or a limit
 * that has been reached. Hidden when none apply. Can be closed for the rest of the session.
 */
export function TrialBanner() {
  const location = useLocation()
  const { user } = useAuth()
  const [plan, setPlan] = useState(null)
  const [closed, setClosed] = useState(() => sessionStorage.getItem('plan_banner_closed') === '1')

  useEffect(() => {
    let live = true
    api('/workspace/plan')
      .then((res) => live && setPlan(res?.plan ?? null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [location.pathname])

  if (!plan || closed) return null

  const full = Object.keys(LABELS).filter((k) => plan.limits[k] !== null && plan.usage[k] >= plan.limits[k])
  let tone = 'info'
  let text = null
  if (plan.trialExpired) {
    tone = 'warn'
    text = `Your trial has ended, so your workspace is on the Free plan: ${plan.limits.projects} projects, ${plan.limits.servers} servers and ${plan.limits.members} members.`
  } else if (plan.trialDaysLeft !== null) {
    tone = plan.trialDaysLeft <= 3 ? 'warn' : 'info'
    text = `Trial: ${plan.trialDaysLeft} day${plan.trialDaysLeft === 1 ? '' : 's'} left.`
  }
  if (full.length) {
    tone = 'warn'
    text = `${text ? `${text} ` : ''}You've reached your plan's limit of ${full.map((k) => `${plan.limits[k]} ${LABELS[k]}`).join(' and ')}.`
  }
  if (!text) return null

  const Icon = tone === 'warn' ? AlertTriangle : Clock
  return (
    <div
      role="status"
      className={`mb-5 px-3.5 py-2.5 rounded-lg border border-app-line bg-app-surface text-[13.5px] text-app-fg flex flex-wrap items-center gap-x-3 gap-y-1`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${tone === 'warn' ? 'text-app-warn' : 'text-app-accent-text'}`} aria-hidden="true" />
      <span>{text}</span>
      {user?.role === 'ADMIN' ? (
        <Link to="/billing" className="font-medium text-app-accent-text hover:underline whitespace-nowrap">
          See plans and upgrade
        </Link>
      ) : (
        <span className="text-app-muted">Ask a workspace admin about upgrading.</span>
      )}
      <button
        type="button"
        aria-label="Close"
        onClick={() => {
          sessionStorage.setItem('plan_banner_closed', '1')
          setClosed(true)
        }}
        className="ml-auto p-1 rounded-md text-app-subtle hover:text-app-fg hover:bg-app-hover cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
