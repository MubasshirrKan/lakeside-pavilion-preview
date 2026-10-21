import { useMemo } from 'react';
import { Radio } from 'lucide-react';
import { Ticker, type TickerItem } from '@/components/ui/Ticker';
import { useT } from '@/i18n/useT';
import { usePlatform } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function NewsTicker({ className }: { className?: string }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const items = useMemo<TickerItem[]>(() => {
    const news = s.news.slice(0, 12).map<TickerItem>((n) => ({
      id: n.id,
      tone: n.importance === 'high' ? 'accent' : n.source === 'market' ? 'info' : 'default',
      content: (
        <span>
          <span className="mr-1.5 text-2xs uppercase tracking-wider text-text-3">{t(`portalA.dash.newsSource.${n.source}`)}</span>
          {lang === 'bn' && n.textBn ? n.textBn : n.text}
        </span>
      ),
    }));
    const trades = s.trades.slice(0, 6).map<TickerItem>((tr) => {
      const p = s.properties[tr.propertyId];
      return {
        id: `t-${tr.id}`,
        tone: tr.side === 'buy' ? 'up' : 'down',
        content: (
          <span className="tabular">
            {tr.investorDisplay} {tr.side === 'buy' ? t('portalA.dash.boughtVerb') : t('portalA.dash.soldVerb')} {f.number(tr.shares)} × {p ? (lang === 'bn' && p.nameBn ? p.nameBn : p.name) : ''} @ {f.money(tr.unitPrice)}
          </span>
        ),
      };
    });
    // interleave
    const out: TickerItem[] = [];
    const max = Math.max(news.length, trades.length);
    for (let i = 0; i < max; i++) {
      if (news[i]) out.push(news[i]);
      if (trades[i] && i % 2 === 0) out.push(trades[i]);
    }
    return out;
  }, [s.news, s.trades, s.properties, lang, t, f]);

  if (!items.length) return null;
  return (
    <Ticker
      className={className}
      items={items}
      leading={
        <span className="inline-flex items-center gap-1.5 text-danger">
          <Radio className="size-3.5 animate-pulse" /> {t('common.live')}
        </span>
      }
    />
  );
}
