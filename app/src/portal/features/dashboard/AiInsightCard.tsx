import { Sparkles } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { useT } from '@/i18n/useT';
import type { Portfolio } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

/**
 * Static insight derived from portfolio numbers. The AI agent mounts the live
 * chat/insight into `#ai-insight-slot`.
 */
export function AiInsightCard({ portfolio }: { portfolio: Portfolio }) {
  const { t, lang } = useT();
  const f = useFmt();
  const top = portfolio.byProperty[0];
  const next = portfolio.nextMaturity;
  const lines: string[] = [];
  if (portfolio.lots.length === 0) lines.push(t('portalA.dash.ai.empty'));
  else {
    lines.push(t('portalA.dash.ai.summary', { value: f.money(portfolio.value, { short: true }), pct: f.pct(portfolio.unrealisedPct, 1, true) }));
    if (top) lines.push(t('portalA.dash.ai.concentration', { name: lang === 'bn' && top.property.nameBn ? top.property.nameBn : top.property.name, pct: f.pct(top.weightPct, 0) }));
    if (next) lines.push(t('portalA.dash.ai.maturity', { days: f.digits(next.days), name: lang === 'bn' && next.property.nameBn ? next.property.nameBn : next.property.name }));
    if (portfolio.counts.penalty > 0) lines.push(t('portalA.dash.ai.penaltyLots', { n: f.digits(portfolio.counts.penalty) }));
  }
  return (
    <Card padding="md" tone="accent" className="flex flex-col gap-3">
      <CardHeader title={t('portalA.dash.ai.title')} subtitle={t('portalA.dash.ai.subtitle')} icon={<Sparkles className="size-4" />} />
      <ul className="flex flex-col gap-2 text-sm text-text-2">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
            <span>{l}</span>
          </li>
        ))}
      </ul>
      <p className="text-2xs text-text-3">{t('portalA.dash.ai.disclaimer')}</p>
      <div id="ai-insight-slot" className="empty:hidden" />
    </Card>
  );
}
