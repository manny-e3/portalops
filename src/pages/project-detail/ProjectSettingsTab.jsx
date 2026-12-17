import { useState } from 'react'
import { Trash2, Save, Copy, Check, KeyRound } from 'lucide-react'
import { Panel, Field, Toggle, Button, Alert, inputClass, selectClass } from '../../components/app/ui'
import { DeployKeyPanel } from '../../components/DeployKeyPanel'

function CopyField({ label, value, hint }) {
  const [copied, setCopied] = useState(false)
  return (
    <Field label={label} hint={hint}>
      {(id, describedBy) => (
        <div className="flex gap-2">
          <input id={id} aria-describedby={describedBy} readOnly value={value} className={`${inputClass} font-mono text-[12.5px]`} onFocus={(e) => e.target.select()} />
          <Button
            size="icon"
            icon={copied ? Check : Copy}
            aria-label={`Copy ${label}`}
            onClick={() => {
              navigator.clipboard?.writeText(value)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          />
        </div>
      )}
    </Field>
  )
}

// All state lives in the page and arrives as props.
export function ProjectSettingsTab({
  canManage,
  handleSaveSettings,
  isSavingSettings,
  projectId,
  setIsDeleteOpen,
  setSettingBranch,
  setSettingFramework,
  setSettingName,
  setSettingRepoUrl,
  setSettingUrl,
  setSettingsError,
  setSettingsSuccess,
  settingBranch,
  settingFramework,
  settingName,
  settingRepoUrl,
  settingUrl,
  settingsError,
  settingsSuccess,
  settingAutoDeploy,
  setSettingAutoDeploy,
  webhookSecret,
  isRegeneratingSecret,
  onRegenerateSecret,
  deployKeyJustAdded = false,
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const disabled = !canManage

  return (
    <div className="space-y-6">
      {settingsSuccess && (
        <Alert tone="ok" action={<Button size="sm" tone="ghost" onClick={() => setSettingsSuccess(null)}>Dismiss</Button>}>
          {settingsSuccess}
        </Alert>
      )}
      {settingsError && (
        <Alert tone="err" action={<Button size="sm" tone="ghost" onClick={() => setSettingsError(null)}>Dismiss</Button>}>
          {settingsError}
        </Alert>
      )}

      <Panel title="General" description={canManage ? undefined : 'Only workspace admins can change these.'}>
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Project name">
              {(id) => <input id={id} value={settingName} onChange={(e) => setSettingName(e.target.value)} required disabled={disabled} className={inputClass} />}
            </Field>
            <Field label="Project ID">
              {(id) => <input id={id} readOnly value={projectId} className={`${inputClass} font-mono text-[12.5px] text-app-muted`} />}
            </Field>
          </div>
          <Field label="Repository URL" hint="HTTPS or SSH. For a private repository over HTTPS, include a read-only token.">
            {(id, describedBy) => (
              <input id={id} aria-describedby={describedBy} value={settingRepoUrl} onChange={(e) => setSettingRepoUrl(e.target.value)} required disabled={disabled} spellCheck={false} className={`${inputClass} font-mono text-[13px]`} />
            )}
          </Field>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Default branch">
              {(id) => <input id={id} value={settingBranch} onChange={(e) => setSettingBranch(e.target.value)} placeholder="main" disabled={disabled} spellCheck={false} className={`${inputClass} font-mono text-[13px]`} />}
            </Field>
            <Field label="Framework" hint="Saved in this browser. Picks the env template and Laravel tools.">
              {(id, describedBy) => (
                <select id={id} aria-describedby={describedBy} value={settingFramework} onChange={(e) => setSettingFramework(e.target.value)} disabled={disabled} className={selectClass}>
                  <option value="react">Static site or SPA</option>
                  <option value="laravel">Laravel / PHP</option>
                  <option value="node">Node.js</option>
                  <option value="custom">Other</option>
                </select>
              )}
            </Field>
          </div>
          <Field label="Public URL" optional hint="Saved in this browser. Used for the link in the project header.">
            {(id, describedBy) => (
              <input id={id} aria-describedby={describedBy} type="url" value={settingUrl} onChange={(e) => setSettingUrl(e.target.value)} placeholder="https://example.com" disabled={disabled} className={inputClass} />
            )}
          </Field>
          <div className="pt-2 border-t border-app-line">
            <Toggle
              checked={Boolean(settingAutoDeploy)}
              onChange={setSettingAutoDeploy}
              disabled={disabled}
              label="Deploy on push"
              description="When a signed push webhook arrives for a target's branch, that target deploys. Set up the webhook below."
            />
          </div>
          {canManage && (
            <div className="flex justify-end">
              <Button type="submit" tone="primary" icon={Save} loading={isSavingSettings}>
                {isSavingSettings ? 'Saving…' : 'Save settings'}
              </Button>
            </div>
          )}
        </form>
      </Panel>

      <DeployKeyPanel projectId={projectId} canManage={canManage} justAdded={deployKeyJustAdded} />

      <Panel title="Push webhook" description="Add one of these in your repository's webhook settings, with the secret below.">
        <div className="space-y-4">
          <CopyField label="GitHub payload URL" value={`${origin}/api/v1/webhooks/github/${projectId}`} hint="Content type application/json, push events. GitHub signs each delivery with the secret." />
          <CopyField label="GitLab URL" value={`${origin}/api/v1/webhooks/gitlab/${projectId}`} hint="Push events. Paste the secret into GitLab's Secret token field." />
          {webhookSecret ? (
            <Alert tone="warn" title="Copy the new secret now">
              <span className="block mb-2">It is shown once. The old secret stopped working when this one was made.</span>
              <CopyField label="Webhook secret" value={webhookSecret} />
            </Alert>
          ) : (
            <p className="text-[13px] text-app-muted">
              The secret is stored encrypted and is not shown again. If you've lost it, make a new one and update your Git provider.
            </p>
          )}
          {canManage && (
            <Button icon={KeyRound} loading={isRegeneratingSecret} onClick={onRegenerateSecret}>
              {isRegeneratingSecret ? 'Generating…' : 'Generate new secret'}
            </Button>
          )}
        </div>
      </Panel>

      {canManage && (
        <Panel title="Delete project" className="border-app-err/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <p className="text-[13.5px] text-app-muted max-w-xl">
              Removes the project with its targets, environment variables and deploy history. Servers stay connected and files on them are not touched.
              This cannot be undone.
            </p>
            <Button tone="danger" icon={Trash2} onClick={() => setIsDeleteOpen(true)}>
              Delete project
            </Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
