import { useEffect, useState } from 'react';
import { ExternalLink, Glasses, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tooltip } from '@/components/ui/Tooltip';
import { useT } from '@/i18n/useT';
import type { Property } from '@/data/types';
import { viewerUrl as buildViewerUrl } from '@/lib/config';

/** Viewer URL for a unit; origin comes from VITE_VIEWER_URL (src/lib/config.ts). */
export function viewerUrl(unit: string, embed = true): string {
  return buildViewerUrl(unit, { embed });
}

type XrState = 'checking' | 'supported' | 'unsupported' | 'unavailable';

export function ViewerTab({ property: p }: { property: Property }) {
  const { t } = useT();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [xr, setXr] = useState<XrState>('checking');

  useEffect(() => {
    const nav = navigator as Navigator & { xr?: { isSessionSupported?: (m: string) => Promise<boolean> } };
    if (!nav.xr?.isSessionSupported) {
      setXr('unavailable');
      return;
    }
    nav.xr
      .isSessionSupported('immersive-vr')
      .then((ok) => setXr(ok ? 'supported' : 'unsupported'))
      .catch(() => setXr('unsupported'));
  }, []);

  // loading timeout: if the viewer dev server is not running, show a hint
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    const id = window.setTimeout(() => setFailed((f) => f || !loaded), 9000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  const src = viewerUrl(p.viewer.unit);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-ink sm:aspect-[16/9]">
        {!loaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center" aria-live="polite">
            <Skeleton variant="rect" className="absolute inset-0 opacity-30" />
            <p className="relative text-sm text-white/90">{failed ? t('portalA.listing.viewerUnavailable') : t('portalA.listing.viewerLoading')}</p>
            {failed && (
              <Button variant="accent" size="sm" icon={<RefreshCw />} className="relative" onClick={() => setNonce((n) => n + 1)}>
                {t('common.retry')}
              </Button>
            )}
          </div>
        )}
        <iframe
          key={nonce}
          title={`${p.name} 3D`}
          src={src}
          className="size-full"
          allow="xr-spatial-tracking; fullscreen; accelerometer; gyroscope"
          loading="lazy"
          onLoad={() => {
            setLoaded(true);
            setFailed(false);
          }}
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <a href={viewerUrl(p.viewer.unit, false)} target="_blank" rel="noreferrer" className="hover:no-underline">
            <Button variant="secondary" icon={<ExternalLink />}>
              {t('portalA.listing.openFull3d')}
            </Button>
          </a>
          <Tooltip content={t('common.comingSoon')}>
            <span className="inline-flex">
              <Button variant="ghost" icon={<Glasses />} disabled aria-disabled aria-describedby="vr-note">
                {t('portalA.listing.vrView')}
              </Button>
            </span>
          </Tooltip>
        </div>
        <p id="vr-note" className="text-xs text-text-3">
          {xr === 'checking' ? t('portalA.listing.xr.checking') : xr === 'supported' ? t('portalA.listing.xr.supported') : xr === 'unsupported' ? t('portalA.listing.xr.unsupported') : t('portalA.listing.xr.unavailable')}
        </p>
      </div>
      <p className="text-xs text-text-3">{t('portalA.listing.viewerNote', { unit: p.viewer.unit })}</p>
    </div>
  );
}
