import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { trackPageView } from '../utils/analytics'

/** Records a page view of the public site on each route change (see utils/analytics.js). */
export function PageTracker() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Wait for the page to set its title.
    const t = setTimeout(() => trackPageView(pathname), 300)
    return () => clearTimeout(t)
  }, [pathname])
  return null
}
