import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { AuthAlert, AuthShell, authInput, authLabel, authPrimaryBtn, authSecondaryBtn } from '../components/AuthShell'

export function ConfirmEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  const { confirmEmail, resendConfirmation, user } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [success, setSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)
  const [resendEmail, setResendEmail] = useState(user?.email || '')
  const [isResending, setIsResending] = useState(false)
  const [resendSent, setResendSent] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function verify() {
      if (!token) {
        if (isMounted) {
          setLoading(false)
          setErrorMessage('Missing confirmation token. Please check the link from your email.')
        }
        return
      }

      try {
        await confirmEmail(token)
        if (isMounted) {
          setSuccess(true)
          setLoading(false)
          showToast({
            type: 'success',
            title: 'Email Confirmed',
            message: 'Your email address has been verified successfully. Welcome to PortalOps!',
            duration: 6000,
          })
          // Auto-redirect to onboarding after 3 seconds
          setTimeout(() => {
            if (isMounted) {
              navigate('/onboarding', { replace: true })
            }
          }, 3000)
        }
      } catch (err) {
        if (isMounted) {
          setLoading(false)
          setErrorMessage(err.message || 'This email confirmation link is invalid or has expired.')
        }
      }
    }

    verify()
    return () => {
      isMounted = false
    }
  }, [token, confirmEmail, navigate, showToast])

  const handleResend = async (e) => {
    e.preventDefault()
    if (!resendEmail) return

    setIsResending(true)
    try {
      await resendConfirmation(resendEmail)
      setResendSent(true)
      showToast({
        type: 'success',
        title: 'Confirmation Sent',
        message: `A new confirmation link has been sent to ${resendEmail}.`,
      })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to Resend',
        message: err.message || 'Could not send confirmation email.',
      })
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthShell
      side={false}
      docTitle="Confirm your email"
      title={loading ? 'Confirming your email…' : success ? 'Email confirmed' : 'This link doesn’t work'}
    >
      {loading ? (
        <div className="flex items-center gap-3 text-[15px] text-zinc-400" role="status">
          <Loader2 className="w-5 h-5 animate-spin text-[#00DF8F]" aria-hidden="true" />
          Checking your confirmation link…
        </div>
      ) : success ? (
        <div className="space-y-6">
          <div className="w-12 h-12 rounded-full bg-[#00DF8F]/10 border border-[#00DF8F]/30 flex items-center justify-center text-[#00DF8F]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            Your email address is verified. Next, set up your workspace: connect a server and add your first project.
          </p>
          <button type="button" onClick={() => navigate('/onboarding', { replace: true })} className={authPrimaryBtn}>
            <span>Continue to setup</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <p className="text-[13px] text-zinc-500" role="status">Taking you there in 3 seconds…</p>
        </div>
      ) : (
        <div className="space-y-7">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300 shrink-0">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-[15px] text-zinc-400 leading-relaxed pt-1.5">
              {errorMessage || 'This email confirmation link is invalid or has already expired.'}
            </p>
          </div>

          <form onSubmit={handleResend} className="space-y-4 pt-6 border-t border-white/[0.07]">
            <div>
              <label htmlFor="confirm-resend-email" className={authLabel}>
                Get a new confirmation link
              </label>
              <input
                id="confirm-resend-email"
                type="email"
                autoComplete="email"
                required
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="The email you signed up with"
                className={authInput}
              />
            </div>
            <button type="submit" disabled={isResending} className={authPrimaryBtn}>
              {isResending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending…</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Resend confirmation email</span>
                </>
              )}
            </button>
            {resendSent && <AuthAlert tone="success">A new confirmation email is on its way. Please check your inbox.</AuthAlert>}
          </form>

          <Link to="/login" className={authSecondaryBtn}>
            Return to sign in
          </Link>
        </div>
      )}
    </AuthShell>
  )
}
