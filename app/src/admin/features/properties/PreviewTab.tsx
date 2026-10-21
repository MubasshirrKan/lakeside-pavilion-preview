// Preview tab: listing link, hero/gallery preview and the embedded 3D viewer.

import { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { selectProgress, type Property } from '@/data';
import { resolveImage } from '@/portal/lib/images';
import { Section, Stat, StatusChip, useFmt, propertyLabel } from '../sharedB';
import { viewerUrl as buildViewerUrl } from '@/lib/config';

// Viewer origin comes from VITE_VIEWER_URL (src/lib/config.ts), shared with the portal listing ViewerTab.
function viewerUrl(unit: string, embed = true): string {
  return buildViewerUrl(unit, { embed });
}

export function PreviewTab({ property: p }: { property: Property }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const [nonce, setNonce] = useState(0);
  const listing = `/market/${p.slug}`;
  const hero = p.images[0];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section
        title={t('adminB.properties.preview.listing')}
        subtitle={listing}
        actions={
          <a href={listing} target="_blank" rel="noreferrer" className="hover:no-underline">
            <Button size="sm" variant="secondary" icon={<ExternalLink />}>
              {t('adminB.properties.viewListing')}
            </Button>
          </a>
        }
      >
        <div className="overflow-hidden rounded-lg border border-line">
          <div className="relative aspect-[16/9] bg-surface-3">
            <img src={resolveImage(hero, p.name)} alt="" className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 text-white">
              <div className="flex items-center gap-2">
                <StatusChip status={p.status} size="sm" />
                {p.viewer.vrAvailable && (
                  <Badge tone="info" size="sm">
                    VR
                  </Badge>
                )}
              </div>
              <h3 className="mt-1 font-display text-lg font-semibold">{propertyLabel(p, lang)}</h3>
              <p className="text-xs text-white/85">{p.headline}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 p-3">
            <Stat label={t('adminB.properties.fields.sharePrice')} value={fmt.money(p.sharePrice)} />
            <Stat label={t('adminB.properties.fields.sharesAvailable')} value={fmt.num(p.sharesAvailable)} />
            <Stat label={t('adminB.properties.col.progress')} value={fmt.pct(selectProgress(p), 0)} />
          </div>
          {p.images.length > 1 && (
            <ul className="flex gap-2 overflow-x-auto px-3 pb-3">
              {p.images.slice(1, 6).map((src, i) => (
                <li key={i} className="h-16 w-24 shrink-0 overflow-hidden rounded-md bg-surface-3">
                  <img src={resolveImage(src, p.name)} alt="" className="size-full object-cover" loading="lazy" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>
      <Section
        title={t('adminB.properties.preview.viewer')}
        subtitle={t('adminB.properties.preview.viewerHint', { unit: p.viewer.unit })}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" icon={<RefreshCw />} onClick={() => setNonce((n) => n + 1)}>
              {t('common.refresh')}
            </Button>
            <a href={viewerUrl(p.viewer.unit, false)} target="_blank" rel="noreferrer" className="hover:no-underline">
              <Button size="sm" variant="secondary" icon={<ExternalLink />}>
                {t('adminB.properties.preview.openViewer')}
              </Button>
            </a>
          </div>
        }
      >
        <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-line bg-ink">
          <iframe key={nonce} title={`${p.name} 3D`} src={viewerUrl(p.viewer.unit)} className="size-full" allow="xr-spatial-tracking; fullscreen; accelerometer; gyroscope" loading="lazy" />
        </div>
        <p className="text-xs text-text-3">{t('adminB.properties.preview.viewerNote')}</p>
      </Section>
    </div>
  );
}
