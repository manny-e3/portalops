import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, BookOpen, Building2, Check, CheckCircle2, Copy, LifeBuoy, Loader2, Mail, ShieldAlert } from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ButtonLink, Card, Container, PageHero, Section, buttonClass } from '../components/site/ui'

const INBOX = 'info@portalops.online'

// Values are what the support inbox files messages under; other pages link here with ?category=.
const CATEGORIES = [
  ['support', 'Technical support'],
  ['feature', 'Feature request'],
  ['enterprise', 'Enterprise plan'],
  ['hosting-provider', 'Hosting company partnership'],
  ['internal-tools', 'Internal developer platform'],
  ['partnership', 'Tooling and integrations'],
  ['custom', 'Custom setup'],
  ['security', 'Security vulnerability'],
]

const fieldCls =
  'w-full rounded-lg border border-white/10 bg-[#05090B] px-3.5 text-[15px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00DF8F]/60 focus:ring-2 focus:ring-[#00DF8F]/25 transition-colors'
const labelCls = 'block text-[14px] font-medium text-zinc-200 mb-2'

const CHANNELS = [
  { icon: LifeBuoy, title: 'Support', text: 'Problems with a deploy, a server connection or your account. Include the deploy number if you have one.' },
  { icon: Building2, title: 'Sales and partnerships', text: 'Enterprise plans, hosting companies offering PortalOps to their customers, and internal platforms.' },
  { icon: ShieldAlert, title: 'Security reports', text: 'Choose “Security vulnerability” below, or email us. Please give us time to fix an issue before you share it.' },
]

