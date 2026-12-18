// Website analytics: visits to the public site, how people got there (search, social, campaigns,
// other sites), where they are, and the pages they view. Click a row to filter the whole report.
// IP addresses are shown to support staff and owners only (the API leaves them out otherwise).
import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Download, Loader2, X } from 'lucide-react'
import { platformApi } from '../../services/platform.api'
import { useToast } from '../../context/ToastContext'
import { ColumnChart } from './ColumnChart'
import {
  EmptyRow,
  ErrorBox,
  Loading,
  Modal,
  Pager,
  Pill,
  Section,
  btnCls,
  card,
  fmtDate,
  hasPlatformRole,
  inputCls,
  rowCls,
  tableCls,
  tbodyCls,
  theadCls,
  usePaged,
} from './shared'

const DAY_MS = 24 * 60 * 60 * 1000
const PERIODS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
]
const CHANNELS = {
  SEARCH: { label: 'Search engines', tone: 'teal' },
  SOCIAL: { label: 'Social media', tone: 'green' },
  CAMPAIGN: { label: 'Campaign links', tone: 'amber' },
  REFERRAL: { label: 'Other websites', tone: 'zinc' },
  DIRECT: { label: 'Direct / unknown', tone: 'zinc' },
}
const SOURCE_NAMES = {
  google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', yandex: 'Yandex', baidu: 'Baidu', ecosia: 'Ecosia',
  brave: 'Brave Search', startpage: 'Startpage', perplexity: 'Perplexity', chatgpt: 'ChatGPT',
  instagram: 'Instagram', linkedin: 'LinkedIn', facebook: 'Facebook', x: 'X (Twitter)', youtube: 'YouTube', tiktok: 'TikTok',
  whatsapp: 'WhatsApp', telegram: 'Telegram', reddit: 'Reddit', pinterest: 'Pinterest', threads: 'Threads', snapchat: 'Snapchat',
  hackernews: 'Hacker News', github: 'GitHub', medium: 'Medium', 'dev.to': 'DEV', gmail: 'Gmail',
}
const sourceName = (s) => (s ? SOURCE_NAMES[s] ?? s : '—')

const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
const countryName = (code) => {
  if (!code) return 'Unknown'
  try {
    return regionNames?.of(code) ?? code
  } catch {
    return code
  }
}
const place = (v) => [v.city, v.region !== v.city && v.region, v.country && countryName(v.country)].filter(Boolean).join(', ') || 'Unknown'
// The period's start, rounded to the minute so the visit list and the report ask for the same one.
const startOf = (days) => new Date(Math.floor((Date.now() - days * DAY_MS) / 60000) * 60000).toISOString()
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0)

function Kpi({ label, value, note }) {
  return (
    <div className={`p-4 ${card}`}>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mt-1 font-mono">{value ?? '—'}</div>
      {note && <div className="text-[11px] text-zinc-500 mt-1">{note}</div>}
    </div>
  )
}

/**
 * Ranked list with a thin bar per row (one hue, magnitude only; names and numbers carry the
 * meaning, so no legend). Rows are buttons when they filter the report.
 */
