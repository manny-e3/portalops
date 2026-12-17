// Deploy guardrails. The server enforces one rule: the weekend production window
// (Friday 16:00 UTC to Sunday 23:59 UTC). When it is on as BLOCKING, the API refuses production
// deploys in that window unless an admin gives an emergency-bypass reason. As WARNING, the deploy
// dialog only warns. The rule's state is saved per workspace via /governance/guardrails.
import { api } from '../services/api'

export const SAFE_HARBOR_ID = 'safe_harbor_window'

export const DEFAULT_GUARDRAIL_POLICIES = [
  {
    id: SAFE_HARBOR_ID,
    name: 'Weekend production window',
    description: 'Production deploys from Friday 16:00 UTC to Sunday 23:59 UTC. Blocking: refused unless an admin gives an emergency reason. Warning: allowed, with a warning.',
    category: 'Governance',
    severity: 'WARNING', // 'BLOCKING' | 'WARNING'
    scope: 'production',
    enabled: false,
  },
]

/** The workspace's guardrails as saved on the server; only rules the server knows are kept. */
export async function getGuardrailPolicies() {
  try {
    const res = await api('/governance/guardrails')
    const saved = Array.isArray(res) ? res : Array.isArray(res?.policies) ? res.policies : []
    const rule = saved.find((p) => p?.id === SAFE_HARBOR_ID)
    if (rule) return [{ ...DEFAULT_GUARDRAIL_POLICIES[0], enabled: Boolean(rule.enabled), severity: rule.severity === 'BLOCKING' ? 'BLOCKING' : 'WARNING' }]
  } catch {
    // Not readable (or nothing saved): the rule counts as off, which is also the server's view.
  }
  return DEFAULT_GUARDRAIL_POLICIES
}

const inWeekendWindow = (now = new Date()) => {
  const day = now.getUTCDay() // 0 = Sun, 5 = Fri, 6 = Sat
  return (day === 5 && now.getUTCHours() >= 16) || day === 6 || day === 0
}

/**
 * What the guardrails say about a deploy, for the pre-deploy check.
 * Returns { passed, hasBlockingViolation, hasWarning, results }.
 */
export function evaluateGuardrails({ environment = 'production', policies = DEFAULT_GUARDRAIL_POLICIES } = {}) {
  const isProd = String(environment).toLowerCase().includes('prod')
  const results = []
  let hasBlockingViolation = false
  let hasWarning = false

  for (const policy of policies) {
    if (policy.id !== SAFE_HARBOR_ID || !policy.enabled || !isProd) continue
    let status = 'PASS'
    let detail = 'Outside the weekend production window.'
    if (inWeekendWindow()) {
      status = policy.severity === 'BLOCKING' ? 'FAIL' : 'WARN'
      detail = 'Inside the weekend production window (Friday 16:00 UTC to Sunday 23:59 UTC).'
      if (status === 'FAIL') hasBlockingViolation = true
      else hasWarning = true
    }
    results.push({ ...policy, status, detail, evaluatedAt: new Date().toISOString() })
  }

  return { passed: !hasBlockingViolation, hasBlockingViolation, hasWarning, results }
}
