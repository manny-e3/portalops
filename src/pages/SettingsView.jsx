import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Eye, EyeOff, RotateCcw, Webhook } from 'lucide-react'
import { api } from '../services/api'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { FreezeWindowsManager } from '../components/FreezeWindowsManager'
import { PolicyGuardrailsManager } from '../components/PolicyGuardrailsManager'
import { ApiTokensSection } from './settings/ApiTokensSection'
import { NotificationsSection } from './settings/NotificationsSection'
import { GeneralSettingsSection, SecuritySettingsSection } from './settings/WorkspaceSettingsSections'
import { Alert, Button, EmptyState, Field, Loading, PageHeader, Panel, Tabs, Toggle, inputClass, selectClass, cx } from '../components/app/ui'

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'webhooks', label: 'Git webhooks' },
  { id: 'tokens', label: 'API tokens' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'rules', label: 'Deploy rules' },
  { id: 'security', label: 'Security' },
]

export function SettingsView() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'general'
  const [projects, setProjects] = useState([])
  const [projectsLoading, setProjectsLoading] = useState(true)

  // Projects feed the webhook tab and the CI snippets.
  useEffect(() => {
    let live = true
    api('/projects')
      .then((data) => live && setProjects(Array.isArray(data) ? data : data?.items || []))
      .catch(() => live && setProjects([]))
      .finally(() => live && setProjectsLoading(false))
    return () => {
      live = false
    }
  }, [])

  const updateProject = (updated) => setProjects((list) => list.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)))

  return (
    <div>
      <PageHeader title="Settings" description="How this workspace deploys: limits, Git webhooks, CI tokens, chat alerts, deploy rules and sign-in security." />

      <Tabs className="mb-6" items={TABS} value={tab} onChange={(id) => setParams(id === 'general' ? {} : { tab: id }, { replace: true })} />

      {tab === 'general' && <GeneralSettingsSection />}
      {tab === 'webhooks' && <WebhooksSection projects={projects} loading={projectsLoading} onProjectChange={updateProject} />}
      {tab === 'tokens' && <ApiTokensSection projects={projects} />}
      {tab === 'notifications' && <NotificationsSection />}
      {tab === 'rules' && (
        <div className="space-y-6">
          <PolicyGuardrailsManager />
          <FreezeWindowsManager />
        </div>
      )}
      {tab === 'security' && <SecuritySettingsSection />}
    </div>
  )
}

// ---------------------------------------------------------------------------- Git webhooks

const PROVIDERS = {
  github: {
    label: 'GitHub',
    steps: [
      'In the repository, open Settings → Webhooks → Add webhook.',
      'Payload URL: the payload URL above. Content type: application/json.',
      'Secret: this project’s webhook secret. GitHub signs each delivery with it (X-Hub-Signature-256).',
      'Events: “Just the push event”. GitHub’s ping is answered too.',
    ],
  },
  gitlab: {
    label: 'GitLab',
    steps: [
      'In the project, open Settings → Webhooks → Add new webhook.',
      'URL: the payload URL above.',
      'Secret token: this project’s webhook secret. GitLab sends it as X-Gitlab-Token.',
      'Trigger: Push events.',
    ],
  },
}

