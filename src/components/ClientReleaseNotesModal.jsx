import { useState, useEffect } from 'react'
import { Copy, Check, MessageCircle, Mail, RefreshCw, Sparkles } from 'lucide-react'
import { Modal, Button, Alert, Spinner, cx } from './app/ui'
import { api } from '../services/api'

export function ClientReleaseNotesModal({
  isOpen,
  onClose,
  deploymentId,
  projectName = 'Application',
  commitSha = 'HEAD',
  initialNotes = null,
}) {
  const hasValidInitial =
    initialNotes &&
    typeof initialNotes === 'string' &&
    !initialNotes.startsWith('Could not generate release notes')
  const [notes, setNotes] = useState(hasValidInitial ? initialNotes : '')
  const [loading, setLoading] = useState(!hasValidInitial)
  const [error, setError] = useState(null)
  const [tone, setTone] = useState('professional')
  const [copiedType, setCopiedType] = useState(null)

  useEffect(() => {
    if (!isOpen || !deploymentId) return

    const valid =
      initialNotes &&
      typeof initialNotes === 'string' &&
      !initialNotes.startsWith('Could not generate release notes')

    if (valid) {
      setNotes(initialNotes)
      setLoading(false)
      setError(null)
      return
    }

    generateNotes(tone, false)
  }, [isOpen, deploymentId, initialNotes])

  const generateNotes = async (selectedTone = tone, force = false) => {
    if (!deploymentId) return
    setLoading(true)
    setError(null)
    try {
      const res = await api(`/deployments/${deploymentId}/client-notes`, {
        method: 'POST',
        body: { tone: selectedTone, force },
      })
      const returnedNotes = res?.notes || res?.clientNotes
      if (returnedNotes && typeof returnedNotes === 'string') {
        setNotes(returnedNotes)
        setError(null)
      } else {
        throw new Error('No release notes returned from server.')
      }
    } catch (err) {
      console.error('Failed to generate release notes:', err)
      setError(err?.message || 'Release notes could not be written.')
      setNotes('')
    } finally {
      setLoading(false)
    }
  }

  // Cross-browser clipboard helper with robust fallback for non-secure / HTTP / IP contexts
  const copyTextToClipboard = async (text) => {
    if (!text) return false
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch {}

    try {
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      textArea.style.opacity = '0'
      textArea.setAttribute('readonly', '')
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      textArea.setSelectionRange(0, 999999)
      const successful = document.execCommand('copy')
      document.body.removeChild(textArea)
      if (successful) return true
    } catch {}

    try {
      window.prompt('Copy to clipboard: Ctrl+C, Enter', text)
      return true
    } catch {
      return false
    }
  }

  const formatTextFor = (type) => {
    if (!notes) return ''
    if (type === 'whatsapp') {
      return `*Release update: ${projectName}*\n\n${notes
        .replace(/###\s+/g, '*')
        .replace(/##\s+/g, '*')
        .replace(/\*\*/g, '*')}`
    }
    if (type === 'email') {
      return `Hi,\n\nHere is a summary of the latest release of ${projectName}:\n\n${notes}\n`
    }
    return notes
  }

  const handleCopy = async (type = 'raw') => {
    if (!notes || loading) return
    const textToCopy = formatTextFor(type)
    const ok = await copyTextToClipboard(textToCopy)
    if (ok) {
      setCopiedType(type)
      setTimeout(() => setCopiedType(null), 2500)
    }
  }

  const handleOpenWhatsApp = () => {
    if (!notes || loading) return
    const textToCopy = formatTextFor('whatsapp')
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(textToCopy)}`, '_blank', 'noopener,noreferrer')
  }

  const handleOpenEmail = () => {
    if (!notes || loading) return
    const textToCopy = formatTextFor('email')
    window.location.href = `mailto:?subject=${encodeURIComponent(`Release Update: ${projectName}`)}&body=${encodeURIComponent(textToCopy)}`
  }

  if (!isOpen) return null

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Release notes"
      description={`${projectName} · ${String(commitSha).slice(0, 7)} · written by AI from the commits in this deploy`}
      footer={
        <>
          <Button icon={MessageCircle} disabled={!notes || loading} onClick={handleOpenWhatsApp}>
            WhatsApp
          </Button>
          <Button icon={Mail} disabled={!notes || loading} onClick={handleOpenEmail}>
            Email
          </Button>
          <Button tone="primary" icon={copiedType === 'raw' ? Check : Copy} disabled={!notes || loading} onClick={() => handleCopy('raw')}>
            {copiedType === 'raw' ? 'Copied' : 'Copy'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Tone" className="inline-flex rounded-lg border border-app-line p-0.5">
            {['professional', 'friendly', 'concise'].map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tone === t}
                disabled={loading}
                onClick={() => {
                  setTone(t)
                  generateNotes(t, true)
                }}
                className={cx('px-3 h-7 rounded-md text-[13px] capitalize cursor-pointer disabled:cursor-not-allowed', tone === t ? 'bg-app-raised text-app-fg font-medium' : 'text-app-muted hover:text-app-fg')}
              >
                {t}
              </button>
            ))}
          </div>
          <Button size="sm" tone="ghost" icon={RefreshCw} disabled={loading} onClick={() => generateNotes(tone, true)}>
            Write again
          </Button>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center gap-2 text-[13px] text-app-muted" role="status">
            <Spinner className="w-5 h-5" />
            Writing {tone} release notes…
          </div>
        ) : error ? (
          <Alert tone="err" action={<Button size="sm" onClick={() => generateNotes(tone, true)}>Try again</Button>}>
            {error}
          </Alert>
        ) : (
          <div className="rounded-lg border border-app-line bg-app-raised p-4 max-h-[420px] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-app-fg">{notes}</pre>
          </div>
        )}
        <p className="flex items-center gap-1.5 text-[12.5px] text-app-subtle">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Check the notes before sending them to a client.
        </p>
      </div>
    </Modal>
  )
}
