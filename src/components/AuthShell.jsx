// Layout and form styles shared by the sign-in, sign-up and account-recovery pages, in the
// public site's look (dark, one green accent).
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Wordmark } from './PublicNav'
import { AuthSidePanel } from './AuthSidePanel'

export const authLabel = 'block text-[14px] font-medium text-zinc-200 mb-2'
export const authInput =
  'w-full h-12 px-4 rounded-lg border border-white/[0.12] bg-white/[0.03] text-white text-[16px] sm:text-[15px] outline-none transition-colors placeholder:text-zinc-600 hover:border-white/20 focus:border-[#00DF8F]/70 focus:ring-2 focus:ring-[#00DF8F]/20 aria-[invalid=true]:border-rose-400/70 disabled:opacity-60'
export const authPrimaryBtn =
  'w-full h-12 rounded-lg bg-[#00DF8F] hover:bg-[#2BE8A5] text-[#04140D] font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00DF8F]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B0E]'
export const authSecondaryBtn =
  'w-full h-12 rounded-lg border border-white/[0.12] bg-white/[0.03] hover:bg-white/[0.07] text-zinc-100 font-medium text-[15px] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00DF8F]/50'
export const authLink = 'text-[#00DF8F] hover:text-[#2BE8A5] font-medium hover:underline underline-offset-4'
export const authHint = 'mt-1.5 text-[13px] text-zinc-500'
export const authFieldError = 'mt-1.5 text-[13px] text-rose-400'

/** Error or success message above a form. */
export function AuthAlert({ tone = 'error', id, children }) {
  if (!children) return null
  const ok = tone === 'success'
  const Icon = ok ? CheckCircle2 : AlertCircle
  return (
    <div
      id={id}
      role={ok ? 'status' : 'alert'}
      className={`mb-6 p-3.5 rounded-lg border text-[14px] leading-relaxed flex items-start gap-2.5 ${ok ? 'bg-[#00DF8F]/[0.07] border-[#00DF8F]/25 text-[#7AF2C4]' : 'bg-rose-500/[0.08] border-rose-500/25 text-rose-300'}`}
    >
      <Icon className="w-4 h-4 mt-[3px] shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

/** "or continue with" divider. */
export function AuthDivider({ children = 'or continue with' }) {
  return (
    <div className="relative my-7" role="separator">
      <div className="absolute inset-0 flex items-center" aria-hidden="true">
        <div className="w-full border-t border-white/[0.08]" />
      </div>
      <div className="relative flex justify-center">
        <span className="bg-[#060B0E] px-3 text-[13px] text-zinc-500">{children}</span>
      </div>
    </div>
  )
}

/**
 * Page frame: logo and a way home on top, the form centred, and the product panel on the right
 * on large screens (`side={false}` hides it).
 */
export function AuthShell({ title, subtitle, docTitle, side = true, children, footer }) {
  useEffect(() => {
    if (docTitle || title) document.title = `${docTitle || title} · PortalOps`
  }, [docTitle, title])

  return (
    <div className="min-h-screen flex bg-[#060B0E] text-zinc-300 font-sans antialiased selection:bg-[#00DF8F]/30 selection:text-white">
      <div className={`w-full ${side ? 'lg:w-1/2' : ''} flex flex-col min-h-screen px-5 sm:px-10 lg:px-14 py-6`}>
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="PortalOps home">
            <Wordmark size="sm" />
          </Link>
          <Link to="/" className="text-[14px] text-zinc-400 hover:text-white inline-flex items-center gap-1.5 transition-colors">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Home
          </Link>
        </div>

        <main className="w-full max-w-[420px] mx-auto my-auto py-12">
          {(title || subtitle) && (
            <div className="mb-8">
              {title && <h1 className="text-[28px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-white">{title}</h1>}
              {subtitle && <div className="mt-2.5 text-[15px] text-zinc-400 leading-relaxed">{subtitle}</div>}
            </div>
          )}
          {children}
        </main>

        <div className="text-[13px] text-zinc-600 flex flex-wrap gap-x-4 gap-y-1">
          {footer}
          <Link to="/terms" className="hover:text-zinc-300">Terms</Link>
          <Link to="/privacy" className="hover:text-zinc-300">Privacy</Link>
          <Link to="/security" className="hover:text-zinc-300">Security</Link>
        </div>
      </div>
      {side && <AuthSidePanel />}
    </div>
  )
}

/** Google and GitHub buttons. The handlers send the browser to the API's OAuth start URLs. */
export function OAuthButtons({ onGoogle, onGitHub }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={onGoogle} className={authSecondaryBtn}>
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
        </svg>
        <span>Google</span>
      </button>
      <button type="button" onClick={onGitHub} className={authSecondaryBtn}>
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
        </svg>
        <span>GitHub</span>
      </button>
    </div>
  )
}