function WebhooksSection({ projects, loading, onProjectChange }) {
  const { addToast } = useToast()
  const { user } = useAuth()
  const canManage = can(user?.role, 'projects:manage')
  const [projectId, setProjectId] = useState('')
  const [provider, setProvider] = useState('github')
  // The secret is only returned when it is created or regenerated, so it is kept only for this visit.
  const [secret, setSecret] = useState(null)
  const [showSecret, setShowSecret] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [savingAuto, setSavingAuto] = useState(false)

  const project = projects.find((p) => p.id === projectId) ?? projects[0]
  const url = project ? `${window.location.origin}/api/v1/webhooks/${provider}/${project.id}` : ''

  const copy = (text, what) => {
    navigator.clipboard?.writeText(text)
    addToast({ title: 'Copied', desc: `${what} copied to clipboard`, type: 'success' })
  }

  const regenerate = async () => {
    if (!window.confirm(`Make a new webhook secret for ${project.name}? The current one stops working at once, so update it in ${PROVIDERS[provider].label} straight after.`)) return
    setRegenerating(true)
    try {
      const res = await api(`/projects/${project.id}/webhook-secret`, { method: 'POST' })
      setSecret({ projectId: project.id, value: res.webhookSecret })
      setShowSecret(false)
      addToast({ title: 'New webhook secret made', desc: 'Copy it now; it is not shown again after you leave this page.', type: 'success' })
    } catch (err) {
      addToast({ title: 'Could not make a new secret', desc: err.message, type: 'error' })
    } finally {
      setRegenerating(false)
    }
  }

  const setAutoDeploy = async (on) => {
    setSavingAuto(true)
    try {
      const updated = await api(`/projects/${project.id}`, { method: 'PATCH', body: { autoDeploy: on } })
      onProjectChange({ id: project.id, autoDeploy: updated?.autoDeploy ?? on })
      addToast({ title: on ? 'Deploy on push is on' : 'Deploy on push is off', desc: project.name, type: 'success' })
    } catch (err) {
      addToast({ title: 'Not saved', desc: err.message, type: 'error' })
    } finally {
      setSavingAuto(false)
    }
  }

  if (loading) {
    return (
      <Panel>
        <Loading />
      </Panel>
    )
  }
  if (!project) {
    return (
      <Panel>
        <EmptyState icon={Webhook} title="No projects yet">
          Each project has its own webhook URL and secret. Create a project first.
        </EmptyState>
      </Panel>
    )
  }

  const shownSecret = secret?.projectId === project.id ? secret.value : null

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[18px] font-semibold text-app-fg">Git webhooks</h2>
        <p className="mt-0.5 max-w-[680px] text-[13.5px] text-app-muted">
          Deploy when you push. A push to a branch that one of the project’s targets deploys starts that target’s deploy, with the pushed commit.
          Freeze windows, guardrails and protected branches still apply.
        </p>
      </div>

      <Panel bodyClassName="p-5 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Project">
            {(id) => (
              <select
                id={id}
                value={project.id}
                onChange={(e) => {
                  setProjectId(e.target.value)
                  setShowSecret(false)
                }}
                className={selectClass}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Git provider">
            {(id) => (
              <select id={id} value={provider} onChange={(e) => setProvider(e.target.value)} className={selectClass}>
                <option value="github">GitHub</option>
                <option value="gitlab">GitLab</option>
              </select>
            )}
          </Field>
        </div>

        <Toggle
          label="Deploy on push"
          description={
            canManage
              ? 'When this is off, pushes are received and recorded but start nothing.'
              : 'When this is off, pushes are received and recorded but start nothing. Only admins can change it.'
          }
          checked={Boolean(project.autoDeploy)}
          onChange={setAutoDeploy}
          disabled={!canManage || savingAuto}
        />

        <Field label="Payload URL">
          {(id) => (
            <div className="flex items-center gap-2">
              <input id={id} type="text" readOnly value={url} onFocus={(e) => e.target.select()} className={cx(inputClass, 'font-mono text-[13px]')} />
              <Button icon={Copy} onClick={() => copy(url, 'Payload URL')}>
                Copy
              </Button>
            </div>
          )}
        </Field>

        <Field
          label="Secret"
          hint={
            shownSecret
              ? 'Copy it into your Git provider now. It is not shown again once you leave this page.'
              : 'The secret is shown once, when the project is created or the secret is replaced. If you no longer have it, make a new one.'
          }
        >
          {(id, describedBy) =>
            shownSecret ? (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    type={showSecret ? 'text' : 'password'}
                    readOnly
                    value={shownSecret}
                    className={cx(inputClass, 'pr-10 font-mono text-[13px]')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-app-subtle hover:text-app-fg cursor-pointer"
                    aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button icon={Copy} onClick={() => copy(shownSecret, 'Webhook secret')}>
                  Copy
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input id={id} aria-describedby={describedBy} type="text" readOnly value="Hidden" disabled className={cx(inputClass, 'flex-1 min-w-[180px]')} />
                {canManage && (
                  <Button icon={RotateCcw} loading={regenerating} onClick={regenerate}>
                    Make a new secret
                  </Button>
                )}
              </div>
            )
          }
        </Field>
      </Panel>

      <Panel title={`Set it up in ${PROVIDERS[provider].label}`}>
        <ol className="list-decimal pl-5 space-y-2 text-[13.5px] text-app-fg">
          {PROVIDERS[provider].steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Alert tone="info" className="mt-4">
          Deliveries with a wrong signature are refused, and each delivery is handled once even if your provider resends it. Every delivery and what came of
          it is recorded with the project.
        </Alert>
      </Panel>
    </div>
  )
}
