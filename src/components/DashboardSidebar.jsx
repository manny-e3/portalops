import { useLocation, Link, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  FolderGit2,
  Server,
  Rocket,
  Users,
  Clock,
  LogOut,
  Crown,
  Sun,
  Moon,
  X
} from 'lucide-react'
import { SlipwayLogo } from './SlipwayLogo'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

export function DashboardSidebar({ isMobileOpen = false, onCloseMobile }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isSuperAdmin, logout } = useAuth()
  const { isDark, toggleTheme } = useTheme()

  const navItems = [
    { label: 'Dashboard', icon: LayoutGrid, path: '/dashboard' },
    { label: 'Team & Users', icon: Users, path: '/users' },
    { label: 'Projects', icon: FolderGit2, path: '/projects' },
    { label: 'Servers', icon: Server, path: '/servers' },
    { label: 'Deployments', icon: Rocket, path: '/deployments' },
    { label: 'Audit Log', icon: Clock, path: '/audit-log' },
  ]

  const isItemActive = (path) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/'
    }
    return location.pathname.startsWith(path)
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleNavClick = () => {
    if (onCloseMobile) onCloseMobile()
  }

  const renderContent = (isMobile = false) => (
    <div className="flex flex-col justify-between h-full">
      {/* Top Section */}
      <div>
        {/* Brand Header */}
        <div className="h-[52px] px-4 flex items-center justify-between border-b border-[#253241]">
          <Link
            to="/dashboard"
            onClick={handleNavClick}
            className="flex items-center gap-2.5 group hover:opacity-90 transition-opacity"
          >
            <SlipwayLogo size="md" />
            <span className="font-semibold text-[15.5px] text-white tracking-tight">
              PortalOps
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {/* Control Plane Tag (desktop) */}
            <div className="text-[9px] font-mono leading-tight text-right text-slate-300 font-semibold uppercase tracking-wider pl-1.5 border-l border-slate-700/60 hidden sm:block">
              <div>PortalOps</div>
              <div className="text-[8px] text-emerald-400">CONTROL</div>
              <div className="text-[8px] text-zinc-400">PLANE</div>
            </div>

            {/* Close button for mobile drawer */}
            {isMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 text-zinc-400 hover:text-white rounded-[6px] hover:bg-[#253241] transition-colors cursor-pointer"
                title="Close Navigation Menu"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Super Admin Platform Operations Portal Switcher */}
        {isSuperAdmin && (
          <div className="px-3 pt-2 pb-1">
            <Link
              to="/platform-admin"
              onClick={handleNavClick}
              className={`w-full px-3 py-2 rounded-[6px] border flex items-center justify-between transition-all group cursor-pointer ${location.pathname.startsWith('/platform-admin')
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 font-semibold shadow-xs'
                  : 'bg-[#141416] border-[#27272A] text-zinc-300 hover:text-white hover:border-zinc-600'
                }`}
              title="Super-see all tenants and manage platform activities"
            >
              <div className="flex items-center gap-2.5 truncate">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="truncate text-left">
                  <div className="text-[12px] font-semibold text-white tracking-tight flex items-center gap-1">
                    Platform Admin
                  </div>
                  <div className="text-[9.5px] text-zinc-400 font-mono truncate">
                    Multi-tenant supervisor
                  </div>
                </div>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-amber-400/10 text-amber-300 border border-amber-400/20 uppercase">
                ROOT
              </span>
            </Link>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const isActive = isItemActive(item.path)
            const Icon = item.icon

            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={handleNavClick}
                className={`w-full h-[40px] px-3 rounded-[6px] flex items-center justify-between text-[14px] font-medium transition-colors cursor-pointer ${isActive
                    ? 'bg-[#2D3A4B] text-white shadow-xs font-semibold'
                    : 'text-[#8F9CA7] hover:bg-[#253241] hover:text-white'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#8F9CA7]'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold bg-[#E2F0FD] text-[#005459]">
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Bottom Profile Section */}
      <div className="p-3 border-t border-[#253241]">
        <div
          className={`flex items-center justify-between p-2 rounded-[6px] transition-colors ${location.pathname === '/profile'
              ? 'bg-[#253241] ring-1 ring-[#005459]'
              : 'hover:bg-[#253241]/70'
            }`}
        >
          <Link
            to="/profile"
            onClick={handleNavClick}
            className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 group"
            title="View & Edit Profile"
          >
            <div className="relative shrink-0">
              <img
                src={user?.avatar || '/avatar.jpg'}
                alt={user?.name || 'User'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== `${window.location.origin}/avatar.jpg`) {
                    e.currentTarget.src = '/avatar.jpg'
                  }
                }}
                className="w-8 h-8 rounded-full object-cover border border-slate-600 shrink-0 group-hover:border-teal-400 transition-colors"
              />
              {isSuperAdmin && (
                <Crown className="w-3 h-3 text-[#E5C07B] absolute -top-1 -right-1 drop-shadow" />
              )}
            </div>
            <div className="truncate">
              <div className="text-[13px] font-semibold text-white leading-tight truncate flex items-center gap-1 group-hover:text-teal-300 transition-colors">
                <span>{user?.name || 'Alex Mercer'}</span>
              </div>
              <div className="text-[11px] text-[#8F9CA7] leading-tight truncate mt-0.5 flex items-center gap-1">
                {isSuperAdmin ? (
                  <span className="text-zinc-300 font-semibold font-mono text-[10px]">SUPER ADMIN</span>
                ) : (
                  <span>{user?.roleTitle || user?.role || 'Team Member'}</span>
                )}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1 shrink-0 ml-1">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-1.5 text-[#8F9CA7] hover:text-white rounded-[4px] hover:bg-[#1B2430] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out of PortalOps"
              className="p-1.5 text-[#8F9CA7] hover:text-red-400 rounded-[4px] hover:bg-[#1B2430] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* 1. Desktop Persistent Sidebar (hidden on mobile, visible md+) */}
      <aside className="w-[240px] bg-[#1B2430] text-[#8F9CA7] flex flex-col justify-between h-full shrink-0 select-none border-r border-[#24313E] hidden md:flex overflow-y-auto scrollbar-none z-30">
        {renderContent(false)}
      </aside>

      {/* 2. Mobile Slide-Over Drawer with Backdrop (visible only when isMobileOpen) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex select-none">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <aside className="relative w-[270px] max-w-[85vw] bg-[#1B2430] text-[#8F9CA7] flex flex-col justify-between h-full shadow-2xl border-r border-[#24313E] z-10 animate-in slide-in-from-left duration-200 overflow-y-auto scrollbar-none">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}
