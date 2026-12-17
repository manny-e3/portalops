import { useState } from 'react'

// Single-series column chart for the platform overview. One color (validated categorical slot 1:
// #257de0 on light, #338ced on the dark card), so no legend: the title says what is plotted.
// Columns are at most 24px wide with a 4px rounded top and a 2px gap; each column's full-height
// slot is its hover/focus target; the busiest column carries the only direct label; a table view
// keeps every value reachable without hovering.
export function ColumnChart({ title, data, unit, height = 120 }) {
  const [active, setActive] = useState(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0)
  const shown = active ?? null

  return (
    <figure className="space-y-2">
      <figcaption className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{title}</span>
        <span className="font-mono text-[10px] text-zinc-500">max {max.toLocaleString()}</span>
      </figcaption>

      <div className="relative" style={{ height }} onPointerLeave={() => setActive(null)}>
        <div className="absolute inset-x-0 bottom-0 border-t border-zinc-200 dark:border-zinc-800" aria-hidden="true" />
        <div className="absolute inset-0 flex items-end gap-[2px]" role="list" aria-label={title}>
          {data.map((d, i) => {
            const h = d.value ? Math.max(3, Math.round((d.value / max) * (height - 18))) : 0
            return (
              <div
                key={d.label}
                role="listitem"
                tabIndex={0}
                aria-label={`${d.label}: ${d.value} ${unit}${d.detail ? `, ${d.detail}` : ''}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="relative flex-1 h-full flex flex-col items-center justify-end outline-none focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-800/60 rounded-[4px]"
              >
                {i === peak && d.value > 0 && (
                  <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-300 mb-0.5">{d.value}</span>
                )}
                <div
                  className={`w-full max-w-[24px] rounded-t-[4px] bg-[#257de0] dark:bg-[#338ced] transition-opacity ${
                    shown !== null && shown !== i ? 'opacity-50' : ''
                  }`}
                  style={{ height: h }}
                />
              </div>
            )
          })}
        </div>
        {shown !== null && (
          <div
            className="absolute -top-2 z-10 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0F131A] border border-zinc-200 dark:border-zinc-700 shadow-md text-[11px] whitespace-nowrap pointer-events-none"
            style={{ left: `${((shown + 0.5) / data.length) * 100}%`, transform: 'translate(-50%, -100%)' }}
          >
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-[2px] bg-[#257de0] dark:bg-[#338ced]" aria-hidden="true" />
              <strong className="text-zinc-900 dark:text-zinc-100">{data[shown].value.toLocaleString()}</strong>
              <span className="text-zinc-500">{unit}</span>
            </div>
            <div className="text-zinc-500">{data[shown].label}</div>
            {data[shown].detail && <div className="text-zinc-500">{data[shown].detail}</div>}
          </div>
        )}
      </div>

      <div className="flex justify-between text-[10px] font-mono text-zinc-500">
        <span>{data[0]?.label}</span>
        <span>{data.at(-1)?.label}</span>
      </div>

      <details className="text-[11px] text-zinc-600 dark:text-zinc-400">
        <summary className="cursor-pointer select-none text-zinc-500">Show as table</summary>
        <table className="mt-1.5 w-full font-mono">
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="py-0.5">{d.label}</td>
                <td className="py-0.5 text-right">{d.value}</td>
                <td className="py-0.5 pl-3 text-zinc-500">{d.detail ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
