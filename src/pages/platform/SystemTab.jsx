import { useCallback, useEffect, useState } from 'react'
import { Activity, Archive, Cpu, Database, FileText, HardDrive, Mail, ShieldCheck, Workflow } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Pill,
  ReasonDialog,
  Section,
  btnCls,
  card,
  fmtDate,
  hasPlatformRole,
  primaryBtnCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
} from './shared'

const TONES = { up: 'green', ok: 'green', warn: 'amber', down: 'red', unconfigured: 'zinc', skipped: 'zinc', unknown: 'zinc' }
const gb = (bytes) => (bytes / 1024 ** 3).toFixed(1)
const mb = (bytes) => (bytes / 1024 ** 2).toFixed(1)

function CheckCard({ icon: Icon, title, status, children }) {
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono uppercase">
        <span className="flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5 text-zinc-400" /> {title}
        </span>
        <Pill tone={TONES[status] ?? 'zinc'}>{status ?? 'unknown'}</Pill>
      </div>
      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono mt-2.5 space-y-0.5">{children}</div>
    </div>
  )
}

/** Live checks (real values only) and, for owners, backups with integrity checks. */
export function SystemTab({ platformRole }) {
  const { addToast } = useToast()
  const isOwner = hasPlatformRole(platformRole, 'OWNER')
  const [health, setHealth] = useState(null)
  const [backups, setBackups] = useState(null)
  const [error, setError] = useState(null)
  const [action, setAction] = useState(null)
  const [verifying, setVerifying] = useState(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const [h, b] = await Promise.all([
        platformApi.getSystemHealth(),
        isOwner ? platformApi.getBackups() : Promise.resolve({ backups: [] }),
      ])
      setHealth(h.health)
      setBackups(b.backups)
    } catch (err) {
      setError(err.message)
    }
  }, [isOwner])

  useEffect(() => {
    load()
  }, [load])

  const backupNow = () =>
    setAction({
      title: 'Back up the database now',
      description: 'Takes a compressed, checksummed dump of the whole database.',
      confirmLabel: 'Start backup',
      run: async (reason) => {
        const res = await platformApi.triggerBackup(reason)
        addToast({ title: 'Backup created', desc: res.latest?.filename, type: 'success' })
        await load()
      },
    })

  const verify = async (filename) => {
    setVerifying(filename)
    try {
      const r = await platformApi.verifyBackup(filename)
      addToast(
        r.ok
          ? { title: 'Backup checks out', desc: `${filename}: checksum matches and it decompresses completely.`, type: 'success' }
          : { title: 'Backup is damaged', desc: r.error ?? (r.checksumMatches === false ? 'Checksum does not match.' : 'The file is incomplete.'), type: 'error' },
      )
      await load()
    } catch (err) {
      addToast({ title: 'Could not check the backup', desc: err.message, type: 'error' })
    } finally {
      setVerifying(null)
    }
  }

  if (error) return <ErrorBox error={error} />
  if (!health) return <Loading />

  const c = health.checks
  const q = c.queue ?? {}
  const b = c.backups ?? {}
  const v = b.lastVerify
  return (
    <div className="space-y-4">
      <div className="text-xs text-zinc-600 dark:text-zinc-400">
        {health.message} Up {Math.round(health.uptimeSec / 60)} min · {health.environment}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <CheckCard icon={Database} title="Database" status={c.database?.status}>
          MySQL{c.database?.latencyMs != null && ` · ${c.database.latencyMs} ms`}
        </CheckCard>
        <CheckCard icon={Activity} title="Redis and queue" status={c.redis?.status === 'up' ? q.status : c.redis?.status}>
          waiting {q.waiting ?? '—'} · active {q.active ?? '—'} · failed {q.failed ?? '—'}
        </CheckCard>
        <CheckCard icon={Workflow} title="Deploy worker" status={c.worker?.status}>
          {c.worker?.count ? `${c.worker.count} alive` : 'none reporting'}
        </CheckCard>
        <CheckCard icon={Mail} title="Email (SMTP)" status={c.smtp?.status}>
          {c.smtp?.host ?? '—'}
          {c.smtp?.latencyMs != null && ` · ${c.smtp.latencyMs} ms`}
          {c.smtp?.error && <div className="text-rose-600 dark:text-rose-400 truncate" title={c.smtp.error}>{c.smtp.error}</div>}
        </CheckCard>
        <CheckCard icon={HardDrive} title="Disk" status={c.disk?.status}>
          {c.disk?.totalBytes ? `${gb(c.disk.freeBytes)} GB free of ${gb(c.disk.totalBytes)} GB (${c.disk.freePct}%)` : '—'}
        </CheckCard>
        <CheckCard icon={FileText} title="Log folder" status={c.logs?.status}>
          {c.logs?.bytes != null ? `${mb(c.logs.bytes)} MB in ${c.logs.files} files` : '—'}
        </CheckCard>
        <CheckCard icon={ShieldCheck} title="Backups" status={b.status}>
          {b.count ? `${b.count} kept (max ${b.keep}) · newest ${b.ageHours} h old` : 'none yet'}
          <div>schedule: {b.schedule === 'off' ? 'off' : `${b.schedule} UTC`}</div>
          {v && <div>last check: {v.ok ? 'passed' : 'FAILED'} · {fmtDate(v.checkedAt)}</div>}
        </CheckCard>
        <CheckCard icon={Cpu} title="API process" status="up">
          Node {health.nodeVersion} · pid {health.pid}
          <div>RSS {health.memory?.rssMb} MB · heap {health.memory?.heapUsedMb}/{health.memory?.heapTotalMb} MB</div>
        </CheckCard>
      </div>

      {isOwner && (
        <Section
          title="Database backups"
          action={
            <button type="button" className={primaryBtnCls} onClick={backupNow}>
              <Archive className="w-3.5 h-3.5" /> Back up now
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className={`${tableCls} min-w-[720px]`}>
              <thead className={theadCls}>
                <tr>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">SHA-256</th>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className={tbodyCls}>
                {!backups?.length ? (
                  <EmptyRow colSpan={5}>No backups yet.</EmptyRow>
                ) : (
                  backups.map((bk) => (
                    <tr key={bk.filename} className={rowCls}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {bk.filename}
                        {v?.filename === bk.filename && (
                          <span className="ml-1.5"><Pill tone={v.ok ? 'green' : 'red'}>{v.ok ? 'checked' : 'damaged'}</Pill></span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono">{bk.sizeFormatted}</td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-zinc-400 truncate max-w-[200px]" title={bk.checksum ?? ''}>
                        {bk.checksum ?? <Pill tone="amber">No checksum file</Pill>}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-zinc-500">{fmtDate(bk.createdAt)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" className={btnCls} disabled={verifying !== null} onClick={() => verify(bk.filename)}>
                          {verifying === bk.filename ? 'Checking…' : 'Verify'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Section>
      )}
      <ReasonDialog action={action} onClose={() => setAction(null)} />
    </div>
  )
}
