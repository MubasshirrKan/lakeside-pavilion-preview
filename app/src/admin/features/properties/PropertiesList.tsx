// Properties CMS list: every listing with status, shares, price and build progress.

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Plus, Snowflake } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Input, KpiTile, Modal, NumberField, ProgressBar, Select, type Column } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { properties as propertiesApi, selectProgress, useProperties, type Property, type PropertyStatus, type PropertyType } from '@/data';
import { PageGate, QueueTable, RoleGate, StatusChip, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

export const PROPERTY_TYPES: PropertyType[] = ['suite', 'apartment', 'retail', 'restaurant', 'gym', 'pool', 'lobby', 'conference'];
export const PROPERTY_STATUSES: PropertyStatus[] = ['planning', 'under_construction', 'operational', 'sold_out'];

export function PropertiesList() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const navigate = useNavigate();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | PropertyStatus>('');
  const [createOpen, setCreateOpen] = useState(false);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return props.filter((p) => (!status || p.status === status) && (!needle || p.name.toLowerCase().includes(needle) || (p.nameBn ?? '').includes(needle) || p.slug.includes(needle)));
  }, [props, q, status]);

  const kpis = useMemo(() => {
    const total = props.length;
    const building = props.filter((p) => p.status === 'under_construction').length;
    const shares = props.reduce((a, p) => a + p.totalShares, 0);
    const avail = props.reduce((a, p) => a + p.sharesAvailable, 0);
    const avg = total ? props.reduce((a, p) => a + selectProgress(p), 0) / total : 0;
    const frozen = props.filter((p) => p.tradingFrozen).length;
    return { total, building, availPct: shares ? (avail / shares) * 100 : 0, avg, frozen };
  }, [props]);

  const columns: Column<Property>[] = [
    {
      key: 'name',
      header: t('adminB.properties.col.name'),
      sortable: true,
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-text">{propertyLabel(p, lang)}</span>
          <span className="truncate text-2xs text-text-3">
            {t(`adminB.properties.types.${p.type}`)} · /{p.slug}
          </span>
        </div>
      ),
    },
    { key: 'status', header: t('adminB.properties.col.status'), cell: (p) => <StatusChip status={p.status} size="sm" /> },
    {
      key: 'shares',
      header: t('adminB.properties.col.shares'),
      hideBelow: 'md',
      sortable: true,
      sortValue: (p) => p.sharesAvailable / p.totalShares,
      cell: (p) => (
        <div className="flex min-w-32 flex-col gap-1">
          <span className="tabular text-xs">
            {fmt.num(p.sharesAvailable)} / {fmt.num(p.totalShares)}
          </span>
          <ProgressBar size="sm" value={((p.totalShares - p.sharesAvailable) / p.totalShares) * 100} tone="accent" />
        </div>
      ),
    },
    {
      key: 'price',
      header: t('adminB.properties.col.price'),
      align: 'right',
      numeric: true,
      sortable: true,
      sortValue: (p) => p.sharePrice,
      cell: (p) => (
        <div className="flex flex-col items-end">
          <span className="tabular font-medium">{fmt.money(p.sharePrice)}</span>
          <span className="tabular text-2xs text-text-3">{t('adminB.properties.buyBack', { price: fmt.money(p.buyBackPrice) })}</span>
        </div>
      ),
    },
    {
      key: 'progress',
      header: t('adminB.properties.col.progress'),
      hideBelow: 'sm',
      sortable: true,
      sortValue: (p) => selectProgress(p),
      cell: (p) => <ProgressBar size="sm" value={selectProgress(p)} showValue className="min-w-28" />,
    },
    {
      key: 'flags',
      header: t('adminB.properties.col.flags'),
      hideBelow: 'lg',
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.tradingFrozen && (
            <Badge tone="danger" size="sm" icon={<Snowflake />}>
              {t('status.frozen')}
            </Badge>
          )}
          {p.viewer.vrAvailable && (
            <Badge tone="info" size="sm">
              VR
            </Badge>
          )}
          <Badge tone="neutral" size="sm">
            {t('adminB.properties.docsCount', { n: fmt.num(p.documents.length) })}
          </Badge>
        </div>
      ),
    },
  ];

  return (
    <PageGate permission="properties.manage" title={t('admin.properties')}>
      <PageHeader
        title={t('admin.properties')}
        subtitle={t('adminB.properties.subtitle')}
        actions={
          <RoleGate permission="properties.manage" mode="hide">
            <Button icon={<Plus />} onClick={() => setCreateOpen(true)} disabled={!can('properties.manage')}>
              {t('adminB.properties.create')}
            </Button>
          </RoleGate>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label={t('adminB.properties.kpi.total')} value={fmt.num(kpis.total)} icon={<Building2 />} size="sm" />
        <KpiTile label={t('adminB.properties.kpi.building')} value={fmt.num(kpis.building)} size="sm" />
        <KpiTile label={t('adminB.properties.kpi.available')} value={fmt.pct(kpis.availPct, 1)} size="sm" />
        <KpiTile label={t('adminB.properties.kpi.avgProgress')} value={fmt.pct(kpis.avg, 0)} hint={kpis.frozen ? t('adminB.properties.kpi.frozen', { n: fmt.num(kpis.frozen) }) : undefined} size="sm" />
      </div>
      <QueueTable<Property>
        title={t('adminB.properties.listTitle')}
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        search={{ value: q, onChange: setQ, placeholder: t('adminB.properties.search') }}
        filters={<Select size="sm" value={status} onChange={(v) => setStatus(v as '' | PropertyStatus)} options={[{ value: '', label: t('common.all') }, ...PROPERTY_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))]} aria-label={t('adminB.properties.col.status')} />}
        onRowClick={(p) => navigate(`/admin/properties/${p.id}`)}
        defaultSort={{ key: 'name', direction: 'asc' }}
        emptyTitle={t('adminB.properties.empty')}
        emptyDescription={t('adminB.properties.emptyHint')}
      />
      <CreatePropertyModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(input) => {
          const created = run(propertiesApi.createProperty(actorId, input), { title: t('adminB.properties.created') });
          if (created) {
            setCreateOpen(false);
            navigate(`/admin/properties/${created.id}`);
          }
        }}
      />
    </PageGate>
  );
}

function CreatePropertyModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (input: propertiesApi.PropertyInput) => void }) {
  const { t } = useT();
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [type, setType] = useState<PropertyType>('suite');
  const [status, setStatus] = useState<PropertyStatus>('planning');
  const [sharePrice, setSharePrice] = useState<number | null>(10000);
  const [totalShares, setTotalShares] = useState<number | null>(10000);
  const [touched, setTouched] = useState(false);
  const invalid = !name.trim() || !(sharePrice && sharePrice > 0) || !(totalShares && totalShares > 0);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('adminB.properties.create')}
      description={t('adminB.properties.createHint')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => {
              setTouched(true);
              if (invalid) return;
              onCreate({ name: name.trim(), nameBn: nameBn.trim() || undefined, type, status, sharePrice: sharePrice!, totalShares: totalShares! });
            }}
          >
            {t('common.create')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t('adminB.properties.fields.name')} value={name} onChange={(e) => setName(e.target.value)} error={touched && !name.trim() ? t('common.required') : undefined} required />
        <Input label={t('adminB.properties.fields.nameBn')} value={nameBn} onChange={(e) => setNameBn(e.target.value)} optionalText={t('common.optional')} />
        <Select label={t('adminB.properties.fields.type')} value={type} onChange={(v) => setType(v as PropertyType)} options={PROPERTY_TYPES.map((v) => ({ value: v, label: t(`adminB.properties.types.${v}`) }))} />
        <Select label={t('adminB.properties.fields.status')} value={status} onChange={(v) => setStatus(v as PropertyStatus)} options={PROPERTY_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) }))} />
        <NumberField label={t('adminB.properties.fields.sharePrice')} value={sharePrice} onChange={setSharePrice} currency="BDT" min={1} error={touched && !(sharePrice && sharePrice > 0) ? t('common.required') : undefined} />
        <NumberField label={t('adminB.properties.fields.totalShares')} value={totalShares} onChange={setTotalShares} min={1} error={touched && !(totalShares && totalShares > 0) ? t('common.required') : undefined} />
      </div>
    </Modal>
  );
}
