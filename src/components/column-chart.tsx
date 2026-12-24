"use client";

export interface Column {
  key: string;
  /** Under the column. */
  label: string;
  value: number;
  /** Shown on hover and focus. */
  name: string;
  display: string;
}

/** One series, one hue. Hover or focus a column for its value, or open the table. */
export function ColumnChart({ title, columns, max, unit }: { title: string; columns: Column[]; max: number; unit: string }) {
  return (
    <figure aria-label={title}>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 text-sm text-muted">
        <div aria-hidden className="flex h-40 flex-col justify-between text-right leading-none tabular-nums">
          <span className="-translate-y-1/2">{max + unit}</span>
          <span>{max / 2 + unit}</span>
          <span className="translate-y-1/2">{0 + unit}</span>
        </div>
        <ol className="relative flex h-40 border-b-2 border-muted bg-[linear-gradient(var(--line)_1px,transparent_1px)] bg-[length:100%_50%]">
          {columns.map((c) => (
            <li
              key={c.key}
              tabIndex={0}
              aria-label={`${c.name}: ${c.display}`}
              className="group relative flex h-full flex-1 items-end justify-center rounded"
            >
              <span
                className="w-3/5 max-w-6 rounded-t bg-accent transition-opacity group-hover:opacity-75"
                style={{ height: `${Math.min(100, (c.value / max) * 100)}%` }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max max-w-44 rounded-xl bg-strong px-3 py-1.5 text-center text-on-strong group-first:left-0 group-last:right-0 group-hover:block group-focus:block"
              >
                <strong className="block">{c.display}</strong>
                {c.name}
              </span>
            </li>
          ))}
        </ol>
        <span />
        <div aria-hidden className="flex pt-2">
          {columns.map((c) => (
            <span key={c.key} className="flex-1 text-center">
              {c.label}
            </span>
          ))}
        </div>
      </div>
      <details className="mt-3">
        <summary className="w-fit rounded font-semibold text-accent">Show as a table</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{title}</caption>
          <tbody>
            {columns.map((c) => (
              <tr key={c.key} className="border-t border-line">
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {c.name}
                </th>
                <td className="py-1.5 text-right tabular-nums">{c.display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
