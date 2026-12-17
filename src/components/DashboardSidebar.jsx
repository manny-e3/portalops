import { useEffect, useState } from 'react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  FolderGit2,
  Server,
  Rocket,
  Users,
  ScrollText,
  Settings,
  LogOut,
  Crown,
  X,
  ArrowLeft,
  CreditCard,
} from 'lucide-react'
import { SlipwayLogo } from './SlipwayLogo'
import { useAuth } from '../context/AuthContext'
import { platformApi } from '../services/platform.api'
import { GROUPS, SECTIONS, sectionPath } from '../pages/platform/sections'
import { cx } from './app/ui'

/** Initials for the avatar fallback. */
const initials = (name = '', email = '') =>
  (name.trim() ? name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]) : [email[0] ?? '?']).join('').toUpperCase()

function Avatar({ user }) {
  const [failed, setFailed] = useState(false)
  if (user?.avatarUrl && !failed) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-8 h-8 rounded-full object-cover border border-app-line shrink-0"
      />
    )
  }
  return (
    <span className="w-8 h-8 rounded-full bg-app-accent-soft text-app-accent-text text-[12px] font-semibold flex items-center justify-center shrink-0" aria-hidden="true">
      {initials(user?.name, user?.email)}
    </span>
  )
}

function NavItem({ item, onClick }) {
  const Icon = item.icon
  return (
    <Link
      to={item.path}
      onClick={onClick}
      aria-current={item.active ? 'page' : undefined}
      className={cx(
        'group h-9 px-2.5 rounded-lg flex items-center justify-between gap-2 text-[14px] transition-colors',
        item.active ? 'bg-app-hover text-app-fg font-medium' : 'text-app-muted hover:text-app-fg hover:bg-app-hover/70',
      )}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon className={cx('w-4 h-4 shrink-0', item.active ? 'text-app-accent-text' : 'text-app-subtle group-hover:text-app-muted')} aria-hidden="true" />
        <span className="truncate">{item.label}</span>
      </span>
      {item.badge && (
        <span
          title={item.badgeTitle}
          className={cx(
            'min-w-[20px] px-1.5 py-px rounded-md text-[11px] font-semibold tabular-nums text-center',
            item.badgeTone === 'warn' ? 'bg-app-warn-soft text-app-warn' : 'bg-app-accent-soft text-app-accent-text',
          )}
        >
          {item.badge}
          {item.badgeTitle && <span className="sr-only"> {item.badgeTitle}</span>}
        </span>
      )}
    </Link>
  )
}

function GroupLabel({ children, first }) {
  return <div className={cx('px-2.5 pb-1.5 text-[11.5px] font-medium text-app-subtle', first ? 'pt-1' : 'pt-5')}>{children}</div>
}

