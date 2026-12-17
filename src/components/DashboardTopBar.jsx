import { Search, Sun, Moon, Menu, BookOpen } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { SlipwayLogo } from './SlipwayLogo'
import { buttonClass } from './app/ui'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function DashboardTopBar({ onOpenCommandPalette, onToggleMobileSidebar }) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <header className="h-14 px-3 sm:px-6 shrink-0 flex items-center justify-between gap-3 border-b border-app-line bg-app-bg/85 backdrop-blur-md sticky top-0 z-20">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onToggleMobileSidebar} className={`${buttonClass('ghost', 'icon')} md:hidden -ml-1`} aria-label="Open menu">
          <Menu className="w-5 h-5" />
        </button>
        <span className="md:hidden flex items-center gap-2">
          <SlipwayLogo size="sm" />
          <span className="text-[14px] font-semibold text-app-fg">PortalOps</span>
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="h-9 w-9 sm:w-[260px] md:w-[300px] px-0 sm:px-3 rounded-lg border border-app-line bg-app-surface flex items-center justify-center sm:justify-between gap-2 text-[13.5px] text-app-subtle hover:border-app-line-strong hover:text-app-muted transition-colors cursor-pointer"
          aria-label="Search projects and commands"
        >
          <span className="flex items-center gap-2">
            <Search className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">Search…</span>
          </span>
          <kbd className="hidden sm:inline whitespace-nowrap px-1.5 py-px rounded border border-app-line bg-app-raised font-mono text-[11px] text-app-muted">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <a href="/docs" target="_blank" rel="noreferrer" className={buttonClass('ghost', 'icon')} aria-label="Documentation (opens in a new tab)" title="Documentation">
          <BookOpen className="w-[18px] h-[18px]" />
        </a>
        <button type="button" onClick={toggleTheme} className={buttonClass('ghost', 'icon')} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} title={isDark ? 'Light mode' : 'Dark mode'}>
          {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </div>
    </header>
  )
}
