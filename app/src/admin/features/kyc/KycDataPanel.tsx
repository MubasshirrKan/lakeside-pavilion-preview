// KYC data panel: identity, address, profile, nominee, payout and risk answers.

import { Badge, Card } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { format, type User } from '@/data';
import { DetailList, Flag, Row, useFmt } from '@/admin/features/shared';

const INCOME_LABEL: Record<NonNullable<User['kyc']['incomeBand']>, string> = {
  '<25k': '< ৳25,000',
  '25-50k': '৳25,000 – 50,000',
  '50-100k': '৳50,000 – 1,00,000',
  '100-250k': '৳1,00,000 – 2,50,000',
  '250k+': '৳2,50,000+',
};

export function KycDataPanel({ user }: { user: User }) {
  const { t } = useT();
  const fmt = useFmt();
  const k = user.kyc;
  const age = k.dateOfBirth ? Math.floor((Date.now() - new Date(k.dateOfBirth).getTime()) / (365.25 * 86_400_000)) : undefined;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card padding="md">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('adminA.kyc.identity')}</h4>
        <DetailList>
          <Row label={t('adminA.shared.idType')} value={k.idType === 'nid' ? t('adminA.shared.nid') : t('kyc.passport')} />
          <Row label={t('adminA.shared.idNumber')} value={k.idNumber ? fmt.digits(k.idNumber) : '—'} mono />
          <Row label={t('adminA.shared.dob')} value={k.dateOfBirth ? `${fmt.date(k.dateOfBirth, 'long')}${age !== undefined ? ` (${t('adminA.kyc.ageYears', { age: fmt.num(age) })})` : ''}` : '—'} />
          <Row label={t('adminA.shared.phone')} value={user.phone} mono />
          <Row label={t('adminA.shared.email')} value={user.email} />
          <Row label={t('adminA.shared.country')} value={<span className="flex items-center justify-end gap-1.5">{user.country}<Flag on={user.isNrb} label={t('adminA.shared.nrb')} tone="info" /></span>} />
          <Row label={t('kyc.tin')} value={k.tin ? fmt.digits(k.tin) : '—'} mono />
          <Row label={t('adminA.shared.termsSigned')} value={k.termsSignedAt ? fmt.dateTime(k.termsSignedAt) : '—'} />
        </DetailList>
      </Card>
      <Card padding="md">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('adminA.kyc.addressProfile')}</h4>
        <DetailList>
          <Row label={t('adminA.shared.address')} value={k.address ? `${k.address.line1}, ${k.address.upazila}, ${k.address.district}, ${k.address.division}${k.address.postcode ? ` ${fmt.digits(k.address.postcode)}` : ''}` : '—'} />
          <Row label={t('kyc.occupation')} value={k.occupation ?? '—'} />
          <Row label={t('kyc.incomeBand')} value={k.incomeBand ? fmt.digits(INCOME_LABEL[k.incomeBand]) : '—'} />
          <Row label={t('kyc.sourceOfFunds')} value={k.sourceOfFunds ?? '—'} />
          <Row label={t('kyc.pep')} value={<Flag on={k.pep} showOff label={k.pep ? t('common.yes') : t('common.no')} tone="danger" />} />
        </DetailList>
      </Card>
      <Card padding="md">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('kyc.steps.nominee')}</h4>
        {k.nominee ? (
          <DetailList>
            <Row label={t('kyc.nomineeName')} value={k.nominee.name} />
            <Row label={t('kyc.relation')} value={k.nominee.relation} />
            <Row label={t('adminA.shared.nid')} value={fmt.digits(k.nominee.nid)} mono />
            <Row label={t('kyc.sharePct')} value={fmt.pct(k.nominee.sharePct, 0)} />
            {k.nominee.phone && <Row label={t('adminA.shared.phone')} value={k.nominee.phone} mono />}
          </DetailList>
        ) : (
          <p className="text-sm text-text-3">{t('adminA.kyc.nomineeMissing')}</p>
        )}
      </Card>
      <Card padding="md">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('kyc.steps.payout')}</h4>
        {k.payout ? (
          <DetailList>
            <Row label={t('adminA.shared.type')} value={<Badge tone="neutral" size="sm">{k.payout.type === 'bank' ? t('adminA.kyc.bankAccount') : t(`payments.methods.${k.payout.type}`)}</Badge>} />
            <Row label={t('adminA.kyc.accountName')} value={k.payout.accountName} />
            <Row label={t('adminA.kyc.accountNumber')} value={fmt.digits(format.maskAccount(k.payout.accountNumber))} mono />
            {k.payout.bankName && <Row label={t('adminA.kyc.bank')} value={`${k.payout.bankName}${k.payout.branch ? `, ${k.payout.branch}` : ''}`} />}
            {k.payout.routingNumber && <Row label={t('adminA.kyc.routing')} value={fmt.digits(k.payout.routingNumber)} mono />}
          </DetailList>
        ) : (
          <p className="text-sm text-text-3">{t('adminA.kyc.payoutMissing')}</p>
        )}
      </Card>
      <Card padding="md" className="md:col-span-2">
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('kyc.steps.risk')}</h4>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={k.riskScore === undefined ? 'neutral' : k.riskScore >= 7 ? 'danger' : k.riskScore >= 5 ? 'warn' : 'success'} size="md" className="tabular">
            {t('adminA.shared.riskScore')}: {k.riskScore !== undefined ? `${fmt.num(k.riskScore)} / ${fmt.num(10)}` : '—'}
          </Badge>
          <span className="text-xs text-text-2">{k.riskScore === undefined ? t('adminA.kyc.riskNotAnswered') : k.riskScore >= 7 ? t('adminA.kyc.riskHigh') : k.riskScore >= 5 ? t('adminA.kyc.riskMedium') : t('adminA.kyc.riskLow')}</span>
        </div>
        {k.reviewNote && (
          <p className="mt-3 rounded-md bg-surface-2 px-3 py-2 text-xs text-text-2">
            <span className="font-medium text-text">{t('kyc.reviewNote')}: </span>
            {k.reviewNote}
          </p>
        )}
      </Card>
    </div>
  );
}
