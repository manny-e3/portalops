import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Alert, Button, Field, Modal, inputClass, cx } from './app/ui'

// What each workspace role may do, as utils/permissions.js on the API enforces it.
export const ROLES = [
  {
    id: 'ADMIN',
    label: 'Admin',
    summary: 'Everything: servers, projects and their environment variables, team, settings, billing and the audit log.',
  },
  {
    id: 'DEPLOYER',
    label: 'Deployer',
    summary: 'Start, cancel and roll back deploys and read their logs. Can’t change servers, projects or settings.',
  },
  {
    id: 'VIEWER',
    label: 'Viewer',
    summary: 'Read-only: projects, servers and deploy history. Can’t deploy.',
  },
]

/** Radio cards for picking a workspace role. */
export function RolePicker({ value, onChange, disabled = false, name = 'role' }) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-1.5 text-[13px] font-medium text-app-fg">Role</legend>
      {ROLES.map((r) => (
        <label
          key={r.id}
          className={cx(
            'flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
            value === r.id ? 'border-app-accent bg-app-accent-soft' : 'border-app-line hover:bg-app-hover',
          )}
        >
          <input type="radio" name={name} checked={value === r.id} onChange={() => onChange(r.id)} className="mt-1 accent-[var(--app-accent)]" />
          <span>
            <span className="block text-[13.5px] font-medium text-app-fg">{r.label}</span>
            <span className="block text-[12.5px] text-app-muted">{r.summary}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

/**
 * Adds a member. The API creates the account straight away and emails them a temporary password
 * (user.service invite), so there is no pending state to wait for.
 */
export function InviteUserModal({ isOpen, onClose, onInviteUser }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('DEPLOYER')
  const [roleTitle, setRoleTitle] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  const close = () => {
    if (!isSubmitting) onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)
    setIsSubmitting(true)
    try {
      await onInviteUser?.({ name: name.trim(), roleTitle: roleTitle.trim(), email: email.trim(), role })
      setEmail('')
      setName('')
      setRoleTitle('')
      setRole('DEPLOYER')
      onClose()
    } catch (err) {
      setErrorMessage(err.message || 'The member could not be added. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      open={isOpen}
      onClose={close}
      title="Add a team member"
      description="They get an email with a temporary password and can sign in straight away."
      footer={
        <>
          <Button onClick={close} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button tone="primary" type="submit" form="invite-form" icon={UserPlus} loading={isSubmitting}>
            Add member
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && <Alert tone="err">{errorMessage}</Alert>}
        <Field label="Email">
          {(id) => (
            <input
              id={id}
              type="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="off"
              className={inputClass}
            />
          )}
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name" optional>
            {(id) => <input id={id} type="text" disabled={isSubmitting} value={name} onChange={(e) => setName(e.target.value)} maxLength={191} className={inputClass} />}
          </Field>
          <Field label="Job title" optional>
            {(id) => (
              <input
                id={id}
                type="text"
                disabled={isSubmitting}
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                maxLength={191}
                placeholder="e.g. Backend engineer"
                className={inputClass}
              />
            )}
          </Field>
        </div>
        <RolePicker value={role} onChange={setRole} disabled={isSubmitting} name="invite-role" />
      </form>
    </Modal>
  )
}
