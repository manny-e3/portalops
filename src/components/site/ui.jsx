// Building blocks for the public site (landing, product pages, legal, auth).
// One look everywhere: dark background, one green accent, calm type, mono only for code.
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'

export const ACCENT = '#00DF8F'

export function Container({ className = '', children, narrow = false }) {
  return <div className={`w-full mx-auto px-5 sm:px-8 ${narrow ? 'max-w-[860px]' : 'max-w-[1200px]'} ${className}`}>{children}</div>
}

/** A page section with even vertical rhythm. */
export function Section({ id, className = '', children, border = false }) {
  return (
    <section id={id} className={`py-20 sm:py-24 scroll-mt-20 ${border ? 'border-t border-white/[0.07]' : ''} ${className}`}>
      {children}
    </section>
  )
}

export function Eyebrow({ children, className = '' }) {
  return <div className={`text-[12px] font-mono uppercase tracking-[0.14em] text-[#00DF8F]/90 ${className}`}>{children}</div>
}

/** Section heading: eyebrow, title and an optional lead, left or centred. */
export function SectionHeading({ eyebrow, title, lead, center = false, className = '' }) {
  return (
    <div className={`${center ? 'text-center mx-auto' : ''} max-w-[680px] ${className}`}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-[30px] sm:text-[38px] leading-[1.1] font-semibold tracking-[-0.02em] text-white text-balance">{title}</h2>
      {lead && <p className="mt-4 text-[16px] sm:text-[17px] leading-relaxed text-zinc-400 text-pretty">{lead}</p>}
    </div>
  )
}

/** Top of an inner page (Features, Security, Docs, …). */
export function PageHero({ eyebrow, title, lead, children }) {
  return (
    <div className="relative overflow-hidden border-b border-white/[0.07]">
      <Glow />
      <Container className="relative pt-16 sm:pt-20 pb-14 sm:pb-16">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="mt-3 max-w-[820px] text-[36px] sm:text-[50px] leading-[1.05] font-semibold tracking-[-0.025em] text-white text-balance">{title}</h1>
        {lead && <p className="mt-5 max-w-[640px] text-[17px] sm:text-[18px] leading-relaxed text-zinc-400 text-pretty">{lead}</p>}
        {children && <div className="mt-8">{children}</div>}
      </Container>
    </div>
  )
}

/** Soft green light at the top of a hero. Decorative. */
export function Glow({ className = '' }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-[420px] ${className}`}>
      <div className="absolute left-1/2 -translate-x-1/2 -top-40 w-[900px] h-[420px] rounded-full bg-[#00DF8F]/[0.07] blur-[100px]" />
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
        }}
      />
    </div>
  )
}

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00DF8F]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B0E] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer'
const buttonSizes = { md: 'h-10 px-4 text-[14px]', lg: 'h-12 px-6 text-[15px]' }
const buttonTones = {
  primary: 'bg-[#00DF8F] text-[#04140D] hover:bg-[#2BE8A5]',
  secondary: 'bg-white/[0.06] text-white border border-white/10 hover:bg-white/[0.1]',
  ghost: 'text-zinc-300 hover:text-white',
}

export const buttonClass = (tone = 'primary', size = 'md') => `${buttonBase} ${buttonSizes[size]} ${buttonTones[tone]}`

/** A link styled as a button. `to` for app routes, `href` for anchors and mailto. */
export function ButtonLink({ to, href, tone = 'primary', size = 'md', arrow = false, className = '', children, ...rest }) {
  const cls = `${buttonClass(tone, size)} ${className}`
  const body = (
    <>
      {children}
      {arrow && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {body}
      </Link>
    )
  }
  return (
    <a href={href} className={cls} {...rest}>
      {body}
    </a>
  )
}

export function Card({ className = '', children, as: Tag = 'div' }) {
  return <Tag className={`rounded-2xl border border-white/[0.08] bg-[#0A1215] ${className}`}>{children}</Tag>
}

export function IconTile({ icon: Icon, className = '' }) {
  return (
    <div className={`w-10 h-10 rounded-xl border border-[#00DF8F]/20 bg-[#00DF8F]/[0.08] text-[#00DF8F] flex items-center justify-center shrink-0 ${className}`}>
      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
    </div>
  )
}

/** A feature: icon, title, text. */
export function Feature({ icon, title, children }) {
  return (
    <div>
      <IconTile icon={icon} />
      <h3 className="mt-4 text-[16px] font-semibold text-white">{title}</h3>
      <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-400">{children}</p>
    </div>
  )
}

export function CheckList({ items, className = '' }) {
  return (
    <ul className={`space-y-2.5 ${className}`}>
      {items.map((item) => (
        <li key={typeof item === 'string' ? item : item.key} className="flex gap-2.5 text-[14.5px] leading-relaxed text-zinc-300">
          <Check className="w-4 h-4 mt-[3px] shrink-0 text-[#00DF8F]" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

/** A dark window with a title bar, for code and terminal output. */
export function CodeWindow({ title, meta, children, className = '' }) {
  return (
    <div className={`rounded-xl border border-white/[0.09] bg-[#05090B] overflow-hidden shadow-2xl shadow-black/40 ${className}`}>
      <div className="h-10 px-4 flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          </div>
          {title && <span className="text-[12px] font-mono text-zinc-400">{title}</span>}
        </div>
        {meta && <span className="text-[11.5px] font-mono text-zinc-500">{meta}</span>}
      </div>
      <div className="p-4 sm:p-5 font-mono text-[12.5px] leading-[1.75] overflow-x-auto">{children}</div>
    </div>
  )
}

/** Inline code. */
export function Code({ children }) {
  return <code className="px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/[0.06] font-mono text-[0.88em] text-zinc-200">{children}</code>
}

/** Closing call to action used at the bottom of most pages. */
export function CtaBand({ title = 'Deploy from Git to your own servers.', lead = 'Start with a 14-day trial. No card needed.', children }) {
  return (
    <Section border>
      <Container>
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0A1215] px-6 py-14 sm:px-14 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[640px] h-[300px] rounded-full bg-[#00DF8F]/[0.08] blur-[90px]" />
          <h2 className="relative text-[28px] sm:text-[36px] font-semibold tracking-[-0.02em] text-white text-balance">{title}</h2>
          <p className="relative mt-3 text-[16px] text-zinc-400">{lead}</p>
          <div className="relative mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            {children ?? (
              <>
                <ButtonLink to="/register" size="lg" arrow>
                  Start free trial
                </ButtonLink>
                <ButtonLink to="/docs" size="lg" tone="secondary">
                  Read the docs
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </Container>
    </Section>
  )
}
