import { Link } from 'react-router-dom';
import { ArrowRight, Landmark, ShieldCheck, Trophy, UserRound } from 'lucide-react';
import { auth, format, type User } from '@/data';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { useT } from '@/i18n/useT';
import { useFmt, useResult } from '../shared/usePortal';

export function PayoutAccountCard({ user }: { user: User }) {
  const { t } = useT();
  const p = user.kyc.payout;
  return (
    <Card as="section">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold">
          <Landmark className="size-4 text-brand" aria-hidden />
          {t('kyc.steps.payout')}
        </h2>
        <Badge tone={statusTone(user.kyc.status)} size="sm">
          {t(`status.${user.kyc.status}`)}
        </Badge>
      </div>
      {p ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-text-3">{t('portalC.settings.accountType')}</dt>
          <dd className="font-medium">{t(`portalC.payoutTypes.${p.type}`)}</dd>
          <dt className="text-text-3">{t('portalC.settings.accountName')}</dt>
          <dd className="font-medium">{p.accountName}</dd>
          <dt className="text-text-3">{t('portalC.settings.accountNumber')}</dt>
          <dd className="font-mono">{format.maskAccount(p.accountNumber)}</dd>
          {p.bankName && (
            <>
              <dt className="text-text-3">{t('portalC.settings.bank')}</dt>
              <dd>
                {p.bankName}
                {p.branch ? `, ${p.branch}` : ''}
              </dd>
            </>
          )}
        </dl>
      ) : (
        <p className="mt-3 text-sm text-text-3">{t('portalC.settings.noPayout')}</p>
      )}
      <Link to="/register" className="mt-4 inline-flex items-center gap-1 text-sm font-medium">
        {t('portalC.settings.updateInKyc')}
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </Card>
  );
}

export function NomineeCard({ user }: { user: User }) {
  const { t } = useT();
  const fmt = useFmt();
  const n = user.kyc.nominee;
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <UserRound className="size-4 text-brand" aria-hidden />
        {t('kyc.steps.nominee')}
      </h2>
      {n ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-text-3">{t('kyc.nomineeName')}</dt>
          <dd className="font-medium">{n.name}</dd>
          <dt className="text-text-3">{t('kyc.relation')}</dt>
          <dd>{n.relation}</dd>
          <dt className="text-text-3">{t('kyc.sharePct')}</dt>
          <dd className="tabular">{fmt.pct(n.sharePct, 0)}</dd>
          <dt className="text-text-3">NID</dt>
          <dd className="font-mono">{format.maskAccount(n.nid)}</dd>
        </dl>
      ) : (
        <p className="mt-3 text-sm text-text-3">{t('portalC.settings.noNominee')}</p>
      )}
      <Link to="/register" className="mt-4 inline-flex items-center gap-1 text-sm font-medium">
        {t('portalC.settings.updateInKyc')}
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </Card>
  );
}

export function LeaderboardCard({ user }: { user: User }) {
  const { t } = useT();
  const run = useResult();
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <Trophy className="size-4 text-brand" aria-hidden />
        {t('nav.leaderboard')}
      </h2>
      <p className="mt-1 text-sm text-text-3">{t('leaderboard.privacy')}</p>
      <div className="mt-3">
        <Switch labelFirst checked={user.leaderboardOptOut} onChange={(v) => run(auth.updateProfile(user.id, { leaderboardOptOut: v }), t('portalC.settings.saved'))} label={t('leaderboard.optOut')} description={t('portalC.leaderboard.optOutHint')} />
      </div>
    </Card>
  );
}

export function SecurityLinkCard({ user }: { user: User }) {
  const { t } = useT();
  return (
    <Card as="section" tone="muted">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold">{t('nav.security')}</h2>
          <p className="text-sm text-text-3">
            {t('user.twoFactor')}: {user.twoFactor ? <span className="font-medium text-success">{t('portalC.security.on')}</span> : <span className="font-medium text-warn">{t('portalC.security.off')}</span>}
          </p>
        </div>
        <Link to="/settings/security">
          <Button variant="secondary" size="sm" iconRight={<ArrowRight />}>
            {t('portalC.settings.manage')}
          </Button>
        </Link>
      </div>
    </Card>
  );
}
