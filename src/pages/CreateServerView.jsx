import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Terminal, KeyRound, Zap, CheckCircle2 } from 'lucide-react'
import { api } from '../services/api'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { CopyText, ConnectionResult, setupCommandFor } from '../components/AddServerModal'
import { PageHeader, Panel, Field, Alert, Button, CodeBlock, Mono, Spinner, Badge, inputClass, selectClass, textareaClass, cx } from '../components/app/ui'

const METHODS = [
  {
    id: 'script',
    icon: Terminal,
    title: 'Setup script',
    badge: 'Recommended',
    text: 'For Linux servers you can sign in to as root. PortalOps makes a key for this server; you run one command that creates the deploy user and authorises the key.',
  },
  {
    id: 'credentials',
    icon: KeyRound,
    title: 'Existing SSH access',
    text: 'Use a user, key or password you already have. Works for any server that accepts SSH, including Windows with OpenSSH.',
  },
]

function formError(err) {
  const fields = Array.isArray(err.details?.fields) ? err.details.fields.map((f) => `${f.field?.replace(/^body\./, '')}: ${f.message}`).join(' · ') : ''
  return fields ? `${err.message} (${fields})` : err.message || 'Something went wrong.'
}

/** Step 2 of the script method: show the command, wait for the script to report back. */
function SetupStep({ server }) {
  const [configured, setConfigured] = useState(Boolean(server.setupCompletedAt))
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null)
  const command = setupCommandFor(server.setupToken)

  useEffect(() => {
    if (configured) return
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const res = await api(`/setup/${server.setupToken}/status`)
        if (res?.configured) setConfigured(true)
      } catch {
        // keep polling; the next tick tries again
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [configured, server.setupToken])

  const test = async () => {
    setTesting(true)
    setResult(null)
    try {
      setResult({ ok: true, ...(await api(`/servers/${server.id}/test`, { method: 'POST' })) })
    } catch (err) {
      setResult({ ok: false, message: err.message })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Panel
        title={`Connect ${server.name}`}
        description={`${server.host}:${server.port}`}
        actions={
          configured ? (
            <Badge tone="ok" icon={CheckCircle2}>
              Script finished
            </Badge>
          ) : (
            <span className="inline-flex items-center gap-2 text-[13px] text-app-muted" role="status">
              <Spinner /> Waiting for the script
            </span>
          )
        }
      >
        <ol className="space-y-6">
          <li>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-medium text-app-fg">1. On the server, run this as root</h3>
              <CopyText text={command} label="Copy command" />
            </div>
            <CodeBlock className="mt-2 whitespace-pre-wrap break-all">{command}</CodeBlock>
            <p className="mt-2 text-[13px] leading-relaxed text-app-muted">
              The script creates the user <Mono>{server.username}</Mono> if it doesn't exist, adds the PortalOps key to its{' '}
              <Mono>authorized_keys</Mono>, and lets it run <Mono>systemctl</Mono>, <Mono>service</Mono>, <Mono>nginx</Mono>, <Mono>pm2</Mono>,{' '}
              <Mono>docker</Mono> and <Mono>certbot</Mono> with sudo. Run without root, it only authorises the key for the current user. Read it first
              if you like: open the URL in a browser.
            </p>
          </li>
          <li>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-medium text-app-fg">Or add the key yourself</h3>
              <CopyText text={server.publicKey} label="Copy key" />
            </div>
            <CodeBlock className="mt-2 whitespace-pre-wrap break-all">{server.publicKey}</CodeBlock>
            <p className="mt-2 text-[13px] text-app-muted">
              Append it to <Mono>~{server.username}/.ssh/authorized_keys</Mono>, then test the connection below.
            </p>
          </li>
          <li>
            <h3 className="text-[14px] font-medium text-app-fg">2. Test the connection</h3>
            <p className="mt-1 text-[13px] text-app-muted">The first successful test pins the server's host key; a different key is refused after that.</p>
            <div className="mt-3 space-y-3">
              <Button icon={Zap} loading={testing} onClick={test} tone={configured ? 'primary' : 'secondary'}>
                Test connection
              </Button>
              <ConnectionResult result={result} />
            </div>
          </li>
        </ol>
      </Panel>
      <div className="flex justify-end gap-2">
        <Button to="/servers" tone={configured || result?.ok ? 'primary' : 'secondary'}>
          {configured || result?.ok ? 'Done' : 'Finish later'}
        </Button>
      </div>
    </div>
  )
}

export function CreateServerView() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { role } = useAuth()
  const [method, setMethod] = useState('script')
  const [form, setForm] = useState({ name: '', host: '', port: '22', username: 'portalops', authType: 'KEY', secret: '', passphrase: '' })
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [created, setCreated] = useState(null)

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setTestResult(null)
  }

  const connection = { host: form.host.trim(), port: Number(form.port) || 22, username: form.username.trim() || 'portalops' }
  const credentials = {
    authType: form.authType,
    secret: form.authType === 'KEY' ? form.secret.trim() : form.secret,
    ...(form.authType === 'KEY' && form.passphrase && { passphrase: form.passphrase }),
  }

  const handleTest = async () => {
    setError(null)
    setTesting(true)
    setTestResult(null)
    try {
      setTestResult({ ok: true, ...(await api('/servers/test-connection', { method: 'POST', body: { ...connection, ...credentials } })) })
    } catch (err) {
      setTestResult({ ok: false, message: err.status === 400 ? formError(err) : err.message })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !connection.host) {
      setError('Enter a name and the server address.')
      return
    }
    if (method === 'credentials' && !credentials.secret) {
      setError(form.authType === 'KEY' ? 'Paste the private key.' : 'Enter the password.')
      return
    }
    setSubmitting(true)
    try {
      const body =
        method === 'script'
          ? { name: form.name.trim(), ...connection, authType: 'KEY', autoGenerateKey: true }
          : { name: form.name.trim(), ...connection, ...credentials }
      const server = await api('/servers', { method: 'POST', body })
      if (method === 'script') {
        setCreated(server)
      } else {
        addToast({ type: 'success', title: `${server.name} added`, desc: testResult?.ok ? 'Its host key is pinned on the first test from the servers list.' : 'Test it from the servers list before the first deploy.' })
        navigate('/servers')
      }
    } catch (err) {
      setError(formError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const back = (
    <Link to="/servers" className="inline-flex items-center gap-1.5 hover:text-app-fg">
      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Servers
    </Link>
  )

  if (!can(role, 'servers:manage')) {
    return (
      <div className="max-w-[760px]">
        <PageHeader breadcrumb={back} title="Add a server" />
        <Alert tone="info">Only workspace admins can add servers.</Alert>
      </div>
    )
  }

  if (created) {
    return (
      <div className="max-w-[760px]">
        <PageHeader breadcrumb={back} title="Add a server" description="The server is saved. Finish connecting it now, or later from its Edit dialog." />
        <SetupStep server={created} />
      </div>
    )
  }

  return (
    <div className="max-w-[760px]">
      <PageHeader breadcrumb={back} title="Add a server" description="PortalOps deploys over SSH. Pick how it should sign in." />

      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset>
          <legend className="sr-only">Connection method</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            {METHODS.map((m) => {
              const active = method === m.id
              return (
                <label
                  key={m.id}
                  className={cx(
                    'relative flex gap-3 rounded-xl border p-4 cursor-pointer transition-colors',
                    active ? 'border-app-accent bg-app-accent-soft' : 'border-app-line bg-app-surface hover:border-app-line-strong',
                  )}
                >
                  <input
                    type="radio"
                    name="method"
                    value={m.id}
                    checked={active}
                    onChange={() => {
                      setMethod(m.id)
                      setTestResult(null)
                      setError(null)
                    }}
                    className="sr-only"
                  />
                  <span className={cx('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', active ? 'bg-app-accent text-app-accent-fg' : 'bg-app-raised text-app-muted')}>
                    <m.icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[14px] font-medium text-app-fg">
                      {m.title}
                      {m.badge && <Badge tone="accent">{m.badge}</Badge>}
                    </span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-app-muted">{m.text}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <Panel title="Server">
          <div className="space-y-4">
            <Field label="Name" hint="How it appears in PortalOps. Must be unique.">
              {(id, describedBy) => <input id={id} aria-describedby={describedBy} className={inputClass} value={form.name} onChange={set('name')} placeholder="web-prod-01" maxLength={191} required />}
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_1fr] gap-4">
              <Field label="Host or IP">
                {(id) => <input id={id} className={inputClass} value={form.host} onChange={set('host')} placeholder="203.0.113.10" spellCheck={false} required />}
              </Field>
              <Field label="SSH port">{(id) => <input id={id} type="number" min={1} max={65535} className={inputClass} value={form.port} onChange={set('port')} required />}</Field>
              <Field label="User" hint={method === 'script' ? 'Created by the script if missing' : undefined}>
                {(id, describedBy) => <input id={id} aria-describedby={describedBy} className={inputClass} value={form.username} onChange={set('username')} placeholder="portalops" spellCheck={false} />}
              </Field>
            </div>
          </div>
        </Panel>

        {method === 'credentials' && (
          <Panel title="Sign-in" description="Encrypted with AES-256-GCM before it is stored, and never shown again.">
            <div className="space-y-4">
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
                  <Field label="Private key" hint="PEM or OpenSSH format.">
                    {(id, describedBy) => (
                      <textarea
                        id={id}
                        aria-describedby={describedBy}
                        rows={6}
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
                <Field label="Password">
                  {(id) => <input id={id} type="password" className={inputClass} value={form.secret} onChange={set('secret')} autoComplete="new-password" />}
                </Field>
              )}
              <div className="space-y-3 pt-1">
                <Button icon={Zap} loading={testing} disabled={!connection.host || !credentials.secret} onClick={handleTest}>
                  Test connection
                </Button>
                <p className="text-[12.5px] text-app-subtle">Tries these details without saving anything: signs in, checks for git and free disk space.</p>
                <ConnectionResult result={testResult} />
              </div>
            </div>
          </Panel>
        )}

        {error && <Alert tone="err">{error}</Alert>}

        <div className="flex justify-end gap-2">
          <Button to="/servers">Cancel</Button>
          <Button tone="primary" type="submit" loading={submitting}>
            {method === 'script' ? 'Create key and continue' : 'Add server'}
          </Button>
        </div>
      </form>
    </div>
  )
}
