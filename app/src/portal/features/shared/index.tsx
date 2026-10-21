// Small shared pieces used across Portal B pages.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info, Lock, ShieldAlert } from 'lucide-react';
import { Badge, Button, Skeleton, SkeletonCard, statusTone, type BadgeTone } from '@/components/ui';
import { useT } from '@/i18n/useT';
import type { LotMaturityState } from '@/data';
import { cn } from '@/lib/cn';

/** Status chip using the shared statusTone map + i18n status labels. */
export function StatusChip({ status, size = 'md', className }: { status: string; size?: 'sm' | 'md'; className?: string }) {
  const { t } = useT();
  return (
    <Badge tone={statusTone(status)} size={size} dot className={className}>
      {t(`status.${status}`)}
    </Badge>
  );
}

/** Lot lock-state badge: locked / penalty X% / free. */
export function LotStateBadge({ state, penaltyPct, size = 'md' }: { state: LotMaturityState; penaltyPct: number; size?: 'sm' | 'md' }) {
  const { t } = useT();
  const tone: BadgeTone = state === 'locked' ? 'danger' : state === 'penalty' ? 'warn' : 'success';
  const label = state === 'locked' ? t('portalB.lot.locked') : state === 'penalty' ? t('portalB.lot.penalty', { pct: penaltyPct }) : t('portalB.lot.free');
  return (
    <Badge tone={tone} size={size} icon={state === 'locked' ? <Lock /> : undefined}>
      {label}
    </Badge>
  );
}

/** One-line risk note under any projection. */
export function RiskNote({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <p className={cn('flex items-start gap-1.5 text-xs text-text-3', className)}>
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{t('portalB.common.riskNote')}</span>
    </p>
  );
}

/** Banner shown when the user cannot trade (KYC/registration) or a property is frozen. */
export function TradingGate({ reason, className }: { reason: 'kyc' | 'frozen' | 'kycLevel2'; className?: string }) {
  const { t } = useT();
  const isKyc = reason !== 'frozen';
  return (
    <div role="status" className={cn('flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center', isKyc ? 'border-warn/40 bg-warn-soft/60' : 'border-danger/30 bg-danger-soft/60', className)}>
      <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface [&>svg]:size-4', isKyc ? 'text-warn' : 'text-danger')} aria-hidden>
        {isKyc ? <ShieldAlert /> : <AlertTriangle />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{reason === 'kyc' ? t('portalB.gate.kycTitle') : reason === 'kycLevel2' ? t('portalB.gate.kyc2Title') : t('portalB.gate.frozenTitle')}</p>
        <p className="text-xs text-text-2">{reason === 'kyc' ? t('portalB.gate.kycBody') : reason === 'kycLevel2' ? t('portalB.gate.kyc2Body') : t('portalB.gate.frozenBody')}</p>
      </div>
      {isKyc && (
        <Link to="/settings" className="shrink-0">
          <Button size="sm" variant="secondary">{t('portalB.gate.completeKyc')}</Button>
        </Link>
      )}
    </div>
  );
}

/** Loading placeholder for a whole page. */
export function PageLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-8 w-48 rounded-sm" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

/** Definition list row for summaries. */
export function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 text-sm', className)}>
      <dt className="text-text-3">{label}</dt>
      <dd className={cn('tabular text-right', strong ? 'font-semibold text-text' : 'text-text')}>{value}</dd>
    </div>
  );
}

/** Pre-formatted statement that only management is the counterparty. */
export function CounterpartyNote({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <p className={cn('rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs text-text-2', className)}>
      {t('portalB.trade.counterparty')}
    </p>
  );
}
