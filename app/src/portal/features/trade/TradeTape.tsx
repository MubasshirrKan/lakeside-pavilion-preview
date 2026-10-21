import { useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { Badge, EmptyState } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { usePlatform } from '@/data';
import { cn } from '@/lib/cn';
import { propertyName, tradesFor, useFmt } from '@/portal/lib/dataAdapterB';

/** Live, anonymised trade tape. Only display names are shown; never balances. */
export function TradeTape({ propertyId, limit = 30, className }: { propertyId?: string; limit?: number; className?: string }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const trades = tradesFor(s, propertyId, limit);
  const [flashId, setFlashId] = useState<string | null>(null);
  const lastSeen = useRef<string | undefined>(trades[0]?.id);

  useEffect(() => {
    const top = trades[0]?.id;
    if (top && lastSeen.current && top !== lastSeen.current) {
      setFlashId(top);
      const id = window.setTimeout(() => setFlashId(null), 2500);
      lastSeen.current = top;
      return () => window.clearTimeout(id);
    }
    lastSeen.current = top;
  }, [trades]);

  return (
    <div className={cn('flex flex-col overflow-hidden rounded-lg border border-line bg-surface', className)}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
          <Activity className="size-4 text-brand" aria-hidden />
          {t('trading.liveFeed')}
        </h3>
        <Badge tone="success" dot pulse size="sm">{t('common.live')}</Badge>
      </div>
      {trades.length === 0 ? (
        <EmptyState size="sm" title={t('portalB.trade.noTrades')} className="m-3" />
      ) : (
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto scroll-thin text-sm" aria-live="polite">
          {trades.map((tr) => (
            <li key={tr.id} className={cn('grid grid-cols-[auto_1fr_auto] items-center gap-x-3 px-4 py-2 transition-colors', flashId === tr.id && 'bg-brand-soft')}>
              <Badge tone={tr.side === 'buy' ? 'success' : 'accent'} size="sm">{tr.side === 'buy' ? t('trading.buy') : t('trading.sellBack')}</Badge>
              <div className="min-w-0">
                <p className="truncate text-text">
                  <span className="font-medium">{tr.investorDisplay}</span>
                  {!propertyId && <span className="text-text-3"> · {propertyName(s.properties[tr.propertyId], lang)}</span>}
                </p>
                <p className="text-2xs text-text-3">{fmt.relative(tr.at)}</p>
              </div>
              <div className="text-right tabular">
                <p className="text-text">{t('portalB.trade.nShares', { n: fmt.num(tr.shares) })}</p>
                <p className="text-2xs text-text-3">@ {fmt.money(tr.unitPrice)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line px-4 py-2 text-2xs text-text-3">{t('portalB.trade.tapePrivacy')}</p>
    </div>
  );
}
