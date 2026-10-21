import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardList, CreditCard, ShieldCheck } from 'lucide-react';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { useT } from '@/i18n/useT';
import { selectPayments, usePlatform, type Portfolio } from '@/data';
import type { User } from '@/data/types';
import { useFmt } from '@/portal/lib/dataAdapter';

export function PendingItems({ user, portfolio }: { user: User; portfolio: Portfolio }) {
  const { t } = useT();
  const f = useFmt();
  const s = usePlatform();
  const payments = selectPayments(s, user.id).filter((p) => p.status === 'awaiting_verification');
  const orders = portfolio.pendingOrders;
  const kycDone = user.kyc.status === 'approved' && user.registrationStatus === 'approved';

  const rows: { key: string; icon: React.ReactNode; title: string; sub?: string; status: string; to: string }[] = [];
  if (!kycDone) rows.push({ key: 'kyc', icon: <ShieldCheck className="size-4" />, title: t('kyc.title'), sub: user.registrationStatus !== 'approved' && user.kyc.status === 'approved' ? t('portalA.dash.kyc.regPendingTitle') : undefined, status: user.kyc.status, to: '/register' });
  for (const p of payments) rows.push({ key: p.id, icon: <CreditCard className="size-4" />, title: `${t('portalA.dash.paymentOf', { amount: f.money(p.amount) })}`, sub: `${t(`portalA.dash.method.${p.method}`)} · ${f.relative(p.submittedAt)}`, status: p.status, to: `/payments/${p.id}` });
  for (const o of orders) rows.push({ key: o.id, icon: <ClipboardList className="size-4" />, title: t('portalA.dash.orderOf', { amount: f.money(o.total) }), sub: `${f.digits(o.lines.reduce((a, l) => a + l.shares, 0))} ${t('trading.shares').toLowerCase()} · ${f.relative(o.createdAt)}`, status: o.status, to: `/orders/${o.id}` });

  return (
    <Card padding="md">
      <CardHeader title={t('portalA.dash.pending')} subtitle={rows.length ? t('portalA.dash.pendingHint', { n: f.digits(rows.length) }) : t('portalA.dash.pendingNone')} />
      {rows.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key}>
              <Link to={r.to} className="flex items-center gap-3 py-2.5 hover:no-underline">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2">{r.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{r.title}</p>
                  {r.sub && <p className="truncate text-xs text-text-3">{r.sub}</p>}
                </div>
                <Badge tone={statusTone(r.status)} size="sm">
                  {t(`status.${r.status}`)}
                </Badge>
                <ChevronRight className="size-4 text-text-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
