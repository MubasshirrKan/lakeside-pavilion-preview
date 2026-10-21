// Affiliate engine: overview, rules (read-only), referrals, fraud and payouts.

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag as FlagIcon, Gift, RefreshCw, ScanSearch, ShieldAlert, Undo2, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, KpiTile, Modal, Select, Tabs, Textarea, useToast, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { affiliate as affiliateApi, affiliateTier, currentAffiliateRules, format, usePlatform, type ID, type PayoutRequest, type Referral } from '@/data';
import { AuditTrail, BarList, InfoBanner, NoteModal, PageGate, QueueTable, RoleGate, Row, DetailList, Section, StatusChip, displayName, useActor, useFmt, useRunAction } from '../sharedB';

type Tab = 'overview' | 'rules' | 'referrals' | 'fraud' | 'payouts';
const FLAGS: Referral['fraudFlags'][number][] = ['self_referral', 'shared_device', 'shared_nid', 'velocity'];
const STATUSES: Referral['status'][] = ['pending', 'qualified', 'paid', 'clawed_back', 'flagged'];

export function AffiliateEngine() {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('overview');
  const s = usePlatform();
  const counts = useMemo(() => {
    const refs = Object.values(s.referrals);
    return { flagged: refs.filter((r) => r.status === 'flagged').length, requested: Object.values(s.payouts).filter((p) => p.status === 'requested').length, referrals: refs.length };
  }, [s.referrals, s.payouts]);
  return (
    <PageGate permission={['affiliate.manage', 'affiliate.flag', 'payouts.manage']} title={t('admin.affiliate')}>
      <PageHeader title={t('admin.affiliate')} subtitle={t('adminB.affiliate.subtitle')}>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'overview', label: t('adminB.affiliate.tabs.overview') },
            { value: 'rules', label: t('adminB.affiliate.tabs.rules') },
            { value: 'referrals', label: t('adminB.affiliate.tabs.referrals'), count: counts.referrals },
            { value: 'fraud', label: t('adminB.affiliate.tabs.fraud'), count: counts.flagged },
            { value: 'payouts', label: t('adminB.affiliate.tabs.payouts'), count: counts.requested },
          ]}
        />
      </PageHeader>
      {tab === 'overview' && <Overview />}
      {tab === 'rules' && <RulesView />}
      {tab === 'referrals' && <ReferralsTable />}
      {tab === 'fraud' && <FraudTab />}
      {tab === 'payouts' && <PayoutsTab />}
    </PageGate>
  );
}

// ---------- overview ----------

