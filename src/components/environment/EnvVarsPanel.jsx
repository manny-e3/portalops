import { KeyRound, Save, Plus, Trash2, Eye, EyeOff, Check, AlertCircle, Loader2, FileCode, Layers, ChevronDown, Copy, Search } from 'lucide-react'

// Extracted from EnvironmentManager; all state lives there and arrives as props.
export function EnvVarsPanel({
  canManage,
  allMasked,
  copiedEnv,
  currentTarget,
  displayedVars,
  effectiveFramework,
  envError,
  envSuccess,
  envVars,
  filterKeyword,
  handleAddVar,
  handleCopyAsEnv,
  handleRemoveVar,
  handleSaveEnv,
  handleToggleMaskAll,
  handleToggleRawMode,
  handleUpdateVar,
  hiddenKeys,
  loadLaravelPreset,
  loadNodePreset,
  loadReactPreset,
  loadingEnv,
  rawEnvMode,
  rawEnvText,
  savingEnv,
  setEnvError,
  setEnvSuccess,
  setFilterKeyword,
  setRawEnvText,
  setShowPresetsMenu,
  showPresetsMenu,
  toggleVisibility,
}) {
  return (
    <div className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="px-5 py-3.5 border-b border-app-line flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-semibold text-app-fg flex items-center gap-2">
            <span>Environment Configuration (.env)</span>
            <span className="text-[11px] font-mono font-normal px-2 py-0.5 rounded bg-app-raised text-app-muted">
              {envVars.length} variables
            </span>
            <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded uppercase tracking-wider bg-app-raised text-app-muted border border-app-line">
              {effectiveFramework === 'react' ? 'REACT' : effectiveFramework === 'laravel' ? 'LARAVEL' : effectiveFramework === 'node' ? 'NODE.JS' : 'CUSTOM'}
            </span>
          </h3>
          <p className="text-[11px] text-app-muted mt-0.5">
            Injected securely during build. Stored encrypted and written to <code className="font-mono text-app-fg">{currentTarget.path || currentTarget.targetDir}/.env</code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Primary Preset Button */}
          {effectiveFramework === 'react' && (
            <button
              type="button"
              onClick={loadReactPreset}
              className="h-[30px] px-2.5 rounded-[5px] border border-app-line bg-app-surface hover:bg-app-raised text-[11px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title="Populate standard React / Vite environment variables"
            >
              <Layers className="w-3 h-3 text-app-muted" />
              <span>React Preset</span>
            </button>
          )}

          {effectiveFramework === 'laravel' && (
            <button
              type="button"
              onClick={loadLaravelPreset}
              className="h-[30px] px-2.5 rounded-[5px] border border-app-line bg-app-surface hover:bg-app-raised text-[11px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title="Populate standard Laravel keys & auto-generate APP_KEY"
            >
              <Layers className="w-3 h-3 text-app-muted" />
              <span>Laravel Preset</span>
            </button>
          )}

          {effectiveFramework === 'node' && (
            <button
              type="button"
              onClick={loadNodePreset}
              className="h-[30px] px-2.5 rounded-[5px] border border-app-line bg-app-surface hover:bg-app-raised text-[11px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title="Populate standard Node.js Express environment keys"
            >
              <Layers className="w-3 h-3 text-app-muted" />
              <span>Node.js Preset</span>
            </button>
          )}

          {/* More Presets dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPresetsMenu(!showPresetsMenu)}
              className="h-[30px] px-2 rounded-[5px] border border-app-line hover:bg-app-raised text-[11px] font-medium text-app-muted inline-flex items-center gap-1 transition-colors cursor-pointer"
              title="Select other framework presets"
            >
              <span>More Presets</span>
              <ChevronDown className="w-3 h-3 text-app-subtle" />
            </button>

            {showPresetsMenu && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-app-surface border border-app-line rounded-[6px] shadow-lg py-1 z-30 text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    loadReactPreset()
                    setShowPresetsMenu(false)
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-app-raised flex items-center gap-2 cursor-pointer text-app-fg"
                >
                  <span className="font-mono text-[10px] text-app-muted">JS</span>
                  <span>React (Vite)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadLaravelPreset()
                    setShowPresetsMenu(false)
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-app-raised flex items-center gap-2 cursor-pointer text-app-fg"
                >
                  <span className="font-mono text-[10px] text-app-muted">PHP</span>
                  <span>Laravel / PHP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadNodePreset()
                    setShowPresetsMenu(false)
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-app-raised flex items-center gap-2 cursor-pointer text-app-fg"
                >
                  <span className="font-mono text-[10px] text-app-muted">NODE</span>
                  <span>Node.js / Express</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleRawMode}
            className="h-[30px] px-2.5 rounded-[5px] border border-app-line hover:bg-app-raised text-[11px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <FileCode className="w-3 h-3 text-app-muted" />
            <span>{rawEnvMode ? 'Table Mode' : 'Raw Text'}</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={handleSaveEnv}
              disabled={savingEnv || loadingEnv}
              className="h-[30px] px-3.5 rounded-[5px] bg-app-accent hover:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-40"
            >
              {savingEnv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{savingEnv ? 'Saving...' : 'Save .env'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {envSuccess && (
        <div className="mx-5 mt-4 p-3 bg-app-ok-soft border border-app-ok/40 rounded-[6px] flex items-center justify-between text-app-ok text-[12px]">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{envSuccess}</span>
          </div>
          <button type="button" onClick={() => setEnvSuccess(null)} className="text-[11px] underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {envError && (
        <div className="mx-5 mt-4 p-3 bg-app-err-soft border border-app-err/40 rounded-[6px] flex items-center justify-between text-app-err text-[12px]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{envError}</span>
          </div>
          <button type="button" onClick={() => setEnvError(null)} className="text-[11px] underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Content Body */}
      <div className="p-5">
        {loadingEnv ? (
          <div className="py-12 text-center text-app-muted flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-app-accent-text" />
            <span className="text-[12px]">Loading environment variables...</span>
          </div>
        ) : rawEnvMode ? (
          <div className="space-y-2">
            <textarea
              value={rawEnvText}
              onChange={(e) => setRawEnvText(e.target.value)}
              rows={14}
              placeholder="KEY=VALUE"
              className="w-full p-3 font-mono text-[12px] bg-app-raised border border-app-line-strong rounded-[6px] text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 leading-relaxed"
            />
            <p className="text-[11px] text-app-muted">
              Paste multiple variables in <code>KEY=VALUE</code> format. Lines starting with <code>#</code> are ignored.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {envVars.length === 0 ? (
              <div className="py-8 text-center border-2 border-dashed border-app-line-strong rounded-[6px]">
                <KeyRound className="w-6 h-6 text-app-subtle mx-auto mb-2" />
                <div className="text-[13px] font-semibold text-app-fg">No environment variables configured</div>
                <p className="text-[11px] text-app-muted mt-0.5">
                  Add variables manually or click{' '}
                  <button
                    type="button"
                    onClick={
                      effectiveFramework === 'react'
                        ? loadReactPreset
                        : effectiveFramework === 'node'
                        ? loadNodePreset
                        : loadLaravelPreset
                    }
                    className="font-semibold text-app-accent-text underline hover:text-app-accent-text cursor-pointer"
                  >
                    {effectiveFramework === 'react'
                      ? 'React (Vite) Preset'
                      : effectiveFramework === 'node'
                      ? 'Node.js Preset'
                      : 'Laravel Preset'}
                  </button>{' '}
                  above.
                </p>
                <button
                  type="button"
                  onClick={handleAddVar}
                  className="mt-3 h-[30px] px-3 rounded-[6px] border border-app-line-strong bg-app-surface hover:bg-app-raised text-[12px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Variable</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Modern Action Toolbar for Variables */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-[8px] bg-app-raised border border-app-line">
                  <div className="relative flex items-center w-full sm:w-[260px]">
                    <Search className="w-3.5 h-3.5 text-app-subtle absolute left-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={filterKeyword}
                      onChange={(e) => setFilterKeyword(e.target.value)}
                      placeholder="Filter variables by key..."
                      className="w-full h-[30px] pl-8 pr-2.5 bg-app-surface border border-app-line rounded-[6px] text-[12px] font-mono outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent/20 placeholder:text-app-subtle"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleMaskAll}
                      className="h-[30px] px-2.5 rounded-[6px] bg-app-surface border border-app-line hover:bg-app-raised text-[11px] font-medium text-app-muted flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      title={allMasked ? 'Reveal all secret values' : 'Mask all secret values'}
                    >
                      {allMasked ? <Eye className="w-3.5 h-3.5 text-app-muted" /> : <EyeOff className="w-3.5 h-3.5 text-app-muted" />}
                      <span>{allMasked ? 'Reveal All' : 'Mask All'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyAsEnv}
                      className="h-[30px] px-2.5 rounded-[6px] bg-app-surface border border-app-line hover:bg-app-raised text-[11px] font-medium text-app-muted flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      title="Copy variables as .env formatted text"
                    >
                      {copiedEnv ? <Check className="w-3.5 h-3.5 text-app-ok" /> : <Copy className="w-3.5 h-3.5 text-app-muted" />}
                      <span>{copiedEnv ? 'Copied .env' : 'Copy as .env'}</span>
                    </button>
                  </div>
                </div>

                {displayedVars.length === 0 ? (
                  <div className="py-8 text-center text-app-muted text-[12px]">
                    No variables matching filter "{filterKeyword}".
                  </div>
                ) : (
                  displayedVars.map((item) => {
                    const isHidden = hiddenKeys.has(item.id)
                    return (
                      <div key={item.id} className="flex items-center gap-2">
                        {/* Key */}
                        <div className="w-1/3">
                          <input
                            type="text"
                            value={item.key}
                            onChange={(e) => handleUpdateVar(item.id, 'key', e.target.value)}
                            placeholder="KEY_NAME"
                            className="w-full h-[34px] px-2.5 bg-app-surface border border-app-line rounded-[6px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 uppercase font-medium"
                          />
                        </div>

                        {/* Value with eye toggle */}
                        <div className="flex-1 relative flex items-center">
                          <input
                            type={isHidden ? 'password' : 'text'}
                            value={item.value}
                            onChange={(e) => handleUpdateVar(item.id, 'value', e.target.value)}
                            placeholder="value"
                            className="w-full h-[34px] pl-2.5 pr-8 bg-app-surface border border-app-line rounded-[6px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20"
                          />
                          <button
                            type="button"
                            onClick={() => toggleVisibility(item.id)}
                            className="absolute right-2 text-app-subtle hover:text-app-muted p-1 cursor-pointer"
                            title={isHidden ? 'Show value' : 'Mask value'}
                          >
                            {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => handleRemoveVar(item.id)}
                          className="h-[34px] w-[34px] rounded-[6px] border border-app-line hover:bg-app-err-soft hover:border-app-err/40 text-app-subtle hover:text-app-err flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          title="Remove variable"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleAddVar}
                    className="h-[32px] px-3 rounded-[6px] border border-app-line-strong hover:bg-app-raised text-[12px] font-medium text-app-fg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-app-accent-text" />
                    <span>Add Variable</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
