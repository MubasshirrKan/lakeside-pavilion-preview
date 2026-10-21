import { useState, type ReactNode } from 'react';
import { Download, Maximize2, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

export interface DocumentViewerProps {
  /** URL or data URL */
  src?: string;
  /** 'image' | 'pdf' | auto-detect from src */
  kind?: 'image' | 'pdf';
  title?: ReactNode;
  fileName?: string;
  height?: number | string;
  className?: string;
  /** Toolbar extras (e.g. Accept / Reject) */
  actions?: ReactNode;
  downloadable?: boolean;
}

function detectKind(src?: string): 'image' | 'pdf' | undefined {
  if (!src) return undefined;
  if (src.startsWith('data:application/pdf') || /\.pdf($|\?)/i.test(src)) return 'pdf';
  if (src.startsWith('data:image') || /\.(png|jpe?g|webp|gif|svg)($|\?)/i.test(src)) return 'image';
  return undefined;
}

export function DocumentViewer({ src, kind, title, fileName, height = 480, className, actions, downloadable = true }: DocumentViewerProps) {
  const { t } = useT();
  const [zoom, setZoom] = useState(1);
  const [rotate, setRotate] = useState(0);
  const resolved = kind ?? detectKind(src);

  const zoomIn = () => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)));
  const zoomOut = () => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)));
  const fit = () => {
    setZoom(1);
    setRotate(0);
  };

  return (
    <div className={cn('flex flex-col overflow-hidden rounded-lg border border-line bg-surface', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="min-w-0">
          {title && <p className="truncate text-sm font-medium text-text">{title}</p>}
          {fileName && <p className="truncate text-xs text-text-3">{fileName}</p>}
        </div>
        <div className="flex items-center gap-1">
          {resolved === 'image' && (
            <>
              <Button variant="ghost" size="sm" iconOnly aria-label={t('common.zoomOut')} icon={<ZoomOut />} onClick={zoomOut} disabled={!src} />
              <span className="w-12 text-center text-xs tabular text-text-2">{Math.round(zoom * 100)}%</span>
              <Button variant="ghost" size="sm" iconOnly aria-label={t('common.zoomIn')} icon={<ZoomIn />} onClick={zoomIn} disabled={!src} />
              <Button variant="ghost" size="sm" iconOnly aria-label="Rotate" icon={<RotateCw />} onClick={() => setRotate((r) => (r + 90) % 360)} disabled={!src} />
              <Button variant="ghost" size="sm" iconOnly aria-label={t('common.fit')} icon={<Maximize2 />} onClick={fit} disabled={!src} />
            </>
          )}
          {downloadable && src && (
            <a href={src} download={fileName ?? 'document'} className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium text-text-2 hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:shadow-focus">
              <Download className="size-4" />
              <span className="hidden sm:inline">{t('common.download')}</span>
            </a>
          )}
          {actions}
        </div>
      </div>
      <div className="relative overflow-auto scroll-thin bg-surface-2" style={{ height }}>
        {!src ? (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState size="sm" className="w-full max-w-sm" />
          </div>
        ) : resolved === 'pdf' ? (
          <iframe src={src} title={typeof title === 'string' ? title : fileName ?? 'Document'} className="h-full w-full bg-white" />
        ) : (
          <div className="flex min-h-full items-center justify-center p-4">
            <img src={src} alt={typeof title === 'string' ? title : fileName ?? 'Document'} style={{ transform: `scale(${zoom}) rotate(${rotate}deg)`, transformOrigin: 'center center', transition: 'transform 150ms ease-out' }} className="max-w-full select-none shadow-md" draggable={false} />
          </div>
        )}
      </div>
    </div>
  );
}