function Overview() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const rules = currentAffiliateRules(s);
  const data = useMemo(() => {
    const refs = Object.values(s.referrals);
    const byStatus = STATUSES.map((st) => ({ key: st, label: t(`status.${st}`), value: refs.filter((r) => r.status === st).length, tone: st === 'flagged' ? ('danger' as const) : st === 'paid' ? ('success' as const) : st === 'qualified' ? ('brand' as const) : ('neutral' as const) }));
    const paid = refs.filter((r) => r.status === 'paid').reduce((a, r) => a + (r.bonusInviter ?? 0) + (r.bonusInvitee ?? 0), 0);
    const pending = refs.filter((r) => r.status === 'qualified').reduce((a, r) => a + (r.bonusInviter ?? 0), 0);
    const payoutsPaid = Object.values(s.payouts).filter((p) => p.status === 'paid').reduce((a, p) => a + p.amount, 0);
    const payoutsQueued = Object.values(s.payouts).filter((p) => p.status === 'requested' || p.status === 'batched').reduce((a, p) => a + p.amount, 0);
    const byInviter = new Map<ID, { total: number; qualified: number }>();
    for (const r of refs) {
      const b = byInviter.get(r.inviterId) ?? { total: 0, qualified: 0 };
      b.total++;
      if (r.status === 'qualified' || r.status === 'paid') b.qualified++;
      byInviter.set(r.inviterId, b);
    }
    const top = Array.from(byInviter.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 8);
    const tiers = rules.tiers.map((tier) => ({ key: tier.name, label: tier.name, value: 0, hint: `≥ ${fmt.num(tier.minReferrals)} · ×${fmt.digits(tier.bonusMultiplier)}` }));
    for (const [, b] of byInviter) {
      const tier = affiliateTier(b.qualified, rules);
      const row = tiers.find((x) => x.key === tier.name);
      if (row) row.value++;
    }
    return { byStatus, paid, pending, payoutsPaid, payoutsQueued, top, tiers, inviters: byInviter.size, total: refs.length };
  }, [s.referrals, s.payouts, rules, t, fmt]);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t('adminB.affiliate.kpi.referrals')} value={fmt.num(data.total)} icon={<Gift />} size="sm" hint={t('adminB.affiliate.kpi.inviters', { n: fmt.num(data.inviters) })} />
        <KpiTile label={t('adminB.affiliate.kpi.bonusPaid')} value={fmt.money(data.paid, { short: true })} size="sm" hint={t('adminB.affiliate.kpi.payoutsPaid', { value: fmt.money(data.payoutsPaid, { short: true }) })} />
        <KpiTile label={t('adminB.affiliate.kpi.bonusPending')} value={fmt.money(data.pending, { short: true })} size="sm" hint={t('adminB.affiliate.kpi.payoutsQueued', { value: fmt.money(data.payoutsQueued, { short: true }) })} />
        <KpiTile label={t('adminB.affiliate.kpi.flagged')} value={fmt.num(data.byStatus.find((x) => x.key === 'flagged')?.value ?? 0)} size="sm" icon={<ShieldAlert />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title={t('adminB.affiliate.byStatus')}>
          <BarList items={data.byStatus} showPct />
        </Section>
        <Section title={t('adminB.affiliate.topReferrers')} subtitle={t('adminB.affiliate.topReferrersHint')}>
          <ol className="flex flex-col divide-y divide-line">
            {data.top.length === 0 && <li className="py-2 text-xs text-text-3">{t('common.noResults')}</li>}
            {data.top.map(([id, b], i) => {
              const u = s.users[id];
              return (
                <li key={id} className="flex items-center gap-3 py-2">
                  <span className="w-5 tabular text-xs text-text-3">{fmt.num(i + 1)}</span>
                  <Avatar name={u?.name ?? id} src={u?.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm text-text">{displayName(u, lang)}</span>
                  <Badge tone="brand" size="sm" className="tabular">
                    {fmt.num(b.total)}
                  </Badge>
                  <Badge tone="success" size="sm" variant="outline" className="tabular">
                    {fmt.num(b.qualified)}
                  </Badge>
                </li>
              );
            })}
          </ol>
        </Section>
        <Section title={t('adminB.affiliate.tierDistribution')}>
          <BarList items={data.tiers} />
        </Section>
      </div>
      <AuditTrail actionPrefix={['affiliate.', 'payout.']} initial={8} compact title={t('adminB.affiliate.auditTitle')} />
    </div>
  );
}

// ---------- rules ----------

function RulesView() {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const rules = currentAffiliateRules(s);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title={t('adminB.affiliate.rulesTitle', { version: fmt.num(rules.version) })} subtitle={t('adminB.affiliate.rulesSince', { date: fmt.date(rules.effectiveFrom) })} actions={<Link to="/admin/rules/affiliate"><Button size="sm" variant="secondary">{t('adminB.affiliate.editRules')}</Button></Link>}>
        <DetailList>
          <Row label={t('adminB.affiliate.rule.inviterPct')} value={fmt.pct(rules.inviterBonusPct, 1)} strong />
          <Row label={t('adminB.affiliate.rule.inviteePct')} value={fmt.pct(rules.inviteeBonusPct, 1)} strong />
          <Row label={t('adminB.affiliate.rule.cap')} value={fmt.money(rules.capPerReferral)} />
          <Row label={t('adminB.affiliate.rule.kyc')} value={rules.requiresKycApproved ? t('common.yes') : t('common.no')} />
          <Row label={t('adminB.affiliate.rule.clawback')} value={fmt.days(rules.clawbackOnEarlyExitDays)} />
        </DetailList>
        <InfoBanner tone="info">{t('adminB.affiliate.rulesReadOnly')}</InfoBanner>
      </Section>
      <Section title={t('adminB.affiliate.tiers')}>
        <ul className="flex flex-col divide-y divide-line">
          {rules.tiers.map((tier) => (
            <li key={tier.name} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="font-medium text-text">{tier.name}</span>
              <span className="text-text-2">{t('adminB.affiliate.tierFrom', { n: fmt.num(tier.minReferrals) })}</span>
              <Badge tone="gold" size="sm">
                ×{fmt.digits(tier.bonusMultiplier)}
              </Badge>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

// ---------- referrals ----------

function FlagBadges({ flags }: { flags: Referral['fraudFlags'] }) {
  const { t } = useT();
  if (!flags.length) return <span className="text-xs text-text-3">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Badge key={f} tone="danger" size="sm" icon={<FlagIcon />}>
          {t(`affiliate.fraud.${f}`)}
        </Badge>
      ))}
    </div>
  );
}

