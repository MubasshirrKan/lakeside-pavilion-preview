import { useMemo } from 'react';
import { cn } from '@/lib/cn';
import { encodeQr, qrPath } from './qr';

export interface QrCodeProps {
  value: string;
  /** Rendered width/height in px */
  size?: number;
  className?: string;
  label?: string;
  /** Quiet zone in modules (default 2) */
  margin?: number;
}

/** Scannable QR code rendered as inline SVG (dark modules follow the text colour). */
export function QrCode({ value, size = 160, className, label, margin = 2 }: QrCodeProps) {
  const { path, dim } = useMemo(() => {
    const m = encodeQr(value);
    return { path: qrPath(m), dim: m.size };
  }, [value]);
  const box = dim + margin * 2;
  return (
    <svg
      role="img"
      aria-label={label ?? value}
      width={size}
      height={size}
      viewBox={`${-margin} ${-margin} ${box} ${box}`}
      shapeRendering="crispEdges"
      className={cn('rounded-md bg-white text-ink', className)}
    >
      <rect x={-margin} y={-margin} width={box} height={box} fill="#fff" />
      <path d={path} fill="#0b1b1f" />
    </svg>
  );
}
