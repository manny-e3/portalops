import { useState, useEffect } from 'react'
import { Eye, EyeOff, KeyRound, Moon, Save, Sun } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useTheme } from '../context/ThemeContext'
import { can } from '../utils/permissions'
import { TwoFactorSection } from './settings/TwoFactorSection'
import { Alert, Badge, Button, Field, PageHeader, Panel, Tabs, Toggle, inputClass, cx } from '../components/app/ui'

export function ProfileView() {
  const { user, isSuperAdmin, platformRole, organizationName, updateProfile, changePassword } = useAuth()
  const { showToast } = useToast()
  const { isDark, toggleTheme } = useTheme()

  // ?tab=security opens a tab directly (the platform console links here to turn on 2FA).
  const [activeTab, setActiveTab] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return ['details', 'security', 'permissions', 'preferences'].includes(tab) ? tab : 'details'
  })

  // Profile fields state
  const [name, setName] = useState(user?.name || '')
  const [roleTitle, setRoleTitle] = useState(user?.roleTitle || '')
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)

  useEffect(() => {
    if (user?.name) setName(user.name)
    if (user?.roleTitle !== undefined) setRoleTitle(user.roleTitle || '')
  }, [user?.name, user?.roleTitle])

  // Password fields state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [isChangingPw, setIsChangingPw] = useState(false)
  const [passwordError, setPasswordError] = useState(null)

  // Notification preferences state
  const [notifyDeploys, setNotifyDeploys] = useState(user?.notifyDeploySuccess !== false)
  const [notifyFailures, setNotifyFailures] = useState(user?.notifyDeployFailures !== false)
  const [isUpdatingAlerts, setIsUpdatingAlerts] = useState(false)

  useEffect(() => {
    if (user) {
      if (user.notifyDeploySuccess !== undefined) setNotifyDeploys(user.notifyDeploySuccess !== false)
      if (user.notifyDeployFailures !== undefined) setNotifyFailures(user.notifyDeployFailures !== false)
    }
  }, [user?.notifyDeploySuccess, user?.notifyDeployFailures])

  // Email alerts for this person (deploy.job reads these). Only the two deploy alerts are ever sent.
  const handleToggleAlert = async (key, newValue) => {
    const next = { notifyDeployFailures: notifyFailures, notifyDeploySuccess: notifyDeploys, [key]: newValue }
    const set = key === 'notifyDeployFailures' ? setNotifyFailures : setNotifyDeploys
    set(newValue)
    setIsUpdatingAlerts(true)
    try {
      await updateProfile(next)
      showToast({ type: 'success', title: 'Email alerts saved' })
    } catch (err) {
      set(!newValue)
      showToast({ type: 'error', title: 'Not saved', message: err.message || 'Could not update your email alerts.' })
    } finally {
      setIsUpdatingAlerts(false)
    }
  }

  const userRole = (user?.role || '').toUpperCase()

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!name.trim()) {
      showToast({ type: 'error', title: 'Validation Error', message: 'Full name cannot be empty.' })
      return
    }

    setIsUpdatingProfile(true)
    try {
      await updateProfile({
        name: name.trim(),
        roleTitle: roleTitle.trim(),
      })
      showToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your personal information has been saved successfully.',
      })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not update your profile details.',
      })
    } finally {
      setIsUpdatingProfile(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPasswordError(null)

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters, with a letter and a number.')
      return
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError('New password must contain at least one letter and one number.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }

    setIsChangingPw(true)
    try {
      await changePassword({
        currentPassword,
        newPassword,
      })
      showToast({
        type: 'success',
        title: 'Password Changed',
        message: 'Your account password has been updated. Other device sessions have been ended for security.',
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setPasswordError(err.message || 'Current password was incorrect. Please try again.')
    } finally {
      setIsChangingPw(false)
    }
  }

  // Password strength, a hint only: the API's own rule is the minimum length.
  const strength = (() => {
    if (!newPassword) return null
    let score = 0
    if (newPassword.length >= 8) score += 1
    if (newPassword.length >= 12) score += 1
    if (/[A-Z]/.test(newPassword)) score += 1
    if (/[0-9]/.test(newPassword)) score += 1
    if (/[^A-Za-z0-9]/.test(newPassword)) score += 1
    if (score <= 2) return { label: 'Weak', pct: 33, cls: 'bg-app-err' }
    if (score <= 4) return { label: 'Fair', pct: 66, cls: 'bg-app-warn' }
    return { label: 'Strong', pct: 100, cls: 'bg-app-ok' }
  })()

  // What this role may do, checked with the same map the app uses.
  const capabilities = [
    ['deploy:create', 'Start deploys', 'Deploy a project to its targets by hand.'],
    ['deploy:rollback', 'Roll back', 'Redeploy an earlier successful commit.'],
    ['projects:manage', 'Manage projects', 'Create and change projects, targets and their environment variables.'],
    ['servers:manage', 'Manage servers', 'Add servers and change their SSH access.'],
    ['users:manage', 'Manage the team', 'Add members, change roles, deactivate accounts.'],
    ['audit:view', 'Read the audit log', 'See who changed what in the workspace.'],
  ]

  const tabs = [
    { id: 'details', label: 'Details' },
    { id: 'security', label: 'Password and sign-in' },
    { id: 'permissions', label: 'Your role' },
    { id: 'preferences', label: 'Preferences' },
  ]

  const pwToggle = (shown, setShown, label) => (
    <button
      type="button"
      onClick={() => setShown(!shown)}
      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-app-subtle hover:text-app-fg cursor-pointer"
      aria-label={shown ? `Hide ${label}` : `Show ${label}`}
    >
      {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  )

  return (
    <div className="max-w-[920px]">
      <PageHeader title="Your profile" description="Your name, password, two-factor sign-in and email alerts." />

      <Panel className="mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-app-accent-soft text-app-accent-text flex items-center justify-center text-[18px] font-semibold overflow-hidden shrink-0" aria-hidden="true">
            {user?.avatar && user.avatar !== '/avatar.jpg' ? (
              <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              (user?.name || user?.email || '?').slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-semibold text-app-fg">{user?.name || user?.email}</h2>
              {userRole && <Badge tone="accent">{userRole.charAt(0) + userRole.slice(1).toLowerCase()}</Badge>}
              {isSuperAdmin && platformRole && <Badge tone="warn">Platform {String(platformRole).toLowerCase().replace(/_/g, ' ')}</Badge>}
            </div>
            <p className="mt-0.5 text-[13px] text-app-muted">
              {user?.email}
              {user?.roleTitle && ` · ${user.roleTitle}`}
              {organizationName && ` · ${organizationName}`}
            </p>
          </div>
        </div>
      </Panel>

      <Tabs className="mb-6" items={tabs} value={activeTab} onChange={setActiveTab} />

      {activeTab === 'details' && (
        <Panel title="Details" description="Shown to your team, on deploys you start and in the audit log.">
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-[520px]">
            <Field label="Name">
              {(id) => <input id={id} type="text" required maxLength={191} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />}
            </Field>
            <Field label="Email" hint="Your sign-in address. It can’t be changed here.">
              {(id, describedBy) => <input id={id} aria-describedby={describedBy} type="email" disabled value={user?.email || ''} className={inputClass} />}
            </Field>
            <Field label="Job title" optional>
              {(id) => (
                <input id={id} type="text" maxLength={191} value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="e.g. Backend engineer" className={inputClass} />
              )}
            </Field>
            <Button type="submit" tone="primary" icon={Save} loading={isUpdatingProfile}>
              Save
            </Button>
          </form>
        </Panel>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6">
          <Panel title="Password" description="Changing it signs you out everywhere else.">
            <form onSubmit={handleChangePassword} className="space-y-4 max-w-[460px]">
              {passwordError && <Alert tone="err">{passwordError}</Alert>}
              <Field label="Current password">
                {(id) => (
                  <div className="relative">
                    <input
                      id={id}
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={cx(inputClass, 'pr-10')}
                    />
                    {pwToggle(showCurrentPw, setShowCurrentPw, 'current password')}
                  </div>
                )}
              </Field>
              <Field label="New password" hint="At least 8 characters, with a letter and a number.">
                {(id, describedBy) => (
                  <div className="relative">
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      type={showNewPw ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={cx(inputClass, 'pr-10')}
                    />
                    {pwToggle(showNewPw, setShowNewPw, 'new password')}
                  </div>
                )}
              </Field>
              {strength && (
                <div className="space-y-1" aria-live="polite">
                  <div className="flex justify-between text-[12.5px] text-app-muted">
                    <span>Strength</span>
                    <span className="text-app-fg">{strength.label}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-app-line overflow-hidden">
                    <div className={cx('h-full transition-all', strength.cls)} style={{ width: `${strength.pct}%` }} />
                  </div>
                </div>
              )}
              <Field label="Confirm new password">
                {(id) => (
                  <input id={id} type="password" required autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
                )}
              </Field>
              <Button type="submit" tone="primary" icon={KeyRound} loading={isChangingPw}>
                Change password
              </Button>
            </form>
          </Panel>

          <TwoFactorSection />
        </div>
      )}

      {activeTab === 'permissions' && (
        <Panel title="Your role" description={`You are ${userRole ? `a${/^[AEIOU]/.test(userRole) ? 'n' : ''} ${userRole.toLowerCase()}` : 'a member'}${organizationName ? ` in ${organizationName}` : ''}. An admin can change your role on the Team page.`} flush>
          <ul className="divide-y divide-app-line">
            {capabilities.map(([key, title, desc]) => {
              const ok = can(userRole, key)
              return (
                <li key={key} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className={cx('text-[14px] font-medium', ok ? 'text-app-fg' : 'text-app-muted')}>{title}</div>
                    <div className="text-[13px] text-app-muted">{desc}</div>
                  </div>
                  <Badge tone={ok ? 'ok' : 'neutral'}>{ok ? 'Allowed' : 'Not allowed'}</Badge>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      {activeTab === 'preferences' && (
        <div className="space-y-6">
          <Panel title="Appearance">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[14px] font-medium text-app-fg">Theme</div>
                <div className="text-[13px] text-app-muted">{isDark ? 'Dark' : 'Light'}. Saved in this browser.</div>
              </div>
              <Button icon={isDark ? Sun : Moon} onClick={toggleTheme}>
                Use {isDark ? 'light' : 'dark'}
              </Button>
            </div>
          </Panel>

          <Panel title="Email alerts" description={`Sent to ${user?.email ?? 'you'}, for deploys in this workspace.`} bodyClassName="p-5 space-y-5">
            <Toggle
              label="When a deploy fails"
              description="With the project, target and commit, so you can open the log."
              checked={notifyFailures}
              onChange={(v) => handleToggleAlert('notifyDeployFailures', v)}
              disabled={isUpdatingAlerts}
            />
            <Toggle
              label="When a deploy succeeds"
              description="For every successful deploy, on any target."
              checked={notifyDeploys}
              onChange={(v) => handleToggleAlert('notifyDeploySuccess', v)}
              disabled={isUpdatingAlerts}
            />
          </Panel>
        </div>
      )}
    </div>
  )
}
