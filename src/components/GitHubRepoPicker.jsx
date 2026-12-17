import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Lock,
  Globe,
  RefreshCw,
  Unlink,
  Search,
  Loader2,
  AlertCircle,
  Check,
  ExternalLink,
} from 'lucide-react'
import { api } from '../services/api'

function GitHubIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  )
}

export function GitHubRepoPicker({ selectedRepoUrl, onSelectRepo }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [status, setStatus] = useState({ loading: true, connected: false, username: null, configured: true })
  const [repos, setRepos] = useState([])
  const [loadingRepos, setLoadingRepos] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState(() => searchParams.get('github_error'))

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true)
    setError(null)
    try {
      const data = await api('/github/repos')
      setRepos(data?.items || [])
    } catch (err) {
      setError(err?.message || 'Could not load repositories from GitHub.')
      if (err?.code === 'GITHUB_TOKEN_REVOKED') {
        setStatus((prev) => ({ ...prev, connected: false, username: null }))
      }
    } finally {
      setLoadingRepos(false)
    }
  }, [])

  const loadStatus = useCallback(async () => {
    try {
      const data = await api('/github/status')
      const next = {
        loading: false,
        connected: Boolean(data?.connected),
        username: data?.username || null,
        configured: data?.configured !== false,
      }
      setStatus(next)
      if (next.connected) {
        loadRepos()
      }
    } catch {
      setStatus((prev) => ({ ...prev, loading: false }))
    }
  }, [loadRepos])

  useEffect(() => {
    loadStatus()
    if (searchParams.get('github') || searchParams.get('github_error')) {
      const next = new URLSearchParams(searchParams)
      next.delete('github')
      next.delete('github_error')
      setSearchParams(next, { replace: true })
    }
  }, [loadStatus, searchParams, setSearchParams])

  const handleConnect = async () => {
    setConnecting(true)
    setError(null)
    try {
      const res = await api('/github/connect-url', {
        method: 'POST',
        body: { returnTo: '/projects/new' },
      })
      if (res?.url) {
        window.location.href = res.url
      }
    } catch (err) {
      setError(err?.message || 'Failed to initiate GitHub connection.')
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    setDisconnecting(true)
    setError(null)
    try {
      await api('/github/disconnect', { method: 'DELETE' })
      setStatus((prev) => ({ ...prev, connected: false, username: null }))
      setRepos([])
    } catch (err) {
      setError(err?.message || 'Failed to disconnect GitHub.')
    } finally {
      setDisconnecting(false)
    }
  }

  const filteredRepos = repos.filter((repo) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      repo.fullName.toLowerCase().includes(q) ||
      (repo.description && repo.description.toLowerCase().includes(q)) ||
      (repo.language && repo.language.toLowerCase().includes(q))
    )
  })

  if (status.loading) {
    return (
      <div className="p-4 rounded-[8px] border border-app-line bg-app-surface flex items-center gap-2.5 text-[12px] text-app-muted">
        <Loader2 className="w-4 h-4 animate-spin text-app-accent-text" />
        <span>Checking GitHub connection...</span>
      </div>
    )
  }

  return (
    <div className="rounded-[8px] border border-app-line-strong bg-app-surface overflow-hidden">
      <div className="px-4 py-3 border-b border-app-line flex flex-wrap items-center justify-between gap-2 bg-app-surface">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-[6px] bg-app-raised border border-app-line text-app-fg flex items-center justify-center shrink-0">
            <GitHubIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[12px] font-semibold text-app-fg flex items-center gap-2">
              <span>GitHub Repositories</span>
              {status.connected && status.username && (
                <span className="px-2 py-0.5 rounded-[4px] bg-app-ok-soft text-app-ok border border-app-ok/40 font-mono text-[10px] font-semibold">
                  @{status.username}
                </span>
              )}
            </div>
            <p className="text-[11px] text-app-muted">
              {status.connected
                ? 'Select a repository below to auto-fill project details.'
                : 'Connect your GitHub account to browse and import repositories.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status.connected ? (
            <>
              <button
                type="button"
                onClick={loadRepos}
                disabled={loadingRepos}
                className="h-[30px] px-2.5 rounded-[6px] border border-app-line-strong bg-app-surface hover:bg-app-raised text-app-fg text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh repositories"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="h-[30px] px-2.5 rounded-[6px] border border-app-line-strong bg-app-surface hover:bg-app-err-soft hover:border-app-err/40 hover:text-app-err text-app-muted text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Disconnect GitHub"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="h-[32px] px-3.5 rounded-[6px] bg-app-accent hover:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
            >
              {connecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <GitHubIcon className="w-3.5 h-3.5" />
              )}
              <span>{connecting ? 'Connecting...' : 'Connect GitHub'}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-3 p-2.5 rounded-[6px] bg-app-err-soft border border-app-err/40 text-app-err text-[12px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!status.connected && !status.configured && (
        <div className="px-4 py-3 text-[11px] text-app-muted bg-app-surface">
          GitHub OAuth is not configured yet on the server. Add{' '}
          <code className="font-mono text-app-fg bg-app-raised px-1 py-0.5 rounded">GITHUB_CLIENT_ID</code> and{' '}
          <code className="font-mono text-app-fg bg-app-raised px-1 py-0.5 rounded">GITHUB_CLIENT_SECRET</code> to{' '}
          <code className="font-mono text-app-fg bg-app-raised px-1 py-0.5 rounded">api/.env</code>.
        </div>
      )}

      {status.connected && (
        <div className="p-3 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-app-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter your GitHub repositories..."
              className="w-full h-[32px] pl-8 pr-3 bg-app-surface border border-app-line-strong rounded-[6px] text-[12px] text-app-fg placeholder:text-app-subtle outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent"
            />
          </div>

          {loadingRepos ? (
            <div className="py-6 flex items-center justify-center gap-2 text-[12px] text-app-muted">
              <Loader2 className="w-4 h-4 animate-spin text-app-accent-text" />
              <span>Loading repositories...</span>
            </div>
          ) : filteredRepos.length === 0 ? (
            <div className="py-5 text-center text-[12px] text-app-muted">
              {search ? 'No repositories match your search.' : 'No repositories found on this GitHub account.'}
            </div>
          ) : (
            <div className="max-h-52 overflow-y-auto divide-y divide-app-line rounded-[6px] border border-app-line bg-app-surface">
              {filteredRepos.map((repo) => {
                const isSelected =
                  selectedRepoUrl === repo.cloneUrl || selectedRepoUrl === repo.sshUrl
                return (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => onSelectRepo(repo)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
 isSelected
 ? 'bg-app-accent-soft hover:bg-app-accent-soft'
 : 'hover:bg-app-surface'
 }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-app-fg truncate">
                          {repo.fullName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono border border-app-line-strong text-app-muted bg-app-raised shrink-0">
                          {repo.private ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                          {repo.private ? 'private' : 'public'}
                        </span>
                        {repo.language && (
                          <span className="text-[10px] font-mono text-app-accent-text hidden sm:inline">
                            {repo.language}
                          </span>
                        )}
                      </div>
                      {repo.description && (
                        <p className="text-[11px] text-app-muted truncate mt-0.5">
                          {repo.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-app-muted bg-app-raised px-1.5 py-0.5 rounded border border-app-line">
                        {repo.defaultBranch}
                      </span>
                      {isSelected ? (
                        <span className="w-5 h-5 rounded-full bg-app-accent text-app-accent-fg flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-app-accent-text inline-flex items-center gap-1">
                          Select <ExternalLink className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
