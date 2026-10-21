import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, EmptyState, ProgressRing, StatGrid, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { purchaseProgress, usePlatform, useReady } from '@/data';
import { PageLoading, StatusChip } from '@/portal/features/shared';
import { PaperworkTracker } from '@/portal/features/buyUnit/PaperworkTracker';
import { Installments } from '@/portal/features/buyUnit/Installments';
import { propertyName, unitDisplayLabel, useFmt, usePortalUser } from '@/portal/lib/dataAdapterB';

export default function BuyUnitDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const [tab, setTab] = useState<'paperwork' | 'installments'>(params.get('tab') === 'installments' ? 'installments' : 'paperwork');

  if (!ready) return <PageLoading />;
  const pp = id ? s.purchases[id] : undefined;
  if (!pp || pp.userId !== userId) {
    return (
      <>
        <PageHeader title={t('nav.buyUnit')} compact breadcrumbs={[{ label: t('nav.buyUnit'), to: '/buy-unit' }, { label: id ?? '' }]} />
        <EmptyState title={t('portalB.buyUnit.notFound')} action={<Link to="/buy-unit"><Button size="sm" variant="secondary">{t('nav.buyUnit')}</Button></Link>} />
      </>
    );
  }
  const property = s.properties[pp.propertyId];
  const prog = purchaseProgress(pp);
  const nextInst = pp.installments.find((i) => !i.paidAt);

  return (
    <>
      <PageHeader
        title={unitDisplayLabel(pp.unitLabel)}
        subtitle={propertyName(property, lang)}
        meta={<StatusChip status={pp.status} />}
        breadcrumbs={[{ label: t('nav.buyUnit'), to: '/buy-unit' }, { label: unitDisplayLabel(pp.unitLabel) }]}
        compact
      />
      <Card padding="md" className="mb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ProgressRing value={prog.pct} size={72} label={t('portalB.buyUnit.stepsDone', { done: prog.done, total: prog.total })} />
          <StatGrid
            className="flex-1"
            columns={4}
            size="sm"
            items={[
              { label: t('portalB.buyUnit.unitPrice'), value: fmt.money(pp.price, { short: true }) },
              { label: t('paperwork.paidToDate'), value: fmt.money(pp.paidToDate, { short: true }), tone: 'brand' },
              { label: t('portalB.buyUnit.nextInstallment'), value: nextInst ? fmt.money(nextInst.amount, { short: true }) : '—', hint: nextInst ? fmt.date(nextInst.dueAt) : t('portalB.buyUnit.allPaid') },
              { label: t('portalB.buyUnit.currentStep'), value: prog.current ? <span className="text-sm">{lang === 'bn' && prog.current.titleBn ? prog.current.titleBn : prog.current.title}</span> : t('paperwork.handover'), hint: pp.handoverAt ? fmt.date(pp.handoverAt) : undefined },
            ]}
          />
        </div>
      </Card>
      <Tabs
        value={tab}
        onChange={setTab}
        aria-label={t('paperwork.tracker')}
        items={[
          { value: 'paperwork', label: t('paperwork.tracker'), count: `${prog.done}/${prog.total}` },
          { value: 'installments', label: t('paperwork.installments'), count: `${pp.installments.filter((i) => i.paidAt).length}/${pp.installments.length}` },
        ]}
        panels={{
          paperwork: (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
              <PaperworkTracker purchase={pp} focusStepId={params.get('step') ?? undefined} />
              <aside className="hidden lg:block">
                <Card padding="md" className="sticky top-[calc(var(--topbar-h)+1rem)]">
                  <h3 className="mb-2 text-sm font-semibold text-text">{t('portalB.buyUnit.legendTitle')}</h3>
                  <ul className="space-y-1.5 text-xs text-text-2">
                    <li><span className="font-medium text-text">{t('paperwork.actor.buyer')}</span> — {t('portalB.buyUnit.legendBuyer')}</li>
                    <li><span className="font-medium text-text">{t('paperwork.actor.developer')}</span> — {t('portalB.buyUnit.legendDeveloper')}</li>
                    <li><span className="font-medium text-text">{t('paperwork.actor.lawyer')}</span> — {t('portalB.buyUnit.legendLawyer')}</li>
                    <li><span className="font-medium text-text">{t('paperwork.actor.office')}</span> — {t('portalB.buyUnit.legendOffice')}</li>
                  </ul>
                  <p className="mt-3 text-xs text-text-3">{t('portalB.buyUnit.legendNote')}</p>
                </Card>
              </aside>
            </div>
          ),
          installments: <Installments purchase={pp} />,
        }}
      />
    </>
  );
}
