import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { Alert, Loading, Panel, Toggle } from './app/ui'

// The one guardrail the API enforces (governance.service evaluateDeploymentGovernance): a weekend
// window for production targets. It is stored as the `safe_harbor_window` policy with severity BLOCKING.
const POLICY_ID = 'safe_harbor_window'

const weekendPolicy = (enabled) => ({
  id: POLICY_ID,
  name: 'Weekend production window',
  description: 'Blocks production deploys from Friday 16:00 to Sunday 23:59 UTC. Admins can override with a reason.',
  category: 'Governance',
  severity: 'BLOCKING',
  scope: 'production',
  enabled,
  requiresBypassRole: ['ADMIN', 'SUPERADMIN'],
})

export function PolicyGuardrailsManager() {
  const { addToast } = useToast()
  const { user } = useAuth()
  const canManage = can(user?.role, 'projects:manage')
  const [enabled, setEnabled] = useState(null)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    api('/governance/guardrails')
      .then((list) => {
        const p = Array.isArray(list) ? list.find((x) => x?.id === POLICY_ID) : null
        if (live) setEnabled(Boolean(p?.enabled && p.severity === 'BLOCKING'))
      })
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [])

  const change = async (on) => {
    setSaving(true)
    try {
      await api('/governance/guardrails', { method: 'PUT', body: { policies: [weekendPolicy(on)] } })
      setEnabled(on)
      addToast({ title: on ? 'Weekend window is on' : 'Weekend window is off', type: 'success' })
    } catch (err) {
      addToast({ title: 'Not saved', desc: err.message, type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Weekend production window" description="A standing rule for the riskiest hours of the week.">
      {error ? (
        <Alert tone="err" title="Could not load deploy rules">
          {error}
        </Alert>
      ) : enabled === null ? (
        <Loading />
      ) : (
        <Toggle
          label="Block production deploys at the weekend"
          description={
            <>
              From Friday 16:00 to Sunday 23:59 UTC, deploys to production targets are refused. Admins can still deploy by giving a reason, which is kept in the
              audit log; deploys started by a Git push are always refused. A target counts as production unless its name contains staging, qa, test, preview
              or dev.
              {!canManage && ' Only admins can change this.'}
            </>
          }
          checked={enabled}
          onChange={change}
          disabled={!canManage || saving}
        />
      )}
    </Panel>
  )
}
