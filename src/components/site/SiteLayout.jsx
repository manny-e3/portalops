import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { PublicNav } from '../PublicNav'
import { PublicFooter } from '../PublicFooter'

/** Nav, page and footer for every public page. Scrolls to #hash targets after navigation. */
export function SiteLayout({ title, children }) {
  const { hash, pathname } = useLocation()

  useEffect(() => {
    if (title) document.title = `${title} · PortalOps`
  }, [title])

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    return () => clearTimeout(t)
  }, [hash, pathname])

  return (
    <div className="min-h-screen flex flex-col bg-[#060B0E] text-zinc-300 font-sans antialiased selection:bg-[#00DF8F]/30 selection:text-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-md focus:bg-white focus:text-black">
        Skip to content
      </a>
      <PublicNav />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  )
}
