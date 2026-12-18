// Website visitor analytics: one small request per page view of the public site.
// No cookies; a random visit id lives in sessionStorage and is replaced after 30 minutes idle.
// Only the path is sent, never the query string (reset and invite links carry tokens);
// UTM tags are read once, when the visit starts.
import { API_BASE } from '../services/api'

const IDLE_MS = 30 * 60 * 1000
const KEY = 'po_visit'

// Must match PUBLIC_PATHS in api/services/analytics.service.js (the server also checks).
const PUBLIC_PATHS = new Set([
  '/', '/docs', '/features', '/pricing', '/integrations', '/changelog', '/contact',
  '/login', '/register', '/forgot-password', '/reset-password', '/accept-invite',
  '/confirm-email', '/confirm-email-pending',
  '/terms', '/terms-of-service', '/privacy', '/privacy-policy', '/security', '/security-architecture',
])

const normalize = (path) => (path.length > 1 ? path.replace(/\/+$/, '') : path) || '/'

function optedOut() {
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return true
  // Our own staff browsing the site would skew the numbers.
  try {
    return Boolean(JSON.parse(localStorage.getItem('deploy_portal_user') || 'null')?.platformRole)
  } catch {
    return false
  }
}

const newId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** The current visit, or a new one (then also where it came from). */
function visit() {
  const now = Date.now()
  let saved = null
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) || 'null')
  } catch {
    saved = null
  }
  const fresh = !saved || now - saved.at > IDLE_MS
  const v = fresh ? { id: newId(), at: now } : { ...saved, at: now }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    // Storage off (private mode in some browsers): every page view starts a visit; still counted.
  }
  return { id: v.id, fresh }
}

function utmTags() {
  const q = new URLSearchParams(window.location.search)
  const pick = (k) => q.get(`utm_${k}`)?.slice(0, 191) || undefined
  const utm = { source: pick('source'), medium: pick('medium'), campaign: pick('campaign') }
  return utm.source || utm.medium || utm.campaign ? utm : undefined
}

/** The current visit's id, if a visit is being recorded (sent with a sign-up to credit its source). */
export function currentVisitId() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    return saved && Date.now() - saved.at <= IDLE_MS ? saved.id : undefined
  } catch {
    return undefined
  }
}

/** Record a page view of the public site. Safe to call on every route change. */
export function trackPageView(pathname) {
  try {
    const path = normalize(pathname)
    if (!PUBLIC_PATHS.has(path) || optedOut()) return
    const { id, fresh } = visit()
    const body = {
      sid: id,
      path,
      title: document.title?.slice(0, 300) || undefined,
      ...(fresh
        ? {
            // An app-like site keeps the first referrer for the whole tab, so it is only
            // meaningful on the first page of a visit.
            referrer: document.referrer || undefined,
            utm: utmTags(),
            lang: navigator.language,
            screen: `${window.screen.width}x${window.screen.height}`,
          }
        : {}),
    }
    fetch(`${API_BASE}/analytics/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {})
  } catch {
    // Analytics must never break the page.
  }
}
