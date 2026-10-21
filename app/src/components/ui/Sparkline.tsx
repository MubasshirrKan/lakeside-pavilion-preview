import { useId } from 'react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import { cn } from '@/lib/cn';

export interface SparklineProps {
  data: number[];
  /** Colour; defaults to up/down by trend, or brand when `tone` set */
  tone?: 'auto' | 'brand' | 'up' | 'down' | 'accent' | 'neutral';
  height?: number;
  width?: number | string;
  className?: string;
  fill?: boolean;
  strokeWidth?: number;
  'aria-label'?: string;
}

const toneVar: Record<Exclude<SparklineProps['tone'], 'auto' | undefined>, string> = {
  brand: 'var(--chart-1)',
  up: 'var(--up)',
  down: 'var(--down)',
  accent: 'var(--chart-2)',
  neutral: 'var(--text-3)',
};

export function Sparkline({ data, tone = 'auto', height = 36, width = '100%', className, fill = true, strokeWidth = 1.75, ...rest }: SparklineProps) {
  const id = useId().replace(/:/g, '');
  const series = data.map((v, i) => ({ i, v }));
  const trendUp = data.length > 1 ? data[data.length - 1] >= data[0] : true;
  const color = tone === 'auto' ? (trendUp ? toneVar.up : toneVar.down) : toneVar[tone];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = (max - min || 1) * 0.1;

  return (
    <div className={cn('shrink-0', className)} style={{ width, height }} role="img" aria-label={rest['aria-label'] ?? 'Trend'}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[min - pad, max + pad]} />
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={strokeWidth} fill={fill ? `url(#spark-${id})` : 'none'} isAnimationActive={false} dot={false} activeDot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
