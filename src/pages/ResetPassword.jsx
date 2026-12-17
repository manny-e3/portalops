import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AuthAlert, AuthShell, authInput, authLabel, authPrimaryBtn, authSecondaryBtn } from '../components/AuthShell'

export function ResetPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const { verifyResetToken, resetPassword } = useAuth()

  const [verifying, setVerifying] = useState(true)
  const [tokenValid, setTokenValid] = useState(false)
  const [userEmail, setUserEmail] = useState('')
  const [verifyError, setVerifyError] = useState(null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  // Verify token on mount
  useEffect(() => {
    let isMounted = true

    async function checkToken() {
      if (!token) {
        if (isMounted) {
          setVerifyError('Missing password reset token. Please request a new link.')
          setVerifying(false)
        }
        return
      }

      try {
        const res = await verifyResetToken(token)
        if (isMounted) {
          setTokenValid(true)
          if (res?.email) setUserEmail(res.email)
        }
      } catch (err) {
        if (isMounted) {
          setVerifyError(err.message || 'This password reset link is invalid or has expired.')
        }
      } finally {
        if (isMounted) setVerifying(false)
      }
    }

    checkToken()
    return () => {
      isMounted = false
    }
  }, [token, verifyResetToken])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setErrorMessage('Password must be at least 8 characters, with a letter and a number.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await resetPassword({
        token,
        newPassword,
      })
      setIsSuccess(true)
    } catch (err) {
      setErrorMessage(err.message || 'Failed to reset password. The link may have expired.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const title = verifying ? 'Checking your link' : isSuccess ? 'Password updated' : !tokenValid ? 'This link doesn’t work' : 'Choose a new password'
  const eyeBtn = 'absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer'

  return (
    <AuthShell
      docTitle="Choose a new password"
      title={title}
      subtitle={
        !verifying && !isSuccess && tokenValid ? (
          userEmail ? (
            <>
              For <strong className="text-white font-medium break-all">{userEmail}</strong>
            </>
          ) : (
            'Choose a password with at least 8 characters, including a letter and a number.'
          )
        ) : null
      }
    >
      {verifying ? (
        <div className="py-10 flex items-center gap-3 text-[15px] text-zinc-400" role="status">
          <Loader2 className="w-5 h-5 animate-spin text-[#00DF8F]" aria-hidden="true" />
          Verifying your reset link…
        </div>
      ) : isSuccess ? (
        <div className="space-y-6">
          <div className="w-12 h-12 rounded-full bg-[#00DF8F]/10 border border-[#00DF8F]/30 flex items-center justify-center text-[#00DF8F]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">Your password has been updated. All existing active sessions have been signed out.</p>
          <Link to="/login" className={authPrimaryBtn}>
            Sign in with new password
          </Link>
        </div>
      ) : !tokenValid ? (
        <div className="space-y-6">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            {verifyError || 'This password reset link is invalid or has expired. Password reset links expire after 60 minutes.'}
          </p>
          <div className="space-y-3">
            <Link to="/forgot-password" className={authPrimaryBtn}>
              Request a new link
            </Link>
            <Link to="/login" className={authSecondaryBtn}>
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          <AuthAlert id="reset-error">{errorMessage}</AuthAlert>
          <form onSubmit={handleSubmit} className="space-y-5" aria-describedby={errorMessage ? 'reset-error' : undefined}>
            <div>
              <label htmlFor="reset-new" className={authLabel}>
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-new"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (errorMessage) setErrorMessage(null)
                  }}
                  placeholder="8+ characters, a letter and a number"
                  className={`${authInput} pr-12`}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className={eyeBtn} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="reset-confirm" className={authLabel}>
                Confirm new password
              </label>
              <div className="relative">
                <input
                  id="reset-confirm"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (errorMessage) setErrorMessage(null)
                  }}
                  placeholder="Type it again"
                  className={`${authInput} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className={eyeBtn}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isSubmitting || !newPassword || !confirmPassword} className={authPrimaryBtn}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Updating password…</span>
                </>
              ) : (
                <span>Update password</span>
              )}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  )
}
