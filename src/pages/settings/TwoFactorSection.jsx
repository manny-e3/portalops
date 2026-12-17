import { useEffect, useState } from 'react'
import { CheckCircle2, Copy, ShieldCheck, ShieldOff } from 'lucide-react'
import { Alert, Badge, Button, Panel, Spinner, inputClass, cx } from '../../components/app/ui'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

/** Groups a base32 secret in fours so it is easier to type into an app. */
const grouped = (secret) => secret.replace(/(.{4})/g, '$1 ').trim()

function RecoveryCodes({ codes, onDone }) {
  const { addToast } = useToast()
  const text = codes.join('\n')
  return (
    <Alert tone="warn" title="Save your recovery codes now">
      <p>Each code signs you in once if you lose your phone. They won't be shown again.</p>
      <div className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[13.5px] text-app-fg">
        {codes.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          icon={Copy}
          onClick={() => {
            navigator.clipboard?.writeText(text)
            addToast({ title: 'Copied', desc: 'Recovery codes copied to clipboard', type: 'success' })
          }}
        >
          Copy
        </Button>
        <Button size="sm" tone="primary" onClick={onDone}>
          I've saved them
        </Button>
      </div>
    </Alert>
  )
}

/** Profile card: turn two-factor sign-in (authenticator app) on or off, and renew recovery codes. */
export function TwoFactorSection() {
  const { user, isSuperAdmin, refreshUser } = useAuth()
  const { addToast } = useToast()
  const [status, setStatus] = useState(null)
  const [setup, setSetup] = useState(null) // { secret, otpauthUrl } while setting up
  const [codes, setCodes] = useState(null) // recovery codes, shown once
  const [mode, setMode] = useState(null) // 'disable' | 'regenerate'
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const load = () =>
    api('/auth/mfa')
      .then(setStatus)
      .catch((err) => setError(err.message))

  useEffect(() => {
    load()
  }, [])

  const run = async (fn) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const startSetup = () => run(async () => setSetup(await api('/auth/mfa/setup', { method: 'POST' })))

  const enable = () =>
    run(async () => {
      const res = await api('/auth/mfa/enable', { method: 'POST', body: { code } })
      setSetup(null)
      setCode('')
      setCodes(res.recoveryCodes)
      addToast({ title: 'Two-factor sign-in is on', desc: 'You will be asked for a code when you sign in.', type: 'success' })
      await load()
      await refreshUser()
    })

  const confirmMode = () =>
    run(async () => {
      if (mode === 'disable') {
        await api('/auth/mfa/disable', { method: 'POST', body: { code } })
        addToast({ title: 'Two-factor sign-in is off', desc: 'Only your password is needed now.', type: 'success' })
        await refreshUser()
      } else {
        const res = await api('/auth/mfa/recovery-codes', { method: 'POST', body: { code } })
        setCodes(res.recoveryCodes)
      }
      setMode(null)
      setCode('')
      await load()
    })

  const codeInput = (
    <input
      value={code}
      onChange={(e) => setCode(e.target.value.trim().slice(0, 20))}
      placeholder="123456"
      inputMode="numeric"
      autoComplete="one-time-code"
      aria-label="Authentication code"
      className={cx(inputClass, 'w-[160px] text-center font-mono tracking-[0.2em]')}
    />
  )

  return (
    <Panel
      title="Two-factor sign-in"
      description="Ask for a code from an authenticator app (Google Authenticator, 1Password, Authy…) after your password."
      actions={
        status && (
          <Badge tone={status.enabled ? 'ok' : 'neutral'} icon={status.enabled ? ShieldCheck : ShieldOff}>
            {status.enabled ? 'On' : 'Off'}
          </Badge>
        )
      }
      bodyClassName="p-5 space-y-4"
    >
      {isSuperAdmin && status && !status.enabled && (
        <Alert tone="warn">You have a platform role. The platform console stays locked until two-factor sign-in is on.</Alert>
      )}

      {error && <Alert tone="err">{error}</Alert>}

      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

      {!status && !error && <Spinner />}

      {status && !status.enabled && !setup && (
        <Button tone="primary" loading={busy} onClick={startSetup}>
          Set up two-factor sign-in
        </Button>
      )}

      {setup && (
        <ol className="max-w-[560px] list-decimal pl-5 space-y-4 text-[13.5px] text-app-fg">
          <li>
            In your authenticator app, add an account with this key (time-based):
            <div className="mt-2 flex items-center gap-2">
              <code className="px-2.5 py-1.5 rounded-md bg-app-raised border border-app-line font-mono text-[13.5px] text-app-fg select-all">{grouped(setup.secret)}</code>
              <Button
                size="icon"
                icon={Copy}
                aria-label="Copy setup key"
                onClick={() => {
                  navigator.clipboard?.writeText(setup.secret)
                  addToast({ title: 'Copied', desc: 'Setup key copied', type: 'success' })
                }}
              />
            </div>
            <div className="mt-1.5 text-[12.5px] text-app-muted">
              On this phone?{' '}
              <a href={setup.otpauthUrl} className="text-app-accent-text underline">
                Open it in your app
              </a>
              . Account: {user?.email}
            </div>
          </li>
          <li>
            Enter the 6-digit code it shows:
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {codeInput}
              <Button tone="primary" icon={CheckCircle2} loading={busy} disabled={busy || code.length !== 6} onClick={enable}>
                Turn on
              </Button>
              <Button
                onClick={() => {
                  setSetup(null)
                  setCode('')
                }}
              >
                Cancel
              </Button>
            </div>
          </li>
        </ol>
      )}

      {status?.enabled && !mode && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] text-app-muted">
            {status.recoveryCodesLeft} recovery code{status.recoveryCodesLeft === 1 ? '' : 's'} left
            {status.enabledAt && ` · on since ${new Date(status.enabledAt).toLocaleDateString()}`}
          </span>
          <Button
            size="sm"
            onClick={() => {
              setMode('regenerate')
              setError(null)
            }}
          >
            New recovery codes
          </Button>
          <Button
            size="sm"
            tone="danger"
            onClick={() => {
              setMode('disable')
              setError(null)
            }}
          >
            Turn off
          </Button>
        </div>
      )}

      {mode && (
        <div className="space-y-2">
          <p className="text-[13.5px] text-app-fg">
            {mode === 'disable'
              ? 'Enter a code from your app (or a recovery code) to turn two-factor sign-in off.'
              : 'Enter a code from your app to get 10 new recovery codes. The old ones stop working.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {codeInput}
            <Button tone={mode === 'disable' ? 'danger' : 'primary'} loading={busy} disabled={busy || code.length < 6} onClick={confirmMode}>
              {mode === 'disable' ? 'Turn off' : 'Get new codes'}
            </Button>
            <Button
              onClick={() => {
                setMode(null)
                setCode('')
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}
