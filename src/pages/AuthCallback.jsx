import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { SlipwayLogo } from '../components/SlipwayLogo'
import { MfaCodeForm } from '../components/MfaCodeForm'

export function AuthCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithOAuthCode, verifyMfa } = useAuth()
  const [error, setError] = useState(null)
  const [mfaToken, setMfaToken] = useState(null)
  const startedRef = useRef(false)
  const provider = searchParams.get('provider') === 'github' ? 'github' : 'google'
  const providerLabel = provider === 'github' ? 'GitHub' : 'Google'

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    const errParam = searchParams.get('error')
    if (errParam) {
      setError(errParam)
      return
    }

    const code = searchParams.get('code')
    if (!code) {
      setError(`Missing authentication code from ${providerLabel}.`)
      return
    }

    loginWithOAuthCode(provider, code)
      .then((result) => {
        if (result?.mfaRequired) setMfaToken(result.mfaToken)
        else navigate('/dashboard', { replace: true })
      })
      .catch((err) => {
        setError(err?.message || `Unable to complete ${providerLabel} sign-in. Please try again.`)
      })
  }, [searchParams, loginWithOAuthCode, navigate, provider, providerLabel])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-[#0D1117] px-4 text-zinc-900 dark:text-zinc-100">
      <div className="mb-6 flex items-center gap-2.5">
        <SlipwayLogo size="md" />
        <span className="font-bold text-xl tracking-tight">PortalOps</span>
      </div>

      {mfaToken && !error ? (
        <div className="w-full max-w-sm p-6 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
          <MfaCodeForm
            onSubmit={async (code) => {
              try {
                await verifyMfa(mfaToken, code)
                navigate('/dashboard', { replace: true })
              } catch (err) {
                if (err?.code === 'MFA_CHALLENGE_EXPIRED' || err?.status === 429) setError(err.message)
                else throw err
              }
            }}
          />
        </div>
      ) : error ? (
        <div className="w-full max-w-md p-5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-rose-700 dark:text-rose-400 text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center h-10 px-5 rounded-lg bg-[#005459] hover:bg-[#004246] text-white text-xs font-semibold transition-colors"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3 text-sm text-zinc-600 dark:text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#005459] dark:text-teal-400" />
          <span>Completing {providerLabel} sign-in...</span>
        </div>
      )}
    </div>
  )
}
