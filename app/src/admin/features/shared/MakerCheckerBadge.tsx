// Maker-checker state of a payment relative to the configured threshold.

import { ShieldCheck, UserCheck, Users } from 'lucide-react';
import { Badge, Tooltip, type BadgeTone } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { needsChecker, type Money, type Payment } from '@/data';

export type MakerCheckerState = 'single' | 'awaiting_maker' | 'awaiting_checker' | 'complete' | 'not_applicable';

export function makerCheckerState(p: Pick<Payment, 'amount' | 'status' | 'verifiedBy' | 'checkedBy'>, threshold: Money): MakerCheckerState {
  const dual = needsChecker(p.amount, threshold);
  if (p.status === 'rejected' || p.status === 'refunded') return 'not_applicable';
  if (!dual) return 'single';
  if (p.status === 'verified') return 'complete';
  return p.verifiedBy ? 'awaiting_checker' : 'awaiting_maker';
}

export interface MakerCheckerBadgeProps {
  state: MakerCheckerState;
  makerName?: string;
  checkerName?: string;
  size?: 'sm' | 'md';
  /** Show the explanatory tooltip (default true) */
  tooltip?: boolean;
  className?: string;
}

export function MakerCheckerBadge({ state, makerName, checkerName, size = 'sm', tooltip = true, className }: MakerCheckerBadgeProps) {
  const { t } = useT();
  if (state === 'not_applicable') return null;
  const map: Record<Exclude<MakerCheckerState, 'not_applicable'>, { tone: BadgeTone; label: string; hint: string; icon: React.ReactNode; variant: 'soft' | 'solid' | 'outline' }> = {
    single: { tone: 'neutral', label: t('adminA.makerChecker.single'), hint: t('adminA.makerChecker.singleHint'), icon: <UserCheck />, variant: 'outline' },
    awaiting_maker: { tone: 'warn', label: t('adminA.makerChecker.awaitingMaker'), hint: t('adminA.makerChecker.awaitingMakerHint'), icon: <Users />, variant: 'soft' },
    awaiting_checker: { tone: 'info', label: t('adminA.makerChecker.awaitingChecker', { maker: makerName ?? '' }), hint: t('adminA.makerChecker.awaitingCheckerHint'), icon: <Users />, variant: 'solid' },
    complete: { tone: 'success', label: t('adminA.makerChecker.complete'), hint: t('adminA.makerChecker.completeHint', { maker: makerName ?? '—', checker: checkerName ?? '—' }), icon: <ShieldCheck />, variant: 'soft' },
  };
  const v = map[state];
  const badge = (
    <Badge tone={v.tone} variant={v.variant} size={size} icon={v.icon} className={className}>
      {v.label}
    </Badge>
  );
  if (!tooltip) return badge;
  return (
    <Tooltip content={v.hint}>
      <span className="inline-flex">{badge}</span>
    </Tooltip>
  );
}
