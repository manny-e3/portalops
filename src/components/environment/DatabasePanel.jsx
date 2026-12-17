import { Database, Upload, Check, AlertCircle, Loader2, FileUp } from 'lucide-react'

// Extracted from EnvironmentManager; all state lives there and arrives as props.
export function DatabasePanel({
  canManage,
  dbHost,
  dbName,
  dbPass,
  dbPort,
  dbUser,
  handleImportSql,
  handleSqlFileChange,
  isImportingSql,
  setDbHost,
  setDbName,
  setDbPass,
  setDbPort,
  setDbUser,
  setSqlImportError,
  setSqlImportResult,
  sqlFile,
  sqlFileName,
  sqlFileSize,
  sqlImportError,
  sqlImportResult,
}) {
  return (
    <div className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs">
      <div className="px-5 py-3.5 border-b border-app-line">
        <h3 className="text-[14px] font-semibold text-app-fg flex items-center gap-2">
          <Database className="w-4 h-4 text-app-accent-text" />
          <span>Custom Database Upload (.sql Import)</span>
        </h3>
        <p className="text-[11px] text-app-muted mt-0.5">
          Directly upload your custom MySQL database export to stream into the remote server over SSH. Perfect for Laravel projects where migrations are not used.
        </p>
      </div>

      <form onSubmit={handleImportSql} className="p-6 space-y-5">
        {sqlImportResult && (
          <div className="p-3 bg-app-ok-soft border border-app-ok/40 rounded-[6px] flex items-center justify-between text-app-ok text-[13px]">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{sqlImportResult}</span>
            </div>
            <button type="button" onClick={() => setSqlImportResult(null)} className="text-[11px] underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {sqlImportError && (
          <div className="p-3 bg-app-err-soft border border-app-err/40 rounded-[6px] flex items-center justify-between text-app-err text-[13px]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{sqlImportError}</span>
            </div>
            <button type="button" onClick={() => setSqlImportError(null)} className="text-[11px] underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* File Dropzone */}
        <div>
          <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted mb-1.5">
            SELECT .SQL DUMP FILE <span className="text-app-err">*</span>
          </label>
          <div className="border-2 border-dashed border-app-line-strong hover:border-app-accent rounded-[8px] p-6 text-center bg-app-raised transition-colors relative">
            <input
              type="file"
              accept=".sql"
              onChange={handleSqlFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
            <FileUp className="w-8 h-8 text-app-accent-text mx-auto mb-2" />
            {sqlFileName ? (
              <div>
                <div className="text-[13px] font-semibold text-app-fg">{sqlFileName}</div>
                <div className="text-[11px] text-app-muted font-mono mt-0.5">{sqlFileSize} MB • Ready to import</div>
              </div>
            ) : (
              <div>
                <div className="text-[13px] font-semibold text-app-fg">Click or drop .sql file here</div>
                <div className="text-[11px] text-app-muted mt-0.5">Supports standard MySQL / MariaDB dumps up to 50 MB</div>
              </div>
            )}
          </div>
        </div>

        {/* Target MySQL Connection Details */}
        <div className="p-4 bg-app-raised border border-app-line-strong rounded-[6px] space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted">
            REMOTE MYSQL DESTINATION (AUTO-LOADED FROM TARGET .ENV)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-app-muted mb-1 font-medium">Database Name</label>
              <input
                type="text"
                value={dbName}
                onChange={(e) => setDbName(e.target.value)}
                placeholder="e.g. travaiqc_laravel"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] text-app-muted mb-1 font-medium">Database User</label>
              <input
                type="text"
                value={dbUser}
                onChange={(e) => setDbUser(e.target.value)}
                placeholder="e.g. travaiqc_admin"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] text-app-muted mb-1 font-medium">Database Password <span className="text-[10px] text-app-subtle font-normal">(leave blank if no password)</span></label>
              <input
                type="password"
                autoComplete="new-password"
                value={dbPass}
                onChange={(e) => setDbPass(e.target.value)}
                placeholder="Leave empty for blank password"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] text-app-muted mb-1 font-medium">MySQL Host</label>
              <input
                type="text"
                value={dbHost}
                onChange={(e) => setDbHost(e.target.value)}
                placeholder="127.0.0.1"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent"
              />
            </div>
            <div>
              <label className="block text-[11px] text-app-muted mb-1 font-medium">MySQL Port</label>
              <input
                type="text"
                value={dbPort}
                onChange={(e) => setDbPort(e.target.value)}
                placeholder="3306"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] font-mono text-[12px] text-app-fg outline-none focus:border-app-accent"
              />
            </div>
          </div>
        </div>

        {/* Submit Action */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isImportingSql || !sqlFile || !canManage}
            className="h-[36px] px-4 rounded-[6px] bg-app-accent hover:bg-app-accent text-app-accent-fg text-[13px] font-medium flex items-center gap-2 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
          >
            {isImportingSql ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Streaming SQL to Server...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload & Import SQL to Database</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
