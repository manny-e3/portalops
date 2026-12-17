import { useEffect, useState } from 'react'
import { Zap, Copy, Check } from 'lucide-react'
import { api } from '../services/api'
import { Modal, Button, Field, Alert, Mono, CodeBlock, inputClass, selectClass, textareaClass, cx } from './app/ui'

// Brand marks kept for callers that still import them.
export function WindowsLogo({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 88 88" fill="currentColor" aria-hidden="true">
      <path d="M0 12.402l35.687-4.86.016 34.423-35.67.202zm35.67 33.529l.028 34.453L.028 75.48.016 46.134zM39.73 6.942L87.527.027l.016 39.807-47.813.16zM87.543 45.928l-.016 42.045-47.797-6.73-.016-35.39z" />
    </svg>
  )
}

export function LinuxLogo({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m4 17 6-6-6-6" />
      <path d="M12 19h8" />
    </svg>
  )
}

/** The setup script URL. It is served under /api/ so it works behind the frontend's proxy too. */
export const setupCommandFor = (token) => `curl -fsSL ${window.location.origin}/api/v1/setup/${token}.sh | bash`

/** Copies text and says so for a moment. */
export function CopyText({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      size="sm"
      tone="ghost"
      icon={copied ? Check : Copy}
      onClick={() => {
        navigator.clipboard?.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      {copied ? 'Copied' : label}
    </Button>
  )
}

/** What a connection test found, or why it failed. `result` is { ok, whoami, gitVersion, freeDiskMb, fingerprint } or { ok: false, message }. */
export function ConnectionResult({ result }) {
  if (!result) return null
  if (!result.ok) {
    return (
      <Alert tone="err" title="Connection failed">
        {result.message}
      </Alert>
    )
  }
  return (
    <Alert tone="ok" title={`Connected${result.whoami ? ` as ${result.whoami}` : ''}`}>
      <ul className="mt-1 space-y-0.5">
        <li>{result.gitVersion ? result.gitVersion : 'git was not found on the server. Deploys need it; install git before the first deploy.'}</li>
        {result.freeDiskMb != null && <li>{(result.freeDiskMb / 1024).toFixed(1)} GB free in the home folder</li>}
        {result.fingerprint && (
          <li className="break-all">
            Host key <Mono>{result.fingerprint}</Mono>
          </li>
        )}
      </ul>
    </Alert>
  )
}

/**
 * Edits a saved server (or adds one, when `serverToEdit` is null). The stored key or password is never
 * shown; leave the credential fields empty to keep it.
 */
export function AddServerModal({ isOpen, onClose, onSaveServer, serverToEdit = null }) {
  const editing = Boolean(serverToEdit)
  const [form, setForm] = useState({ name: '', host: '', port: '22', username: 'portalops', authType: 'KEY', secret: '', passphrase: '' })
  const [replaceCredentials, setReplaceCredentials] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!isOpen) return
    setForm({
      name: serverToEdit?.name ?? '',
      host: serverToEdit?.host ?? '',
      port: String(serverToEdit?.port ?? 22),
      username: serverToEdit?.username ?? 'portalops',
      authType: serverToEdit?.authType ?? 'KEY',
      secret: '',
      passphrase: '',
    })
    setReplaceCredentials(!serverToEdit)
    setTestResult(null)
    setError(null)
  }, [isOpen, serverToEdit])

  if (!isOpen) return null

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setTestResult(null)
  }

  const connection = {
    host: form.host.trim(),
    port: Number(form.port) || 22,
    username: form.username.trim(),
  }
  const changedConnection =
    editing && (connection.host !== serverToEdit.host || connection.port !== serverToEdit.port || connection.username !== serverToEdit.username)
  const hasNewSecret = replaceCredentials && form.secret.trim() !== ''

  // With new credentials we try them as typed; otherwise the saved server is tested as stored.
  const testsTypedValues = hasNewSecret
  const canTest = testsTypedValues ? connection.host && connection.username : editing && !changedConnection

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = testsTypedValues
        ? await api('/servers/test-connection', {
            method: 'POST',
            body: { ...connection, authType: form.authType, secret: form.authType === 'KEY' ? form.secret.trim() : form.secret, ...(form.authType === 'KEY' && form.passphrase && { passphrase: form.passphrase }) },
          })
        : await api(`/servers/${serverToEdit.id}/test`, { method: 'POST' })
      setTestResult({ ok: true, ...res })
    } catch (err) {
      setTestResult({ ok: false, message: err.message })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !connection.host || !connection.username) {
      setError('Name, host and user are required.')
      return
    }
    if (!editing && !hasNewSecret) {
      setError(form.authType === 'KEY' ? 'Paste the private key.' : 'Enter the password.')
      return
    }

    const body = editing
      ? Object.fromEntries(
          Object.entries({ name: form.name.trim(), ...connection }).filter(([k, v]) => v !== serverToEdit[k]),
        )
      : { name: form.name.trim(), ...connection }
    if (hasNewSecret) {
      body.authType = form.authType
      body.secret = form.authType === 'KEY' ? form.secret.trim() : form.secret
      if (form.authType === 'KEY') body.passphrase = form.passphrase ? form.passphrase : editing ? null : undefined
      if (body.passphrase === undefined) delete body.passphrase
    }
    if (editing && Object.keys(body).length === 0) {
      onClose()
      return
    }

    setSaving(true)
    try {
      const saved = editing ? await api(`/servers/${serverToEdit.id}`, { method: 'PATCH', body }) : await api('/servers', { method: 'POST', body })
      onSaveServer?.(saved)
      onClose()
    } catch (err) {
      const fields = Array.isArray(err.details?.fields) ? err.details.fields.map((f) => `${f.field?.replace(/^body\./, '')}: ${f.message}`).join(' · ') : ''
      setError(fields ? `${err.message} (${fields})` : err.message || 'Could not save the server.')
    } finally {
      setSaving(false)
    }
  }

  const awaitingScript = editing && serverToEdit.setupToken && !serverToEdit.setupCompletedAt

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      title={editing ? `Edit ${serverToEdit.name}` : 'Add server'}
      description={editing ? 'Change how PortalOps connects. Moving to another host or port forgets the pinned host key.' : 'Connect a server with an SSH key or password.'}
      footer={
        <>
          <Button icon={Zap} loading={testing} disabled={!canTest} onClick={handleTest} title={canTest ? undefined : 'Save the new host, port or user first, or enter credentials to test them'}>
            Test connection
          </Button>
          <div className="flex-1" />
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" type="submit" form="server-form" loading={saving}>
            {editing ? 'Save changes' : 'Add server'}
          </Button>
        </>
      }
    >
      <form id="server-form" onSubmit={handleSubmit} className="space-y-5">
        {error && <Alert tone="err">{error}</Alert>}

        <Field label="Name">{(id) => <input id={id} className={inputClass} value={form.name} onChange={set('name')} placeholder="web-prod-01" required maxLength={191} />}</Field>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_1fr] gap-4">
          <Field label="Host or IP">{(id) => <input id={id} className={inputClass} value={form.host} onChange={set('host')} placeholder="203.0.113.10" required spellCheck={false} />}</Field>
          <Field label="SSH port">{(id) => <input id={id} className={inputClass} type="number" min={1} max={65535} value={form.port} onChange={set('port')} required />}</Field>
          <Field label="User">{(id) => <input id={id} className={inputClass} value={form.username} onChange={set('username')} placeholder="portalops" required spellCheck={false} />}</Field>
        </div>

        {editing && serverToEdit.publicKey && (
          <div className="rounded-lg border border-app-line p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px] font-medium text-app-fg">PortalOps public key for this server</div>
              <CopyText text={serverToEdit.publicKey} label="Copy key" />
            </div>
            <CodeBlock className="whitespace-pre-wrap break-all">{serverToEdit.publicKey}</CodeBlock>
            <p className="text-[12.5px] text-app-subtle">
              It must be in <Mono>~{form.username || 'portalops'}/.ssh/authorized_keys</Mono> on the server.
            </p>
            {awaitingScript && (
              <>
                <div className="pt-2 flex items-center justify-between gap-2">
                  <div className="text-[13px] font-medium text-app-fg">Setup script (Linux, run as root)</div>
                  <CopyText text={setupCommandFor(serverToEdit.setupToken)} label="Copy command" />
                </div>
                <CodeBlock className="whitespace-pre-wrap break-all">{setupCommandFor(serverToEdit.setupToken)}</CodeBlock>
              </>
            )}
          </div>
        )}

        <div className="space-y-4">
          {editing && (
            <label className="flex items-center gap-2 text-[13.5px] text-app-fg cursor-pointer">
              <input type="checkbox" checked={replaceCredentials} onChange={(e) => setReplaceCredentials(e.target.checked)} className="accent-app-accent w-4 h-4" />
              Replace the stored {serverToEdit.authType === 'KEY' ? 'key' : 'password'}
            </label>
          )}
          {replaceCredentials && (
            <div className={cx('space-y-4', editing && 'pl-6')}>
              <Field label="Sign in with">
                {(id) => (
                  <select id={id} className={selectClass} value={form.authType} onChange={set('authType')}>
                    <option value="KEY">Private key</option>
                    <option value="PASSWORD">Password</option>
                  </select>
                )}
              </Field>
              {form.authType === 'KEY' ? (
                <>
                  <Field label="Private key" hint="PEM or OpenSSH format. Encrypted with AES-256-GCM before it is stored.">
                    {(id, describedBy) => (
                      <textarea
                        id={id}
                        aria-describedby={describedBy}
                        rows={5}
                        className={cx(textareaClass, 'font-mono text-[12.5px]')}
                        value={form.secret}
                        onChange={set('secret')}
                        placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                        spellCheck={false}
                      />
                    )}
                  </Field>
                  <Field label="Key passphrase" optional>
                    {(id) => <input id={id} type="password" className={inputClass} value={form.passphrase} onChange={set('passphrase')} autoComplete="off" />}
                  </Field>
                </>
              ) : (
                <Field label="Password" hint="Encrypted with AES-256-GCM before it is stored.">
                  {(id, describedBy) => <input id={id} aria-describedby={describedBy} type="password" className={inputClass} value={form.secret} onChange={set('secret')} autoComplete="new-password" />}
                </Field>
              )}
            </div>
          )}
        </div>

        {changedConnection && !hasNewSecret && (
          <p className="text-[12.5px] text-app-subtle">The test uses the saved settings. Save first to test the new host, port or user.</p>
        )}
        <ConnectionResult result={testResult} />
      </form>
    </Modal>
  )
}
