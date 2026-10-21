import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { usePortfolio } from '@/data';
import { useDataReady, useFmt, usePortalUser } from '@/portal/lib/dataAdapter';
import { HoldingsTable } from '@/portal/features/dashboard/HoldingsTable';
import { KpiRow } from '@/portal/features/dashboard/KpiRow';
import { KycBanner } from '@/portal/features/dashboard/KycBanner';
import { LiveTradeFeed } from '@/portal/features/dashboard/LiveTradeFeed';
import { MaturityCountdowns } from '@/portal/features/dashboard/MaturityCountdowns';
import { NewsTicker } from '@/portal/features/dashboard/NewsTicker';
import { OwnerSummary } from '@/portal/features/dashboard/OwnerSummary';
import { PendingItems } from '@/portal/features/dashboard/PendingItems';
import { QuickBuyCard } from '@/portal/features/dashboard/QuickBuyCard';
import { useValueSeries } from '@/portal/features/dashboard/ValuePanel';
import { ValuePanel } from '@/portal/features/dashboard/ValuePanel';

export default function DashboardPage() {
  const { t, lang } = useT();
  const f = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const portfolio = usePortfolio(user?.id);
  const spark = useValueSeries(user?.id, 'month', portfolio?.value ?? 0, portfolio?.lots[0]?.lot.purchasedAt);
  const sparkValues = useMemo(() => spark.map((p) => p.value), [spark]);

  if (!ready) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton variant="text" width={240} height={28} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
    );
  }
  if (!user || !portfolio) return <ErrorState title={t('portalA.dash.noUser')} description={t('portalA.dash.noUserHint')} action={<Link to="/login"><Button>{t('auth.login')}</Button></Link>} />;

  const hour = new Date().getHours();
  const greet = hour < 12 ? t('portalA.dash.morning') : hour < 17 ? t('portalA.dash.afternoon') : t('portalA.dash.evening');
  const firstName = (lang === 'bn' && user.nameBn ? user.nameBn : user.name).split(' ')[0];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        compact
        title={`${greet}, ${firstName}`}
        subtitle={t('portalA.dash.subtitle', { date: f.date(new Date(), 'long') })}
        actions={
          <Link to="/market" className="hover:no-underline">
            <Button variant="secondary" size="sm" icon={<Store />}>
              {t('nav.market')}
            </Button>
          </Link>
        }
      />
      <NewsTicker className="-mx-4 sm:mx-0 sm:rounded-lg" />
      <KycBanner user={user} />
      <KpiRow portfolio={portfolio} valueSeries={sparkValues} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <ValuePanel portfolio={portfolio} />
          <HoldingsTable portfolio={portfolio} />
          {user.role === 'owner' && <OwnerSummary user={user} />}
          <MaturityCountdowns portfolio={portfolio} />
        </div>
        <div className="flex flex-col gap-5">
          <QuickBuyCard user={user} />
          <PendingItems user={user} portfolio={portfolio} />
          <LiveTradeFeed />
        </div>
      </div>
    </div>
  );
}
