// Deploy key for a private repository: generate one (or paste your own private key), add the public
// half to GitHub or GitLab, then test access from one of your servers. The private half never comes
// back from the API.
import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound, Lock, PlugZap, Trash2, Upload } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Button, Field, Panel, selectClass, textareaClass } from './app/ui'

function CopyBlock({ value, label }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative">
      <pre className="p-3 pr-12 rounded-lg bg-app-code border border-app-line text-[12px] font-mono text-app-fg whitespace-pre-wrap break-all" aria-label={label}>
        {value}
      </pre>
      <Button
        size="icon"
        tone="ghost"
        icon={copied ? Check : Copy}
        aria-label={`Copy ${label}`}
        className="absolute top-1.5 right-1.5"
        onClick={() => {
          navigator.clipboard?.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      />
    </div>
  )
}

const hostOf = (sshUrl) => (sshUrl || '').match(/^git@([^:]+):/)?.[1] || (sshUrl || '').match(/^ssh:\/\/(?:[^@]+@)?([^/:]+)/)?.[1] || ''

function whereToAdd(host) {
  if (/github/i.test(host)) return 'GitHub: repository → Settings → Deploy keys → Add deploy key. Leave "Allow write access" off.'
  if (/gitlab/i.test(host)) return 'GitLab: project → Settings → Repository → Deploy keys → Add new key. Leave "Grant write permissions" off.'
  if (/bitbucket/i.test(host)) return 'Bitbucket: repository → Repository settings → Access keys → Add key.'
  return "Add it as a read-only deploy key in your Git host's repository settings."
}

/**
 * props: projectId, canManage, justAdded (show the "add it now" hint, e.g. right after creating
 * the project). The servers to test from are the workspace's servers.
 */
export function DeployKeyPanel({ projectId, canManage, justAdded = false }) {
  const [servers, setServers] = useState([])
  const [state, setState] = useState(null) // { deployKey, sshRepoUrl }
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const [pasting, setPasting] = useState(false)
  const [privateKey, setPrivateKey] = useState('')
  const [pasteError, setPasteError] = useState(null)
  const [serverId, setServerId] = useState('')
  const [test, setTest] = useState(null)
  const [fresh, setFresh] = useState(justAdded)

  const load = useCallback(async () => {
    try {
      setState(await api(`/projects/${projectId}/deploy-key`))
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!canManage) return
    api('/servers', { query: { limit: 100 } })
      .then((res) => setServers((res?.items ?? (Array.isArray(res) ? res : [])).map((s) => ({ id: s.id, name: s.name }))))
      .catch(() => setServers([]))
  }, [canManage])

  useEffect(() => {
    if (!serverId && servers.length) setServerId(servers[0].id)
  }, [servers, serverId])

  const run = async (name, fn) => {
    setBusy(name)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const generate = () =>
    run('generate', async () => {
      if (state?.deployKey && !window.confirm('Replace the current key? Deploys stop working until the new public key is added to your Git host.')) return
      setState(await api(`/projects/${projectId}/deploy-key`, { method: 'PUT', body: { generate: true } }))
      setTest(null)
      setFresh(true)
    })

  const savePasted = () =>
    run('paste', async () => {
      setPasteError(null)
      try {
        setState(await api(`/projects/${projectId}/deploy-key`, { method: 'PUT', body: { privateKey } }))
      } catch (err) {
        setPasteError(err.details?.fields?.[0]?.message || err.message)
        return
      }
      setPrivateKey('')
      setPasting(false)
      setTest(null)
      setFresh(true)
    })

  const remove = () =>
    run('remove', async () => {
      if (!window.confirm('Remove the deploy key? Deploys of a private repository will fail until a key is added again.')) return
      setState(await api(`/projects/${projectId}/deploy-key`, { method: 'DELETE' }))
      setTest(null)
      setFresh(false)
    })

  const testAccess = () =>
    run('test', async () => {
      setTest(await api(`/projects/${projectId}/deploy-key/test`, { method: 'POST', body: { serverId } }))
    })

  const key = state?.deployKey
  const host = hostOf(state?.sshRepoUrl)

  return (
    <Panel
      title="Private repository"
      description="Servers fetch the code themselves. For a private repository, give them a deploy key: PortalOps keeps the private half encrypted and hands it to the server only while it fetches."
    >
      <div className="space-y-4">
        {error && <Alert tone="err">{error}</Alert>}
        {!state && !error && <p className="text-[13px] text-app-muted">Loading…</p>}

        {state && !key && (
          <p className="text-[13.5px] text-app-muted flex items-start gap-2">
            <Lock className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            No deploy key. Public repositories need none, and an HTTPS URL with an access token also works.
          </p>
        )}

        {key && (
          <>
            {fresh && (
              <Alert tone="warn" title="Add this public key to your repository">
                {whereToAdd(host)} Then test access below.
              </Alert>
            )}
            <Field label="Public key" hint={`Fingerprint ${key.fingerprint}`}>
              {() => <CopyBlock value={key.publicKey} label="public key" />}
            </Field>
            <p className="text-[12.5px] text-app-muted">
              Deploys fetch over SSH from <span className="font-mono text-app-fg">{state.sshRepoUrl}</span>. The server must be able to reach{' '}
              {host || 'the Git host'} on port 22.
            </p>
          </>
        )}

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button icon={KeyRound} tone={key ? 'secondary' : 'primary'} loading={busy === 'generate'} onClick={generate}>
              {key ? 'Make a new key' : 'Generate a deploy key'}
            </Button>
            <Button icon={Upload} tone="secondary" onClick={() => setPasting((v) => !v)}>
              {pasting ? 'Cancel' : 'Use my own key'}
            </Button>
            {key && (
              <Button icon={Trash2} tone="ghost" loading={busy === 'remove'} onClick={remove}>
                Remove key
              </Button>
            )}
          </div>
        )}

        {canManage && pasting && (
          <div className="space-y-2">
            <Field
              label="Private key"
              hint="The whole key, from -----BEGIN … PRIVATE KEY----- to the END line. No passphrase. It is encrypted when saved and never shown again."
              error={pasteError}
            >
              {(id, describedBy, invalid) => (
                <textarea
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  rows={6}
                  spellCheck={false}
                  autoComplete="off"
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n…\n-----END OPENSSH PRIVATE KEY-----'}
                  className={`${textareaClass} font-mono text-[12px]`}
                />
              )}
            </Field>
            <Button tone="primary" loading={busy === 'paste'} disabled={!privateKey.trim()} onClick={savePasted}>
              Save key
            </Button>
          </div>
        )}

        {key && canManage && (
          <div className="pt-4 border-t border-app-line space-y-3">
            {servers.length ? (
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Test access from">
                  {(id) => (
                    <select id={id} value={serverId} onChange={(e) => setServerId(e.target.value)} className={`${selectClass} min-w-[200px]`}>
                      {servers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Button icon={PlugZap} loading={busy === 'test'} disabled={!serverId} onClick={testAccess}>
                  Test access
                </Button>
              </div>
            ) : (
              <p className="text-[13px] text-app-muted">Add a server to test the key from it.</p>
            )}
            {test && (
              <Alert tone={test.ok ? 'ok' : 'err'} title={test.ok ? 'Access works' : 'No access'}>
                <span className="block">{test.message}</span>
                {test.ok && test.branches?.length > 0 && (
                  <span className="block mt-1 text-[12.5px]">
                    Branches: <span className="font-mono">{test.branches.slice(0, 8).join(', ')}{test.branches.length > 8 ? '…' : ''}</span>
                  </span>
                )}
                {!test.ok && test.output && (
                  <pre className="mt-2 p-2 rounded bg-app-code text-[11.5px] font-mono whitespace-pre-wrap break-all max-h-40 overflow-auto">{test.output}</pre>
                )}
              </Alert>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
