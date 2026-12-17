import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { SlipwayLogo } from './SlipwayLogo'
import { useAuth } from '../context/AuthContext'
import { buttonClass } from './site/ui'

const LINKS = [
  { to: '/features', label: 'Product' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/docs', label: 'Docs' },
  { to: '/security', label: 'Security' },
  { to: '/changelog', label: 'Changelog' },
  { to: '/contact', label: 'Contact' },
]

export function Wordmark({ size = 'md' }) {
  return (
    <span className="flex items-center gap-2.5">
      <SlipwayLogo size={size} />
      <span className={`font-semibold tracking-tight text-white ${size === 'sm' ? 'text-[15px]' : 'text-[17px]'}`}>
        portalops<span className="text-[#00DF8F]">.online</span>
      </span>
    </span>
  )
}

export function PublicNav() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const linkCls = ({ isActive }) =>
    `px-3 py-2 rounded-md text-[14px] transition-colors ${isActive ? 'text-white' : 'text-zinc-400 hover:text-white'}`

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors ${scrolled || open ? 'bg-[#060B0E]/90 backdrop-blur-md border-b border-white/[0.07]' : 'bg-transparent border-b border-transparent'}`}
    >
      <div className="max-w-[1200px] mx-auto h-16 px-5 sm:px-8 flex items-center justify-between gap-6">
        <Link to="/" aria-label="PortalOps home">
          <Wordmark />
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkCls}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className={buttonClass('primary', 'md')}>
              Open console <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden sm:inline-flex px-3 py-2 text-[14px] text-zinc-300 hover:text-white transition-colors">
                Log in
              </Link>
              <Link to="/register" className={buttonClass('primary', 'md')}>
                Start free trial
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="lg:hidden w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/5 cursor-pointer"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="lg:hidden border-t border-white/[0.07] px-5 sm:px-8 py-4" aria-label="Main">
          <div className="flex flex-col">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `py-3 text-[15px] border-b border-white/[0.05] ${isActive ? 'text-white' : 'text-zinc-300'}`}>
                {l.label}
              </NavLink>
            ))}
            {!isAuthenticated && (
              <Link to="/login" className="py-3 text-[15px] text-zinc-300">
                Log in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
