import { KeyRound, Terminal, AlertCircle, Loader2, Play, RotateCcw, Sparkles, Layers, Info } from 'lucide-react'

// Extracted from EnvironmentManager; all state lives there and arrives as props.
export function ArtisanPanel({
  canManage,
  artisanCmd,
  artisanError,
  artisanOutput,
  currentTarget,
  handleRunArtisan,
  isRunningArtisan,
  setArtisanCmd,
}) {
  return (
    <div className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs space-y-4 p-5">
      <div>
        <h3 className="text-[14px] font-semibold text-app-fg flex items-center gap-2">
          <Terminal className="w-4 h-4 text-app-accent-text" />
          <span>Laravel Artisan Commands & Database Migrations</span>
        </h3>
        <p className="text-[11px] text-app-muted mt-0.5">
          Execute artisan commands directly inside target directory <code className="font-mono text-app-accent-text">{currentTarget.path || currentTarget.targetDir}</code> over SSH.
        </p>
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('migrate --force')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <Play className="w-3 h-3 text-app-accent-text" />
            <span>Run Migrations</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan migrate --force</div>
        </button>

        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('migrate:status')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <Layers className="w-3 h-3 text-app-accent-text" />
            <span>Migration Status</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan migrate:status</div>
        </button>

        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('optimize')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-app-accent-text" />
            <span>Cache & Optimize</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan optimize</div>
        </button>

        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('optimize:clear')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <RotateCcw className="w-3 h-3 text-app-accent-text" />
            <span>Clear All Caches</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan optimize:clear</div>
        </button>

        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('storage:link')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <Info className="w-3 h-3 text-app-accent-text" />
            <span>Link Storage</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan storage:link</div>
        </button>

        <button
          type="button"
          disabled={isRunningArtisan || !canManage}
          onClick={() => handleRunArtisan('key:generate --force')}
          className="p-3 text-left bg-app-raised hover:bg-app-info-soft border border-app-line-strong hover:border-app-info/40 rounded-[6px] transition-all cursor-pointer group disabled:opacity-50"
        >
          <div className="text-[12px] font-semibold text-app-fg group-hover:text-app-accent-text flex items-center gap-1.5">
            <KeyRound className="w-3 h-3 text-app-accent-text" />
            <span>Generate App Key</span>
          </div>
          <div className="text-[10px] font-mono text-app-muted mt-1">php artisan key:generate</div>
        </button>
      </div>

      {/* Custom Command Runner */}
      <div className="pt-2">
        <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted mb-1.5">
          CUSTOM ARTISAN COMMAND
        </label>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <span className="absolute left-3 text-[12px] font-mono text-app-muted font-semibold pointer-events-none">
              php artisan
            </span>
            <input
              type="text"
              value={artisanCmd}
              onChange={(e) => setArtisanCmd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRunArtisan()
              }}
              placeholder="route:list or db:seed --force"
              className="w-full h-[36px] pl-24 pr-3 bg-app-surface border border-app-line-strong rounded-[6px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20"
            />
          </div>
          <button
            type="button"
            disabled={isRunningArtisan || !artisanCmd.trim() || !canManage}
            onClick={() => handleRunArtisan()}
            className="h-[36px] px-4 rounded-[6px] bg-app-accent hover:bg-app-accent text-app-accent-fg text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
          >
            {isRunningArtisan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isRunningArtisan ? 'Running...' : 'Execute'}</span>
          </button>
        </div>
      </div>

      {/* Terminal Console Output */}
      {artisanError && (
        <div className="p-3 bg-app-err-soft border border-app-err/40 rounded-[6px] flex items-center justify-between text-app-err text-[12px]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{artisanError}</span>
          </div>
        </div>
      )}

      {artisanOutput && (
        <div className="mt-4 rounded-[6px] border border-white/10 overflow-hidden bg-app-code text-[#E2E7E4] shadow-sm">
          <div className="px-3.5 py-2 bg-app-code border-b border-white/10 flex items-center justify-between text-[11px] font-mono">
            <span className="flex items-center gap-2 text-app-subtle">
              <span className={`w-2 h-2 rounded-full ${artisanOutput.ok ? 'bg-app-ok': 'bg-app-err'}`} />
              Command: <strong className="text-white">php artisan {artisanOutput.command}</strong>
            </span>
            <span className="text-app-subtle">Exit Code: {artisanOutput.exitCode}</span>
          </div>
          <pre className="p-3.5 text-[12px] font-mono whitespace-pre-wrap overflow-x-auto max-h-[300px] leading-relaxed text-[#D1D9E0]">
            {artisanOutput.output}
          </pre>
        </div>
      )}
    </div>
  )
}
