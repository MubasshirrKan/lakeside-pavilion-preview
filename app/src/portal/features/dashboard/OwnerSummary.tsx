import { Link } from 'react-router-dom';
import { Building2, FileSignature, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { StatGrid } from '@/components/ui/StatGrid';
import { useT } from '@/i18n/useT';
import { purchaseProgress, selectOwnedUnits, selectPurchases, usePlatform } from '@/data';
import type { User } from '@/data/types';
import { useFmt } from '@/portal/lib/dataAdapter';

export function OwnerSummary({ user }: { user: User }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const units = selectOwnedUnits(s, user.id);
  const purchases = selectPurchases(s, user.id).filter((p) => p.status !== 'cancelled');
  const nextCharge = units
    .flatMap((u) => u.serviceCharges.filter((c) => !c.paidAt).map((c) => ({ ...c, unit: u })))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const openMaint = units.reduce((a, u) => a + u.maintenanceRequests.filter((m) => m.status !== 'closed').length, 0);
  const inProgress = purchases.filter((p) => p.status !== 'handed_over');

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <CardHeader
        title={t('portalA.dash.owner.title')}
        subtitle={t('portalA.dash.owner.subtitle')}
        icon={<Building2 className="size-4" />}
        actions={
          <Link to="/owner" className="hover:no-underline">
            <Button variant="link" size="sm">
              {t('nav.owner')}
            </Button>
          </Link>
        }
      />
      <StatGrid
        columns={3}
        size="sm"
        items={[
          { label: t('portalA.dash.owner.units'), value: f.digits(units.length) },
          { label: t('portalA.dash.owner.nextCharge'), value: nextCharge ? f.money(nextCharge.amount) : '—', hint: nextCharge ? `${t('portalA.dash.owner.due')} ${f.date(nextCharge.dueAt)}` : t('portalA.dash.owner.noCharge'), tone: nextCharge && new Date(nextCharge.dueAt).getTime() < Date.now() ? 'down' : 'default' },
          { label: t('portalA.dash.owner.openMaintenance'), value: f.digits(openMaint) },
        ]}
      />
      {inProgress.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-3">
            <FileSignature className="size-3.5" /> {t('portalA.dash.owner.paperwork')}
          </p>
          {inProgress.slice(0, 2).map((p) => {
            const prog = purchaseProgress(p);
            const prop = s.properties[p.propertyId];
            return (
              <Link key={p.id} to={`/buy-unit/${p.id}`} className="rounded-lg border border-line p-3 hover:bg-surface-2 hover:no-underline">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium text-text">{p.unitLabel}</p>
                  <span className="text-xs text-text-3 tabular">
                    {f.digits(prog.done)}/{f.digits(prog.total)}
                  </span>
                </div>
                <p className="truncate text-xs text-text-3">{prop ? (lang === 'bn' && prop.nameBn ? prop.nameBn : prop.name) : ''}</p>
                <ProgressBar value={prog.pct} size="sm" className="mt-2" />
                {prog.current && (
                  <p className="mt-1.5 text-xs text-text-2">
                    {t('portalA.dash.owner.currentStep')}: {lang === 'bn' && prog.current.titleBn ? prog.current.titleBn : prog.current.title}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
      {nextCharge && (
        <Link to="/owner/service-charges" className="hover:no-underline">
          <Button variant="secondary" size="sm" icon={<Receipt />} fullWidth>
            {t('portalA.dash.owner.payCharge')}
          </Button>
        </Link>
      )}
    </Card>
  );
}
