import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Building2, Home } from 'lucide-react';
import { purchaseProgress, usePlatform } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { StatGrid } from '@/components/ui/StatGrid';
import { Stepper, type StepperStatus } from '@/components/ui/Stepper';
import { Table, type Column } from '@/components/ui/Table';
import { useT } from '@/i18n/useT';
import { CHARGE_TONE, DownloadButton, HandoverTimeline, OwnerNav, PayChargeModal } from '@/portal/features/owner/OwnerParts';
import { documentRows, useOwnerData, type ChargeRow, type DocRow } from '@/portal/features/owner/useOwner';
import { resolveImage } from '@/portal/lib/images';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

const STEP_STATUS: Record<string, StepperStatus> = { done: 'done', in_progress: 'current', awaiting_buyer: 'waiting', awaiting_admin: 'waiting', blocked: 'blocked', not_started: 'upcoming' };

export default function OwnerUnitDetailPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const { id } = useParams();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const { units } = useOwnerData(user?.id);
  const view = units.find((u) => u.unit.id === id);
  const [paying, setPaying] = useState<ChargeRow | null>(null);
  const docs = useMemo<DocRow[]>(() => (view?.purchase ? documentRows(state, user?.id, lang, [view.purchase.id]) : []), [view?.purchase, state, user?.id, lang]);

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.ownerUnits')} />
        <div className="grid gap-4 lg:grid-cols-2" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }
  if (!view) {
    return (
      <>
        <PageHeader title={t('nav.ownerUnits')} breadcrumbs={[{ label: t('nav.owner'), to: '/owner' }]} />
        <EmptyState icon={<Home />} title={t('portalC.owner.unitNotFound')} description={t('portalC.owner.unitNotFoundHint')} action={<Link to="/owner"><Button variant="secondary">{t('common.back')}</Button></Link>} />
      </>
    );
  }

  const { unit, purchase, property } = view;
  const progress = purchase ? purchaseProgress(purchase) : undefined;
  const propertyName = property ? (lang === 'bn' && property.nameBn ? property.nameBn : property.name) : '';

  const chargeCols: Column<ChargeRow>[] = [
    { key: 'period', header: t('portalC.owner.period'), cell: (r) => <span className="font-medium">{fmt.digits(r.period)}</span> },
    { key: 'amount', header: t('payments.amount'), align: 'right', numeric: true, cell: (r) => fmt.money(r.amount) },
    { key: 'dueAt', header: t('portalC.owner.due'), cell: (r) => fmt.date(r.dueAt), hideBelow: 'sm' },
    { key: 'status', header: t('portalC.owner.status'), cell: (r) => <Badge tone={CHARGE_TONE[r.status]} size="sm">{t(`portalC.owner.chargeStatus.${r.status}`)}</Badge> },
    { key: 'act', header: '', align: 'right', cell: (r) => (r.status === 'due' || r.status === 'overdue' ? <Button size="xs" onClick={() => setPaying(r)}>{t('payments.payNow')}</Button> : null) },
  ];

  return (
    <>
      <PageHeader
        title={unit.unitLabel}
        subtitle={propertyName}
        breadcrumbs={[{ label: t('nav.owner'), to: '/owner' }, { label: unit.unitLabel }]}
        meta={<Badge tone={unit.handoverStatus === 'done' ? 'success' : unit.handoverStatus === 'scheduled' ? 'info' : 'neutral'}>{t(`portalC.owner.handover.${unit.handoverStatus}`)}</Badge>}
        actions={property ? <Link to={`/market/${property.slug}`}><Button variant="secondary" size="sm" icon={<Building2 />}>{t('portalC.owner.viewProperty')}</Button></Link> : undefined}
      >
        <OwnerNav />
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          {property && (
            <Card padding="none" className="overflow-hidden">
              <img src={resolveImage(property.images[0], property.name)} alt={propertyName} className="aspect-[21/9] w-full object-cover" />
            </Card>
          )}
          {purchase && (
            <Card as="section">
              <h2 className="font-display text-base font-semibold">{t('portalC.owner.purchase')}</h2>
              <StatGrid
                className="mt-3"
                columns={4}
                size="sm"
                items={[
                  { label: t('portalC.owner.price'), value: fmt.money(purchase.price) },
                  { label: t('paperwork.paidToDate'), value: fmt.money(purchase.paidToDate), tone: 'up' },
                  { label: t('portalC.owner.balance'), value: fmt.money(Math.max(0, purchase.price - purchase.paidToDate)) },
                  { label: t('portalC.owner.status'), value: <Badge tone={statusTone(purchase.status)}>{t(`status.${purchase.status}`)}</Badge> },
                ]}
              />
              <h3 className="mt-5 text-sm font-semibold">{t('paperwork.installments')}</h3>
              <ul className="mt-2 divide-y divide-line text-sm" role="list">
                {purchase.installments.map((ins, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2">
                    <span>{t('portalC.owner.installment', { n: fmt.number(i + 1) })}</span>
                    <span className="text-text-3">{fmt.date(ins.dueAt)}</span>
                    <span className="tabular font-medium">{fmt.money(ins.amount)}</span>
                    <Badge tone={ins.paidAt ? 'success' : new Date(ins.dueAt).getTime() < Date.now() ? 'danger' : 'neutral'} size="sm">
                      {ins.paidAt ? t('status.paid') : t('portalC.owner.chargeStatus.due')}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {purchase && progress && (
            <Card as="section">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold">{t('paperwork.tracker')}</h2>
                <Link to={`/buy-unit/${purchase.id}`} className="text-sm font-medium">
                  {t('common.details')}
                </Link>
              </div>
              <Stepper
                className="mt-3"
                orientation="vertical"
                size="sm"
                steps={purchase.steps.map((st) => ({
                  id: st.id,
                  title: lang === 'bn' && st.titleBn ? st.titleBn : st.title,
                  description: `${t(`paperwork.actor.${st.actor}`)}${st.dueAt && st.status !== 'done' ? ` · ${t('paperwork.dueAt')} ${fmt.date(st.dueAt)}` : ''}`,
                  status: STEP_STATUS[st.status] ?? 'upcoming',
                  meta: <Badge tone={statusTone(st.status)} size="sm">{t(`status.${st.status}`)}</Badge>,
                }))}
              />
            </Card>
          )}
          <Card as="section" padding="none">
            <h2 className="px-4 pt-4 font-display text-base font-semibold sm:px-5">{t('nav.serviceCharges')}</h2>
            <Table className="mt-2" columns={chargeCols} rows={view.charges} rowKey={(r) => r.id} dense emptyTitle={t('portalC.owner.noCharges')} />
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card as="section">
            <h2 className="font-display text-base font-semibold">{t('portalC.owner.timeline')}</h2>
            <div className="mt-3">
              <HandoverTimeline view={view} />
            </div>
          </Card>
          <Card as="section">
            <h2 className="font-display text-base font-semibold">{t('nav.documents')}</h2>
            {docs.length === 0 ? (
              <p className="mt-2 text-sm text-text-3">{t('portalC.owner.noDocs')}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line" role="list">
                {docs.slice(0, 8).map((d) => (
                  <li key={d.id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.title}</p>
                      <p className="truncate text-xs text-text-3">{d.context}</p>
                    </div>
                    {d.awaitingSignature ? <Badge tone="warn" size="sm">{t('portalC.owner.awaitingSignature')}</Badge> : <DownloadButton row={d} />}
                  </li>
                ))}
              </ul>
            )}
            <Link to="/owner/documents" className="mt-3 inline-block text-sm font-medium">
              {t('common.seeAll')}
            </Link>
          </Card>
        </div>
      </div>
      <PayChargeModal charge={paying} user={user} onClose={() => setPaying(null)} />
    </>
  );
}
