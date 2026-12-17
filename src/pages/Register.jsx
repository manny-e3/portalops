import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { API_BASE, api } from '../services/api'
import { CheckCircle2, Eye, EyeOff, Loader2, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  AuthAlert,
  AuthDivider,
  AuthShell,
  OAuthButtons,
  authFieldError,
  authHint,
  authInput,
  authLabel,
  authLink,
  authPrimaryBtn,
  authSecondaryBtn,
} from '../components/AuthShell'
import { useToast } from '../context/ToastContext'
import { checkDisposableEmail } from '../utils/disposableEmail'

export function Register() {
  const navigate = useNavigate()
  const { register, resendConfirmation, isAuthenticated, isEmailVerified } = useAuth()
  const { showToast } = useToast()

  const [name, setName] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(true)
  const [errorMessage, setErrorMessage] = useState(null)
  const [emailError, setEmailError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registrationSuccess, setRegistrationSuccess] = useState(false)
  const [isResending, setIsResending] = useState(false)
  // Set by platform owners: open, invite_only or closed. Until it loads, the form is shown.
  const [registrationMode, setRegistrationMode] = useState('open')

  useEffect(() => {
    let live = true
    api('/auth/registration')
      .then((res) => live && res?.mode && setRegistrationMode(res.mode))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const handleEmailChange = (val) => {
    setEmail(val)
    if (!val.trim()) {
      setEmailError(null)
      return
    }
    const check = checkDisposableEmail(val)
    if (check.isDisposable) {
      setEmailError(check.message)
    } else {
      setEmailError(null)
    }
  }

  const handleEmailBlur = () => {
    if (email.trim()) {
      const check = checkDisposableEmail(email)
      if (check.isDisposable) {
        setEmailError(check.message)
      } else {
        setEmailError(null)
      }
    }
  }

  // Redirect if already authenticated AND email is verified
  useEffect(() => {
    if (isAuthenticated && isEmailVerified && !isSubmitting && !registrationSuccess) {
      navigate('/onboarding', { replace: true })
    }
  }, [isAuthenticated, isEmailVerified, isSubmitting, registrationSuccess, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    const check = checkDisposableEmail(email)
    if (check.isDisposable) {
      setEmailError(check.message)
      setErrorMessage(check.message)
      return
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMessage('Password must be at least 8 characters, with a letter and a number.')
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify your password.')
      return
    }

    if (!agreeTerms) {
      setErrorMessage('Please accept the Terms of Service to create your workspace.')
      return
    }

    setIsSubmitting(true)
    try {
      await register({
        name,
        organizationName,
        email,
        password
      })

      setRegistrationSuccess(true)
      showToast({
        type: 'success',
        title: 'Account Created',
        message: `Confirmation email sent to ${email}. Please confirm your email to continue.`,
        duration: 7000,
      })
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create workspace account. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    setIsResending(true)
    try {
      await resendConfirmation(email)
      showToast({
        type: 'success',
        title: 'Confirmation Email Sent',
        message: `A fresh confirmation link has been sent to ${email}.`,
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

  const handleGoogleLogin = () => {
    setErrorMessage(null)
    setEmailError(null)
    window.location.href = `${API_BASE}/auth/google`
  }

  const handleGitHubLogin = () => {
    setErrorMessage(null)
    setEmailError(null)
    window.location.href = `${API_BASE}/auth/github`
  }

  const title = registrationSuccess
    ? 'Confirm your email'
    : registrationMode !== 'open'
      ? registrationMode === 'invite_only'
        ? 'Sign-up is by invitation'
        : 'Sign-up is closed'
      : 'Create your workspace'

  return (
    <AuthShell
      docTitle="Sign up"
      title={title}
      subtitle={
        registrationSuccess || registrationMode !== 'open' ? null : (
          <>
            14-day trial, no card needed. Already have an account?{' '}
            <Link to="/login" className={authLink}>
              Log in
            </Link>
          </>
        )
      }
    >
      {registrationSuccess ? (
        <div className="space-y-6">
          <div className="w-12 h-12 rounded-full bg-[#00DF8F]/10 border border-[#00DF8F]/30 flex items-center justify-center text-[#00DF8F]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            We sent a confirmation link to <strong className="text-white font-medium break-all">{email}</strong>. Open it to verify your email and get into your workspace.
          </p>
          <div className="space-y-3">
            <button type="button" disabled={isResending} onClick={handleResend} className={authPrimaryBtn}>
              {isResending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Resending link…</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Resend confirmation email</span>
                </>
              )}
            </button>
            <Link to="/login" className={authSecondaryBtn}>
              Return to sign in
            </Link>
          </div>
        </div>
      ) : registrationMode !== 'open' ? (
        <div className="space-y-6">
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            {registrationMode === 'invite_only'
              ? 'New accounts are made by invitation only. Ask an admin of your team\'s workspace to invite you; the invitation email has a link to set up your account.'
              : 'We are not taking new sign-ups at the moment. If you already have an account, you can sign in as usual.'}
          </p>
          <div className="space-y-3">
            <Link to="/login" className={authPrimaryBtn}>
              Sign in
            </Link>
            <Link to="/contact" className={authSecondaryBtn}>
              Contact us
            </Link>
          </div>
        </div>
      ) : (
        <>
          <AuthAlert id="register-error">{errorMessage}</AuthAlert>

          <form onSubmit={handleSubmit} className="space-y-5" aria-describedby={errorMessage ? 'register-error' : undefined}>
            <div>
              <label htmlFor="register-name" className={authLabel}>
                Your name
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Mercer"
                className={authInput}
              />
            </div>

            <div>
              <label htmlFor="register-org" className={authLabel}>
                Workspace name
              </label>
              <input
                id="register-org"
                type="text"
                autoComplete="organization"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Acme Dev Studio"
                aria-describedby="register-org-hint"
                className={authInput}
              />
              <p id="register-org-hint" className={authHint}>Usually your company or team. You can rename it later.</p>
            </div>

            <div>
              <label htmlFor="register-email" className={authLabel}>
                Work email
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                onBlur={handleEmailBlur}
                placeholder="name@company.com"
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? 'register-email-error' : undefined}
                className={authInput}
              />
              {emailError && (
                <p id="register-email-error" className={authFieldError}>
                  {emailError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="register-password" className={authLabel}>
                  Password
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ characters, a letter and a number"
                    className={`${authInput} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="register-confirm" className={authLabel}>
                  Confirm password
                </label>
                <input
                  id="register-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Type it again"
                  className={authInput}
                />
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <input
                id="terms"
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-[3px] w-4 h-4 rounded border-white/20 bg-transparent accent-[#00DF8F] cursor-pointer"
              />
              <label htmlFor="terms" className="text-[14px] text-zinc-400 select-none leading-relaxed">
                I agree to the{' '}
                <Link to="/terms" target="_blank" rel="noopener noreferrer" className={authLink} onClick={(e) => e.stopPropagation()}>
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" className={authLink} onClick={(e) => e.stopPropagation()}>
                  Privacy Policy
                </Link>
              </label>
            </div>

            <button type="submit" disabled={isSubmitting} className={authPrimaryBtn}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Creating workspace…</span>
                </>
              ) : (
                <span>Create account</span>
              )}
            </button>
          </form>

          <AuthDivider>or sign up with</AuthDivider>
          <OAuthButtons onGoogle={handleGoogleLogin} onGitHub={handleGitHubLogin} />
        </>
      )}
    </AuthShell>
  )
}
