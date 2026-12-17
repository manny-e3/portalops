// Pricing table from GET /api/v1/pricing: the plan limits the API enforces and the Pro price
// from Paystack. Nothing here is hard-coded, so the page can't disagree with checkout.
import { useEffect, useState } from 'react'
import { Check, Minus } from 'lucide-react'
import { api } from '../../services/api'
import { ButtonLink, Card } from './ui'

const money = (amount, currency) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100)
  } catch {
    return `${currency} ${(amount / 100).toFixed(2)}`
  }
}

const limit = (n, noun) => (n === null || n === undefined ? `Unlimited ${noun}` : `${n} ${n === 1 ? noun.replace(/s$/, '') : noun}`)

const INCLUDED = [
  'Deploys from GitHub on push, or by hand',
  'Rollback to any earlier successful commit',
  'Encrypted environment variables',
  'Live deploy logs',
  'Roles, two-factor sign-in and an audit log',
  'Slack, Teams and Discord alerts',
]

function LimitRow({ ok = true, children }) {
  return (
    <li className="flex gap-2.5 text-[14px] text-zinc-300">
      {ok ? <Check className="w-4 h-4 mt-[3px] text-[#00DF8F] shrink-0" aria-hidden="true" /> : <Minus className="w-4 h-4 mt-[3px] text-zinc-600 shrink-0" aria-hidden="true" />}
      <span className={ok ? '' : 'text-zinc-500'}>{children}</span>
    </li>
  )
}

function Limits({ plan }) {
  return (
    <ul className="space-y-2.5">
      <LimitRow>{limit(plan.projects, 'projects')}</LimitRow>
      <LimitRow>{limit(plan.servers, 'servers')}</LimitRow>
      <LimitRow>{limit(plan.members, 'team members')}</LimitRow>
      <LimitRow>{plan.concurrentDeploys === null ? 'No limit on deploys at once' : `${plan.concurrentDeploys} deploys running at once`}</LimitRow>
      <LimitRow ok={plan.aiFeatures}>AI failure diagnosis and release notes</LimitRow>
    </ul>
  )
}

export function PricingTable() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let live = true
    api('/pricing')
      .then((d) => live && setData(d))
      .catch(() => live && setError(true))
    return () => {
      live = false
    }
  }, [])

  if (error) {
    return (
      <Card className="p-8 text-center text-zinc-400">
        Pricing couldn't be loaded just now. <a href="mailto:info@portalops.online" className="text-[#00DF8F] hover:underline">Email us</a> and we'll send it.
      </Card>
    )
  }
  if (!data) {
    return (
      <div className="grid md:grid-cols-3 gap-5" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="h-[460px] animate-pulse" />
        ))}
      </div>
    )
  }

  const { plans, proPrice, trialDays } = data
  const tiers = [
    {
      id: 'FREE',
      name: 'Free',
      price: money(0, proPrice?.currency ?? 'USD'),
      per: 'forever',
      blurb: 'For a side project or a single small site.',
      cta: <ButtonLink to="/register" tone="secondary" className="w-full">Start free trial</ButtonLink>,
    },
    {
      id: 'PRO',
      name: 'Pro',
      price: proPrice ? money(proPrice.amount, proPrice.currency) : null,
      per: proPrice ? `per workspace / ${proPrice.interval === 'annually' ? 'year' : 'month'}` : null,
      blurb: 'For teams shipping several apps to several servers.',
      featured: true,
      cta: <ButtonLink to="/register" className="w-full" arrow>Start free trial</ButtonLink>,
    },
    {
      id: 'ENTERPRISE',
      name: 'Enterprise',
      price: 'Custom',
      per: 'billed by agreement',
      blurb: 'For hosting companies and large internal platforms.',
      cta: <ButtonLink to="/contact?category=enterprise&subject=Enterprise%20plan" tone="secondary" className="w-full">Talk to us</ButtonLink>,
    },
  ]

  return (
    <div>
      <div className="grid md:grid-cols-3 gap-5">
        {tiers.map((t) => (
          <Card
            key={t.id}
            className={`relative p-7 flex flex-col ${t.featured ? 'border-[#00DF8F]/40 bg-gradient-to-b from-[#00DF8F]/[0.06] to-[#0A1215]' : ''}`}
          >
            {t.featured && (
              <span className="absolute -top-3 left-7 px-2.5 py-1 rounded-full bg-[#00DF8F] text-[#04140D] text-[11px] font-semibold">Most teams</span>
            )}
            <h3 className="text-[18px] font-semibold text-white">{t.name}</h3>
            <p className="mt-1.5 text-[14px] text-zinc-400 min-h-[42px]">{t.blurb}</p>
            <div className="mt-6 flex items-baseline gap-2 min-h-[44px]">
              {t.price ? (
                <>
                  <span className="text-[36px] font-semibold tracking-tight text-white">{t.price}</span>
                  <span className="text-[13px] text-zinc-500">{t.per}</span>
                </>
              ) : (
                <span className="text-[15px] text-zinc-400">Price shown in Billing after you sign up</span>
              )}
            </div>
            <div className="mt-6">{t.cta}</div>
            <div className="mt-7 pt-6 border-t border-white/[0.07] flex-1">
              <Limits plan={plans[t.id]} />
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid md:grid-cols-[1fr_auto] gap-6 items-center rounded-2xl border border-white/[0.08] bg-[#0A1215] p-6 sm:p-7">
        <div>
          <h3 className="text-[16px] font-semibold text-white">Every plan includes</h3>
          <ul className="mt-4 grid sm:grid-cols-2 gap-x-8 gap-y-2.5">
            {INCLUDED.map((i) => (
              <LimitRow key={i}>{i}</LimitRow>
            ))}
          </ul>
        </div>
        <p className="md:max-w-[260px] text-[14px] leading-relaxed text-zinc-400">
          New workspaces start with a {trialDays}-day trial: {plans.TRIAL.projects} projects, {plans.TRIAL.servers} servers and AI features, no card needed.
          Afterwards you stay on Free unless you upgrade. Your servers are your own, so there's no charge for compute.
        </p>
      </div>
    </div>
  )
}
