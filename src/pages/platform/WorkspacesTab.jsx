import { useState } from 'react'
import { Building2, ChevronRight, Loader2, Plus, Search } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { WorkspaceDetail } from './WorkspaceDetail'
import { PLANS, PlanPill } from './PlanCard'
import {
  ActivePill,
  EmptyRow,
  ErrorBox,
  Loading,
  Modal,
  Pager,
  btnCls,
  card,
  fmtDay,
  hasPlatformRole,
  inputCls,
  primaryBtnCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

function CreateWorkspace({ onClose, onCreated }) {
  const { addToast } = useToast()
  const [form, setForm] = useState({ name: '', slug: '', reason: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { organization } = await platformApi.createOrganization({
        name: form.name.trim(),
        ...(form.slug.trim() && { slug: form.slug.trim().toLowerCase() }),
        reason: form.reason.trim(),
      })
      addToast({ title: 'Workspace created', desc: organization.name, type: 'success' })
      onCreated()
      onClose()
    } catch (err) {
      setError(err.details?.fields?.map((f) => `${f.field.replace('body.', '')}: ${f.message}`).join('; ') || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="New workspace" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <ErrorBox error={error} />
        <input className={`${inputCls} w-full`} placeholder="Name, e.g. Acme Corp" value={form.name} onChange={set('name')} autoFocus />
        <input className={`${inputCls} w-full font-mono`} placeholder="Slug (optional), e.g. acme" value={form.slug} onChange={set('slug')} />
        <textarea
          className={`${inputCls} w-full h-auto py-2`}
          rows={2}
          placeholder="Reason (kept in the audit log)"
          value={form.reason}
          onChange={set('reason')}
        />
        <div className="flex justify-end gap-2">
          <button type="button" className={btnCls} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={primaryBtnCls} disabled={busy || form.name.trim().length < 2 || form.reason.trim().length < 5}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Create
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function WorkspacesTab({ platformRole, onChanged }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [plan, setPlan] = useState('all')
  const [sort, setSort] = useState('newest')
  const [openId, setOpenId] = useState(null)
  const [creating, setCreating] = useState(false)

  const { page, setPage, data, loading, error, reload } = usePaged(
    (p) => platformApi.getOrganizations({ page: p, pageSize: 20, search: query, status, plan, sort }),
    [query, status, plan, sort],
  )

  const refresh = () => {
    reload()
    onChanged?.()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(search.trim())
          }}
        >
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} w-full pl-8`} placeholder="Search name or slug, then Enter" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <select className={inputCls} value={plan} onChange={(e) => setPlan(e.target.value)} aria-label="Plan">
            <option value="all">All plans</option>
            {PLANS.map((p) => (
              <option key={p} value={p}>{p.toLowerCase()}</option>
            ))}
          </select>
          <select className={inputCls} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name">Name</option>
          </select>
        </form>
        {hasPlatformRole(platformRole, 'OWNER') && (
          <button type="button" className={primaryBtnCls} onClick={() => setCreating(true)}>
            <Plus className="w-3.5 h-3.5" /> New workspace
          </button>
        )}
      </div>

      <ErrorBox error={error} />

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={`${tableCls} min-w-[720px]`}>
            <thead className={theadCls}>
              <tr>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Projects</th>
                <th className="px-4 py-3">Servers</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className={tbodyCls}>
              {loading && !data ? (
                <tr>
                  <td colSpan={8}>
                    <Loading />
                  </td>
                </tr>
              ) : !data?.organizations?.length ? (
                <EmptyRow colSpan={8}>No workspaces match.</EmptyRow>
              ) : (
                data.organizations.map((org) => (
                  <tr key={org.id} className={`${rowCls} cursor-pointer`} onClick={() => setOpenId(org.id)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[#005459] dark:text-teal-400 shrink-0">
                          <Building2 className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">{org.name}</div>
                          {org.slug && <div className="text-[10px] font-mono text-zinc-400">{org.slug}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <PlanPill plan={org.plan} />
                      {org.plan === 'TRIAL' && org.trialEndsAt && new Date(org.trialEndsAt) < new Date() && (
                        <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">trial ended</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono">{org._count?.users ?? 0}</td>
                    <td className="px-4 py-3 font-mono">{org._count?.projects ?? 0}</td>
                    <td className="px-4 py-3 font-mono">{org._count?.servers ?? 0}</td>
                    <td className="px-4 py-3">
                      <ActivePill active={org.isActive} />
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-500">{fmtDay(org.createdAt)}</td>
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

      {openId && <WorkspaceDetail id={openId} platformRole={platformRole} onClose={() => setOpenId(null)} onChanged={refresh} />}
      {creating && <CreateWorkspace onClose={() => setCreating(false)} onCreated={refresh} />}
    </div>
  )
}
