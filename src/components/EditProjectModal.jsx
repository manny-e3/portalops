import { useState, useEffect } from 'react'
import { Save } from 'lucide-react'
import { api } from '../services/api'
import { Modal, Button, Alert, Field, inputClass, selectClass } from './app/ui'

// The API stores name, repository, default branch and auto-deploy. The public URL and the
// framework are kept in this browser only (they choose the "Open site" link and which
// environment tools are shown), so the form says so.
export function EditProjectModal({ isOpen, onClose, project, onProjectUpdated }) {
  const [name, setName] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [defaultBranch, setDefaultBranch] = useState('main')
  const [url, setUrl] = useState('')
  const [framework, setFramework] = useState('react')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    if (project && isOpen) {
      setName(project.name || '')
      setRepoUrl(project.repoUrl || project.repo || '')
      setDefaultBranch(project.defaultBranch || project.branch || 'main')
      setUrl(localStorage.getItem(`project_url_${project.id}`) || project.url || '')
      setFramework(localStorage.getItem(`project_framework_${project.id}`) || project.framework || 'react')
      setError(null)
      setFieldErrors({})
    }
  }, [project, isOpen])

  if (!isOpen || !project) return null

  const clearField = (key) => fieldErrors[key] && setFieldErrors((prev) => ({ ...prev, [key]: null }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setFieldErrors({})

    if (!name.trim()) return setFieldErrors({ name: 'Enter a project name.' })
    if (!repoUrl.trim()) return setFieldErrors({ repoUrl: 'Enter the repository URL.' })

    let cleanRepoUrl = repoUrl.trim().replace(/^["']+|["']+$/g, '')
    const strippedProtocol = cleanRepoUrl.replace(/^https?:\/\//i, '')
    if (/^(github_pat_|ghp_|glpat-)/.test(strippedProtocol) && !/@(github\.com|gitlab\.com|bitbucket\.org)/.test(cleanRepoUrl)) {
      return setFieldErrors({ repoUrl: 'This looks like an access token on its own. Use https://<token>@github.com/<owner>/<repo>.git' })
    }
    if (!/^(https?:\/\/|git@|ssh:\/\/)/.test(cleanRepoUrl) && /github\.com|gitlab\.com|bitbucket\.org|@/.test(cleanRepoUrl)) {
      cleanRepoUrl = `https://${cleanRepoUrl}`
    }

    setIsSubmitting(true)
    try {
      if (url.trim()) localStorage.setItem(`project_url_${project.id}`, url.trim())
      else localStorage.removeItem(`project_url_${project.id}`)
      if (framework) localStorage.setItem(`project_framework_${project.id}`, framework)

      // Only fields the API stores. autoDeploy is left as it is (it has its own switch).
      const payload = { name: name.trim(), repoUrl: cleanRepoUrl, defaultBranch: defaultBranch.trim() || 'main' }
      const updated = await api(`/projects/${project.id}`, { method: 'PATCH', body: payload })
      onProjectUpdated?.({ ...(updated || project), ...payload, framework, url: url.trim() || null })
      onClose()
    } catch (err) {
      if (Array.isArray(err.details?.fields)) {
        const mapped = {}
        for (const f of err.details.fields) {
          const key = f.field.replace(/^(body|query|params)\./, '')
          if (key) mapped[key] = f.message
        }
        setFieldErrors(mapped)
      }
      setError(err.message || 'The project could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={isSubmitting ? undefined : onClose}
      title="Edit project"
      footer={
        <>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="edit-project-form" tone="primary" icon={Save} loading={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="edit-project-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="err">{error}</Alert>}

        <Field label="Project name" error={fieldErrors.name}>
          {(id, describedBy, invalid) => (
            <input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearField('name')
              }}
              placeholder="checkout-service"
              className={inputClass}
            />
          )}
        </Field>

        <Field label="Repository URL" error={fieldErrors.repoUrl} hint="HTTPS or SSH. For a private repository over HTTPS, include a read-only token.">
          {(id, describedBy, invalid) => (
            <input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value)
                clearField('repoUrl')
              }}
              placeholder="https://github.com/acme/checkout-service.git"
              className={`${inputClass} font-mono text-[13px]`}
              spellCheck={false}
            />
          )}
        </Field>

        <Field label="Default branch" error={fieldErrors.defaultBranch} hint="Targets without their own branch deploy this one.">
          {(id, describedBy, invalid) => (
            <input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={defaultBranch}
              onChange={(e) => {
                setDefaultBranch(e.target.value)
                clearField('defaultBranch')
              }}
              placeholder="main"
              className={`${inputClass} font-mono text-[13px]`}
              spellCheck={false}
            />
          )}
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Framework" hint="Saved in this browser. Picks the env template and Laravel tools.">
            {(id, describedBy) => (
              <select id={id} aria-describedby={describedBy} value={framework} onChange={(e) => setFramework(e.target.value)} className={selectClass}>
                <option value="react">Static site or SPA</option>
                <option value="laravel">Laravel / PHP</option>
                <option value="node">Node.js</option>
                <option value="custom">Other</option>
              </select>
            )}
          </Field>
          <Field label="Public URL" optional hint="Saved in this browser. Used for the Open site link.">
            {(id, describedBy) => (
              <input id={id} aria-describedby={describedBy} type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" className={inputClass} />
            )}
          </Field>
        </div>
      </form>
    </Modal>
  )
}
