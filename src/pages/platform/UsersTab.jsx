import { useEffect, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { UserDetail } from './UserDetail'
import {
  ActivePill,
  EmptyRow,
  ErrorBox,
  Loading,
  PLATFORM_ROLES,
  Pager,
  Pill,
  card,
  fmtDate,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

export function UsersTab({ platformRole }) {
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ search: '', organizationId: 'all', role: 'all', status: 'all', platformRole: 'all' })
  const [workspaces, setWorkspaces] = useState([])
  const [openId, setOpenId] = useState(null)
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value })

  // Workspace names for the filter (first 100).
  useEffect(() => {
    platformApi
      .getOrganizations({ pageSize: 100 })
      .then((res) => setWorkspaces(res.organizations))
      .catch(() => {})
  }, [])

  const { page, setPage, data, loading, error, reload } = usePaged(
    (p) => platformApi.getUsers({ page: p, pageSize: 25, ...filters }),
    [filters],
  )

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setFilters({ ...filters, search: search.trim() })
        }}
      >
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input className={`${inputCls} w-full pl-8`} placeholder="Search name or email, then Enter" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={inputCls} value={filters.organizationId} onChange={set('organizationId')} aria-label="Workspace">
          <option value="all">All workspaces</option>
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select className={inputCls} value={filters.role} onChange={set('role')} aria-label="Workspace role">
          <option value="all">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="DEPLOYER">Deployer</option>
          <option value="VIEWER">Viewer</option>
        </select>
        <select className={inputCls} value={filters.status} onChange={set('status')} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select className={inputCls} value={filters.platformRole} onChange={set('platformRole')} aria-label="Platform role">
          <option value="all">Anyone</option>
          <option value="any">Platform staff</option>
          <option value="none">Not staff</option>
          {PLATFORM_ROLES.map((r) => (
            <option key={r} value={r}>
              Platform {r.toLowerCase()}
            </option>
          ))}
        </select>
      </form>

      <ErrorBox error={error} />

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[820px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-3">Person</th>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">2FA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last sign-in</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {loading && !data ? (
                <tr>
                  <td colSpan={7}>
                    <Loading />
                  </td>
                </tr>
              ) : !data?.users?.length ? (
                <EmptyRow colSpan={7}>No people match.</EmptyRow>
              ) : (
                data.users.map((u) => (
                  <tr key={u.id} className={`${rowCls} cursor-pointer`} onClick={() => setOpenId(u.id)}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">{u.name}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">{u.organization?.name ?? '—'}</td>
                    <td className="px-4 py-3 font-mono">
                      {u.role}
                      {u.platformRole && (
                        <span className="ml-1.5">
                          <Pill tone="amber">{u.platformRole}</Pill>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{u.mfaEnabled ? <Pill tone="green">On</Pill> : <Pill>Off</Pill>}</td>
                    <td className="px-4 py-3">
                      <ActivePill active={u.isActive} />
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-500">{fmtDate(u.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <ChevronRight className="w-4 h-4 text-zinc-400 inline" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>

      {openId && <UserDetail id={openId} platformRole={platformRole} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  )
}