export function DashboardSidebar({ isMobileOpen = false, onCloseMobile }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isSuperAdmin, platformRole, logout, organizationName } = useAuth()

  // In the platform console the sidebar lists the console's sections instead of the workspace menu.
  const inConsole = Boolean(platformRole) && location.pathname.startsWith('/platform-admin')
  const currentSection = new URLSearchParams(location.search).get('section') || 'overview'

  // Console badges, refreshed when moving between sections: open support messages, workspaces
  // behind on payment, and support views open right now.
  const [badges, setBadges] = useState({})
  useEffect(() => {
    if (!inConsole) return
    let live = true
    const count = (promise, pick) => promise.then(pick, () => 0)
    Promise.all([
      count(platformApi.getSupportMessages({ status: 'OPEN', pageSize: 1 }), (r) => r?.counts?.OPEN ?? 0),
      count(platformApi.getBillingOverview(), (r) => r?.attention ?? 0),
      count(platformApi.getSupportSessions({ active: true, pageSize: 1 }), (r) => r?.total ?? 0),
    ]).then(([support, billing, access]) => live && setBadges({ support, billing, access }))
    return () => {
      live = false
    }
  }, [inConsole, location.search])

  const BADGE_TONES = { billing: 'warn', access: 'warn' }
  const BADGE_TITLES = { support: 'open messages', billing: 'workspaces behind on payment', access: 'support views open now' }
  const consoleItems = SECTIONS.map((s) => ({
    label: s.label,
    icon: s.icon,
    group: GROUPS.find((g) => g.id === s.group)?.label,
    path: sectionPath(s.id),
    active: currentSection === s.id,
    badge: badges[s.id] ? String(badges[s.id]) : null,
    badgeTone: BADGE_TONES[s.id] ?? 'info',
    badgeTitle: BADGE_TITLES[s.id],
  }))

  const isActive = (path) => (path === '/dashboard' ? location.pathname === '/dashboard' || location.pathname === '/' : location.pathname.startsWith(path))
  const isAdmin = user?.role === 'ADMIN'
  const workspaceItems = [
    { label: 'Dashboard', icon: LayoutGrid, path: '/dashboard' },
    { label: 'Projects', icon: FolderGit2, path: '/projects' },
    { label: 'Deployments', icon: Rocket, path: '/deployments' },
    { label: 'Servers', icon: Server, path: '/servers' },
    { label: 'Team', icon: Users, path: '/users', group: 'Workspace' },
    { label: 'Audit log', icon: ScrollText, path: '/audit-log', group: 'Workspace' },
    { label: 'Settings', icon: Settings, path: '/settings', group: 'Workspace' },
    ...(isAdmin && user?.organizationId && !user?.supportSession ? [{ label: 'Billing', icon: CreditCard, path: '/billing', group: 'Workspace' }] : []),
  ].map((i) => ({ ...i, active: isActive(i.path) }))

  const items = inConsole ? consoleItems : workspaceItems
  const close = () => onCloseMobile?.()
  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const content = (isMobile) => (
    <div className="flex flex-col h-full">
      {/* Brand and workspace */}
      <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-app-line shrink-0">
        <Link to="/dashboard" onClick={close} className="flex items-center gap-2.5 min-w-0">
          <SlipwayLogo size="sm" />
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold text-app-fg leading-tight">PortalOps</span>
            <span className="block text-[12px] text-app-subtle leading-tight truncate">{inConsole ? 'Platform console' : organizationName}</span>
          </span>
        </Link>
        {isMobile && (
          <button type="button" onClick={onCloseMobile} className="p-1.5 rounded-lg text-app-muted hover:text-app-fg hover:bg-app-hover cursor-pointer" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label={inConsole ? 'Platform console' : 'Workspace'}>
        {inConsole ? (
          <Link
            to="/dashboard"
            onClick={close}
            className="mb-2 h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] text-app-muted hover:text-app-fg hover:bg-app-hover/70"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to workspace
          </Link>
        ) : (
          isSuperAdmin && (
            <Link
              to="/platform-admin"
              onClick={close}
              className="mb-3 px-2.5 py-2 rounded-lg border border-app-line bg-app-raised flex items-center gap-2.5 text-[13.5px] text-app-fg hover:border-app-line-strong transition-colors"
            >
              <Crown className="w-4 h-4 text-app-warn shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-medium leading-tight">Platform console</span>
                <span className="block text-[12px] text-app-subtle leading-tight">All workspaces</span>
              </span>
            </Link>
          )
        )}

        <div className="space-y-0.5">
          {items.map((item, i) => (
            <div key={item.path + item.label}>
              {item.group && item.group !== items[i - 1]?.group && <GroupLabel first={i === 0}>{item.group}</GroupLabel>}
              <NavItem item={item} onClick={close} />
            </div>
          ))}
        </div>
      </nav>

      {/* Account */}
      <div className="p-3 border-t border-app-line shrink-0">
        <div className="flex items-center gap-1">
          <Link
            to="/profile"
            onClick={close}
            className={cx(
              'flex-1 min-w-0 flex items-center gap-2.5 p-1.5 rounded-lg transition-colors',
              location.pathname === '/profile' ? 'bg-app-hover' : 'hover:bg-app-hover/70',
            )}
          >
            <Avatar user={user} />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-medium text-app-fg leading-tight truncate">{user?.name || user?.email || 'Your profile'}</span>
              <span className="block text-[12px] text-app-subtle leading-tight truncate">
                {platformRole ? `Platform ${platformRole.toLowerCase()}` : { ADMIN: 'Admin', DEPLOYER: 'Deployer', VIEWER: 'Viewer' }[user?.role] ?? ''}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg text-app-subtle hover:text-app-err hover:bg-app-hover cursor-pointer"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden md:flex w-[248px] shrink-0 h-full flex-col bg-app-sidebar border-r border-app-line">{content(false)}</aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative w-[280px] max-w-[85vw] h-full flex flex-col bg-app-sidebar border-r border-app-line shadow-2xl" aria-label="Navigation">
            {content(true)}
          </aside>
        </div>
      )}
    </>
  )
}
