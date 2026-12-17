import { useState, useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DashboardSidebar } from './DashboardSidebar'
import { DashboardTopBar } from './DashboardTopBar'
import { ErrorBoundary } from './ErrorBoundary'
import { CommandPaletteModal } from './CommandPaletteModal'
import { TrialBanner } from './TrialBanner'
import { AnnouncementBanner } from './AnnouncementBanner'
import { SupportSessionBanner } from './SupportSessionBanner'

export function AppLayout() {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const location = useLocation()
  const { user } = useAuth()
  // The workspace requires two-factor sign-in and this person has not turned it on: the API
  // refuses everything but their account, so keep them on the page where they can turn it on.
  const mustEnableMfa = Boolean(user?.mfaRequiredByWorkspace)

  // Auto-close mobile sidebar when route changes
  useEffect(() => {
    setIsMobileSidebarOpen(false)
  }, [location.pathname])

  // Global keyboard shortcut: Cmd+K, Ctrl+K, or slash ('/')
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsCommandPaletteOpen((prev) => !prev)
        return
      }

      // '/' shortcut when not typing in an input or textarea
      if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault()
        setIsCommandPaletteOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="h-screen flex bg-app-bg text-app-fg font-sans antialiased overflow-hidden">
      {/* 1. Sidebar Navigation (Desktop persistent + Mobile slide-over drawer) */}
      <DashboardSidebar
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. Main Content Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <SupportSessionBanner />
        <DashboardTopBar
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main id="main" className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <AnnouncementBanner />
          <TrialBanner />
          {mustEnableMfa && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-app-warn/40 bg-app-warn-soft text-[13.5px] text-app-fg">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-app-warn" aria-hidden="true" />
              <span>
                Your workspace requires two-factor sign-in. Turn it on below to get back to your projects and deploys.
              </span>
            </div>
          )}
          <ErrorBoundary>
            {mustEnableMfa && location.pathname !== '/profile' ? <Navigate to="/profile?tab=security" replace /> : <Outlet />}
          </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* 3. Global Command Palette Modal */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </div>
  )
}
