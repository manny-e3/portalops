import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'

/**
 * Dynamic basename detection:
 * Supports:
 * - Subdirectory routing (e.g. http://101-php-01.fmdqgroup.com/appdeploy)
 * - Environment override (VITE_ROUTER_BASE)
 * - Vite configured BASE_URL
 * - Root domains (e.g. https://portalops.online/)
 */
export const getBasename = () => {
  if (typeof window === 'undefined') return undefined

  // 1. Explicit environment variable override
  const rawEnv = (import.meta.env.VITE_ROUTER_BASE || '').trim()
  if (!rawEnv || rawEnv === '/') return undefined
  const envBase = rawEnv.replace(/\/+$/, '')
  if (envBase) {
    return envBase.startsWith('/') ? envBase : `/${envBase}`
  }

  // 2. Vite base URL from vite.config.js (default is '/')
  const rawViteBase = (import.meta.env.BASE_URL || '').trim()
  const viteBase = rawViteBase.replace(/\/+$/, '')
  if (viteBase && viteBase !== '.' && viteBase !== '' && viteBase !== '/') {
    return viteBase.startsWith('/') ? viteBase : `/${viteBase}`
  }

  // 3. The legacy Windows Server install served the app from a subfolder. Only those known
  //    folders are a basename: guessing from any first segment broke every route missing from a
  //    hand-kept list (loading /billing or /pricing directly made it the basename).
  const first = (window.location.pathname || '/').split('/').filter(Boolean)[0]?.toLowerCase()
  if (first === 'appdeploy' || first === 'app-deploy') {
    return `/${window.location.pathname.split('/').filter(Boolean)[0]}`
  }

  // Default to domain root
  return undefined
}

const basename = getBasename()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
