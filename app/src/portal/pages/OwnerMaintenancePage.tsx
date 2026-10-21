import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { owner } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { PillNav } from '@/components/ui/PillNav';
import { Select } from '@/components/ui/Select';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { OwnerNav } from '@/portal/features/owner/OwnerParts';
import { useOwnerData } from '@/portal/features/owner/useOwner';
import { useDataReady, useFmt, usePortalUser, useResult } from '@/portal/features/shared/usePortal';

type Status = 'open' | 'in_progress' | 'closed';
type Filter = 'all' | Status;

export default function OwnerMaintenancePage() {
  const { t } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const run = useResult();
  const { units } = useOwnerData(user?.id);
  const [filter, setFilter] = useState<Filter>('all');
  const [unitId, setUnitId] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const requests = useMemo(
    () =>
      units
        .flatMap((u) => u.unit.maintenanceRequests.map((r) => ({ ...r, unit: u.unit })))
        .filter((r) => filter === 'all' || r.status === filter)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [units, filter],
  );
  const all = units.flatMap((u) => u.unit.maintenanceRequests);
  const count = (s: Status) => all.filter((r) => r.status === s).length;
  const targetUnit = unitId || units[0]?.unit.id || '';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !targetUnit) return;
    setBusy(true);
    const res = owner.createMaintenanceRequest(user.id, targetUnit, title);
    setBusy(false);
    if (run(res, t('portalC.owner.requestCreated'))) setTitle('');
  };

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.maintenance')} />
        <div className="grid gap-4 lg:grid-cols-3" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.maintenance')} subtitle={t('portalC.owner.maintenanceSubtitle')}>
        <OwnerNav />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card padding="none" className="lg:col-span-2">
          <div className="px-4 pt-4 sm:px-5">
            <PillNav
              aria-label={t('common.filter')}
              size="sm"
              value={filter}
              onChange={setFilter}
              items={[
                { value: 'all', label: t('common.all'), count: all.length },
                { value: 'open', label: t('status.open'), count: count('open') },
                { value: 'in_progress', label: t('status.in_progress'), count: count('in_progress') },
                { value: 'closed', label: t('status.closed'), count: count('closed') },
              ]}
            />
          </div>
          {requests.length === 0 ? (
            <EmptyState size="sm" icon={<Wrench />} title={t('portalC.owner.noRequests')} description={t('portalC.owner.noRequestsHint')} />
          ) : (
            <ul className="mt-3 divide-y divide-line" role="list">
              {requests.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <span className={`mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md ${r.status === 'closed' ? 'bg-surface-2 text-text-3' : r.status === 'in_progress' ? 'bg-warn-soft text-warn' : 'bg-info-soft text-info'}`}>
                    <Wrench className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-text-3">
                      <Link to={`/owner/units/${r.unit.id}`}>{r.unit.unitLabel}</Link> · {fmt.dateTime(r.createdAt)} · <span className="font-mono">{r.id}</span>
                    </p>
                  </div>
                  <Badge tone={statusTone(r.status, { open: 'info', closed: 'neutral' })} size="sm">
                    {t(`status.${r.status}`)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card as="section">
          <h2 className="font-display text-base font-semibold">{t('portalC.owner.newRequest')}</h2>
          <p className="mt-1 text-sm text-text-3">{t('portalC.owner.newRequestHint')}</p>
          {units.length === 0 ? (
            <p className="mt-3 text-sm text-text-3">{t('portalC.owner.noUnits')}</p>
          ) : (
            <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
              <Select label={t('portalC.owner.unit')} value={targetUnit} onChange={setUnitId} options={units.map((u) => ({ value: u.unit.id, label: u.unit.unitLabel }))} />
              <Input label={t('portalC.owner.issue')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('portalC.owner.issuePlaceholder')} required minLength={5} maxLength={140} />
              <Button type="submit" loading={busy} disabled={title.trim().length < 5}>
                {t('common.submit')}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
