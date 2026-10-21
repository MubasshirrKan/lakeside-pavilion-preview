import { Link } from 'react-router-dom';
import { Building2, FileSignature, Home, Receipt, Wrench } from 'lucide-react';
import { purchaseProgress } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { KpiTile } from '@/components/ui/KpiTile';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { OwnerNav, PropertyNews, UnitCard } from '@/portal/features/owner/OwnerParts';
import { useOwnerData } from '@/portal/features/owner/useOwner';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

export default function OwnerPage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const { units, purchases, charges, news } = useOwnerData(user?.id);

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.owner')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  const first = units[0];
  const progress = first?.purchase ? purchaseProgress(first.purchase) : purchases[0] ? purchaseProgress(purchases[0]) : undefined;
  const nextCharge = charges.filter((c) => c.status !== 'paid').sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const openReq = units.reduce((a, u) => a + u.unit.maintenanceRequests.filter((r) => r.status !== 'closed').length, 0);

  return (
    <>
      <PageHeader title={t('app.ownerPortal')} subtitle={t('portalC.owner.subtitle')}>
        <OwnerNav />
      </PageHeader>
      {units.length === 0 && purchases.length === 0 ? (
        <EmptyState
          icon={<Home />}
          title={t('portalC.owner.noUnits')}
          description={t('portalC.owner.noUnitsHint')}
          action={
            <Link to="/buy-unit">
              <Button icon={<Building2 />}>{t('portalC.owner.browseUnits')}</Button>
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiTile label={t('nav.ownerUnits')} value={fmt.number(units.length)} icon={<Home />} hint={first ? t(`portalC.owner.handover.${first.unit.handoverStatus}`) : undefined} />
            <KpiTile
              label={t('portalC.owner.paperworkProgress')}
              value={progress ? <span className="inline-flex items-center gap-3"><ProgressRing value={progress.pct} size={44} strokeWidth={5} />{t('portalC.owner.stepsDone', { done: fmt.number(progress.done), total: fmt.number(progress.total) })}</span> : '—'}
              icon={<FileSignature />}
            />
            <KpiTile label={t('portalC.owner.nextCharge')} value={nextCharge ? fmt.money(nextCharge.amount) : t('portalC.owner.noCharge')} hint={nextCharge ? t('portalC.owner.dueOn', { date: fmt.date(nextCharge.dueAt) }) : undefined} icon={<Receipt />} />
            <KpiTile label={t('portalC.owner.openMaintenance')} value={fmt.number(openReq)} icon={<Wrench />} />
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="flex flex-col gap-3 lg:col-span-2">
              <h2 className="font-display text-base font-semibold">{t('portalC.owner.units')}</h2>
              {units.map((u) => (
                <UnitCard key={u.unit.id} view={u} />
              ))}
              {purchases
                .filter((p) => !units.some((u) => u.unit.purchaseId === p.id))
                .map((p) => {
                  const pr = purchaseProgress(p);
                  return (
                    <Card key={p.id} as="article" className="flex items-center gap-4">
                      <ProgressRing value={pr.pct} size={48} strokeWidth={5} />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-base font-semibold">{p.unitLabel}</h3>
                        <p className="text-sm text-text-3">
                          {t(`status.${p.status}`)} · {t('portalC.owner.stepsDone', { done: fmt.number(pr.done), total: fmt.number(pr.total) })}
                        </p>
                      </div>
                      <Link to={`/buy-unit/${p.id}`} className="text-sm font-medium">
                        {t('paperwork.tracker')}
                      </Link>
                    </Card>
                  );
                })}
            </div>
            <div className="flex flex-col gap-4">
              <PropertyNews items={news} />
              <Card tone="muted">
                <h2 className="font-display text-base font-semibold">{t('portalC.owner.quickLinks')}</h2>
                <ul className="mt-2 space-y-1 text-sm" role="list">
                  <li><Link to="/owner/service-charges">{t('nav.serviceCharges')}</Link></li>
                  <li><Link to="/owner/maintenance">{t('nav.maintenance')}</Link></li>
                  <li><Link to="/owner/documents">{t('nav.documents')}</Link></li>
                  <li><Link to="/reports">{t('nav.reports')}</Link></li>
                </ul>
              </Card>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