function useReferralActions() {
  const { t } = useT();
  const { actorId } = useActor();
  const run = useRunAction();
  const [flagTarget, setFlagTarget] = useState<ID | null>(null);
  const [flag, setFlag] = useState<Referral['fraudFlags'][number]>('self_referral');
  const [reason, setReason] = useState('');
  const [clearTarget, setClearTarget] = useState<ID | null>(null);
  const [clawTarget, setClawTarget] = useState<ID | null>(null);
  const modals = (
    <>
      <NoteModal open={clawTarget !== null} onClose={() => setClawTarget(null)} danger title={t('adminB.affiliate.clawbackTitle')} description={t('adminB.affiliate.clawbackHint')} confirmLabel={t('adminB.affiliate.clawback')} onConfirm={(note) => {
        if (clawTarget) run(affiliateApi.clawbackReferral(actorId, clawTarget, note), { title: t('adminB.affiliate.clawedBack') });
        setClawTarget(null);
      }} />
      <Modal
        open={flagTarget !== null}
        onClose={() => setFlagTarget(null)}
        title={t('adminB.affiliate.flagTitle')}
        description={t('adminB.affiliate.flagHint')}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFlagTarget(null)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={!reason.trim()} onClick={() => {
              if (!flagTarget) return;
              const res = run(affiliateApi.flagReferral(actorId, flagTarget, flag, reason.trim()), { title: t('adminB.affiliate.flagged') });
              if (res) { setFlagTarget(null); setReason(''); }
            }}>
              {t('adminB.affiliate.flag')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Select label={t('adminB.affiliate.flagKind')} value={flag} onChange={(v) => setFlag(v as Referral['fraudFlags'][number])} options={FLAGS.map((f) => ({ value: f, label: t(`affiliate.fraud.${f}`) }))} />
          <Textarea label={t('adminB.affiliate.reason')} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} required />
        </div>
      </Modal>
      <NoteModal open={clearTarget !== null} onClose={() => setClearTarget(null)} title={t('adminB.affiliate.clearTitle')} description={t('adminB.affiliate.clearHint')} confirmLabel={t('adminB.affiliate.clearFlags')} onConfirm={(note) => {
        if (clearTarget) run(affiliateApi.clearReferralFlags(actorId, clearTarget, note), { title: t('adminB.affiliate.cleared') });
        setClearTarget(null);
      }} />
    </>
  );
  return { modals, openFlag: setFlagTarget, openClear: setClearTarget, openClawback: setClawTarget };
}

