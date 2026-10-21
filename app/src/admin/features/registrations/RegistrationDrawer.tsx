// Registration detail drawer: profile, referral source, KYC summary and the
// approve / reject decision.

import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Avatar, Badge, Button } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { kyc as kycActions, usePlatform, type User } from '@/data';
import { AuditTrail, DecisionPanel, DetailList, Flag, ReviewDrawer, Row, StatusChip, personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';

export interface RegistrationDrawerProps {
  user?: User;
  open: boolean;
  onClose: () => void;
  /** Called after a decision so the page can move to the next record. */
  onDecided?: (user: User, decision: 'approve' | 'reject') => void;
}

export function RegistrationDrawer({ user, open, onClose, onDecided }: RegistrationDrawerProps) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  if (!user) return null;
  const referrer = user.referredBy ? s.users[user.referredBy] : undefined;
  const referral = Object.values(s.referrals).find((r) => r.inviteeId === user.id);
  const pending = user.registrationStatus === 'pending';
  const allowed = can('registrations.review');

  const decide = (decision: 'approve' | 'reject', note: string) => {
    if (!staffId) return;
    const res = kycActions.reviewRegistration(staffId, user.id, decision, note || undefined);
    const data = run(res, { title: decision === 'approve' ? t('adminA.registrations.approvedToast', { name: user.name }) : t('adminA.registrations.rejectedToast', { name: user.name }), description: decision === 'approve' ? t('adminA.registrations.welcomeSent') : undefined });
    if (data) onDecided?.(user, decision);
  };

  return (
    <ReviewDrawer
      open={open}
      onClose={onClose}
      title={lang === 'bn' && user.nameBn ? user.nameBn : user.name}
      subtitle={<span className="font-mono text-xs">{user.id}</span>}
      meta={<StatusChip status={user.registrationStatus} size="sm" />}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Link to={`/admin/kyc/${user.id}`} className="text-sm">
            <Button variant="ghost" size="sm" iconRight={<ExternalLink />}>
              {t('adminA.registrations.openKyc')}
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('common.close')}
          </Button>
        </div>
      }
    >
      <div className="flex items-center gap-3">
        <Avatar name={user.name} src={user.avatarUrl} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-text">{user.name}</p>
          {user.nameBn && <p className="truncate text-sm text-text-2">{user.nameBn}</p>}
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Flag on={user.isNrb} label={t('adminA.shared.nrb')} tone="info" />
            <Flag on={user.kyc.pep} label={t('adminA.shared.pep')} tone="danger" />
            <Badge tone="neutral" size="sm">
              {user.country}
            </Badge>
          </div>
        </div>
      </div>

      <section>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('adminA.registrations.profile')}</h4>
        <DetailList>
          <Row label={t('adminA.shared.phone')} value={user.phone} mono />
          <Row label={t('adminA.shared.email')} value={user.email} />
          <Row label={t('adminA.shared.language')} value={user.lang === 'bn' ? t('common.bangla') : t('common.english')} />
          <Row label={t('common.currency')} value={user.currency} />
          <Row label={t('adminA.registrations.registeredAt')} value={fmt.dateTime(user.createdAt)} />
          <Row label={t('adminA.shared.twoFactor')} value={user.twoFactor ? t('common.yes') : t('common.no')} />
        </DetailList>
      </section>

      <section>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('adminA.registrations.referral')}</h4>
        <DetailList>
          <Row label={t('adminA.registrations.referredBy')} value={referrer ? `${personName(s, referrer.id, lang)} (${referrer.referralCode})` : t('adminA.registrations.direct')} />
          <Row label={t('adminA.registrations.ownCode')} value={user.referralCode} mono />
          {referral && <Row label={t('adminA.registrations.referralStatus')} value={<StatusChip status={referral.status} size="sm" />} />}
          {referral && referral.fraudFlags.length > 0 && (
            <Row
              label={t('adminA.registrations.fraudFlags')}
              value={
                <span className="flex flex-wrap justify-end gap-1">
                  {referral.fraudFlags.map((f) => (
                    <Badge key={f} tone="danger" size="sm">
                      {t(`adminA.registrations.flags.${f}`)}
                    </Badge>
                  ))}
                </span>
              }
            />
          )}
        </DetailList>
      </section>

      <section>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-3">{t('adminA.registrations.kycSummary')}</h4>
        <DetailList>
          <Row label={t('adminA.shared.kycStatus')} value={<StatusChip status={user.kyc.status} size="sm" />} />
          <Row label={t('adminA.shared.kycLevel')} value={t(`kyc.level${user.kyc.level}`)} />
          <Row label={t('adminA.shared.idType')} value={user.kyc.idType === 'nid' ? t('adminA.shared.nid') : t('kyc.passport')} />
          <Row label={t('adminA.shared.submittedAt')} value={user.kyc.submittedAt ? fmt.dateTime(user.kyc.submittedAt) : '—'} />
          <Row label={t('adminA.shared.riskScore')} value={user.kyc.riskScore !== undefined ? fmt.num(user.kyc.riskScore) : '—'} />
        </DetailList>
      </section>

      {pending ? (
        allowed ? (
          <DecisionPanel
            resetKey={user.id}
            options={[
              { key: 'approve', label: t('common.approve'), tone: 'success' },
              { key: 'reject', label: t('common.reject'), tone: 'danger', requiresNote: true },
            ]}
            onDecide={(k, note) => decide(k as 'approve' | 'reject', note)}
            notePlaceholder={t('adminA.registrations.notePlaceholder')}
          />
        ) : (
          <p className="text-xs text-text-3">{t('adminA.shared.noPermission', { role: '', permission: 'registrations.review' })}</p>
        )
      ) : (
        <p className="text-sm text-text-2">{t('adminA.registrations.alreadyDecided', { status: t(`status.${user.registrationStatus}`) })}</p>
      )}

      <AuditTrail targetType="user" targetId={user.id} compact initial={6} />
    </ReviewDrawer>
  );
}
