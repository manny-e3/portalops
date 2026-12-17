import { Link } from 'react-router-dom'
import { Wordmark } from './PublicNav'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      ['/features', 'Features'],
      ['/pricing', 'Pricing'],
      ['/integrations', 'Servers & stacks'],
      ['/changelog', 'Changelog'],
    ],
  },
  {
    title: 'Developers',
    links: [
      ['/docs', 'Documentation'],
      ['/docs#quickstart', 'Quickstart'],
      ['/docs#api', 'API tokens & CI'],
      ['/docs#webhooks', 'GitHub webhooks'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['/security', 'Security'],
      ['/contact', 'Contact'],
      ['/terms', 'Terms of service'],
      ['/privacy', 'Privacy policy'],
    ],
  },
]

export function PublicFooter() {
  return (
    <footer className="mt-auto border-t border-white/[0.07] bg-[#04080A]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-14 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
          <div className="col-span-2">
            <Link to="/" aria-label="PortalOps home">
              <Wordmark size="sm" />
            </Link>
            <p className="mt-4 max-w-[300px] text-[14px] leading-relaxed text-zinc-500">
              Push-to-deploy from Git to the servers you already run: Linux VPS, shared hosting with SSH, and Windows Server.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="text-[13px] font-semibold text-zinc-200">{col.title}</div>
              <ul className="mt-4 space-y-3">
                {col.links.map(([to, label]) => (
                  <li key={to}>
                    <Link to={to} className="text-[14px] text-zinc-500 hover:text-zinc-200 transition-colors">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row gap-3 justify-between text-[13px] text-zinc-600">
          <span>&copy; {new Date().getFullYear()} PortalOps. All rights reserved.</span>
          <a href="mailto:info@portalops.online" className="hover:text-zinc-300 transition-colors">
            info@portalops.online
          </a>
        </div>
      </div>
    </footer>
  )
}