function ReferralsTable() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const toast = useToast();
  const { modals, openFlag, openClear, openClawback } = useReferralActions();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | Referral['status']>('');
  const canFlag = can('affiliate.flag');
  const canManage = can('affiliate.manage');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(s.referrals)
      .filter((r) => (!status || r.status === status) && (!needle || (s.users[r.inviterId]?.name ?? '').toLowerCase().includes(needle) || (s.users[r.inviteeId]?.name ?? '').toLowerCase().includes(needle) || r.id.includes(needle)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [s.referrals, s.users, q, status]);

  const columns: Column<Referral>[] = [
    {
      key: 'inviter',
      header: t('adminB.affiliate.col.inviter'),
      cell: (r) => {
        const u = s.users[r.inviterId];
        return (
          <div className="flex items-center gap-2">
            <Avatar name={u?.name ?? r.inviterId} src={u?.avatarUrl} size="xs" />
            <span className="truncate text-sm">{displayName(u, lang)}</span>
          </div>
        );
      },
    },
    {
      key: 'invitee',
      header: t('adminB.affiliate.col.invitee'),
      cell: (r) => {
        const u = s.users[r.inviteeId];
        return (
          <div className="flex flex-col">
            <span className="text-sm">{u ? format.anonymiseName(u.name) : r.inviteeId}</span>
            <span className="text-2xs text-text-3">{u ? format.maskPhone(u.phone) : ''}</span>
          </div>
        );
      },
    },
    { key: 'kyc', header: t('adminB.affiliate.col.kyc'), hideBelow: 'md', align: 'center', cell: (r) => <Badge tone={r.inviteeKycApproved ? 'success' : 'neutral'} size="sm" variant={r.inviteeKycApproved ? 'soft' : 'outline'}>{r.inviteeKycApproved ? t('status.approved') : t('status.pending')}</Badge> },
    {
      key: 'purchase',
      header: t('adminB.affiliate.col.firstPurchase'),
      hideBelow: 'lg',
      cell: (r) => {
        const o = r.firstPurchaseOrderId ? s.orders[r.firstPurchaseOrderId] : undefined;
        return o ? <span className="tabular text-xs">{fmt.money(o.subtotal)} · {fmt.date(o.createdAt, 'short')}</span> : <span className="text-xs text-text-3">—</span>;
      },
    },
    { key: 'bonus', header: t('adminB.affiliate.col.bonus'), align: 'right', numeric: true, cell: (r) => (r.bonusInviter !== undefined ? <div className="flex flex-col items-end tabular text-xs"><span>{fmt.money(r.bonusInviter)}</span><span className="text-text-3">+{fmt.money(r.bonusInvitee ?? 0)}</span></div> : <span className="text-xs text-text-3">—</span>) },
    { key: 'status', header: t('adminB.affiliate.col.status'), cell: (r) => <StatusChip status={r.status} size="sm" /> },
    { key: 'flags', header: t('adminB.affiliate.col.flags'), hideBelow: 'sm', cell: (r) => <FlagBadges flags={r.fraudFlags} /> },
    { key: 'created', header: t('adminB.affiliate.col.created'), hideBelow: 'lg', sortable: true, sortValue: (r) => r.createdAt, cell: (r) => fmt.date(r.createdAt) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (r) => (
        <div className="flex justify-end gap-1">
          {(r.status === 'qualified' || r.status === 'paid' || r.status === 'flagged') && (
            <Button size="xs" variant="ghost" className="text-danger" disabled={!canManage} icon={<Undo2 />} onClick={() => openClawback(r.id)} title={r.clawbackReason}>{t('adminB.affiliate.clawback')}</Button>
          )}
          {r.fraudFlags.length > 0 || r.status === 'flagged' ? (
            <Button size="xs" variant="ghost" disabled={!canFlag} onClick={() => openClear(r.id)}>{t('adminB.affiliate.clearFlags')}</Button>
          ) : (
            <Button size="xs" variant="ghost" className="text-danger" disabled={!canFlag || r.status === 'clawed_back'} icon={<FlagIcon />} onClick={() => openFlag(r.id)}>{t('adminB.affiliate.flag')}</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <RoleGate permission={['affiliate.manage', 'affiliate.flag']} match="any">{null}</RoleGate>
      <QueueTable<Referral>
        title={t('adminB.affiliate.tabs.referrals')}
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminB.affiliate.search') }}
        filters={<Select size="sm" aria-label={t('adminB.affiliate.col.status')} value={status} onChange={(v) => setStatus(v as '' | Referral['status'])} options={[{ value: '', label: t('common.all') }, ...STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))]} />}
        toolbarActions={
          <Button size="sm" variant="secondary" icon={<RefreshCw />} disabled={!can('affiliate.manage')} onClick={() => {
            const n = run(affiliateApi.requalifyPending(actorId));
            if (n !== undefined) toast.success(t('adminB.affiliate.requalified', { n: fmt.num(n) }));
          }}>
            {t('adminB.affiliate.requalify')}
          </Button>
        }
        emptyTitle={t('adminB.affiliate.emptyReferrals')}
      />
      {status === 'clawed_back' && <InfoBanner tone="info">{t('adminB.affiliate.clawbackInfo')}</InfoBanner>}
      {modals}
    </div>
  );
}

// ---------- fraud ----------

function FraudTab() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const toast = useToast();
  const { modals, openClear } = useReferralActions();
  const flagged = useMemo(() => Object.values(s.referrals).filter((r) => r.status === 'flagged' || r.fraudFlags.length > 0).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [s.referrals]);
  const byFlag = FLAGS.map((f) => ({ key: f, label: t(`affiliate.fraud.${f}`), value: flagged.filter((r) => r.fraudFlags.includes(f)).length, tone: 'danger' as const }));
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col gap-4">
        <Section title={t('adminB.affiliate.fraudScan')} subtitle={t('adminB.affiliate.fraudScanHint')}>
          <RoleGate permission="affiliate.flag">
            <Button icon={<ScanSearch />} disabled={!can('affiliate.flag')} onClick={() => {
              const n = run(affiliateApi.runFraudScan(actorId));
              if (n !== undefined) toast.success(t('adminB.affiliate.scanDone', { n: fmt.num(n) }));
            }}>
              {t('adminB.affiliate.runScan')}
            </Button>
          </RoleGate>
          <ul className="flex flex-col gap-1 text-xs text-text-2">
            {FLAGS.map((f) => (
              <li key={f}>
                <span className="font-medium text-text">{t(`affiliate.fraud.${f}`)}</span>: {t(`adminB.affiliate.fraudRules.${f}`)}
              </li>
            ))}
          </ul>
        </Section>
        <Section title={t('adminB.affiliate.byFlag')}>
          <BarList items={byFlag} />
        </Section>
      </div>
      <Section title={t('adminB.affiliate.flaggedList', { n: fmt.num(flagged.length) })} padding="sm">
        {flagged.length === 0 && <p className="px-2 py-6 text-center text-sm text-text-3">{t('adminB.affiliate.noFlagged')}</p>}
        <ul className="divide-y divide-line">
          {flagged.map((r) => {
            const inviter = s.users[r.inviterId];
            const invitee = s.users[r.inviteeId];
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-2 py-3">
                <Avatar name={inviter?.name ?? r.inviterId} src={inviter?.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-text">
                    {displayName(inviter, lang)} <span className="text-text-3">→</span> {invitee ? format.anonymiseName(invitee.name) : r.inviteeId}
                  </p>
                  <p className="text-2xs text-text-3">
                    {fmt.date(r.createdAt)} · {invitee ? format.maskPhone(invitee.phone) : ''}
                  </p>
                </div>
                <FlagBadges flags={r.fraudFlags} />
                <StatusChip status={r.status} size="sm" />
                <Button size="xs" variant="secondary" disabled={!can('affiliate.flag')} onClick={() => openClear(r.id)}>{t('adminB.affiliate.clearFlags')}</Button>
              </li>
            );
          })}
        </ul>
      </Section>
      {modals}
    </div>
  );
}

