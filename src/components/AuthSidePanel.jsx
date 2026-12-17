import { GitBranch, KeyRound, RotateCcw, Users } from 'lucide-react'

const POINTS = [
  {
    icon: GitBranch,
    title: 'Deploy from Git over SSH',
    text: 'Push to a branch, or click Deploy, and PortalOps ships that exact commit to your own Linux, shared-hosting or Windows server.',
  },
  {
    icon: RotateCcw,
    title: 'Live logs and rollback',
    text: 'Watch every line as it runs. Redeploy any earlier successful commit if something goes wrong.',
  },
  {
    icon: KeyRound,
    title: 'Secrets stay encrypted',
    text: 'SSH keys, passwords and environment values are encrypted with AES-256-GCM. Two-factor sign-in for every account.',
  },
  {
    icon: Users,
    title: 'Built for teams',
    text: 'Admins, deployers and viewers, deploy guardrails, and an audit log of every change.',
  },
]

/** Right-hand panel on the sign-in and sign-up pages (large screens only). */
export function AuthSidePanel() {
  return (
    <aside
      aria-label="About PortalOps"
      className="hidden lg:flex lg:w-1/2 relative overflow-hidden border-l border-white/[0.07] bg-[#04080A] items-center"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-24 w-[560px] h-[460px] rounded-full bg-[#00DF8F]/[0.07] blur-[110px]" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at top right, black 10%, transparent 65%)',
          WebkitMaskImage: 'radial-gradient(ellipse at top right, black 10%, transparent 65%)',
        }}
      />
      <div className="relative w-full max-w-[520px] mx-auto px-12 xl:px-16 py-16">
        <div className="text-[12px] font-mono uppercase tracking-[0.14em] text-[#00DF8F]/90">PortalOps</div>
        <h2 className="mt-3 text-[30px] xl:text-[34px] leading-[1.12] font-semibold tracking-[-0.02em] text-white text-balance">
          Push-to-deploy for the servers you already run.
        </h2>
        <ul className="mt-10 space-y-7">
          {POINTS.map((p) => (
            <li key={p.title} className="flex gap-4">
              <div className="w-10 h-10 rounded-xl border border-[#00DF8F]/20 bg-[#00DF8F]/[0.08] text-[#00DF8F] flex items-center justify-center shrink-0">
                <p.icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-white">{p.title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-zinc-400">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
