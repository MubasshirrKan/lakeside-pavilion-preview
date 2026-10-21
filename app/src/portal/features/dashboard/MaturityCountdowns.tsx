import { Link } from 'react-router-dom';
import { Hourglass } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { Countdown } from '@/components/ui/Countdown';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { useT } from '@/i18n/useT';
import { currentShareRules, useStore, type Portfolio } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';

export function MaturityCountdowns({ portfolio }: { portfolio: Portfolio }) {
  const { t, lang } = useT();
  const f = useFmt();
  const rules = useStore((st) => currentShareRules(st.state));
  const upcoming = portfolio.lots
    .filter((l) => l.info.daysToMaturity > 0 && l.lot.status === 'active')
    .sort((a, b) => a.info.daysToMaturity - b.info.daysToMaturity)
    .slice(0, 3);
  const totalDays = Math.round(rules.maturityMonths * 30.44);
  return (
    <Card padding="md">
      <CardHeader title={t('portalA.dash.maturity')} subtitle={t('portalA.dash.maturityHint', { months: f.digits(rules.maturityMonths) })} icon={<Hourglass className="size-4" />} />
      {upcoming.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-3">{t('portalA.dash.noMaturity')}</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {upcoming.map((l) => {
            const held = Math.max(0, totalDays - l.info.daysToMaturity);
            const pct = Math.min(100, Math.round((held / totalDays) * 100));
            return (
              <li key={l.lot.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/market/${l.property.slug}`} className="truncate text-sm font-medium text-text hover:underline">
                      {lang === 'bn' && l.property.nameBn ? l.property.nameBn : l.property.name}
                    </Link>
                    <p className="text-xs text-text-3 tabular">
                      {t('portalA.dash.sharesN', { n: f.number(l.lot.shares) })} · {t('portalA.dash.bought')} {f.date(l.lot.purchasedAt)}
                    </p>
                  </div>
                  <Badge tone={l.state === 'locked' ? 'neutral' : l.state === 'penalty' ? 'warn' : 'success'} size="sm">
                    {l.state === 'locked' ? t('status.locked') : l.state === 'penalty' ? t('portalA.dash.penaltyPct', { pct: f.pct(l.penaltyPct, 1) }) : t('portalA.dash.freeToSell')}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <ProgressBar value={pct} size="sm" className="flex-1" tone={pct > 75 ? 'success' : 'brand'} />
                  <span className="shrink-0 text-xs font-medium tabular text-text-2">
                    <Countdown to={l.info.maturesAt} units="days" />
                  </span>
                </div>
                <p className="text-2xs text-text-3">
                  {t('trading.maturity')}: {f.date(l.info.maturesAt, 'long')}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
