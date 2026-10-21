import { Link } from 'react-router-dom';
import { ArrowRight, ShieldAlert, ShieldCheck, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import { canTrade } from '@/data';
import type { User } from '@/data/types';

export function KycBanner({ user }: { user: User }) {
  const { t } = useT();
  if (canTrade(user)) return null;
  const s = user.kyc.status;
  const inReview = s === 'submitted' || s === 'under_review';
  const approvedKycPendingReg = s === 'approved' && user.registrationStatus !== 'approved';
  const Icon = inReview || approvedKycPendingReg ? Clock : s === 'rejected' ? ShieldAlert : ShieldCheck;
  const tone = s === 'rejected' ? 'border-danger/40 bg-danger-soft' : inReview || approvedKycPendingReg ? 'border-info/40 bg-info-soft' : 'border-warn/40 bg-warn-soft';
  const title = approvedKycPendingReg ? t('portalA.dash.kyc.regPendingTitle') : t(`portalA.dash.kyc.title.${s}`);
  const desc = approvedKycPendingReg ? t('portalA.dash.kyc.regPendingDesc') : t(`portalA.dash.kyc.desc.${s}`);
  const cta = s === 'draft' ? t('portalA.dash.kyc.ctaStart') : s === 'needs_changes' ? t('portalA.dash.kyc.ctaFix') : t('portalA.dash.kyc.ctaStatus');
  return (
    <div role="status" className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${tone}`}>
      <Icon className="size-5 shrink-0 text-text-2" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{title}</p>
        <p className="text-xs text-text-2">{desc}</p>
      </div>
      <Link to="/register" className="hover:no-underline">
        <Button size="sm" variant="secondary" iconRight={<ArrowRight />} fullWidth>
          {cta}
        </Button>
      </Link>
    </div>
  );
}
