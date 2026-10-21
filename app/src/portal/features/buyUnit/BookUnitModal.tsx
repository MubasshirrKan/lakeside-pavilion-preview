import { useState } from 'react';
import { Button, Checkbox, Modal, Select } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { purchaseFeeBreakdown, settingsOf, usePlatform, type Property } from '@/data';
import { Row } from '@/portal/features/shared';
import { propertyName, useFmt, type UnitOffer } from '@/portal/lib/dataAdapterB';

const BOOKING_MONEY = 500_000;

export function BookUnitModal({ unit, property, open, onClose, onConfirm, busy }: { unit?: UnitOffer; property?: Property; open: boolean; onClose: () => void; onConfirm: (installments: number) => void; busy?: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const [installments, setInstallments] = useState<'4' | '6' | '8'>('6');
  const [agree, setAgree] = useState(false);
  if (!unit || !property) return null;
  const fees = purchaseFeeBreakdown(unit.price, settingsOf(s));
  const n = Number(installments);
  const per = Math.round((unit.price - BOOKING_MONEY) / n / 1000) * 1000;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('portalB.buyUnit.bookTitle')}
      description={`${propertyName(property, lang)} · ${unit.label}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button onClick={() => onConfirm(n)} disabled={!agree} loading={busy}>{t('portalB.buyUnit.confirmBooking')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        <dl className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface-2/50 p-3">
          <Row label={t('portalB.buyUnit.unitPrice')} value={fmt.money(unit.price)} strong />
          <Row label={t('portalB.buyUnit.area')} value={t('portalB.buyUnit.sqft', { n: fmt.num(unit.areaSqft) })} />
          <Row label={t('portalB.buyUnit.bookingMoney')} value={fmt.money(BOOKING_MONEY)} />
        </dl>
        <Select<'4' | '6' | '8'>
          label={t('paperwork.installments')}
          value={installments}
          onChange={setInstallments}
          options={[
            { value: '4', label: t('portalB.buyUnit.instOption', { n: 4 }) },
            { value: '6', label: t('portalB.buyUnit.instOption', { n: 6 }) },
            { value: '8', label: t('portalB.buyUnit.instOption', { n: 8 }) },
          ]}
          hint={t('portalB.buyUnit.instHint', { per: fmt.money(per), n })}
        />
        <div>
          <h3 className="mb-1 text-sm font-semibold text-text">{t('portalB.buyUnit.feesTitle')}</h3>
          <dl className="flex flex-col gap-1">
            {fees.lines.map((l) => <Row key={l.label} label={`${l.label} (${fmt.pct(l.pct, 1)})`} value={fmt.money(l.amount)} />)}
            <Row label={t('portalB.buyUnit.feesTotal', { pct: fmt.pct(fees.totalPct, 1) })} value={fmt.money(fees.total)} strong className="border-t border-line pt-1" />
          </dl>
          <p className="mt-1 text-xs text-text-3">{t('portalB.buyUnit.feesNote')}</p>
        </div>
        <Checkbox label={t('portalB.buyUnit.agree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
      </div>
    </Modal>
  );
}
