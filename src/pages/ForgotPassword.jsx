import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AuthAlert, AuthShell, authInput, authLabel, authLink, authPrimaryBtn, authSecondaryBtn } from '../components/AuthShell'

export function ForgotPassword() {
  const { forgotPassword } = useAuth()

  const [email, setEmail] = useState('')
  const [errorMessage, setErrorMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email) return

    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      await forgotPassword(email)
      setIsSubmitted(true)
    } catch (err) {
      setErrorMessage(err.message || 'Failed to send password reset email. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      docTitle="Reset password"
      title={isSubmitted ? 'Check your inbox' : 'Reset your password'}
      subtitle={
        isSubmitted ? null : (
          <>
            Remember it?{' '}
            <Link to="/login" className={authLink}>
              Log in
            </Link>
          </>
        )
      }
    >
      {isSubmitted ? (
        <div className="space-y-6">
          <div className="w-12 h-12 rounded-full bg-[#00DF8F]/10 border border-[#00DF8F]/30 flex items-center justify-center text-[#00DF8F]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            If an account matches <strong className="text-white font-medium break-all">{email}</strong>, you will receive an email with instructions to reset your password shortly.
          </p>
          <ul className="p-4 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[14px] text-zinc-400 space-y-1.5 list-disc pl-8">
            <li>The reset link expires in 60 minutes.</li>
            <li>Check your spam or junk folder if you don't see it within a couple of minutes.</li>
          </ul>
          <div className="space-y-3">
            <Link to="/login" className={authPrimaryBtn}>
              Return to sign in
            </Link>
            <button
              type="button"
              onClick={() => {
                setIsSubmitted(false)
                setErrorMessage(null)
              }}
              className={authSecondaryBtn}
            >
              Try a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          <AuthAlert id="forgot-error">{errorMessage}</AuthAlert>
          <form onSubmit={handleSubmit} className="space-y-5" aria-describedby={errorMessage ? 'forgot-error' : undefined}>
            <div>
              <label htmlFor="forgot-email" className={authLabel}>
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errorMessage) setErrorMessage(null)
                }}
                placeholder="name@company.com"
                aria-invalid={errorMessage ? true : undefined}
                className={authInput}
              />
              <p className="mt-1.5 text-[13px] text-zinc-500">We'll email you a link to choose a new password.</p>
            </div>
            <button type="submit" disabled={isSubmitting || !email} className={authPrimaryBtn}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending reset link…</span>
                </>
              ) : (
                <span>Send reset link</span>
              )}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  )
}
