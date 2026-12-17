import { useState } from 'react'
import { Loader2, LogOut, Mail, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { AuthAlert, AuthShell, authPrimaryBtn, authSecondaryBtn } from '../components/AuthShell'

export function ConfirmEmailPending() {
  const { user, resendConfirmation, logout } = useAuth()
  const { showToast } = useToast()

  const [isResending, setIsResending] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)

  const email = user?.email || 'your registered email'

  const handleResend = async () => {
    setIsResending(true)
    setResendSuccess(false)
    try {
      await resendConfirmation(user?.email)
      setResendSuccess(true)
      showToast({
        type: 'success',
        title: 'Confirmation Resent',
        message: `A new confirmation link has been sent to ${email}.`,
      })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to Resend',
        message: err.message || 'Could not resend confirmation email.',
      })
    } finally {
      setIsResending(false)
    }
  }

  const handleCheckStatus = () => {
    window.location.reload()
  }

  return (
    <AuthShell
      side={false}
      docTitle="Confirm your email"
      title="Confirm your email address"
      subtitle="Before you set up your workspace, please verify your email address."
      footer={
        <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 hover:text-zinc-300 cursor-pointer">
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out
        </button>
      }
    >
      <div className="space-y-6">
        <div className="flex items-start gap-3 p-4 rounded-xl border border-white/[0.08] bg-[#0A1215]">
          <div className="w-10 h-10 rounded-full bg-[#00DF8F]/10 border border-[#00DF8F]/25 flex items-center justify-center text-[#00DF8F] shrink-0">
            <Mail className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-[15px] text-zinc-400 leading-relaxed">
            We sent a confirmation link to <strong className="text-white font-medium break-all">{email}</strong>. Open it to confirm your account.
          </p>
        </div>

        <div className="space-y-3">
          <button type="button" onClick={handleCheckStatus} className={authPrimaryBtn}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>I've confirmed it, refresh</span>
          </button>
          <button type="button" disabled={isResending} onClick={handleResend} className={authSecondaryBtn}>
            {isResending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Resending…</span>
              </>
            ) : (
              <span>Resend confirmation email</span>
            )}
          </button>
        </div>

        {resendSuccess && <AuthAlert tone="success">A new confirmation link is on its way to your inbox.</AuthAlert>}

        <p className="text-[14px] text-zinc-500">Didn't get it? Check your spam folder, or ask your workspace admin.</p>
      </div>
    </AuthShell>
  )
}
