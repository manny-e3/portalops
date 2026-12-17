import { useState, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Modal, Button, Alert, Field, inputClass } from './app/ui'

export function DeleteProjectModal({ isOpen, onClose, project, onProjectDeleted }) {
  const [confirmName, setConfirmName] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setConfirmName('')
      setError(null)
      setIsDeleting(false)
    }
  }, [isOpen])

  if (!isOpen || !project) return null

  const isConfirmed = confirmName.trim() === project.name?.trim()

  const handleDelete = async (e) => {
    e.preventDefault()
    if (!isConfirmed) return
    setIsDeleting(true)
    setError(null)
    try {
      await api(`/projects/${project.id}`, { method: 'DELETE' })
      onProjectDeleted?.(project.id)
      onClose()
    } catch (err) {
      setError(err.message || 'The project could not be deleted. It cannot be deleted while a deploy is running.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Modal
      open
      onClose={isDeleting ? undefined : onClose}
      size="sm"
      title="Delete project"
      description="This cannot be undone."
      footer={
        <>
          <Button onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button type="submit" form="delete-project-form" tone="danger" icon={Trash2} loading={isDeleting} disabled={!isConfirmed || isDeleting}>
            {isDeleting ? 'Deleting…' : 'Delete project'}
          </Button>
        </>
      }
    >
      <form id="delete-project-form" onSubmit={handleDelete} className="space-y-4">
        {error && <Alert tone="err">{error}</Alert>}
        <p className="text-[14px] leading-relaxed text-app-muted">
          Deleting <strong className="font-semibold text-app-fg">{project.name}</strong> removes its targets, environment variables and deploy history.
          Your servers stay connected, and files already on them are not touched.
        </p>
        <Field label={<>Type <span className="font-mono select-all">{project.name}</span> to confirm</>}>
          {(id) => (
            <input
              id={id}
              type="text"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={project.name}
              autoComplete="off"
              className={`${inputClass} font-mono`}
            />
          )}
        </Field>
      </form>
    </Modal>
  )
}
