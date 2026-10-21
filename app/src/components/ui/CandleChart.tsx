import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '@/lib/cn';

export interface Candle {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface CandleChartProps {
  data: Candle[];
  height?: number;
  className?: string;
  xFormatter?: (v: string) => string;
  yFormatter?: (v: number) => string;
  /** Optional overlay line (e.g. buy-back price) keyed by date */
  overlay?: { key: string; label: string; data: Record<string, number>; color?: string };
  showVolume?: boolean;
  'aria-label'?: string;
}

interface Row extends Candle {
  range: [number, number];
  overlay?: number;
}

function CandleShape(props: unknown) {
  const { x, y, width, height, payload } = props as { x: number; y: number; width: number; height: number; payload: Row };
  const { open, close, high, low } = payload;
  const up = close >= open;
  const color = up ? 'var(--up)' : 'var(--down)';
  const span = high - low || 1;
  const scale = height / span;
  const bodyTop = y + (high - Math.max(open, close)) * scale;
  const bodyH = Math.max(1, Math.abs(close - open) * scale);
  const cx = x + width / 2;
  const bw = Math.max(2, Math.min(width * 0.66, 14));
  return (
    <g>
      <line x1={cx} x2={cx} y1={y} y2={y + height} stroke={color} strokeWidth={1.25} />
      <rect x={cx - bw / 2} y={bodyTop} width={bw} height={bodyH} fill={up ? 'var(--surface)' : color} stroke={color} strokeWidth={1.25} rx={1} />
    </g>
  );
}

function CandleTooltip({ active, payload, xFormatter, yFormatter }: { active?: boolean; payload?: { payload: Row }[]; xFormatter?: (v: string) => string; yFormatter?: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const f = yFormatter ?? ((v: number) => v.toLocaleString());
  const up = d.close >= d.open;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md tabular">
      <p className="mb-1 font-medium text-text-2">{xFormatter ? xFormatter(d.date) : d.date}</p>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-text-3">
        <span>O</span>
        <span className="text-right text-text">{f(d.open)}</span>
        <span>H</span>
        <span className="text-right text-text">{f(d.high)}</span>
        <span>L</span>
        <span className="text-right text-text">{f(d.low)}</span>
        <span>C</span>
        <span className={cn('text-right font-semibold', up ? 'text-up' : 'text-down')}>{f(d.close)}</span>
        {d.overlay !== undefined && (
          <>
            <span>—</span>
            <span className="text-right text-accent">{f(d.overlay)}</span>
          </>
        )}
      </div>
    </div>
  );
}

export function CandleChart({ data, height = 280, className, xFormatter, yFormatter, overlay, showVolume = false, ...rest }: CandleChartProps) {
  const rows: Row[] = data.map((c) => ({ ...c, range: [c.low, c.high], overlay: overlay?.data[c.date] }));
  const lows = data.map((d) => d.low);
  const highs = data.map((d) => d.high);
  const min = Math.min(...lows, ...(overlay ? Object.values(overlay.data) : []));
  const max = Math.max(...highs, ...(overlay ? Object.values(overlay.data) : []));
  const pad = (max - min || 1) * 0.08;
  const maxVol = Math.max(1, ...data.map((d) => d.volume ?? 0));

  return (
    <div className={cn('w-full', className)} style={{ height }} role="img" aria-label={rest['aria-label'] ?? 'Price chart'}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={xFormatter} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} minTickGap={28} />
          <YAxis yAxisId="price" domain={[min - pad, max + pad]} tickFormatter={yFormatter} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
          {showVolume && <YAxis yAxisId="vol" orientation="right" hide domain={[0, maxVol * 4]} />}
          <Tooltip content={<CandleTooltip xFormatter={xFormatter} yFormatter={yFormatter} />} cursor={{ fill: 'var(--surface-2)' }} />
          {showVolume && <Bar yAxisId="vol" dataKey="volume" fill="var(--line)" isAnimationActive={false} radius={[2, 2, 0, 0]} />}
          <Bar yAxisId="price" dataKey="range" shape={CandleShape} isAnimationActive={false} />
          {overlay && (
            <Line yAxisId="price" type="stepAfter" dataKey="overlay" name={overlay.label} stroke={overlay.color ?? 'var(--chart-2)'} strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
