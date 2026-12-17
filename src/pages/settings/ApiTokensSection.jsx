import { useCallback, useEffect, useState } from 'react'
import { Copy, KeyRound, Plus } from 'lucide-react'
import { Alert, Badge, Button, CodeBlock, EmptyState, Field, Loading, Modal, Panel, Tabs, inputClass, selectClass, table, cx } from '../../components/app/ui'
import { api, API_BASE } from '../../services/api'
import { useToast } from '../../context/ToastContext'

const EXPIRY_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 365, label: '1 year' },
  { value: null, label: 'Never' },
]

const SCOPE_HELP = {
  'deploy:write': 'Read projects and deployments, start, cancel and roll back deploys',
  'deploy:read': 'Read projects, servers and deployments only',
}

const apiRoot = () => (API_BASE.startsWith('http') ? API_BASE : `${window.location.origin}${API_BASE}`)

const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : null)

function relative(value) {
  if (!value) return 'Never'
  const sec = Math.round((Date.now() - new Date(value).getTime()) / 1000)
  if (sec < 60) return 'Just now'
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`
  return `${Math.round(sec / 86400)} days ago`
}

function tokenState(t) {
  if (t.revokedAt) return { label: 'Revoked', tone: 'neutral' }
  if (t.expiresAt && new Date(t.expiresAt) <= new Date()) return { label: 'Expired', tone: 'err' }
  return { label: 'Active', tone: 'ok' }
}

// Personal API tokens for CI pipelines. The full token is shown once, right after it is created.
export function ApiTokensSection({ projects = [] }) {
  const { addToast } = useToast()
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [form, setForm] = useState({ name: '', scope: 'deploy:write', expiresInDays: 90 })
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState(null)
  const [createdToken, setCreatedToken] = useState(null)
  const [projectId, setProjectId] = useState('')
  const [snippetTab, setSnippetTab] = useState('github')

  const load = useCallback(async () => {
    try {
      const res = await api('/api-tokens')
      setTokens(res.items || [])
      setLoadError(null)
    } catch (err) {
      setLoadError(err.status === 403 ? 'Only workspace admins can manage API tokens.' : err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const selectedProjectId = projectId || projects[0]?.id || ''

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    setFormError(null)
    try {
      const created = await api('/api-tokens', { method: 'POST', body: form })
      setCreatedToken(created.token)
      setIsModalOpen(false)
      setForm({ name: '', scope: 'deploy:write', expiresInDays: 90 })
      addToast({ title: 'API token created', desc: `Copy "${created.name}" now; it won't be shown again.`, type: 'success' })
      load()
    } catch (err) {
      setFormError(err.details?.fields?.[0] ? `${err.details.fields[0].field.replace('body.', '')} ${err.details.fields[0].message}` : err.message)
    } finally {
      setCreating(false)
    }
  }

  const handleRevoke = async (token) => {
    if (!window.confirm(`Revoke "${token.name}"? Pipelines using it will stop working immediately.`)) return
    try {
      await api(`/api-tokens/${token.id}`, { method: 'DELETE' })
      addToast({ title: 'Token revoked', desc: `"${token.name}" no longer works.`, type: 'info' })
      load()
    } catch (err) {
      addToast({ title: 'Could not revoke token', desc: err.message, type: 'error' })
    }
  }

  const copy = (text, label) => {
    navigator.clipboard?.writeText(text)
    addToast({ title: 'Copied', desc: `${label} copied to clipboard`, type: 'success' })
  }

  const deployUrl = `${apiRoot()}/projects/${selectedProjectId || '<projectId>'}/deploy`
  const snippets = {
    github: `name: Deploy

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Start deploy
        run: |
          curl -fsS -X POST "${deployUrl}" \\
            -H "Authorization: Bearer \${{ secrets.DEPLOY_PORTAL_TOKEN }}" \\
            -H "Content-Type: application/json" \\
            -d '{"branch": "\${{ github.ref_name }}"}'`,
    curl: `curl -fsS -X POST "${deployUrl}" \\
  -H "Authorization: Bearer $DEPLOY_PORTAL_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"branch": "main"}'

# Only some targets:   -d '{"branch": "main", "targetIds": ["<targetId>"]}'
# Follow a deploy:     curl -H "Authorization: Bearer $DEPLOY_PORTAL_TOKEN" "${apiRoot()}/deployments/<deploymentId>"`,
    gitlab: `deploy_production:
  stage: deploy
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
  script:
    - |
      curl -fsS -X POST "${deployUrl}" \\
        -H "Authorization: Bearer $DEPLOY_PORTAL_TOKEN" \\
        -H "Content-Type: application/json" \\
        -d "{\\"branch\\": \\"$CI_COMMIT_BRANCH\\"}"`,
  }

  const activeCount = tokens.filter((t) => tokenState(t).label === 'Active').length

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-app-fg">API tokens</h2>
          <p className="mt-0.5 max-w-[640px] text-[13.5px] text-app-muted">
            Let CI pipelines and scripts start deploys. A token acts as you, with at most Deployer rights, and never for
            account or admin settings.
          </p>
        </div>
        {!loadError && (
          <Button
            tone="primary"
            icon={Plus}
            className="shrink-0"
            onClick={() => {
              setFormError(null)
              setIsModalOpen(true)
            }}
          >
            New token
          </Button>
        )}
      </div>

      {createdToken && (
        <Alert
          tone="ok"
          title="Token created. Copy it now: it can't be shown again."
          action={
            <Button size="sm" tone="ghost" onClick={() => setCreatedToken(null)}>
              Done
            </Button>
          }
        >
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={createdToken}
              onFocus={(e) => e.target.select()}
              aria-label="New API token"
              className={cx(inputClass, 'font-mono text-[12.5px]')}
            />
            <Button size="md" icon={Copy} onClick={() => copy(createdToken, 'Token')}>
              Copy
            </Button>
          </div>
        </Alert>
      )}

      <Panel title="Tokens" description="Every token in this workspace." actions={!loading && !loadError && <Badge>{activeCount} active</Badge>} flush>
        {loading ? (
          <Loading label="Loading tokens…" />
        ) : loadError ? (
          <p className="px-5 py-6 text-[13.5px] text-app-muted">{loadError}</p>
        ) : tokens.length === 0 ? (
          <EmptyState icon={KeyRound} title="No tokens yet">
            Create one for your CI pipeline, then store it as a secret there.
          </EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Name</th>
                  <th className={table.th}>Prefix</th>
                  <th className={table.th}>Scope</th>
                  <th className={table.th}>Created</th>
                  <th className={table.th}>Expires</th>
                  <th className={table.th}>Last used</th>
                  <th className={table.th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {tokens.map((tok) => {
                  const state = tokenState(tok)
                  return (
                    <tr key={tok.id} className={cx(table.tr, state.label !== 'Active' && 'opacity-60')}>
                      <td className={table.td}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{tok.name}</span>
                          <Badge tone={state.tone}>{state.label}</Badge>
                        </div>
                        <div className="text-[12.5px] text-app-subtle">by {tok.createdBy?.name || 'unknown'}</div>
                      </td>
                      <td className={cx(table.td, 'font-mono text-[12.5px] text-app-muted whitespace-nowrap')}>{tok.prefix}…</td>
                      <td className={table.td}>
                        <span title={SCOPE_HELP[tok.scope]}>
                          <Badge tone="accent" className="font-mono">
                            {tok.scope}
                          </Badge>
                        </span>
                      </td>
                      <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>{formatDate(tok.createdAt)}</td>
                      <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>{formatDate(tok.expiresAt) || 'Never'}</td>
                      <td className={cx(table.td, 'text-app-muted whitespace-nowrap')} title={tok.lastUsedIp ? `From ${tok.lastUsedIp}` : undefined}>
                        {relative(tok.lastUsedAt)}
                      </td>
                      <td className={cx(table.td, 'text-right')}>
                        {!tok.revokedAt && (
                          <Button size="sm" tone="ghost" className="text-app-err hover:text-app-err" onClick={() => handleRevoke(tok)}>
                            Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Use it in CI"
        description="Start a deploy of a project from your pipeline."
        actions={
          <select
            value={selectedProjectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Project for the snippet"
            className={cx(selectClass, 'max-w-[200px]')}
          >
            {projects.length === 0 && <option value="">No projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        }
        bodyClassName="p-5 space-y-4"
      >
        <div className="flex items-end justify-between gap-3">
          <Tabs
            className="flex-1"
            value={snippetTab}
            onChange={setSnippetTab}
            items={[
              { id: 'github', label: 'GitHub Actions' },
              { id: 'gitlab', label: 'GitLab CI' },
              { id: 'curl', label: 'cURL' },
            ]}
          />
          <Button size="sm" icon={Copy} onClick={() => copy(snippets[snippetTab], 'Snippet')}>
            Copy
          </Button>
        </div>
        <CodeBlock>{snippets[snippetTab]}</CodeBlock>
        <p className="text-[13px] text-app-muted">
          Store the token as a CI secret named <code className="font-mono text-app-fg">DEPLOY_PORTAL_TOKEN</code>. The call returns{' '}
          <code className="font-mono text-app-fg">202</code> with the deploys it started; freeze windows and guardrails still apply.
        </p>
      </Panel>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New API token"
        size="sm"
        footer={
          <>
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button tone="primary" type="submit" form="new-token-form" loading={creating}>
              Create token
            </Button>
          </>
        }
      >
        <form id="new-token-form" onSubmit={handleCreate} className="space-y-4">
          <Field label="Name">
            {(id) => (
              <input
                id={id}
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. GitHub Actions – shop"
                className={inputClass}
              />
            )}
          </Field>

          <fieldset className="space-y-2">
            <legend className="text-[13px] font-medium text-app-fg">Scope</legend>
            {Object.entries(SCOPE_HELP).map(([scope, help]) => (
              <label key={scope} className="flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input
                  type="radio"
                  name="scope"
                  checked={form.scope === scope}
                  onChange={() => setForm((f) => ({ ...f, scope }))}
                  className="mt-1 accent-[var(--app-accent)]"
                />
                <span>
                  <span className="font-mono font-medium text-app-fg">{scope}</span>
                  <span className="block text-[12.5px] text-app-muted">{help}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <Field label="Expires after">
            {(id) => (
              <select
                id={id}
                value={String(form.expiresInDays)}
                onChange={(e) => setForm((f) => ({ ...f, expiresInDays: e.target.value === 'null' ? null : Number(e.target.value) }))}
                className={selectClass}
              >
                {EXPIRY_OPTIONS.map((o) => (
                  <option key={String(o.value)} value={String(o.value)}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </Field>

          {formError && <p className="text-[13px] text-app-err">{formError}</p>}
        </form>
      </Modal>
    </div>
  )
}
