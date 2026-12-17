import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, LayoutGrid, FolderGit2, Server, Rocket, Users, ScrollText, Settings, CreditCard, Plus, User, CornerDownLeft } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { cx } from './app/ui'

const PAGES = [
  { id: 'nav-dash', title: 'Dashboard', subtitle: 'Recent deploys and server health', path: '/dashboard', icon: LayoutGrid },
  { id: 'nav-proj', title: 'Projects', path: '/projects', icon: FolderGit2 },
  { id: 'nav-deps', title: 'Deployments', subtitle: 'Every deploy with its log', path: '/deployments', icon: Rocket },
  { id: 'nav-serv', title: 'Servers', path: '/servers', icon: Server },
  { id: 'nav-team', title: 'Team', subtitle: 'Members, roles and invitations', path: '/users', icon: Users },
  { id: 'nav-audit', title: 'Audit log', subtitle: 'Who changed what, and when', path: '/audit-log', icon: ScrollText },
  { id: 'nav-sett', title: 'Settings', subtitle: 'Workspace, security, webhooks and notifications', path: '/settings', icon: Settings },
  { id: 'nav-bill', title: 'Billing', subtitle: 'Plan and payments', path: '/billing', icon: CreditCard, permission: 'billing:manage' },
  { id: 'nav-prof', title: 'Your profile', subtitle: 'Name, password and two-factor sign-in', path: '/profile', icon: User },
]
const ACTIONS = [
  { id: 'act-proj', title: 'New project', path: '/projects/new', icon: Plus, permission: 'projects:manage' },
  { id: 'act-serv', title: 'Add server', path: '/servers/new', icon: Plus, permission: 'servers:manage' },
]

const itemsOf = (res) => (Array.isArray(res) ? res : res?.items ?? []).filter(Boolean)

/** Jump to a page, project or server. Props: isOpen, onClose. */
export function CommandPaletteModal({ isOpen, onClose }) {
  const navigate = useNavigate()
  const { role } = useAuth()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [projects, setProjects] = useState([])
  const [servers, setServers] = useState([])
  const [selected, setSelected] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    setQuery('')
    setSelected(0)
    const prev = document.activeElement
    requestAnimationFrame(() => inputRef.current?.focus())
    let active = true
    api('/projects', { query: { limit: 100 } })
      .then((r) => active && setProjects(itemsOf(r)))
      .catch(() => {})
    api('/servers', { query: { limit: 100 } })
      .then((r) => active && setServers(itemsOf(r)))
      .catch(() => {})
    return () => {
      active = false
      prev?.focus?.()
    }
  }, [isOpen])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const allowed = (i) => !i.permission || can(role, i.permission)
    const match = (i) => !q || [i.title, i.subtitle].some((v) => v?.toLowerCase().includes(q))
    return [
      { label: 'Projects', items: projects.map((p) => ({ id: `p-${p.id}`, title: p.name, subtitle: p.repoUrl, path: `/projects/${p.id}`, icon: FolderGit2 })).filter(match) },
      { label: 'Servers', items: q ? servers.map((s) => ({ id: `s-${s.id}`, title: s.name, subtitle: `${s.username}@${s.host}:${s.port}`, path: '/servers', icon: Server })).filter(match) : [] },
      { label: 'Go to', items: PAGES.filter(allowed).filter(match) },
      { label: 'Actions', items: ACTIONS.filter(allowed).filter(match) },
    ].filter((g) => g.items.length)
  }, [query, projects, servers, role])

  const flat = groups.flatMap((g) => g.items)

  useEffect(() => setSelected(0), [query])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  if (!isOpen) return null

  const go = (item) => {
    navigate(item.path)
    onClose()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((i) => (flat.length ? (i + 1) % flat.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (flat[selected]) go(flat[selected])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Tab') {
      e.preventDefault() // focus stays in the search box
    }
  }

  let index = -1
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label="Search" className="relative w-full max-w-[620px] rounded-2xl border border-app-line bg-app-surface shadow-2xl overflow-hidden" onKeyDown={onKeyDown}>
        <div className="h-14 px-4 flex items-center gap-3 border-b border-app-line">
          <Search className="w-5 h-5 text-app-subtle shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={flat[selected] ? `${listId}-${flat[selected].id}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, servers and pages"
            className="flex-1 h-full bg-transparent text-[15px] text-app-fg placeholder:text-app-subtle outline-none"
          />
          <kbd className="px-1.5 py-px rounded border border-app-line bg-app-raised font-mono text-[11px] text-app-muted">Esc</kbd>
        </div>

        <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[400px] overflow-y-auto p-2">
          {flat.length === 0 ? (
            <p className="py-10 text-center text-[13.5px] text-app-muted">Nothing matches “{query}”.</p>
          ) : (
            groups.map((g) => (
              <div key={g.label} role="presentation" className="pb-1">
                <div role="presentation" className="px-2.5 pt-2 pb-1 text-[11.5px] font-medium text-app-subtle">
                  {g.label}
                </div>
                {g.items.map((item) => {
                  index += 1
                  const i = index
                  const active = i === selected
                  const Icon = item.icon
                  return (
                    <div
                      key={item.id}
                      id={`${listId}-${item.id}`}
                      role="option"
                      aria-selected={active}
                      onClick={() => go(item)}
                      onMouseMove={() => selected !== i && setSelected(i)}
                      className={cx('px-2.5 py-2 rounded-lg flex items-center gap-3 cursor-pointer', active ? 'bg-app-hover' : '')}
                    >
                      <span className={cx('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', active ? 'bg-app-accent-soft text-app-accent-text' : 'bg-app-raised text-app-muted')}>
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium text-app-fg truncate">{item.title}</span>
                        {item.subtitle && <span className="block text-[12.5px] text-app-subtle truncate">{item.subtitle}</span>}
                      </span>
                      {active && <CornerDownLeft className="w-4 h-4 text-app-subtle shrink-0" aria-hidden="true" />}
                    </div>
                  )
                })}
              </div>
            ))
          )}
        </div>

        <div className="h-9 px-4 flex items-center gap-4 border-t border-app-line text-[12px] text-app-subtle">
          <span>↑ ↓ to move</span>
          <span>Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  )
}