// ---------- payouts ----------

function PayoutsTab() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('payouts.manage');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<'' | PayoutRequest['status']>('');
  const [rejectId, setRejectId] = useState<ID | null>(null);
  const [paidBatch, setPaidBatch] = useState<string | null>(null);

  const rows = useMemo(() => Object.values(s.payouts).filter((p) => !status || p.status === status).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)), [s.payouts, status]);
  const batches = useMemo(() => {
    const m = new Map<string, { id: string; count: number; total: number; batched: number; paid: number }>();
    for (const p of Object.values(s.payouts)) {
      if (!p.batchId) continue;
      const b = m.get(p.batchId) ?? { id: p.batchId, count: 0, total: 0, batched: 0, paid: 0 };
      b.count++;
      b.total += p.amount;
      if (p.status === 'batched') b.batched++;
      if (p.status === 'paid') b.paid++;
      m.set(p.batchId, b);
    }
    return Array.from(m.values()).sort((a, b) => b.id.localeCompare(a.id));
  }, [s.payouts]);

  const columns: Column<PayoutRequest>[] = [
    {
      key: 'user',
      header: t('adminB.affiliate.col.user'),
      cell: (p) => {
        const u = s.users[p.userId];
        return (
          <div className="flex items-center gap-2">
            <Avatar name={u?.name ?? p.userId} src={u?.avatarUrl} size="xs" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm">{displayName(u, lang)}</span>
              <span className="text-2xs text-text-3">{u?.kyc.payout ? `${u.kyc.payout.type} · ${format.maskAccount(u.kyc.payout.accountNumber)}` : t('adminB.affiliate.noPayoutAccount')}</span>
            </div>
          </div>
        );
      },
    },
    { key: 'amount', header: t('adminB.affiliate.col.amount'), align: 'right', numeric: true, sortable: true, sortValue: (p) => p.amount, cell: (p) => <span className="tabular font-medium">{fmt.money(p.amount)}</span> },
    { key: 'requested', header: t('adminB.affiliate.col.requested'), hideBelow: 'md', sortable: true, sortValue: (p) => p.requestedAt, cell: (p) => fmt.dateTime(p.requestedAt) },
    { key: 'status', header: t('adminB.affiliate.col.status'), cell: (p) => <StatusChip status={p.status} size="sm" /> },
    { key: 'batch', header: t('adminB.affiliate.col.batch'), hideBelow: 'lg', cell: (p) => <span className="font-mono text-2xs">{p.batchId ?? '—'}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (p) => (p.status === 'requested' || p.status === 'batched') && manage ? <Button size="xs" variant="ghost" className="text-danger" onClick={() => setRejectId(p.id)}>{t('common.reject')}</Button> : null,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <RoleGate permission="payouts.manage">{null}</RoleGate>
      <QueueTable<PayoutRequest>
        title={t('adminB.affiliate.payoutRequests')}
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        selectable={manage}
        selected={selected}
        onSelectedChange={setSelected}
        isSelectable={(p) => p.status === 'requested'}
        filters={<Select size="sm" aria-label={t('adminB.affiliate.col.status')} value={status} onChange={(v) => setStatus(v as '' | PayoutRequest['status'])} options={[{ value: '', label: t('common.all') }, ...(['requested', 'batched', 'paid', 'rejected'] as const).map((v) => ({ value: v, label: t(`status.${v}`) }))]} />}
        bulkActions={(keys) => (
          <Button size="xs" icon={<Wallet />} onClick={() => {
            const res = run(affiliateApi.createPayoutBatch(actorId, keys), { title: t('adminB.affiliate.batchCreated') });
            if (res) setSelected(new Set());
          }}>
            {t('adminB.affiliate.createBatch', { n: fmt.num(keys.length) })}
          </Button>
        )}
        emptyTitle={t('adminB.affiliate.noPayouts')}
      />
      <Section title={t('adminB.affiliate.batches')} subtitle={t('adminB.affiliate.batchesHint')} padding="sm">
        {batches.length === 0 && <p className="px-2 py-4 text-sm text-text-3">{t('adminB.affiliate.noBatches')}</p>}
        <ul className="divide-y divide-line">
          {batches.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 px-2 py-2 text-sm">
              <span className="font-mono text-xs text-text">{b.id}</span>
              <Badge tone="neutral" size="sm" className="tabular">{t('adminB.affiliate.batchCount', { n: fmt.num(b.count) })}</Badge>
              <span className="tabular font-medium">{fmt.money(b.total)}</span>
              <span className="ml-auto flex items-center gap-2">
                {b.batched > 0 ? <Badge tone="warn" size="sm">{t('adminB.affiliate.batchPending', { n: fmt.num(b.batched) })}</Badge> : <Badge tone="success" size="sm">{t('status.paid')}</Badge>}
                {b.batched > 0 && manage && <Button size="xs" onClick={() => setPaidBatch(b.id)}>{t('adminB.affiliate.markPaid')}</Button>}
              </span>
            </li>
          ))}
        </ul>
      </Section>
      <NoteModal open={rejectId !== null} onClose={() => setRejectId(null)} danger title={t('adminB.affiliate.rejectPayout')} confirmLabel={t('common.reject')} onConfirm={(note) => {
        if (rejectId) run(affiliateApi.rejectPayout(actorId, rejectId, note), { title: t('adminB.affiliate.payoutRejected') });
        setRejectId(null);
      }} />
      <NoteModal open={paidBatch !== null} onClose={() => setPaidBatch(null)} required={false} title={t('adminB.affiliate.markPaidTitle', { id: paidBatch ?? '' })} description={t('adminB.affiliate.markPaidHint')} confirmLabel={t('adminB.affiliate.markPaid')} onConfirm={(note) => {
        if (paidBatch) run(affiliateApi.markBatchPaid(actorId, paidBatch, note || undefined), { title: t('adminB.affiliate.batchPaid') });
        setPaidBatch(null);
      }} />
    </div>
  );
}
