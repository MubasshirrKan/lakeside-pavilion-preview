import { useId, type ReactNode } from 'react';
import { Area, AreaChart as RArea, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { cn } from '@/lib/cn';

export interface AreaSeries {
  key: string;
  label?: string;
  /** CSS colour; defaults to chart-1..5 */
  color?: string;
  /** stacked areas share a stackId */
  stackId?: string;
  dashed?: boolean;
}

export interface AreaChartProps<T extends Record<string, unknown> = Record<string, unknown>> {
  data: T[];
  xKey: string;
  series: AreaSeries[];
  height?: number;
  className?: string;
  xFormatter?: (v: unknown) => string;
  yFormatter?: (v: number) => string;
  tooltipFormatter?: (v: number, key: string) => ReactNode;
  showGrid?: boolean;
  showLegend?: boolean;
  /** Curve type */
  curve?: 'monotone' | 'linear' | 'step';
  yDomain?: [number | 'auto' | 'dataMin', number | 'auto' | 'dataMax'];
  'aria-label'?: string;
}

const defaults = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

export function ChartTooltip({ active, payload, label, xFormatter, yFormatter, tooltipFormatter }: {
  active?: boolean;
  payload?: { name?: string; dataKey?: string | number; value?: number; color?: string }[];
  label?: unknown;
  xFormatter?: (v: unknown) => string;
  yFormatter?: (v: number) => string;
  tooltipFormatter?: (v: number, key: string) => ReactNode;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-text-2">{xFormatter ? xFormatter(label) : String(label ?? '')}</p>
      <ul className="flex flex-col gap-0.5">
        {payload.map((p, i) => (
          <li key={i} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-text-3">
              <span className="inline-block size-2 rounded-full" style={{ background: p.color }} />
              {p.name}
            </span>
            <span className="tabular font-medium text-text">
              {tooltipFormatter ? tooltipFormatter(Number(p.value), String(p.dataKey)) : yFormatter ? yFormatter(Number(p.value)) : p.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AreaChart<T extends Record<string, unknown>>({
  data,
  xKey,
  series,
  height = 240,
  className,
  xFormatter,
  yFormatter,
  tooltipFormatter,
  showGrid = true,
  showLegend = false,
  curve = 'monotone',
  yDomain = ['auto', 'auto'],
  ...rest
}: AreaChartProps<T>) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={cn('w-full', className)} style={{ height }} role="img" aria-label={rest['aria-label'] ?? 'Area chart'}>
      <ResponsiveContainer width="100%" height="100%">
        <RArea data={data as Record<string, unknown>[]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            {series.map((s, i) => {
              const c = s.color ?? defaults[i % defaults.length];
              return (
                <linearGradient key={s.key} id={`area-${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={c} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={c} stopOpacity={0} />
                </linearGradient>
              );
            })}
          </defs>
          {showGrid && <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="0" />}
          <XAxis dataKey={xKey} tickFormatter={xFormatter} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} minTickGap={24} />
          <YAxis tickFormatter={yFormatter} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} width={56} domain={yDomain} />
          <Tooltip content={<ChartTooltip xFormatter={xFormatter} yFormatter={yFormatter} tooltipFormatter={tooltipFormatter} />} cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }} />
          {showLegend && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--text-2)' }} />}
          {series.map((s, i) => {
            const c = s.color ?? defaults[i % defaults.length];
            return (
              <Area
                key={s.key}
                type={curve}
                dataKey={s.key}
                name={s.label ?? s.key}
                stroke={c}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                fill={`url(#area-${id}-${s.key})`}
                stackId={s.stackId}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
                isAnimationActive={false}
              />
            );
          })}
        </RArea>
      </ResponsiveContainer>
    </div>
  );
}
