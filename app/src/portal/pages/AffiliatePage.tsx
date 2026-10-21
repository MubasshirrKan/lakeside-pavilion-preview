import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { currentAffiliateRules, usePlatform, useReferralTree, type PayoutRequest, type ReferralTree } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Table, type Column } from '@/components/ui/Table';
import { useT } from '@/i18n/useT';
import { ReferralCard } from '@/portal/features/affiliate/ReferralCard';
import { BonusLedger, PayoutForm, RulesExplainer, TierCard } from '@/portal/features/affiliate/AffiliatePanels';
import { maskName, useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

type InviteeRow = ReferralTree['invitees'][number];

export default function AffiliatePage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const tree = useReferralTree(user?.id);
  const rules = useMemo(() => currentAffiliateRules(state), [state]);

  const inviteeCols: Column<InviteeRow>[] = [
    { key: 'name', header: t('portalC.affiliate.colName'), cell: (r) => <span className="font-medium">{maskName(r.user.name)}</span> },
    { key: 'joined', header: t('portalC.affiliate.colJoined'), cell: (r) => fmt.date(r.referral.createdAt), sortable: true, sortValue: (r) => r.referral.createdAt, hideBelow: 'sm' },
    { key: 'kyc', header: t('portalC.affiliate.colKyc'), cell: (r) => <Badge tone={statusTone(r.user.kyc.status)} size="sm">{t(`status.${r.user.kyc.status}`)}</Badge> },
    {
      key: 'purchase',
      header: t('portalC.affiliate.colFirstPurchase'),
      cell: (r) => (
        <Badge tone={r.referral.firstPurchaseOrderId ? 'success' : 'neutral'} variant="outline" size="sm">
          {r.referral.firstPurchaseOrderId ? t('portalC.affiliate.purchaseDone') : t('portalC.affiliate.purchasePending')}
        </Badge>
      ),
      hideBelow: 'md',
    },
    {
      key: 'bonus',
      header: t('portalC.affiliate.colBonus'),
      align: 'right',
      numeric: true,
      cell: (r) => (
        <div className="flex flex-col items-end gap-0.5">
          <Badge tone={statusTone(r.referral.status)} size="sm">{t(`status.${r.referral.status}`)}</Badge>
          {r.referral.bonusInviter ? <span className="text-xs text-text-2">{fmt.money(r.referral.bonusInviter)}</span> : null}
        </div>
      ),
    },
  ];

  const payoutCols: Column<PayoutRequest>[] = [
    { key: 'requestedAt', header: t('portalC.affiliate.colRequested'), cell: (r) => fmt.dateTime(r.requestedAt), sortable: true, sortValue: (r) => r.requestedAt },
    { key: 'amount', header: t('portalC.affiliate.amount'), align: 'right', numeric: true, cell: (r) => fmt.money(r.amount) },
    { key: 'status', header: t('portalC.affiliate.colStatus'), cell: (r) => <Badge tone={statusTone(r.status)} size="sm">{t(`status.${r.status}`)}</Badge> },
    { key: 'batch', header: t('portalC.affiliate.colBatch'), cell: (r) => <span className="font-mono text-xs text-text-3">{r.batchId ?? '—'}</span>, hideBelow: 'md' },
  ];

  if (!ready || !user || !tree) {
    return (
      <>
        <PageHeader title={t('nav.affiliate')} />
        <div className="grid gap-4 lg:grid-cols-3" aria-busy>
          <div className="lg:col-span-2 grid gap-4"><SkeletonCard /><SkeletonCard /></div>
          <div className="grid gap-4"><SkeletonCard /><SkeletonCard /></div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.affiliate')} subtitle={t('portalC.affiliate.pageSubtitle')} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <ReferralCard link={tree.link} code={tree.code} />
          <Card padding="none">
            <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
              <h2 className="font-display text-base font-semibold">{t('affiliate.invitees')}</h2>
              <span className="text-sm text-text-3">{fmt.number(tree.invitees.length)}</span>
            </div>
            <Table
              className="mt-2"
              columns={inviteeCols}
              rows={tree.invitees}
              rowKey={(r) => r.referral.id}
              pageSize={8}
              dense
              emptyTitle={t('portalC.affiliate.noInvitees')}
              emptyDescription={t('portalC.affiliate.noInviteesHint')}
              emptyIcon={<Users />}
            />
          </Card>
          <Card padding="none">
            <h2 className="px-4 pt-4 font-display text-base font-semibold sm:px-5">{t('portalC.affiliate.payoutHistory')}</h2>
            {tree.payouts.length ? (
              <Table className="mt-2" columns={payoutCols} rows={tree.payouts} rowKey={(r) => r.id} dense pageSize={6} />
            ) : (
              <EmptyState size="sm" title={t('common.noResults')} description={t('portalC.affiliate.noPayouts')} />
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <TierCard tree={tree} rules={rules} />
          <BonusLedger tree={tree} />
          <PayoutForm user={user} tree={tree} />
          <RulesExplainer rules={rules} />
        </div>
      </div>
    </>
  );
}
