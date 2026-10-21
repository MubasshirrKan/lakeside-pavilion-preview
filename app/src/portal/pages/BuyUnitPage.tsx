import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card, ProgressRing } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { purchaseProgress, purchases, useProperties, usePlatform, useReady } from '@/data';
import { PageLoading, StatusChip, TradingGate } from '@/portal/features/shared';
import { UnitsList } from '@/portal/features/buyUnit/UnitsList';
import { BookUnitModal } from '@/portal/features/buyUnit/BookUnitModal';
import { deriveUnits, propertyName, unitDisplayLabel, useFmt, usePortalUser, useRunAction, userPurchases, type UnitOffer } from '@/portal/lib/dataAdapterB';

export default function BuyUnitPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const properties = useProperties();
  const { userId, kycApproved, kycLevel } = usePortalUser();
  const run = useRunAction();
  const navigate = useNavigate();
  const [booking, setBooking] = useState<UnitOffer | undefined>();
  const [busy, setBusy] = useState(false);

  const offers = useMemo(() => properties.map((p) => ({ property: p, units: deriveUnits(s, p) })).filter((x) => x.units.length > 0), [s, properties]);
  const mine = useMemo(() => userPurchases(s, userId), [s, userId]);
  const eligible = kycApproved && kycLevel >= 2;

  if (!ready) return <PageLoading />;

  const confirm = (installments: number) => {
    if (!userId || !booking) return;
    setBusy(true);
    const res = run(purchases.bookUnit(userId, { propertyId: booking.propertyId, unitId: booking.id, unitLabel: booking.storedLabel, price: booking.price, installments }), { title: t('portalB.buyUnit.bookedToast'), description: t('portalB.buyUnit.bookedToastHint') });
    setBusy(false);
    if (res) {
      setBooking(undefined);
      navigate(`/buy-unit/${res.purchase.id}`);
    }
  };

  return (
    <>
      <PageHeader title={t('nav.buyUnit')} subtitle={t('portalB.buyUnit.subtitle')} compact />
      {!eligible && <TradingGate reason={kycApproved ? 'kycLevel2' : 'kyc'} className="mb-4" />}

      {mine.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 font-display text-base font-semibold text-text">{t('portalB.buyUnit.myPurchases')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((pp) => {
              const prog = purchaseProgress(pp);
              return (
                <Link key={pp.id} to={`/buy-unit/${pp.id}`} className="hover:no-underline">
                  <Card padding="md" interactive className="flex h-full items-center gap-4">
                    <ProgressRing value={prog.pct} size={56} strokeWidth={5} tone={pp.status === 'cancelled' ? 'danger' : 'brand'} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-text">{unitDisplayLabel(pp.unitLabel)}</p>
                      <p className="truncate text-xs text-text-3">{propertyName(s.properties[pp.propertyId], lang)}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusChip status={pp.status} size="sm" />
                        <span className="text-2xs text-text-3">{t('portalB.buyUnit.stepsDone', { done: prog.done, total: prog.total })}</span>
                      </div>
                      <p className="mt-1 text-xs text-text-3 tabular">{fmt.money(pp.paidToDate, { short: true })} / {fmt.money(pp.price, { short: true })}</p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-text-3" aria-hidden />
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-text">{t('portalB.buyUnit.availableUnits')}</h2>
          <Badge tone="info" size="sm" icon={<Building2 />}>{t('portalB.buyUnit.tenSteps')}</Badge>
        </div>
        <p className="text-sm text-text-3">{t('portalB.buyUnit.intro')}</p>
        {offers.map(({ property, units }) => (
          <UnitsList key={property.id} property={property} units={units} onBook={setBooking} disabled={!eligible} />
        ))}
      </section>

      <BookUnitModal open={!!booking} unit={booking} property={booking ? s.properties[booking.propertyId] : undefined} onClose={() => setBooking(undefined)} onConfirm={confirm} busy={busy} />
    </>
  );
}
