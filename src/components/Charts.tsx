import { useState } from 'react';
import { cn } from '../lib/format';

export interface Datum { label: string; value: number; detail?: string }

function niceMax(v: number) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function TableToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return <button onClick={onToggle} className="text-[13px] font-medium text-stone underline underline-offset-4 hover:text-ink">{show ? 'Show chart' : 'Show as table'}</button>;
}

function DataTable({ data, format, valueLabel }: { data: Datum[]; format: (n: number) => string; valueLabel: string }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b border-mist text-left text-stone"><th className="py-2 font-medium">Period</th><th className="py-2 text-right font-medium">{valueLabel}</th></tr></thead>
      <tbody>{data.map((d) => <tr key={d.label} className="border-b border-mist/60"><td className="py-2">{d.label}</td><td className="py-2 text-right tabular">{format(d.value)}</td></tr>)}</tbody>
    </table>
  );
}

/** Single-series vertical bars: one hue, recessive grid, per-bar hover tooltip. */
export function ColumnChart({ title, data, format = String, valueLabel }: { title: string; data: Datum[]; format?: (n: number) => string; valueLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];

  return (
    <figure>
      <figcaption className="mb-5 flex items-baseline justify-between gap-3">
        <span className="font-display text-xl">{title}</span>
        <TableToggle show={table} onToggle={() => setTable((t) => !t)} />
      </figcaption>
      {table ? <DataTable data={data} format={format} valueLabel={valueLabel} /> : (
        <div className="flex gap-3">
          <div className="flex h-48 flex-col-reverse justify-between pb-6 text-right text-[11px] text-stone tabular">
            {ticks.map((t) => <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0">{format(t)}</span>)}
          </div>
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
              {ticks.map((t) => <div key={t} className={cn('border-t', t === 0 ? 'border-stone/40' : 'border-mist/80')} />)}
            </div>
            <div className="relative flex h-48 items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
              {data.map((d, i) => (
                <div key={d.label} className="relative flex h-full flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`}>
                  <div className="flex w-full flex-1 items-end justify-center pb-0">
                    <div className={cn('w-[62%] max-w-9 rounded-t-[4px] transition-colors', hover === i ? 'bg-forest-deep' : 'bg-forest')}
                      style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
                  </div>
                  <span className="mt-2 h-4 text-[11px] leading-4 text-stone">{d.label}</span>
                  {hover === i && (
                    <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-lg bg-ink px-2.5 py-1.5 text-center text-xs whitespace-nowrap text-paper shadow-lg">
                      <span className="block font-medium tabular">{format(d.value)} {valueLabel.toLowerCase()}</span>
                      {d.detail && <span className="block text-paper/70">{d.detail}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}

/** Horizontal bars, sorted, values labelled at the bar end. */
export function BarList({ title, data, format = String, valueLabel }: { title: string; data: Datum[]; format?: (n: number) => string; valueLabel: string }) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <figure>
      <figcaption className="mb-5 flex items-baseline justify-between gap-3">
        <span className="font-display text-xl">{title}</span>
        <TableToggle show={table} onToggle={() => setTable((t) => !t)} />
      </figcaption>
      {table ? <DataTable data={data} format={format} valueLabel={valueLabel} /> : (
        <ul className="flex flex-col gap-3">
          {data.map((d, i) => (
            <li key={d.label} className="relative grid grid-cols-[88px_1fr] items-center gap-3 text-sm" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <span className="truncate text-stone">{d.label}</span>
              <div className="flex items-center gap-2">
                <div className={cn('h-5 rounded-r-[4px] transition-colors', hover === i ? 'bg-forest-deep' : 'bg-forest')} style={{ width: `${(d.value / max) * 82}%` }} />
                <span className="text-[13px] font-medium tabular">{format(d.value)}</span>
              </div>
              {hover === i && d.detail && (
                <div className="pointer-events-none absolute -top-8 left-24 z-10 rounded-lg bg-ink px-2.5 py-1 text-xs whitespace-nowrap text-paper">{d.detail}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