function BarList({ title, rows, total, empty = 'No visits yet', onPick, valueLabel = 'visits' }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className={`${card} p-4`}>
      <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-3">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-xs text-zinc-500">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {rows.map((r) => {
            const inner = (
              <>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="truncate text-zinc-800 dark:text-zinc-200" title={r.title ?? r.label}>
                    {r.label}
                  </span>
                  <span className="shrink-0 font-mono text-zinc-600 dark:text-zinc-300">
                    {r.signups ? <span className="text-zinc-500 mr-2">{r.signups} sign-up{r.signups === 1 ? '' : 's'}</span> : null}
                    {r.value.toLocaleString()}
                    {total ? <span className="text-zinc-500"> · {pct(r.value, total)}%</span> : null}
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800/80" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
                </div>
              </>
            )
            return (
              <li key={r.key}>
                {onPick && r.filter ? (
                  <button
                    type="button"
                    onClick={() => onPick(r.filter)}
                    className="w-full text-left px-1.5 py-1 -mx-1.5 rounded-md hover:bg-zinc-50 dark:hover:bg-zinc-800/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#257de0]"
                    aria-label={`${r.label}: ${r.value} ${valueLabel}. Show only these`}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className="px-1.5 py-1 -mx-1.5">{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Days → columns; longer periods are summed per week so columns stay readable. */
function series(perDay) {
  const fmt = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  if (perDay.length <= 45) {
    return perDay.map((d) => ({ label: fmt(d.day), value: d.visits, detail: `${d.pageViews} page views` }))
  }
  const weeks = []
  for (let i = 0; i < perDay.length; i += 7) {
    const chunk = perDay.slice(i, i + 7)
    weeks.push({
      label: `${fmt(chunk[0].day)}–${fmt(chunk.at(-1).day)}`,
      value: chunk.reduce((a, d) => a + d.visits, 0),
      detail: `${chunk.reduce((a, d) => a + d.pageViews, 0)} page views`,
    })
  }
  return weeks
}

const FILTER_LABELS = {
  channel: (v) => CHANNELS[v]?.label ?? v,
  source: sourceName,
  country: countryName,
  landingPath: (v) => `Landed on ${v}`,
}

function VisitDialog({ id, onClose }) {
  const [visit, setVisit] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    platformApi.getWebsiteVisit(id).then((r) => setVisit(r.visit)).catch((err) => setError(err.message))
  }, [id])
  return (
    <Modal title="Visit" onClose={onClose}>
      <ErrorBox error={error} />
      {!visit && !error && <Loading />}
      {visit && (
        <div className="space-y-4 text-xs">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-zinc-500">Started</dt>
            <dd>{fmtDate(visit.startedAt)}</dd>
            <dt className="text-zinc-500">Came from</dt>
            <dd>
              <Pill tone={CHANNELS[visit.channel]?.tone}>{visit.channel}</Pill> {sourceName(visit.source)}
              {visit.campaign && <span className="text-zinc-500"> · campaign “{visit.campaign}”{visit.medium ? ` (${visit.medium})` : ''}</span>}
            </dd>
            {visit.referrerHost && (
              <>
                <dt className="text-zinc-500">Referring page</dt>
                <dd className="font-mono break-all">
                  {visit.referrerHost}
                  {visit.referrerPath}
                </dd>
              </>
            )}
            <dt className="text-zinc-500">Location</dt>
            <dd>{place(visit)}</dd>
            {'ip' in visit && (
              <>
                <dt className="text-zinc-500">IP address</dt>
                <dd className="font-mono">{visit.ip ?? '—'}</dd>
              </>
            )}
            {visit.signedUpAt && (
              <>
                <dt className="text-zinc-500">Signed up</dt>
                <dd>{fmtDate(visit.signedUpAt)}</dd>
              </>
            )}
            <dt className="text-zinc-500">Device</dt>
            <dd>
              {[visit.deviceType, visit.browser, visit.os].filter(Boolean).join(' · ') || '—'}
              {visit.language && <span className="text-zinc-500"> · {visit.language}</span>}
            </dd>
          </dl>
          <div>
            <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-2">Pages, in order ({visit.pages.length})</h4>
            <ol className="space-y-1">
              {visit.pages.map((p, i) => (
                <li key={i} className="flex items-baseline gap-3">
                  <span className="font-mono text-zinc-500 w-16 shrink-0">{new Date(p.createdAt).toLocaleTimeString()}</span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">{p.path}</span>
                  {p.title && <span className="text-zinc-500 truncate">{p.title}</span>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Visits({ query, canSeeIp, onPick }) {
  const key = JSON.stringify(query)
  const [openId, setOpenId] = useState(null)
  const { page, setPage, data, loading, error } = usePaged((p) => platformApi.getWebsiteVisits({ ...query, page: p }), [key])
  return (
    <Section title="Visits">
      <ErrorBox error={error} />
      <div className="overflow-x-auto">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="px-4 py-2">Started</th>
              <th className="px-4 py-2">Came from</th>
              <th className="px-4 py-2">Landing page</th>
              <th className="px-4 py-2 text-right">Pages</th>
              <th className="px-4 py-2">Location</th>
              {canSeeIp && <th className="px-4 py-2">IP address</th>}
              <th className="px-4 py-2">Device</th>
            </tr>
          </thead>
          <tbody className={tbodyCls}>
            {loading && !data ? (
              <EmptyRow colSpan={canSeeIp ? 7 : 6}>Loading…</EmptyRow>
            ) : data?.visits.length ? (
              data.visits.map((v) => (
                <tr key={v.id} className={`${rowCls} cursor-pointer`} onClick={() => setOpenId(v.id)}>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <button type="button" className="hover:underline focus-visible:underline" onClick={() => setOpenId(v.id)}>
                      {fmtDate(v.startedAt)}
                    </button>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <Pill tone={CHANNELS[v.channel]?.tone}>{v.channel}</Pill>{' '}
                    <span>{v.channel === 'DIRECT' ? '' : sourceName(v.source)}</span>
                    {v.campaign && <span className="text-zinc-500"> · {v.campaign}</span>}
                  </td>
                  <td className="px-4 py-2 font-mono">{v.landingPath}</td>
                  <td className="px-4 py-2 text-right font-mono">
                    {v.signedUpAt && <Pill tone="green">signed up</Pill>} {v.pageViews}
                  </td>
                  <td className="px-4 py-2">
                    {v.country ? (
                      <button
                        type="button"
                        className="hover:underline"
                        onClick={(e) => {
                          e.stopPropagation()
                          onPick({ country: v.country })
                        }}
                      >
                        {place(v)}
                      </button>
                    ) : (
                      <span className="text-zinc-500">Unknown</span>
                    )}
                  </td>
                  {canSeeIp && <td className="px-4 py-2 font-mono">{v.ip ?? '—'}</td>}
                  <td className="px-4 py-2 whitespace-nowrap text-zinc-500">
                    {[v.deviceType, v.browser].filter(Boolean).join(' · ') || '—'}
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow colSpan={canSeeIp ? 7 : 6}>No visits in this period</EmptyRow>
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      {openId && <VisitDialog id={openId} onClose={() => setOpenId(null)} />}
    </Section>
  )
}

const LINK_PAGES = ['/', '/pricing', '/features', '/docs', '/integrations', '/register', '/contact']
const LINK_SOURCES = ['instagram', 'linkedin', 'facebook', 'x', 'whatsapp', 'youtube', 'tiktok', 'newsletter']
const slug = (v) => v.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100)

/** Builds a tagged link (utm_source, utm_medium, utm_campaign) for posts, bios, emails and ads. */
function CampaignLinks() {
  const [path, setPath] = useState('/')
  const [source, setSource] = useState('instagram')
  const [medium, setMedium] = useState('social')
  const [campaign, setCampaign] = useState('')
  const [copied, setCopied] = useState(false)
  const url = new URL(path, window.location.origin)
  if (slug(source)) url.searchParams.set('utm_source', slug(source))
  if (slug(medium)) url.searchParams.set('utm_medium', slug(medium))
  if (slug(campaign)) url.searchParams.set('utm_campaign', slug(campaign))
  const link = url.toString()
  const copy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <Section title="Campaign links">
      <div className="p-4 space-y-3 text-xs">
        <p className="text-zinc-500">
          Visits from a tagged link are reported under “Campaign links” with the source, medium and campaign you choose, even when the app
          (Instagram, WhatsApp, email) hides where the visitor came from.
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-zinc-500">Page</span>
            <select value={path} onChange={(e) => setPath(e.target.value)} className={`${inputCls} w-full`}>
              {LINK_PAGES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-zinc-500">Source (where the link is posted)</span>
            <input list="utm-sources" value={source} onChange={(e) => setSource(e.target.value)} className={`${inputCls} w-full`} />
            <datalist id="utm-sources">
              {LINK_SOURCES.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </label>
          <label className="space-y-1">
            <span className="text-zinc-500">Medium (social, email, ad, bio…)</span>
            <input value={medium} onChange={(e) => setMedium(e.target.value)} className={`${inputCls} w-full`} />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-500">Campaign (optional)</span>
            <input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="december-launch" className={`${inputCls} w-full`} />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono text-zinc-700 dark:text-zinc-300">
            {link}
          </code>
          <button type="button" className={btnCls} onClick={copy} disabled={!slug(source)}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </Section>
  )
}

export function WebsiteTab({ platformRole }) {
  const { addToast } = useToast()
  const [days, setDays] = useState(30)
  const [from, setFrom] = useState(() => startOf(30))
  const [filters, setFilters] = useState({})
  const [result, setResult] = useState({ key: null, report: null, error: null })
  const [exporting, setExporting] = useState(false)
  const canSeeIp = hasPlatformRole(platformRole, 'SUPPORT')

  const query = useMemo(() => ({ from, ...filters }), [from, filters])
  const key = JSON.stringify(query)

  useEffect(() => {
    let live = true
    platformApi
      .getWebsiteReport(query)
      .then((report) => live && setResult({ key, report, error: null }))
      .catch((err) => live && setResult({ key, report: null, error: err.message }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  // A result for an older query is not shown while the new one loads.
  const report = result.key === key ? result.report : null
  const error = result.key === key ? result.error : null

  const pick = (f) => setFilters((cur) => ({ ...cur, ...f }))
  const unpick = (k) =>
    setFilters((cur) => {
      const next = { ...cur }
      delete next[k]
      return next
    })

  const exportCsv = async () => {
    setExporting(true)
    try {
      await platformApi.exportWebsiteVisits(query)
    } catch (err) {
      addToast({ title: 'Export failed', desc: err.message, type: 'error' })
    } finally {
      setExporting(false)
    }
  }

  const t = report?.totals
  const visits = t?.visits ?? 0

  return (
    <div className="space-y-6">
      {/* Filters: one row above everything they change. */}
      <div className="flex flex-wrap items-center gap-2">
        <select value={days} onChange={(e) => {
            const d = Number(e.target.value)
            setDays(d)
            setFrom(startOf(d))
          }}
          className={inputCls}
          aria-label="Period"
        >
          {PERIODS.map((p) => (
            <option key={p.days} value={p.days}>
              {p.label}
            </option>
          ))}
        </select>
        {Object.entries(filters).map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => unpick(k)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            aria-label={`Remove filter: ${FILTER_LABELS[k](v)}`}
          >
            {FILTER_LABELS[k](v)}
            <X className="w-3 h-3" />
          </button>
        ))}
        {Object.keys(filters).length > 1 && (
          <button type="button" className="text-xs text-zinc-500 hover:underline" onClick={() => setFilters({})}>
            Clear filters
          </button>
        )}
        <div className="flex-1" />
        {canSeeIp && (
          <button type="button" className={btnCls} onClick={exportCsv} disabled={exporting || !report}>
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Visits CSV
          </button>
        )}
      </div>

      <ErrorBox error={error} />
      {!report && !error && <Loading label="Loading website analytics…" />}

      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <Kpi label="Visits" value={visits.toLocaleString()} />
            <Kpi label="Visitors" value={t.uniqueVisitors.toLocaleString()} note="distinct IP addresses, an estimate" />
            <Kpi label="Page views" value={t.pageViews.toLocaleString()} />
            <Kpi label="Pages per visit" value={t.pagesPerVisit ?? '—'} />
            <Kpi label="Sign-ups" value={t.signups.toLocaleString()} note={t.signupRate === null ? null : `${t.signupRate}% of visits`} />
            <Kpi label="Left after one page" value={t.bounceRate === null ? '—' : `${t.bounceRate}%`} note="bounce rate" />
          </div>

          <div className={`${card} p-4`}>
            <ColumnChart title={report.perDay.length <= 45 ? 'Visits per day' : 'Visits per week'} unit="visits" data={series(report.perDay)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <BarList
              title="How visitors got here"
              total={visits}
              onPick={pick}
              rows={report.channels.map((c) => ({ key: c.channel, label: CHANNELS[c.channel]?.label ?? c.channel, value: c.visits, signups: c.signups, filter: { channel: c.channel } }))}
            />
            <BarList
              title="Sources (search engines, social networks, campaigns)"
              total={visits}
              onPick={pick}
              empty="No search, social or campaign visits yet"
              rows={report.sources.map((s) => ({
                key: `${s.channel}-${s.source}`,
                label: `${sourceName(s.source)}${s.channel === 'REFERRAL' ? '' : ` · ${CHANNELS[s.channel]?.label.toLowerCase()}`}`,
                value: s.visits,
                signups: s.signups,
                filter: { source: s.source },
              }))}
            />
            <BarList
              title="Pages viewed"
              valueLabel="page views"
              empty="No page views yet"
              rows={report.pages.map((p) => ({ key: p.path, label: p.path, title: `${p.visits} visits`, value: p.pageViews }))}
            />
            <BarList
              title="Landing pages (first page of a visit)"
              total={visits}
              onPick={pick}
              rows={report.landingPages.map((p) => ({ key: p.landingPath, label: p.landingPath, value: p.visits, filter: { landingPath: p.landingPath } }))}
            />
            <BarList
              title="Countries"
              total={visits}
              onPick={pick}
              rows={report.countries.map((c) => ({
                key: c.country ?? 'unknown',
                label: countryName(c.country),
                value: c.visits,
                filter: c.country ? { country: c.country } : null,
              }))}
            />
            <BarList
              title="Cities"
              total={visits}
              empty="No locations yet"
              rows={report.cities.map((c) => ({ key: `${c.country}-${c.region}-${c.city}`, label: place(c), value: c.visits }))}
            />
            <BarList
              title="Referring websites"
              total={visits}
              empty="No visits from other websites yet"
              rows={report.referrers.map((r) => ({ key: r.referrerHost, label: r.referrerHost, value: r.visits }))}
            />
            <BarList
              title="Campaign links (utm_source · medium · campaign)"
              total={visits}
              empty="No visits from tagged links yet"
              rows={report.campaigns.map((c) => ({
                key: `${c.source}-${c.medium}-${c.campaign}`,
                label: [sourceName(c.source), c.medium, c.campaign].filter(Boolean).join(' · '),
                value: c.visits,
                signups: c.signups,
              }))}
            />
            <BarList
              title="Devices"
              total={visits}
              rows={report.devices.map((d) => ({ key: d.deviceType ?? 'unknown', label: d.deviceType ?? 'Unknown', value: d.visits }))}
            />
            <BarList
              title="Browsers"
              total={visits}
              rows={report.browsers.map((d) => ({ key: d.browser ?? 'unknown', label: d.browser ?? 'Unknown', value: d.visits }))}
            />
          </div>
        </>
      )}

      <Visits query={query} canSeeIp={canSeeIp} onPick={pick} />

      <CampaignLinks />

      <p className="text-[11px] text-zinc-500">
        Only the public website is counted (not the app or this console); platform staff, bots and browsers that ask not to be
        tracked are left out. Visits are deleted after 90 days. Locations come from the visitor’s IP address:{' '}
        <a href="https://db-ip.com" target="_blank" rel="noreferrer" className="underline">
          IP Geolocation by DB-IP
        </a>
        .
      </p>
    </div>
  )
}
