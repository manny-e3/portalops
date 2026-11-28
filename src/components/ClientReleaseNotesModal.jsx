import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Sparkles,
  Copy,
  Check,
  Share2,
  MessageCircle,
  Mail,
  Loader2,
  RefreshCw,
  ExternalLink,
  AlertCircle,
} from 'lucide-react'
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
      setError(err?.message || 'Could not communicate with AI release note engine.')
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
      return `*🚀 Release Update: ${projectName}*\n\n${notes
        .replace(/###\s+/g, '*')
        .replace(/##\s+/g, '*')
        .replace(/\*\*/g, '*')}`
    }
    if (type === 'email') {
      return `Hi Team / Client,\n\nHere is a summary of the latest deployment for ${projectName}:\n\n${notes}\n\nBest regards,\nDevelopment Team`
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

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs pointer-events-auto select-auto animate-in fade-in-50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#0E151D] border border-zinc-200 dark:border-[#24313E] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] pointer-events-auto select-auto relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-[#24313E] flex items-center justify-between bg-zinc-50 dark:bg-[#141C26]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                Client-Ready Release Notes
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                  Gemini AI
                </span>
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {projectName} • Commit {commitSha ? commitSha.slice(0, 7) : 'HEAD'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer pointer-events-auto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tone Selector & Actions Toolbar */}
        <div className="px-5 py-3 border-b border-zinc-100 dark:border-[#1E293B] bg-zinc-50/50 dark:bg-[#101720] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 font-medium">Tone:</span>
            {['professional', 'friendly', 'concise'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setTone(t)
                  generateNotes(t, true)
                }}
                disabled={loading}
                className={`capitalize px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer pointer-events-auto ${
                  tone === t
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              generateNotes(tone, true)
            }}
            disabled={loading}
            className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 font-medium cursor-pointer pointer-events-auto disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Generating...' : 'Regenerate'}</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 font-sans text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed space-y-4 select-text pointer-events-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-zinc-500">
              <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
              <p className="text-xs font-medium">
                Drafting {tone} client update using Gemini AI...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-lg p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 flex flex-col gap-2">
              <div className="flex items-center gap-2 font-semibold text-xs">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Unable to generate release notes</span>
              </div>
              <p className="text-xs text-rose-700 dark:text-rose-400 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  generateNotes(tone, true)
                }}
                className="self-start mt-2 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-medium transition-colors cursor-pointer pointer-events-auto"
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className="prose dark:prose-invert max-w-none text-xs leading-relaxed whitespace-pre-wrap select-text bg-zinc-50 dark:bg-zinc-950 p-4 rounded-lg border border-zinc-200 dark:border-zinc-800">
              {notes}
            </div>
          )}
        </div>

        {/* Footer with 1-Click Copy Channels */}
        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-[#24313E] bg-zinc-50 dark:bg-[#141C26] flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
          <span className="text-[11px] text-zinc-500">
            {copiedType ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Copied to clipboard!
              </span>
            ) : (
              'Ready to send directly to non-technical stakeholders'
            )}
          </span>

          <div className="flex items-center gap-2">
            {/* WhatsApp Options */}
            <div className="inline-flex rounded-lg shadow-xs">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleCopy('whatsapp')
                }}
                disabled={loading || !notes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-l-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed"
                title="Copy formatted for WhatsApp"
              >
                {copiedType === 'whatsapp' ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
                <span>{copiedType === 'whatsapp' ? 'Copied!' : 'Copy for WhatsApp'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleOpenWhatsApp()
                }}
                disabled={loading || !notes}
                className="px-2 py-1.5 rounded-r-lg text-xs bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed border-l border-emerald-500"
                title="Open WhatsApp Web with this message"
              >
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {/* Email Options */}
            <div className="inline-flex rounded-lg shadow-xs">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleCopy('email')
                }}
                disabled={loading || !notes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-l-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed"
                title="Copy formatted for Email"
              >
                {copiedType === 'email' ? <Check className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
                <span>{copiedType === 'email' ? 'Copied!' : 'Copy for Email'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleOpenEmail()
                }}
                disabled={loading || !notes}
                className="px-2 py-1.5 rounded-r-lg text-xs bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed border-l border-blue-500"
                title="Open default email client"
              >
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {/* Raw Copy */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleCopy('raw')
              }}
              disabled={loading || !notes}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {copiedType === 'raw' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedType === 'raw' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal
}
