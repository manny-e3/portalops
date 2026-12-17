import { useState } from 'react'
import { Rocket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Modal, Button, Alert, Badge, Field, inputClass } from './app/ui'

const STATUS = { PASS: { tone: 'ok', label: 'Passed' }, WARN: { tone: 'warn', label: 'Warning' }, FAIL: { tone: 'err', label: 'Blocked' } }

/**
 * Shown before a deploy when a workspace guardrail the server enforces would block it (today:
 * the weekend change window). Admins can deploy anyway with a reason, which the server records.
 */
export function GuardrailsPreflightModal({ isOpen, onClose, evaluation, onProceed, target, environment = 'production' }) {
  const { role } = useAuth()
  const [bypassReason, setBypassReason] = useState('')

  if (!isOpen || !evaluation) return null

  const { hasBlockingViolation, results = [] } = evaluation
  const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(String(role).toUpperCase())
  const canGo = !hasBlockingViolation || (isAdmin && bypassReason.trim())

  const handleConfirm = () => {
    if (!canGo) return
    onProceed(hasBlockingViolation ? { emergencyBypass: true, bypassReason: bypassReason.trim(), bypassedBy: role } : {})
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={hasBlockingViolation ? 'This deploy is blocked' : 'Before you deploy'}
      description={`${target?.name || 'All targets'} · ${environment}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          {(!hasBlockingViolation || isAdmin) && (
            <Button tone={hasBlockingViolation ? 'danger' : 'primary'} icon={Rocket} disabled={!canGo} onClick={handleConfirm}>
              {hasBlockingViolation ? 'Deploy anyway' : 'Deploy'}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <ul className="rounded-lg border border-app-line divide-y divide-app-line">
          {results.map((r) => {
            const st = STATUS[r.status] ?? STATUS.PASS
            return (
              <li key={r.id} className="px-4 py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[14px] font-medium text-app-fg">{r.name}</div>
                  <div className="mt-0.5 text-[13px] text-app-muted">{r.detail}</div>
                </div>
                <Badge tone={st.tone}>{st.label}</Badge>
              </li>
            )
          })}
        </ul>

        {hasBlockingViolation &&
          (isAdmin ? (
            <Field label="Reason for deploying anyway" hint="Recorded in the audit log with your name.">
              {(id, describedBy) => (
                <input id={id} aria-describedby={describedBy} value={bypassReason} onChange={(e) => setBypassReason(e.target.value)} maxLength={500} placeholder="Hotfix for checkout outage" className={inputClass} />
              )}
            </Field>
          ) : (
            <Alert tone="err">Only workspace admins can deploy during this window. Ask an admin, or deploy after it ends.</Alert>
          ))}
      </div>
    </Modal>
  )
}
