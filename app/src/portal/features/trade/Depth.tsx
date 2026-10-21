import { Layers } from 'lucide-react';
import { useT } from '@/i18n/useT';
import type { Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapterB';

/**
 * Order-book style depth placeholder. There is exactly one counterparty
 * (management), so the book has one ask level (shares management offers at the
 * sell price) and one bid level (shares management stands ready to buy back at
 * the buy-back price). Availability drives the bar widths.
 */
export function Depth({ property }: { property: Property }) {
  const { t } = useT();
  const fmt = useFmt();
  const outstanding = property.totalShares - property.sharesAvailable;
  const max = Math.max(property.totalShares, 1);
  const askW = Math.max(2, (property.sharesAvailable / max) * 100);
  const bidW = Math.max(2, (outstanding / max) * 100);
  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
          <Layers className="size-4 text-brand" aria-hidden />
          {t('portalB.trade.depth')}
        </h3>
        <span className="text-2xs text-text-3">{t('portalB.trade.depthSingle')}</span>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-down">{t('portalB.trade.ask')} · {fmt.money(property.sharePrice)}</span>
            <span className="tabular text-text-3">{t('portalB.trade.nShares', { n: fmt.num(property.sharesAvailable) })}</span>
          </div>
          <div className="h-6 w-full overflow-hidden rounded-sm bg-surface-2" role="img" aria-label={t('portalB.trade.askDepthLabel', { n: fmt.num(property.sharesAvailable) })}>
            <div className="h-full bg-danger/25" style={{ width: `${askW}%` }} />
          </div>
          <p className="mt-1 text-2xs text-text-3">{t('portalB.trade.askDepthHint')}</p>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-up">{t('portalB.trade.bid')} · {fmt.money(property.buyBackPrice)}</span>
            <span className="tabular text-text-3">{t('portalB.trade.nShares', { n: fmt.num(outstanding) })}</span>
          </div>
          <div className="h-6 w-full overflow-hidden rounded-sm bg-surface-2" role="img" aria-label={t('portalB.trade.bidDepthLabel', { n: fmt.num(outstanding) })}>
            <div className="ml-auto h-full bg-success/25" style={{ width: `${bidW}%` }} />
          </div>
          <p className="mt-1 text-2xs text-text-3">{t('portalB.trade.bidDepthHint')}</p>
        </div>
      </div>
    </div>
  );
}
