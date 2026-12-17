import { useState, useEffect } from 'react'
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom'
import { API_BASE } from '../services/api'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { MfaCodeForm } from '../components/MfaCodeForm'
import { useAuth } from '../context/AuthContext'
import { AuthAlert, AuthDivider, AuthShell, OAuthButtons, authInput, authLabel, authLink, authPrimaryBtn } from '../components/AuthShell'

export function SignIn() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, verifyMfa, isAuthenticated } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberSession, setRememberSession] = useState(true)
  const [searchParams] = useSearchParams()
  const [errorMessage, setErrorMessage] = useState(() => searchParams.get('error'))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mfaToken, setMfaToken] = useState(null)

  const from = location.state?.from?.pathname || '/dashboard'

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true })
    }
  }, [isAuthenticated, navigate, from])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      const result = await login({
        email,
        password,
      })
      if (result?.mfaRequired) {
        setMfaToken(result.mfaToken)
        setPassword('')
        return
      }
      navigate(from, { replace: true })
    } catch (err) {
      setErrorMessage(err.message || 'Invalid email or password. Please verify your credentials.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMfa = async (code) => {
    try {
      await verifyMfa(mfaToken, code)
      navigate(from, { replace: true })
    } catch (err) {
      // An expired or used-up challenge means starting again from the password.
      if (err?.code === 'MFA_CHALLENGE_EXPIRED' || err?.status === 429) {
        setMfaToken(null)
        setErrorMessage(err.message)
        return
      }
      throw err
    }
  }

  const handleGoogleLogin = () => {
    setErrorMessage(null)
    window.location.href = `${API_BASE}/auth/google`
  }

  const handleGitHubLogin = () => {
    setErrorMessage(null)
    window.location.href = `${API_BASE}/auth/github`
  }

  return (
    <AuthShell
      docTitle="Log in"
      title={mfaToken ? null : 'Welcome back'}
      subtitle={
        mfaToken ? null : (
          <>
            New to PortalOps?{' '}
            <Link to="/register" className={authLink}>
              Create an account
            </Link>
          </>
        )
      }
    >
      <AuthAlert id="signin-error">{errorMessage}</AuthAlert>

      {mfaToken ? (
        <div className="dark">
          <MfaCodeForm onSubmit={handleMfa} onCancel={() => setMfaToken(null)} />
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-5" aria-describedby={errorMessage ? 'signin-error' : undefined}>
            <div>
              <label htmlFor="signin-email" className={authLabel}>
                Email
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                aria-invalid={errorMessage ? true : undefined}
                className={authInput}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="signin-password" className="block text-[14px] font-medium text-zinc-200">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[13px] text-zinc-400 hover:text-white transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={errorMessage ? true : undefined}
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

            <label htmlFor="remember" className="flex items-center gap-2.5 text-[14px] text-zinc-400 cursor-pointer select-none">
              <input
                id="remember"
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-transparent accent-[#00DF8F] cursor-pointer"
              />
              Remember me
            </label>

            <button type="submit" disabled={isSubmitting} className={authPrimaryBtn}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Logging in…</span>
                </>
              ) : (
                <span>Log in</span>
              )}
            </button>
          </form>

          <AuthDivider />

          <OAuthButtons onGoogle={handleGoogleLogin} onGitHub={handleGitHubLogin} />
        </>
      )}
    </AuthShell>
  )
}
