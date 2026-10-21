import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ShieldAlert } from 'lucide-react';
import { affiliate, type AffiliateRules, type ReferralTree, type User } from '@/data';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { NumberField } from '@/components/ui/NumberField';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { StatGrid } from '@/components/ui/StatGrid';
import { useT } from '@/i18n/useT';
import { useFmt, useResult } from '../shared/usePortal';

const TIER_TONE: Record<string, 'neutral' | 'gold' | 'accent' | 'brand'> = { Bronze: 'accent', Silver: 'neutral', Gold: 'gold' };

export function TierCard({ tree, rules }: { tree: ReferralTree; rules: AffiliateRules }) {
  const { t } = useT();
  const fmt = useFmt();
  const sorted = [...rules.tiers].sort((a, b) => a.minReferrals - b.minReferrals);
  const current = sorted.find((x) => x.name === tree.tier) ?? sorted[0];
  const next = sorted.find((x) => x.minReferrals > tree.qualified);
  const span = next ? next.minReferrals - current.minReferrals : 1;
  const progress = next ? ((tree.qualified - current.minReferrals) / span) * 100 : 100;
  return (
    <Card tone="brand">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-text-3">{t('portalC.affiliate.currentTier')}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{tree.tier}</p>
          <p className="text-sm text-text-2">{t('portalC.affiliate.multiplier', { x: fmt.digits(current.bonusMultiplier) })}</p>
        </div>
        <Badge tone={TIER_TONE[tree.tier] ?? 'brand'} variant="solid" icon={<Award className="size-3.5" />}>
          {t('portalC.affiliate.qualifiedCount', { n: tree.qualified })}
        </Badge>
      </div>
      <ProgressBar value={progress} tone="gold" className="mt-4" size="sm" />
      <p className="mt-2 text-xs text-text-2">
        {next ? t('portalC.affiliate.nextTier', { n: next.minReferrals - tree.qualified, tier: next.name }) : t('portalC.affiliate.topTier')}
      </p>
    </Card>
  );
}

export function BonusLedger({ tree }: { tree: ReferralTree }) {
  const { t } = useT();
  const fmt = useFmt();
  const clawed = tree.clawedBack;
  return (
    <Card>
      <h2 className="font-display text-base font-semibold">{t('affiliate.ledger')}</h2>
      <StatGrid
        className="mt-3"
        columns={2}
        size="sm"
        items={[
          { label: t('portalC.affiliate.earned'), value: fmt.money(tree.earned), tone: 'brand' },
          { label: t('portalC.affiliate.pending'), value: fmt.money(tree.pending) },
          { label: t('portalC.affiliate.available'), value: fmt.money(tree.available), tone: 'up' },
          { label: t('portalC.affiliate.paidOut'), value: fmt.money(tree.paid) },
          { label: t('portalC.affiliate.clawedBack'), value: fmt.money(clawed), tone: clawed ? 'down' : 'default' },
        ]}
      />
    </Card>
  );
}

export function PayoutForm({ user, tree }: { user: User; tree: ReferralTree }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const run = useResult();
  const [amount, setAmount] = useState<number | null>(tree.available >= 500 ? tree.available : null);
  const [busy, setBusy] = useState(false);
  const payout = user.kyc.payout;
  const accountLabel = payout
    ? `${t(`portalC.payoutTypes.${payout.type}`)} · ${payout.accountName} · ${payout.accountNumber.replace(/.(?=.{4})/g, '•')}${payout.bankName ? ` · ${payout.bankName}` : ''}`
    : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = affiliate.requestPayout(user.id, amount ?? undefined);
    setBusy(false);
    if (run(res, t('portalC.affiliate.requested'))) setAmount(null);
  };

  return (
    <Card as="section">
      <h2 className="font-display text-base font-semibold">{t('affiliate.requestPayout')}</h2>
      {!payout ? (
        <div className="mt-3 rounded-md border border-warn/40 bg-warn-soft p-3 text-sm text-text-2">
          {t('portalC.affiliate.noAccount')}{' '}
          <Link to="/settings" className="font-medium">
            {t('nav.settings')}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
          <NumberField
            label={t('portalC.affiliate.amount')}
            value={amount}
            onChange={setAmount}
            currency="BDT"
            min={500}
            max={tree.available}
            hint={`${t('portalC.affiliate.available')}: ${fmt.money(tree.available)} · ${t('portalC.affiliate.minPayout')}`}
          />
          <div className="rounded-md bg-surface-2 p-3 text-sm">
            <p className="text-xs font-medium text-text-3">{t('portalC.affiliate.payoutTo')}</p>
            <p className="mt-0.5 break-words text-text" dir={lang === 'bn' ? 'auto' : undefined}>
              {accountLabel}
            </p>
          </div>
          <Button type="submit" loading={busy} disabled={tree.available < 500 || !amount || amount < 500 || amount > tree.available}>
            {t('affiliate.requestPayout')}
          </Button>
        </form>
      )}
    </Card>
  );
}

export function RulesExplainer({ rules }: { rules: AffiliateRules }) {
  const { t } = useT();
  const fmt = useFmt();
  const tiers = [...rules.tiers].sort((a, b) => a.minReferrals - b.minReferrals);
  return (
    <Card tone="muted">
      <h2 className="font-display text-base font-semibold">{t('portalC.affiliate.rulesTitle')}</h2>
      <ul className="mt-3 space-y-2 text-sm text-text-2">
        <li>{t('portalC.affiliate.ruleInviter', { pct: fmt.digits(rules.inviterBonusPct) })}</li>
        <li>{t('portalC.affiliate.ruleInvitee', { pct: fmt.digits(rules.inviteeBonusPct) })}</li>
        {rules.requiresKycApproved && <li>{t('portalC.affiliate.ruleGate')}</li>}
        <li>{t('portalC.affiliate.ruleCap', { cap: fmt.money(rules.capPerReferral) })}</li>
        <li>{t('portalC.affiliate.ruleClawback', { days: rules.clawbackOnEarlyExitDays })}</li>
      </ul>
      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-text-3">{t('portalC.affiliate.tiers')}</p>
      <ul className="mt-1 space-y-1 text-sm">
        {tiers.map((tier) => (
          <li key={tier.name} className="flex items-center justify-between gap-2">
            <span className="font-medium">{tier.name}</span>
            <span className="tabular text-text-2">{t('portalC.affiliate.tierRow', { min: tier.minReferrals, mult: fmt.digits(tier.bonusMultiplier) })}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-xs text-text-3">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('portalC.affiliate.ruleFraud')}
      </p>
    </Card>
  );
}
