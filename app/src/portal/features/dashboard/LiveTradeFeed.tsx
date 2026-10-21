import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { usePlatform } from '@/data';
import { useFmt, useLiveEvents } from '@/portal/lib/dataAdapter';

export function LiveTradeFeed({ limit = 20, toasts = true }: { limit?: number; toasts?: boolean }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const toast = useToast();
  const trades = s.trades.slice(0, limit);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string>>(new Set(trades.map((x) => x.id)));
  const lastToast = useRef(0);

  useEffect(() => {
    const newIds = trades.filter((x) => !seen.current.has(x.id)).map((x) => x.id);
    if (!newIds.length) return;
    newIds.forEach((id) => seen.current.add(id));
    setFresh(new Set(newIds));
    const id = window.setTimeout(() => setFresh(new Set()), 1600);
    return () => window.clearTimeout(id);
  }, [trades]);

  useLiveEvents((e) => {
    if (!toasts || e.type !== 'trade') return;
    const now = Date.now();
    if (now - lastToast.current < 8000) return; // throttle
    lastToast.current = now;
    const p = s.properties[e.trade.propertyId];
    const name = p ? (lang === 'bn' && p.nameBn ? p.nameBn : p.name) : '';
    toast.toast({
      tone: e.trade.side === 'buy' ? 'success' : 'info',
      title: e.trade.side === 'buy' ? t('portalA.dash.toastBuy') : t('portalA.dash.toastSell'),
      description: `${e.trade.investorDisplay} · ${f.number(e.trade.shares)} × ${name} @ ${f.money(e.trade.unitPrice)}`,
      duration: 4000,
    });
  }, [toasts, lang, s.properties]);

  return (
    <Card padding="none" className="flex flex-col">
      <div className="p-4 pb-2 sm:p-5 sm:pb-2">
        <CardHeader title={t('trading.liveFeed')} subtitle={t('portalA.dash.lastN', { n: f.digits(limit) })} icon={<Activity className="size-4 text-danger" />} actions={<Badge tone="danger" dot pulse size="sm">{t('common.live')}</Badge>} />
      </div>
      <ul className="max-h-[420px] overflow-y-auto scroll-thin divide-y divide-line px-2 pb-2" aria-live="polite" aria-relevant="additions">
        {trades.length === 0 && <li className="py-8 text-center text-sm text-text-3">{t('common.noResults')}</li>}
        {trades.map((tr) => {
          const p = s.properties[tr.propertyId];
          const buy = tr.side === 'buy';
          return (
            <li key={tr.id} className={cn('flex items-center gap-3 px-2 py-2.5 transition-colors', fresh.has(tr.id) && 'lp-fade-up bg-brand-soft/60')}>
              <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full', buy ? 'bg-success-soft text-up' : 'bg-info-soft text-down')} aria-hidden>
                {buy ? <ArrowUpRight className="size-4" /> : <ArrowDownLeft className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-text">
                  <span className="font-medium">{tr.investorDisplay}</span> {buy ? t('portalA.dash.boughtVerb') : t('portalA.dash.soldVerb')} <span className="tabular">{f.number(tr.shares)}</span>{' '}
                  {p ? (
                    <Link to={`/market/${p.slug}`} className="text-text-2 hover:underline">
                      {lang === 'bn' && p.nameBn ? p.nameBn : p.name}
                    </Link>
                  ) : null}
                </p>
                <p className="text-xs text-text-3 tabular">
                  @ {f.money(tr.unitPrice)} · {f.relative(tr.at)}
                </p>
              </div>
              <span className={cn('shrink-0 text-sm font-medium tabular', buy ? 'text-up' : 'text-down')}>{f.money(tr.shares * tr.unitPrice, { short: true })}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
