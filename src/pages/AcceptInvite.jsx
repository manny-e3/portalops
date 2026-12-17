import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, Shield } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AuthAlert, AuthShell, authHint, authInput, authLabel, authLink, authPrimaryBtn } from '../components/AuthShell'

export function AcceptInvite() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { acceptInvite } = useAuth()

  const token = searchParams.get('token') || ''
  const emailParam = searchParams.get('email') || ''
  const roleParam = searchParams.get('role') || 'Deployer'
  const orgParam = searchParams.get('org') || 'Engineering Organization'
  const inviterParam = searchParams.get('inviter') || 'Super Admin'

  const [name, setName] = useState(emailParam ? emailParam.split('@')[0] : '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMessage('Password must be at least 8 characters and contain both letters and numbers.')
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await acceptInvite({
        token,
        name,
        password,
        email: emailParam,
        role: roleParam,
        organizationName: orgParam
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setErrorMessage(err.message || 'Failed to accept invitation. Please verify your link.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      docTitle="Join your team"
      title={`Join ${orgParam}`}
      subtitle={
        <>
          <span className="inline-flex items-center gap-1.5 mb-2 px-2.5 py-1 rounded-full border border-[#00DF8F]/25 bg-[#00DF8F]/[0.07] text-[#7AF2C4] text-[13px]">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Invited as {roleParam}
          </span>
          <span className="block">
            <strong className="text-white font-medium">{inviterParam}</strong> invited you to deploy with them on PortalOps.
          </span>
        </>
      }
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/login" className={authLink}>
            Sign in
          </Link>
        </span>
      }
    >
      <AuthAlert id="invite-error">{errorMessage}</AuthAlert>

      <form onSubmit={handleSubmit} className="space-y-5" aria-describedby={errorMessage ? 'invite-error' : undefined}>
        <div>
          <label htmlFor="invite-email" className={authLabel}>
            Email address
          </label>
          <input id="invite-email" type="email" disabled value={emailParam} className={authInput} />
        </div>

        <div>
          <label htmlFor="invite-name" className={authLabel}>
            Your name
          </label>
          <input
            id="invite-name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jordan Lee"
            className={authInput}
          />
        </div>

        <div>
          <label htmlFor="invite-password" className={authLabel}>
            Choose a password
          </label>
          <div className="relative">
            <input
              id="invite-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby="invite-password-hint"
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
          <p id="invite-password-hint" className={authHint}>At least 8 characters, with letters and numbers.</p>
        </div>

        <div>
          <label htmlFor="invite-confirm" className={authLabel}>
            Confirm password
          </label>
          <input
            id="invite-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={authInput}
          />
        </div>

        <button type="submit" disabled={isSubmitting} className={authPrimaryBtn}>
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Joining workspace…</span>
            </>
          ) : (
            <>
              <span>Join workspace</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  )
}
