import { useState } from 'react'
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react'

/**
 * Second sign-in step for accounts with two-factor sign-in: a 6-digit code from the
 * authenticator app, or one of the recovery codes. onSubmit(code) should throw on a wrong code.
 */
export function MfaCodeForm({ onSubmit, onCancel }) {
  const [code, setCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit(code.trim())
    } catch (err) {
      setError(err?.message || 'That code did not work. Please try again.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 w-full">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/40 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-[#005459] dark:text-teal-400" />
        </div>
        <div>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Two-factor sign-in</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
            {useRecovery
              ? 'Enter one of the recovery codes you saved. Each code works once.'
              : 'Enter the 6-digit code from your authenticator app.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <input
        autoFocus
        value={code}
        onChange={(e) => setCode(useRecovery ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode={useRecovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        placeholder={useRecovery ? 'xxxxx-xxxxx' : '123456'}
        aria-label={useRecovery ? 'Recovery code' : 'Authentication code'}
        className="w-full h-11 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-center font-mono text-lg tracking-[0.3em] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#005459]"
      />

      <button
        type="submit"
        disabled={busy || (useRecovery ? code.trim().length < 10 : code.length !== 6)}
        className="w-full h-10 rounded-lg bg-[#005459] hover:bg-[#004246] text-white font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>Verify and sign in</span>
      </button>

      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() => {
            setUseRecovery(!useRecovery)
            setCode('')
            setError(null)
          }}
          className="text-[#005459] dark:text-teal-400 font-semibold hover:underline cursor-pointer"
        >
          {useRecovery ? 'Use the authenticator app' : 'Use a recovery code'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer">
            Start over
          </button>
        )}
      </div>
    </form>
  )
}
