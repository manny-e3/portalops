import { Check, Copy, FileText, Square, Terminal, ChevronDown, ChevronUp, Search, Sparkles, X } from 'lucide-react'
import { PipelineStepper } from '../../components/PipelineStepper'
import { DeploymentDiagnostics } from '../../components/DeploymentDiagnostics'

// Extracted from ProjectDetailView; all state lives in the page and arrives as props.
export function LiveDeployConsole({
  activeDeployment,
  activeStepperStage,
  canCancel,
  cleanedLogs,
  copiedLog,
  copyLogStream,
  currentFramework,
  downloadRawLogs,
  exitCode,
  handleCancelDeploy,
  isConsoleCollapsed,
  logFilterMode,
  logSearch,
  logs,
  servers,
  setActiveStepperStage,
  setIsConsoleCollapsed,
  setIsConsoleDismissed,
  setLogFilterMode,
  setLogSearch,
  streamStatus,
  terminalBottomRef,
  trueErrorCount,
}) {
  return (
    <div id="deployment-console-view" className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs transition-all">
      {/* Collapsed Bar State */}
      {isConsoleCollapsed ? (
        <div className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px] bg-app-surface">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-semibold text-app-fg">
              <span className={`w-2 h-2 rounded-full ${streamStatus === 'RUNNING'? 'bg-app-warn animate-pulse':
 streamStatus === 'FAILED' ? 'bg-app-err' :
 streamStatus === 'SUCCESS' ? 'bg-app-ok' : 'bg-app-line-strong'
 }`} />
              Deploy log
            </span>
            <span className="text-app-subtle">•</span>
            <span className="text-app-muted">Run: <strong className="font-mono text-app-accent-text bg-app-info-soft px-1 rounded font-semibold">{activeDeployment?.number ? `#${activeDeployment.number}` : (activeDeployment?.id ? `#${activeDeployment.id.slice(0, 8)}` : '—')}</strong></span>
            <span className="text-app-subtle">•</span>
            <span className="text-app-muted">Target: <strong className="text-app-fg font-medium">{activeDeployment?.targetName || (servers.length > 0 ? servers[0].name : 'All targets')}</strong></span>
            <span className="text-app-subtle">•</span>
            <span className="text-app-muted">Commit: <strong className="font-mono text-app-accent-text bg-app-info-soft px-1 rounded">{activeDeployment?.commitSha || '—'}</strong></span>
            <span className="text-app-subtle">•</span>
            <span className={`px-2 py-0.2 rounded font-mono text-[10px] font-semibold uppercase ${
 streamStatus === 'SUCCESS'? 'bg-app-ok-soft text-app-ok':
 streamStatus === 'FAILED' ? 'bg-app-err-soft text-app-err' : 'bg-app-warn-soft text-app-warn'
 }`}>
              {streamStatus}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadRawLogs}
              disabled={logs.length === 0}
              className="h-[26px] px-2 rounded-[4px] bg-app-surface hover:bg-app-raised border border-app-line-strong text-[11px] text-app-fg flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
              title="Download raw deployment log"
            >
              <FileText className="w-3 h-3 text-app-muted" />
              <span>Raw log</span>
            </button>
            <button
              type="button"
              onClick={() => setIsConsoleCollapsed(false)}
              className="h-[26px] px-2.5 rounded-[4px] bg-app-accent hover:bg-app-accent text-app-accent-fg text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
            >
              <ChevronUp className="w-3 h-3" />
              <span>Show log</span>
            </button>
            {streamStatus !== 'RUNNING' && (
              <button
                type="button"
                onClick={() => setIsConsoleDismissed(true)}
                className="h-[26px] w-[26px] rounded-[4px] text-app-subtle hover:text-app-fg hover:bg-app-raised flex items-center justify-center transition-colors cursor-pointer"
                title="Dismiss console"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Full Terminal Header Bar */}
          <div className="px-5 py-3 border-b border-app-line flex flex-wrap items-center justify-between gap-3 text-[12px]">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-app-fg">
                <span className={`w-2 h-2 rounded-full ${streamStatus === 'RUNNING'? 'bg-app-warn animate-pulse':
 streamStatus === 'FAILED' ? 'bg-app-err' :
 streamStatus === 'SUCCESS' ? 'bg-app-ok' : 'bg-app-line-strong'
 }`} />
                Deploy log
              </span>
              <span className="text-app-subtle">•</span>
              <span className="text-app-muted">Run: <strong className="font-mono text-app-accent-text bg-app-info-soft px-1 rounded font-semibold">{activeDeployment?.number ? `#${activeDeployment.number}` : (activeDeployment?.id ? `#${activeDeployment.id.slice(0, 8)}` : '—')}</strong></span>
              <span className="text-app-subtle">•</span>
              <span className="text-app-muted">Target: <strong className="text-app-fg font-medium">{activeDeployment?.targetName || (servers.length > 0 ? servers[0].name : 'All targets')}</strong></span>
              <span className="text-app-subtle">•</span>
              <span className="text-app-muted">Commit: <strong className="font-mono text-app-accent-text bg-app-info-soft px-1 rounded">{activeDeployment?.commitSha || '—'}</strong></span>
              <span className="text-app-subtle">•</span>
              <span className="text-app-muted">Trigger: <strong className="text-app-fg font-medium">{activeDeployment?.trigger || '—'}</strong></span>
              <span className="text-app-subtle">•</span>
              <span className="text-app-muted font-mono">⏱ {activeDeployment?.duration || (streamStatus === 'RUNNING' ? 'running' : '—')}</span>
            </div>

            <div className="flex items-center gap-2">
              {streamStatus === 'RUNNING' ? (
                <>
                  <span className="px-2 py-0.5 rounded-[4px] bg-app-warn-soft border border-app-warn/40 text-app-warn font-mono text-[11px] font-semibold uppercase animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-app-warn" />
                    RUNNING
                  </span>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={handleCancelDeploy}
                      className="h-[26px] px-2 rounded-[4px] bg-app-err-soft hover:bg-app-err-soft border border-app-err/40 text-[11px] text-app-err font-medium flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Cancel</span>
                    </button>
                  )}
                </>
              ) : streamStatus === 'FAILED' ? (
                <span className="px-2 py-0.5 rounded-[4px] bg-app-err-soft border border-app-err/40 text-app-err font-mono text-[11px] font-semibold uppercase">
                  ● FAILED (EXIT {exitCode})
                </span>
              ) : streamStatus === 'SUCCESS' ? (
                <span className="px-2 py-0.5 rounded-[4px] bg-app-ok-soft border border-app-ok/40 text-app-ok font-mono text-[11px] font-semibold uppercase">
                  ● SUCCESS
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-[4px] bg-app-raised border border-app-line-strong text-app-muted font-mono text-[11px] font-semibold uppercase">
                  ● IDLE
                </span>
              )}

              <button
                type="button"
                onClick={downloadRawLogs}
                disabled={logs.length === 0}
                className="h-[26px] px-2 rounded-[4px] bg-app-surface hover:bg-app-raised border border-app-line-strong text-[11px] text-app-fg flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                title="Download raw deployment log"
              >
                <FileText className="w-3 h-3 text-app-muted" />
                <span>Raw log</span>
              </button>

              {/* Collapse console button */}
              <button
                type="button"
                onClick={() => setIsConsoleCollapsed(true)}
                className="h-[26px] px-2 rounded-[4px] bg-app-surface hover:bg-app-raised border border-app-line-strong text-[11px] text-app-muted hover:text-app-fg flex items-center gap-1 transition-colors cursor-pointer"
                title="Minimize deployment console"
              >
                <ChevronDown className="w-3 h-3" />
                <span>Minimize</span>
              </button>

              {streamStatus !== 'RUNNING' && (
                <button
                  type="button"
                  onClick={() => setIsConsoleDismissed(true)}
                  className="h-[26px] w-[26px] rounded-[4px] text-app-subtle hover:text-app-fg hover:bg-app-raised flex items-center justify-center transition-colors cursor-pointer"
                  title="Dismiss console"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Visual Pipeline Stage Stepper */}
          <div className="p-3 bg-app-raised border-t border-app-line">
            <PipelineStepper
              status={streamStatus}
              logs={logs}
              framework={currentFramework}
              activeStage={activeStepperStage}
              onStageClick={(stgId) => setActiveStepperStage(stgId === activeStepperStage ? null : stgId)}
            />
          </div>

          {/* Intelligent Root Cause Diagnostics Banner */}
          {streamStatus === 'FAILED' && (
            <div className="p-4 bg-app-surface border-t border-app-line">
              <DeploymentDiagnostics logs={logs} exitCode={exitCode} />
            </div>
          )}

          {/* Embedded Dark Terminal Window */}
          <div className="p-4 bg-app-code border-t border-white/10 font-mono text-[12px] text-[#D1D7DC]">
            {/* Terminal Window Header Bar with View Controls */}
            <div className="flex flex-wrap items-center justify-between pb-3 border-b border-white/10 select-none text-[11px] gap-2">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E06C75]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5C07B]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#98C379]" />
                </div>
                <span className="text-zinc-400 font-semibold">&lt;&gt; deploy-stream.log</span>
                <span className="px-1.5 py-0.2 rounded bg-white/10 text-zinc-400 text-[10px]">
                  {cleanedLogs.length} line{cleanedLogs.length !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Filter View Selector Pills */}
              <div className="flex items-center gap-2">
                <div className="flex items-center p-0.5 bg-white/5 border border-white/10 rounded-[5px]">
                  <button
                    type="button"
                    onClick={() => setLogFilterMode('clean')}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
 logFilterMode === 'clean'
 ? 'bg-app-accent text-app-accent-fg font-semibold shadow-2xs'
 : 'text-zinc-400 hover:text-[#D1D7DC]'
 }`}
                    title="Filters out SSH MOTD banners and empty lines"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-[#85D3DA]" />
                    <span>Clean View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogFilterMode('all')}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-medium transition-colors cursor-pointer ${
 logFilterMode === 'all'
 ? 'bg-app-accent text-app-accent-fg font-semibold shadow-2xs'
 : 'text-zinc-400 hover:text-[#D1D7DC]'
 }`}
                    title="Show full unedited raw SSH stream"
                  >
                    <span>All Raw ({logs.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogFilterMode('errors')}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
 logFilterMode === 'errors'
 ? 'bg-[#8E2A2A] text-white font-semibold shadow-2xs'
 : 'text-zinc-400 hover:text-[#D1D7DC]'
 }`}
                    title="Show only error lines"
                  >
                    <span>Errors {trueErrorCount > 0 ? `(${trueErrorCount})` : ''}</span>
                  </button>
                </div>

                {/* Search log text input */}
                <div className="relative flex items-center">
                  <Search className="w-3 h-3 text-zinc-500 absolute left-2 pointer-events-none" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Filter..."
                    className="h-[24px] pl-6 pr-2 w-[110px] focus:w-[150px] bg-white/5 border border-white/10 focus:border-app-accent rounded-[4px] text-[11px] text-[#D1D7DC] outline-none transition-all placeholder:text-zinc-500"
                  />
                  {logSearch && (
                    <button
                      type="button"
                      onClick={() => setLogSearch('')}
                      className="absolute right-1 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Copy logs */}
                <button
                  type="button"
                  onClick={copyLogStream}
                  disabled={logs.length === 0}
                  className="h-[24px] px-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                  title="Copy log text"
                >
                  {copiedLog ? <Check className="w-3 h-3 text-app-ok" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>

            {/* Terminal Log Lines */}
            <div className="py-2.5 leading-[20px] space-y-0.5 select-text overflow-x-auto min-h-[120px] max-h-[320px] overflow-y-auto">
              {cleanedLogs.length === 0 ? (
                <div className="py-8 text-center text-zinc-500 font-mono text-[12px] flex flex-col items-center justify-center gap-1.5">
                  <Terminal className="w-5 h-5 text-zinc-500" />
                  <span>{logSearch ? 'No log lines matched your search filter.' : 'No log yet. Lines stream here while a deploy runs.'}</span>
                </div>
              ) : (
                cleanedLogs.map((line, idx) => {
                  const isStderr = line.stream === 'STDERR'
                  const isGit = line.stream === 'GIT'
                  const isSystem = line.stream === 'SYSTEM'

                  return (
                    <div key={idx} className="flex items-start gap-2 hover:bg-white/5 px-1 rounded transition-colors">
                      <span className="text-zinc-500 select-none shrink-0 text-[11px]">[{line.time}]</span>
                      {line.stream && (
                        <span className={`select-none text-[10px] font-bold shrink-0 px-1 rounded ${
 isStderr
 ? 'bg-[#3A1E1E] text-[#E06C75]'
 : isGit
 ? 'bg-white/10 text-[#85D3DA]'
 : isSystem
 ? 'bg-white/10 text-[#85D3DA]'
 : 'text-zinc-500'
 }`}>
                          [{line.stream}]
                        </span>
                      )}
                      <span className={`break-all whitespace-pre-wrap font-mono ${
 isStderr
 ? 'text-[#F1B5AC]'
 : isGit
 ? 'text-[#A0D2DB]'
 : isSystem
 ? 'text-[#85D3DA]'
 : 'text-[#D1D7DC]'
 }`}>
                        {line.clean}
                      </span>
                    </div>
                  )
                })
              )}
              <div ref={terminalBottomRef} />
            </div>

            {/* Terminal Status Footer */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-400 select-none">
              <span className={`flex items-center gap-1.5 ${streamStatus === 'RUNNING'? 'text-[#E5C07B]':
 streamStatus === 'FAILED' ? 'text-[#E06C75]' :
 streamStatus === 'SUCCESS' ? 'text-[#7ed99e]' : 'text-zinc-400'
 }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${streamStatus === 'RUNNING'? 'bg-[#E5C07B] animate-ping':
 streamStatus === 'FAILED' ? 'bg-[#E06C75]' :
 streamStatus === 'SUCCESS' ? 'bg-[#7ed99e]' : 'bg-app-line-strong'
 }`} />
                {streamStatus === 'RUNNING'
                  ? 'Streaming deployment logs in realtime...'
                  : streamStatus === 'FAILED'
                    ? `Stream ended with error (exit code ${exitCode})`
                    : streamStatus === 'SUCCESS'
                      ? `Stream closed normally with exit code ${exitCode}`
                      : 'Deployment stream idle'}
              </span>
              <span className="text-zinc-500">Job ID: {activeDeployment?.id || '—'}</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
