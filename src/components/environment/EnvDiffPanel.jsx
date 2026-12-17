import { Check, Loader2, ArrowRightLeft } from 'lucide-react'

// Extracted from EnvironmentManager; all state lives there and arrives as props.
export function EnvDiffPanel({
  targets,
  canManage,
  diffComparison,
  diffFilter,
  diffSyncSuccess,
  diffTargetBId,
  handleSyncAllMissingToB,
  handleSyncKeyToB,
  loadingDiff,
  selectedTargetId,
  setDiffFilter,
  setDiffTargetBId,
}) {
  return (
    <div className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-app-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[14px] font-semibold text-app-fg">
              Target Configuration Compare &amp; Sync
            </h3>
            <span className="px-2 py-0.5 rounded-[4px] bg-app-info-soft text-app-accent-text font-mono text-[10px] font-bold border border-app-info/40">
              DIFF ENGINE v2.1
            </span>
          </div>
          <p className="text-[11px] text-app-muted mt-0.5">
            Inspect variable parity between targets (e.g. Staging vs Production) and copy missing keys with zero human error.
          </p>
        </div>

        {/* Target Selectors */}
        <div className="flex items-center gap-2 text-[12px]">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-app-raised border border-app-line-strong">
            <span className="text-app-muted text-[11px]">Source (A):</span>
            <strong className="text-app-accent-text font-medium">
              {targets.find((t) => t.id === selectedTargetId)?.name || 'Target A'}
            </strong>
          </div>

          <span className="text-app-subtle font-bold">➔</span>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-app-raised border border-app-line-strong">
            <span className="text-app-muted text-[11px]">Destination (B):</span>
            <select
              value={diffTargetBId}
              onChange={(e) => setDiffTargetBId(e.target.value)}
              className="bg-transparent font-medium text-app-fg outline-none cursor-pointer"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={handleSyncAllMissingToB}
              disabled={diffComparison.filter((d) => d.status === 'MISSING_IN_B').length === 0}
              className="h-[32px] px-3 rounded-[6px] bg-app-accent hover:bg-app-accent disabled:opacity-40 text-app-accent-fg text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Sync All Missing to B</span>
            </button>
          )}
        </div>
      </div>

      {/* Success Banner */}
      {diffSyncSuccess && (
        <div className="m-4 p-3 bg-app-ok-soft border border-app-ok/40 rounded-[6px] flex items-center justify-between text-app-ok text-[12px]">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{diffSyncSuccess}</span>
          </div>
        </div>
      )}

      {/* Metric Summary Ribbon & Filter */}
      <div className="px-5 py-2.5 bg-app-surface border-b border-app-line flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
        <div className="flex items-center gap-3">
          <span className="text-app-muted">Total Keys: <strong>{diffComparison.length}</strong></span>
          <span>•</span>
          <span className="text-app-warn font-semibold">
            Missing in B: {diffComparison.filter((d) => d.status === 'MISSING_IN_B').length}
          </span>
          <span>•</span>
          <span className="text-app-info font-semibold">
            Mismatched Values: {diffComparison.filter((d) => d.status === 'MISMATCH').length}
          </span>
          <span>•</span>
          <span className="text-app-ok font-semibold">
            In Sync: {diffComparison.filter((d) => d.status === 'MATCH').length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-app-muted mr-1">Filter:</span>
          {[
            { id: 'all', label: 'All Keys' },
            { id: 'missing', label: 'Missing in B' },
            { id: 'mismatch', label: 'Differences' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDiffFilter(f.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
 diffFilter === f.id
 ? 'bg-app-accent text-app-accent-fg'
 : 'bg-app-raised hover:bg-app-raised text-app-muted'
 }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Diff Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse select-none">
          <thead>
            <tr className="h-[34px] bg-app-raised border-b border-app-line-strong text-app-muted font-semibold text-[11px] font-mono tracking-wider uppercase">
              <th className="px-4">KEY NAME</th>
              <th className="px-3">TARGET A VALUE</th>
              <th className="px-3">TARGET B VALUE</th>
              <th className="px-3">DIFF STATUS</th>
              <th className="px-4 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-line font-mono text-[12px]">
            {loadingDiff ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-app-muted">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-app-accent-text" />
                    <span>Comparing target environment maps...</span>
                  </div>
                </td>
              </tr>
            ) : diffComparison.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-app-muted">
                  No environment variables defined for comparison.
                </td>
              </tr>
            ) : (
              diffComparison
                .filter((item) => {
                  if (diffFilter === 'missing') return item.status === 'MISSING_IN_B'
                  if (diffFilter === 'mismatch') return item.status === 'MISMATCH' || item.status === 'MISSING_IN_B'
                  return true
                })
                .map((item) => {
                  const isMatch = item.status === 'MATCH'
                  const isMissingB = item.status === 'MISSING_IN_B'
                  const isMissingA = item.status === 'MISSING_IN_A'
                  const isMismatch = item.status === 'MISMATCH'

                  return (
                    <tr
                      key={item.key}
                      className={`hover:bg-app-raised transition-colors ${
 isMissingB ? 'bg-app-warn-soft': isMismatch ? 'bg-app-info-soft': ''
 }`}
                    >
                      {/* Key */}
                      <td className="px-4 py-2.5 font-bold text-app-fg">
                        {item.key}
                      </td>

                      {/* Target A Value */}
                      <td className="px-3 py-2.5">
                        {item.inA ? (
                          <span className="text-app-accent-text bg-app-info-soft px-1.5 py-0.5 rounded text-[11px] max-w-xs truncate inline-block">
                            {/PASS|KEY|SECRET|TOKEN/i.test(item.key) ? '••••••••' : item.valA || '""'}
                          </span>
                        ) : (
                          <span className="text-app-subtle italic text-[11px]">(not defined)</span>
                        )}
                      </td>

                      {/* Target B Value */}
                      <td className="px-3 py-2.5">
                        {item.inB ? (
                          <span className="text-app-fg bg-app-raised px-1.5 py-0.5 rounded text-[11px] max-w-xs truncate inline-block">
                            {/PASS|KEY|SECRET|TOKEN/i.test(item.key) ? '••••••••' : item.valB || '""'}
                          </span>
                        ) : (
                          <span className="text-app-err bg-app-err-soft px-1.5 py-0.5 rounded text-[11px] font-semibold">
                            MISSING IN B
                          </span>
                        )}
                      </td>

                      {/* Diff Status Pill */}
                      <td className="px-3 py-2.5">
                        {isMatch && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-app-ok-soft text-app-ok text-[10px] font-bold border border-app-ok/40">
                            <Check className="w-2.5 h-2.5" /> MATCH
                          </span>
                        )}
                        {isMismatch && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-app-info-soft text-app-info text-[10px] font-bold border border-app-info/40">
                            VALUE DIFF
                          </span>
                        )}
                        {isMissingB && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-app-warn-soft text-app-warn text-[10px] font-bold border border-app-warn/40">
                            MISSING IN B
                          </span>
                        )}
                        {isMissingA && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-app-info-soft text-app-accent-text text-[10px] font-bold border border-app-info/40">
                            EXTRA IN B
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="px-4 py-2.5 text-right">
                        {canManage && item.inA && (isMissingB || isMismatch) && (
                          <button
                            type="button"
                            onClick={() => handleSyncKeyToB(item.key, item.valA)}
                            className="h-[24px] px-2 rounded-[4px] bg-app-surface border border-app-line-strong hover:bg-app-accent hover:text-app-accent-fg text-app-accent-text text-[10px] font-semibold transition-colors cursor-pointer"
                          >
                            Sync to B
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
