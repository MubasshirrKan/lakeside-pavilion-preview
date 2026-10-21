// Staff & roles: staff table with role change, suspend/reactivate, create, and
// the permission matrix derived from `can`.

import { useMemo, useState } from 'react';
import { Check, KeyRound, Plus, ShieldOff, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, ConfirmModal, Input, Modal, Select, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { ALL_ADMIN_ROLES, admin as adminApi, can, permissionsOf, usePlatform, type AdminRole, type Permission, type User } from '@/data';
import { AuditTrail, InfoBanner, PageGate, QueueTable, Section, StatusChip, displayName, useActor, useFmt, useRunAction } from '../sharedB';

const ALL_PERMISSIONS: Permission[] = permissionsOf('super_admin').sort();

export function StaffRoles() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can: canDo } = useActor();
  const run = useRunAction();
  const manage = canDo('staff.manage');
  const [q, setQ] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<User | null>(null);
  const [form, setForm] = useState({ name: '', nameBn: '', email: '', phone: '', adminRole: 'support' as AdminRole });

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(s.staff).filter((u) => !needle || u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle) || (u.adminRole ?? '').includes(needle)).sort((a, b) => a.name.localeCompare(b.name));
  }, [s.staff, q]);
  const byRole = useMemo(() => ALL_ADMIN_ROLES.map((r) => ({ role: r, n: Object.values(s.staff).filter((u) => u.adminRole === r).length })), [s.staff]);

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: t('adminB.staff.col.name'),
      sortable: true,
      sortValue: (u) => u.name,
      cell: (u) => (
        <div className="flex items-center gap-2">
          <Avatar name={u.name} src={u.avatarUrl} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-text">{displayName(u, lang)}{u.id === actorId && <Badge tone="brand" size="sm" className="ml-2">{t('adminB.staff.you')}</Badge>}</span>
            <span className="truncate text-2xs text-text-3">{u.email} · {u.phone}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: t('adminB.staff.col.role'),
      cell: (u) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Select size="sm" aria-label={t('adminB.staff.col.role')} value={u.adminRole ?? 'support'} disabled={!manage} onChange={(v) => run(adminApi.updateStaffRole(actorId, u.id, v as AdminRole), { title: t('adminB.staff.roleUpdated') })} options={ALL_ADMIN_ROLES.map((r) => ({ value: r, label: t(`admin.roles.${r}`) }))} />
        </span>
      ),
    },
    { key: 'status', header: t('adminB.staff.col.status'), cell: (u) => <StatusChip status={u.registrationStatus === 'approved' ? 'active' : u.registrationStatus} size="sm" /> },
    { key: 'twoFactor', header: '2FA', hideBelow: 'lg', align: 'center', cell: (u) => (u.twoFactor ? <Check className="mx-auto size-4 text-success" /> : <span className="text-xs text-text-3">—</span>) },
    { key: 'since', header: t('adminB.staff.col.since'), hideBelow: 'md', sortable: true, sortValue: (u) => u.createdAt, cell: (u) => fmt.date(u.createdAt) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (u) =>
        u.id === actorId ? null : u.registrationStatus === 'suspended' ? (
          <Button size="xs" variant="secondary" icon={<ShieldCheck />} disabled={!manage} onClick={() => run(adminApi.setStaffStatus(actorId, u.id, 'approved'), { title: t('adminB.staff.reactivated') })}>{t('adminB.staff.reactivate')}</Button>
        ) : (
          <Button size="xs" variant="ghost" icon={<ShieldOff />} className="text-danger" disabled={!manage} onClick={() => setSuspendTarget(u)}>{t('adminB.staff.suspend')}</Button>
        ),
    },
  ];

  return (
    <PageGate permission={['staff.manage', 'audit.read']} title={t('admin.staff')}>
      <PageHeader title={t('admin.staff')} subtitle={t('adminB.staff.subtitle')} actions={<Button icon={<Plus />} disabled={!manage} onClick={() => setCreateOpen(true)}>{t('adminB.staff.create')}</Button>} />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="mb-6 flex flex-wrap gap-2">
        {byRole.map((r) => (
          <Badge key={r.role} tone="neutral" size="md" variant="outline" className="tabular">
            {t(`admin.roles.${r.role}`)}: {fmt.num(r.n)}
          </Badge>
        ))}
      </div>
      <div className="flex flex-col gap-6">
        <QueueTable<User> title={t('adminB.staff.list')} rows={rows} columns={columns} rowKey={(u) => u.id} search={{ value: q, onChange: setQ }} pageSize={12} />
        <Section title={t('adminB.staff.matrix')} subtitle={t('adminB.staff.matrixHint')} icon={<KeyRound className="size-4" />} padding="sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-surface-2 text-text-3">
                  <th className="sticky left-0 bg-surface-2 px-2 py-2 text-left font-medium">{t('adminB.staff.permission')}</th>
                  {ALL_ADMIN_ROLES.map((r) => (
                    <th key={r} className="px-2 py-2 text-center font-medium">{t(`admin.roles.${r}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_PERMISSIONS.map((p) => (
                  <tr key={p} className="border-t border-line">
                    <td className="sticky left-0 bg-surface px-2 py-1.5 font-mono text-2xs text-text">{p}</td>
                    {ALL_ADMIN_ROLES.map((r) => (
                      <td key={r} className="px-2 py-1.5 text-center">{can(r, p) ? <Check className="mx-auto size-3.5 text-success" aria-label={t('common.yes')} /> : <span className="text-text-disabled">·</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <AuditTrail actionPrefix="staff." initial={8} compact />
      </div>
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('adminB.staff.create')}
        description={t('adminB.staff.createHint')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button disabled={!form.name.trim() || !form.email.trim() || !form.phone.trim()} onClick={() => {
              const res = run(adminApi.createStaff(actorId, { name: form.name.trim(), nameBn: form.nameBn.trim() || undefined, email: form.email.trim(), phone: form.phone.trim(), adminRole: form.adminRole }), { title: t('adminB.staff.created') });
              if (res) { setCreateOpen(false); setForm({ name: '', nameBn: '', email: '', phone: '', adminRole: 'support' }); }
            }}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('adminB.staff.fields.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label={t('adminB.staff.fields.nameBn')} value={form.nameBn} onChange={(e) => setForm({ ...form, nameBn: e.target.value })} optionalText={t('common.optional')} />
          <Input label={t('adminB.staff.fields.email')} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input label={t('adminB.staff.fields.phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required placeholder="+8801XXXXXXXXX" />
          <div className="sm:col-span-2">
            <Select label={t('adminB.staff.col.role')} value={form.adminRole} onChange={(v) => setForm({ ...form, adminRole: v as AdminRole })} options={ALL_ADMIN_ROLES.map((r) => ({ value: r, label: t(`admin.roles.${r}`) }))} />
          </div>
        </div>
      </Modal>
      <ConfirmModal open={suspendTarget !== null} onClose={() => setSuspendTarget(null)} danger title={t('adminB.staff.suspendTitle', { name: suspendTarget?.name ?? '' })} description={t('adminB.staff.suspendHint')} confirmLabel={t('adminB.staff.suspend')} onConfirm={() => {
        if (suspendTarget) run(adminApi.setStaffStatus(actorId, suspendTarget.id, 'suspended'), { title: t('adminB.staff.suspended') });
        setSuspendTarget(null);
      }} />
    </PageGate>
  );
}
