// src/services/platform.api.js
// Platform console (platform staff only). Lists are paged: { <items>, page, pageSize, total }.
// Every change takes a reason, which is kept in the audit log.
import { api, apiDownload } from './api'

const clean = (query = {}) =>
  Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v !== 'all' && v != null))

export const platformApi = {
  getOverview: () => api('/platform/overview'),

  // Workspaces
  getOrganizations: (query) => api('/platform/organizations', { query: clean(query) }),
  getOrganization: (id) => api(`/platform/organizations/${id}`),
  createOrganization: (body) => api('/platform/organizations', { method: 'POST', body }),
  setOrganizationStatus: (id, isActive, reason) =>
    api(`/platform/organizations/${id}/status`, { method: 'PATCH', body: { isActive, reason } }),
  /** body: { plan, trialEndsAt?, limits? (null clears overrides), reason } */
  setOrganizationPlan: (id, body) => api(`/platform/organizations/${id}/plan`, { method: 'PATCH', body }),
  addOrganizationNote: (id, body) => api(`/platform/organizations/${id}/notes`, { method: 'POST', body: { body } }),

  // People
  getUsers: (query) => api('/platform/users', { query: clean(query) }),
  getUser: (id) => api(`/platform/users/${id}`),
  setUserStatus: (id, isActive, reason) =>
    api(`/platform/users/${id}/status`, { method: 'PATCH', body: { isActive, reason } }),
  setPlatformRole: (id, platformRole, reason) =>
    api(`/platform/users/${id}/platform-role`, { method: 'PATCH', body: { platformRole, reason } }),
  /** action: force-logout | password-reset | resend-verification | revoke-tokens | mfa-reset */
  userAction: (id, action, reason) => api(`/platform/users/${id}/${action}`, { method: 'POST', body: { reason } }),

  // Deployments, health, backups
  getDeployments: (query) => api('/platform/deployments', { query: clean(query) }),
  getSystemHealth: () => api('/platform/system-health'),
  getBackups: () => api('/platform/backups'),
  triggerBackup: (reason) => api('/platform/backup', { method: 'POST', body: { reason } }),
  verifyBackup: (filename) => api('/platform/backups/verify', { method: 'POST', body: { filename } }),

  // Operations
  getOperations: () => api('/platform/operations'),
  cancelDeployment: (id, reason, force = false) =>
    api(`/platform/deployments/${id}/cancel`, { method: 'POST', body: { reason, force } }),
  releaseTargetLock: (targetId, reason) => api(`/platform/targets/${targetId}/release-lock`, { method: 'POST', body: { reason } }),

  // Growth
  getFunnel: (query) => api('/platform/funnel', { query: clean(query) }),

  // Audit explorer
  getAuditLogs: (query) => api('/platform/audit-logs', { query: clean(query) }),
  exportAuditLogs: (query) => apiDownload('/platform/audit-logs/export', { query: clean(query), filename: 'audit-log.csv' }),

  // Communications
  getAnnouncements: (query) => api('/platform/announcements', { query: clean(query) }),
  /** body: { title, body, severity, audienceType, audience?, startsAt?, endsAt?, dismissible, reason } */
  createAnnouncement: (body) => api('/platform/announcements', { method: 'POST', body }),
  updateAnnouncement: (id, body) => api(`/platform/announcements/${id}`, { method: 'PATCH', body }),
  archiveAnnouncement: (id, reason) => api(`/platform/announcements/${id}/archive`, { method: 'POST', body: { reason } }),
  getBroadcasts: (query) => api('/platform/broadcasts', { query: clean(query) }),
  previewBroadcast: (body) => api('/platform/broadcasts/preview', { method: 'POST', body }),
  createBroadcast: (body) => api('/platform/broadcasts', { method: 'POST', body }),

  // Support inbox
  getSupportMessages: (query) => api('/platform/support', { query: clean(query) }),
  getSupportMessage: (id) => api(`/platform/support/${id}`),
  /** body: { status?, assignedToId? (null = nobody) } */
  updateSupportMessage: (id, body) => api(`/platform/support/${id}`, { method: 'PATCH', body }),
  addSupportNote: (id, body) => api(`/platform/support/${id}/notes`, { method: 'POST', body: { body } }),
  replySupportMessage: (id, body, close = false) => api(`/platform/support/${id}/reply`, { method: 'POST', body: { body, close } }),

  // Feature flags and settings
  getFeatureFlags: () => api('/platform/feature-flags'),
  setFeatureFlag: (key, enabled, reason) => api(`/platform/feature-flags/${key}`, { method: 'PUT', body: { enabled, reason } }),
  /** enabled null removes the workspace's override */
  setFeatureFlagOverride: (key, organizationId, enabled, reason) =>
    api(`/platform/feature-flags/${key}/organizations/${organizationId}`, { method: 'PUT', body: { enabled, reason } }),
  getSettings: () => api('/platform/settings'),
  setSetting: (key, value, reason) => api(`/platform/settings/${key}`, { method: 'PUT', body: { value, reason } }),

  // Reports
  getUsageReport: (query) => api('/platform/reports/usage', { query: clean(query) }),
  exportUsageReport: (query) => apiDownload('/platform/reports/usage/export', { query: clean(query), filename: 'usage-report.csv' }),
  getRevenueReport: () => api('/platform/reports/revenue'),

  // Website analytics (visits to the public site)
  getWebsiteReport: (query) => api('/platform/website/report', { query: clean(query) }),
  getWebsiteVisits: (query) => api('/platform/website/visits', { query: clean(query) }),
  getWebsiteVisit: (id) => api(`/platform/website/visits/${encodeURIComponent(id)}`),
  exportWebsiteVisits: (query) => apiDownload('/platform/website/visits/export', { query: clean(query), filename: 'website-visits.csv' }),

  // Billing across workspaces (never Paystack codes)
  getBillingOverview: () => api('/platform/billing/overview'),
  getSubscriptions: (query) => api('/platform/billing/subscriptions', { query: clean(query) }),
  getPayments: (query) => api('/platform/billing/payments', { query: clean(query) }),

  // Payments: Paystack key (write-only; only "sk_live_…abcd" comes back), the Pro plan and its price
  getPaymentStatus: () => api('/platform/payments'),
  getPaymentPricing: () => api('/platform/payments/pricing'),
  savePaymentKey: (secretKey, reason) => api('/platform/payments/key', { method: 'PUT', body: { secretKey, reason } }),
  removePaymentKey: (reason) => api('/platform/payments/key', { method: 'DELETE', body: { reason } }),
  /** planCode null: back to the .env plan */
  chooseProPlan: (planCode, reason) => api('/platform/payments/pro-plan', { method: 'PUT', body: { planCode, reason } }),
  /** amount in the minor unit (kobo, cents) */
  createProPlan: (body) => api('/platform/payments/pro-plan', { method: 'POST', body }),
  updateProPrice: (body) => api('/platform/payments/pro-plan', { method: 'PATCH', body }),

  // Plans: what each allows, and the trial length
  getPlanCatalog: () => api('/platform/plans'),
  setPlanCatalog: (value, reason) => api('/platform/plans', { method: 'PUT', body: { value, reason } }),
  resetPlanCatalog: (reason) => api('/platform/plans', { method: 'DELETE', body: { reason } }),

  // Read-only support access ("view as workspace"); returns { session, token }
  startSupportSession: (organizationId, reason, minutes = 60) =>
    api(`/platform/organizations/${organizationId}/support-sessions`, { method: 'POST', body: { reason, minutes } }),
  getSupportSessions: (query) => api('/platform/support-sessions', { query: clean(query) }),
  endSupportSession: (id) => api(`/platform/support-sessions/${id}/end`, { method: 'POST' }),
}
