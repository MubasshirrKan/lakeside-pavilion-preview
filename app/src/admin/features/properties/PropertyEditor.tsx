// Property editor shell: header, status control and the Details / Media /
// Milestones / Documents / Preview tabs.

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, EmptyState, Select, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { properties as propertiesApi, selectProgress, useProperty, type PropertyStatus } from '@/data';
import { AuditTrail, NoteModal, PageGate, StatusChip, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';
import { PROPERTY_STATUSES } from './PropertiesList';
import { DetailsTab } from './DetailsTab';
import { MediaTab } from './MediaTab';
import { MilestonesTab } from './MilestonesTab';
import { DocumentsTab } from './DocumentsTab';
import { PreviewTab } from './PreviewTab';

type Tab = 'details' | 'media' | 'milestones' | 'documents' | 'preview';

export function PropertyEditor() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useT();
  const fmt = useFmt();
  const property = useProperty(id);
  const { actorId, can } = useActor();
  const run = useRunAction();
  const [tab, setTab] = useState<Tab>('details');
  const [pendingStatus, setPendingStatus] = useState<PropertyStatus | null>(null);

  if (!property) {
    return (
      <PageGate permission="properties.manage" title={t('admin.properties')}>
        <PageHeader title={t('admin.properties')} breadcrumbs={[{ label: t('admin.properties'), to: '/admin/properties' }, { label: id ?? '' }]} />
        <EmptyState title={t('adminB.properties.notFound')} description={t('adminB.properties.notFoundHint')} action={<Link to="/admin/properties"><Button variant="secondary">{t('common.back')}</Button></Link>} />
      </PageGate>
    );
  }

  const editable = can('properties.manage');
  const progress = selectProgress(property);

  return (
    <PageGate permission="properties.manage" title={t('admin.properties')}>
      <PageHeader
        title={propertyLabel(property, lang)}
        breadcrumbs={[{ label: t('admin.properties'), to: '/admin/properties' }, { label: propertyLabel(property, lang) }]}
        meta={<StatusChip status={property.status} />}
        subtitle={t('adminB.properties.editorSubtitle', { type: t(`adminB.properties.types.${property.type}`), price: fmt.money(property.sharePrice), progress: fmt.pct(progress, 0) })}
        actions={
          <>
            <Select size="sm" aria-label={t('adminB.properties.fields.status')} value={property.status} disabled={!editable} onChange={(v) => setPendingStatus(v as PropertyStatus)} options={PROPERTY_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
            <a href={`/market/${property.slug}`} target="_blank" rel="noreferrer" className="hover:no-underline">
              <Button variant="secondary" size="sm" icon={<ExternalLink />}>
                {t('adminB.properties.viewListing')}
              </Button>
            </a>
          </>
        }
      >
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'details', label: t('adminB.properties.tabs.details') },
            { value: 'media', label: t('adminB.properties.tabs.media'), count: property.images.length },
            { value: 'milestones', label: t('adminB.properties.tabs.milestones'), count: `${Math.round(progress)}%` },
            { value: 'documents', label: t('adminB.properties.tabs.documents'), count: property.documents.length },
            { value: 'preview', label: t('adminB.properties.tabs.preview') },
          ]}
        />
      </PageHeader>

      <div className="flex flex-col gap-6">
        {tab === 'details' && <DetailsTab property={property} editable={editable} />}
        {tab === 'media' && <MediaTab property={property} editable={editable} />}
        {tab === 'milestones' && <MilestonesTab property={property} editable={editable} />}
        {tab === 'documents' && <DocumentsTab property={property} editable={editable} />}
        {tab === 'preview' && <PreviewTab property={property} />}
        <AuditTrail targetType="property" targetId={property.id} initial={8} compact />
      </div>

      <NoteModal
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        required={false}
        title={t('adminB.properties.statusChangeTitle', { status: pendingStatus ? t(`status.${pendingStatus}`) : '' })}
        description={t('adminB.properties.statusChangeHint')}
        confirmLabel={t('common.confirm')}
        onConfirm={(note) => {
          if (!pendingStatus) return;
          const res = run(propertiesApi.setPropertyStatus(actorId, property.id, pendingStatus, note || undefined), { title: t('adminB.properties.statusChanged') });
          if (res) setPendingStatus(null);
        }}
      />
    </PageGate>
  );
}
