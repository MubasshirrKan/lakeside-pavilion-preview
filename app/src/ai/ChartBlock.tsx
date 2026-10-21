// Renders a ```chart {json} block from an assistant reply with recharts.

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Lang } from '@/data/types';
import { toBanglaDigits } from '@/i18n/digits';
import type { ChartSpec } from './types';

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

export function parseChartSpec(raw: string): ChartSpec | null {
  try {
    const j = JSON.parse(raw) as Partial<ChartSpec>;
    if (!j || !Array.isArray(j.data) || j.data.length === 0) return null;
    const first = j.data[0];
    const xKey = j.xKey && xKey_ok(first, j.xKey) ? j.xKey : Object.keys(first).find((k) => typeof first[k] === 'string') ?? Object.keys(first)[0];
    const series =
      j.series && j.series.length
        ? j.series.filter((s) => s && typeof s.key === 'string')
        : Object.keys(first)
            .filter((k) => k !== xKey && typeof first[k] === 'number')
            .map((k) => ({ key: k, label: k }));
    if (series.length === 0) return null;
    return { type: j.type === 'bar' || j.type === 'area' ? j.type : 'line', title: j.title, xKey, yLabel: j.yLabel, series, data: j.data.slice(0, 60), note: j.note };
  } catch {
    return null;
  }
}

function xKey_ok(row: Record<string, unknown>, k: string) {
  return k in row;
}

function compact(n: number, lang: Lang): string {
  const abs = Math.abs(n);
  let s: string;
  if (abs >= 1e7) s = `${(n / 1e7).toFixed(1)}Cr`;
  else if (abs >= 1e5) s = `${(n / 1e5).toFixed(1)}L`;
  else if (abs >= 1e3) s = `${(n / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`;
  else s = String(Math.round(n));
  return lang === 'bn' ? toBanglaDigits(s) : s;
}

export function ChartBlock({ spec, lang }: { spec: ChartSpec; lang: Lang }) {
  const common = {
    data: spec.data,
    margin: { top: 8, right: 8, left: 0, bottom: 0 },
  };
  const axisProps = {
    tick: { fontSize: 11, fill: 'var(--text-3)' },
    axisLine: { stroke: 'var(--line)' },
    tickLine: false as const,
  };
  const xTick = (v: unknown) => {
    const s = String(v);
    const short = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(5) : s;
    return lang === 'bn' ? toBanglaDigits(short) : short;
  };
  const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12, color: 'var(--text)' };
  const fmtVal = (v: unknown) => (typeof v === 'number' ? (lang === 'bn' ? toBanglaDigits(v.toLocaleString('en-IN')) : v.toLocaleString('en-IN')) : String(v));

  const content = (
    <>
      <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
      <XAxis dataKey={spec.xKey} {...axisProps} tickFormatter={xTick} minTickGap={24} />
      <YAxis {...axisProps} width={44} tickFormatter={(v: number) => compact(v, lang)} />
      <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtVal(v)} labelFormatter={(l) => xTick(l)} />
      {spec.series!.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
    </>
  );

  return (
    <figure className="my-2 rounded-lg border border-line bg-surface-2/60 p-2">
      {spec.title && <figcaption className="mb-1 px-1 text-xs font-medium text-text-2">{spec.title}</figcaption>}
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {spec.type === 'bar' ? (
            <BarChart {...common}>
              {content}
              {spec.series!.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.label ?? s.key} fill={s.color ?? COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              ))}
            </BarChart>
          ) : spec.type === 'area' ? (
            <AreaChart {...common}>
              {content}
              {spec.series!.map((s, i) => (
                <Area key={s.key} type="monotone" dataKey={s.key} name={s.label ?? s.key} stroke={s.color ?? COLORS[i % COLORS.length]} fill={s.color ?? COLORS[i % COLORS.length]} fillOpacity={0.15} strokeWidth={2} isAnimationActive={false} />
              ))}
            </AreaChart>
          ) : (
            <LineChart {...common}>
              {content}
              {spec.series!.map((s, i) => (
                <Line key={s.key} type="monotone" dataKey={s.key} name={s.label ?? s.key} stroke={s.color ?? COLORS[i % COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {(spec.note || spec.yLabel) && (
        <p className="mt-1 px-1 text-2xs text-text-3">
          {spec.yLabel ? `${spec.yLabel}. ` : ''}
          {spec.note}
        </p>
      )}
    </figure>
  );
}