export function ContactView() {
  const [searchParams] = useSearchParams()
  const paramCategory = searchParams.get('category') || 'support'
  const paramSubject = searchParams.get('subject') || ''

  const [formData, setFormData] = useState({ name: '', email: '', category: paramCategory, subject: paramSubject, message: '' })
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [copied, setCopied] = useState(false)

  // A link from another page (e.g. "Talk to us") picks the category and subject.
  useEffect(() => {
    setFormData((prev) => ({ ...prev, category: paramCategory, subject: prev.subject || paramSubject }))
  }, [paramCategory, paramSubject])

  // A category we don't list (from an old link) still shows in the select.
  const categories = CATEGORIES.some(([v]) => v === formData.category) ? CATEGORIES : [...CATEGORIES, [formData.category, formData.category]]

  const set = (key) => (e) => setFormData((prev) => ({ ...prev, [key]: e.target.value }))

  const copyEmail = () => {
    navigator.clipboard?.writeText(INBOX)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMsg('')
    try {
      const res = await fetch('/api/v1/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(formData),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.ok === false) {
        const fields = data?.error?.details?.fields
        const detail = Array.isArray(fields) && fields.length ? fields.map((f) => `${f.field.replace(/^body\./, '')} ${f.message}`).join('; ') : null
        throw new Error(detail || data?.error?.message || `Your message wasn't sent. You can email ${INBOX} instead.`)
      }
      setSubmitted(true)
      setSuccessMsg(data.message || 'Thanks, your message reached the PortalOps team. We will reply by email.')
    } catch (err) {
      setErrorMsg(err.message || `We couldn't reach the server. You can email ${INBOX} instead.`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const reset = () => {
    setSubmitted(false)
    setSuccessMsg('')
    setFormData((prev) => ({ ...prev, subject: '', message: '' }))
  }

  return (
    <SiteLayout title="Contact">
      <PageHero
        eyebrow="Contact"
        title="Talk to the people who build PortalOps."
        lead="Messages go straight to our team's inbox, and we answer by email. For how-to questions, the docs are usually faster."
      />

      <Section>
        <Container className="grid lg:grid-cols-[1.35fr_1fr] gap-10 items-start">
          <Card className="p-6 sm:p-9">
            {submitted ? (
              <div className="py-10 text-center" role="status">
                <CheckCircle2 className="w-10 h-10 mx-auto text-[#00DF8F]" aria-hidden="true" />
                <h2 className="mt-5 text-[22px] font-semibold text-white">Message sent</h2>
                <p className="mt-3 max-w-[420px] mx-auto text-[15px] leading-relaxed text-zinc-400">{successMsg}</p>
                <p className="mt-1 text-[14px] text-zinc-500">We'll reply to {formData.email}.</p>
                <button type="button" onClick={reset} className={`${buttonClass('secondary', 'md')} mt-8`}>
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <h2 className="text-[20px] font-semibold text-white">Send us a message</h2>
                <p className="mt-1.5 text-[14px] text-zinc-500">All fields except subject are required.</p>

                {errorMsg && (
                  <div role="alert" className="mt-6 flex gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-[14px] text-rose-200">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
                    <div>
                      <p>{errorMsg}</p>
                      <a
                        href={`mailto:${INBOX}?subject=${encodeURIComponent(formData.subject || 'PortalOps inquiry')}&body=${encodeURIComponent(formData.message || '')}`}
                        className="mt-1.5 inline-block font-medium text-white underline underline-offset-2"
                      >
                        Email {INBOX} instead
                      </a>
                    </div>
                  </div>
                )}

                <div className="mt-7 grid sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="contact-name" className={labelCls}>Name</label>
                    <input id="contact-name" type="text" required maxLength={191} autoComplete="name" value={formData.name} onChange={set('name')} className={`${fieldCls} h-11`} />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className={labelCls}>Work email</label>
                    <input id="contact-email" type="email" required autoComplete="email" value={formData.email} onChange={set('email')} className={`${fieldCls} h-11`} />
                  </div>
                </div>

                <div className="mt-5 grid sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="contact-category" className={labelCls}>Topic</label>
                    <select id="contact-category" value={formData.category} onChange={set('category')} className={`${fieldCls} h-11`}>
                      {categories.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="contact-subject" className={labelCls}>
                      Subject <span className="font-normal text-zinc-500">(optional)</span>
                    </label>
                    <input id="contact-subject" type="text" maxLength={200} value={formData.subject} onChange={set('subject')} className={`${fieldCls} h-11`} />
                  </div>
                </div>

                <div className="mt-5">
                  <label htmlFor="contact-message" className={labelCls}>Message</label>
                  <textarea
                    id="contact-message"
                    required
                    rows={7}
                    maxLength={10000}
                    value={formData.message}
                    onChange={set('message')}
                    placeholder={formData.category === 'support' ? 'What happened, which project or server, and the deploy number if you have one.' : ''}
                    className={`${fieldCls} py-3 leading-relaxed resize-y`}
                  />
                </div>

                <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-[13px] text-zinc-500">We use your details only to answer this message.</p>
                  <button type="submit" disabled={isSubmitting} className={buttonClass('primary', 'lg')}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null}
                    {isSubmitting ? 'Sending…' : 'Send message'}
                  </button>
                </div>
              </form>
            )}
          </Card>

          <div className="space-y-5">
            <Card className="p-6">
              <div className="flex items-center gap-2.5 text-[15px] font-semibold text-white">
                <Mail className="w-4 h-4 text-[#00DF8F]" aria-hidden="true" />
                Prefer email?
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#05090B] px-3.5 py-2.5">
                <a href={`mailto:${INBOX}`} className="font-mono text-[14px] text-zinc-200 hover:text-white">{INBOX}</a>
                <button type="button" onClick={copyEmail} className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 hover:text-white cursor-pointer" aria-label="Copy email address">
                  {copied ? <Check className="w-4 h-4 text-[#00DF8F]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                  <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </Card>

            {CHANNELS.map((c) => (
              <Card key={c.title} className="p-6">
                <div className="flex items-center gap-2.5 text-[15px] font-semibold text-white">
                  <c.icon className="w-4 h-4 text-[#00DF8F]" aria-hidden="true" />
                  {c.title}
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-zinc-400">{c.text}</p>
              </Card>
            ))}

            <Card className="p-6">
              <div className="flex items-center gap-2.5 text-[15px] font-semibold text-white">
                <BookOpen className="w-4 h-4 text-[#00DF8F]" aria-hidden="true" />
                Looking for how-to?
              </div>
              <p className="mt-2.5 text-[14px] leading-relaxed text-zinc-400">Server setup, webhooks, API tokens and rollbacks are covered step by step.</p>
              <ButtonLink to="/docs" tone="secondary" arrow className="mt-5">Read the docs</ButtonLink>
            </Card>
          </div>
        </Container>
      </Section>
    </SiteLayout>
  )
}
