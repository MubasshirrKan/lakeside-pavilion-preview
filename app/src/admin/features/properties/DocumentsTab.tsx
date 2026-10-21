// Documents tab: brochure, plans, approvals… with a public toggle.

import { useState } from 'react';
import { ExternalLink, FilePlus, Trash2 } from 'lucide-react';
import { Badge, Button, Checkbox, ConfirmModal, FileUpload, Input, Select, Switch, Table, type Column, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { properties as propertiesApi, type Property, type PropertyDocument } from '@/data';
import { InfoBanner, Section, useActor, useFmt, useRunAction } from '../sharedB';

const KINDS: PropertyDocument['kind'][] = ['brochure', 'floor_plan', 'approval', 'valuation', 'legal', 'report', 'other'];

export function DocumentsTab({ property, editable }: { property: Property; editable: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const { actorId } = useActor();
  const run = useRunAction();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<PropertyDocument['kind']>('brochure');
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [url, setUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const invalid = !title.trim() || (!file && !url.trim());

  const add = () => {
    setTouched(true);
    if (invalid) return;
    const res = run(propertiesApi.addPropertyDocument(actorId, property.id, { title: title.trim(), kind, url: file ? file.dataUrl : url.trim(), sizeKb: file ? Math.round(file.size / 1024) : 0, public: isPublic }), { title: t('adminB.properties.documents.added') });
    if (res) {
      setTitle('');
      setFile(null);
      setUrl('');
      setTouched(false);
    }
  };

  const columns: Column<PropertyDocument>[] = [
    {
      key: 'title',
      header: t('adminB.properties.documents.title'),
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-text">{d.title}</span>
          <span className="text-2xs text-text-3">{t(`adminB.properties.documents.kinds.${d.kind}`)}</span>
        </div>
      ),
    },
    { key: 'size', header: t('adminB.properties.documents.size'), hideBelow: 'md', align: 'right', cell: (d) => <span className="tabular">{d.sizeKb ? fmt.digits(d.sizeKb >= 1024 ? `${(d.sizeKb / 1024).toFixed(1)} MB` : `${d.sizeKb} KB`) : '—'}</span> },
    { key: 'published', header: t('adminB.properties.documents.published'), hideBelow: 'sm', cell: (d) => fmt.date(d.publishedAt) },
    {
      key: 'public',
      header: t('adminB.properties.documents.public'),
      cell: (d) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Switch size="sm" checked={d.public} disabled={!editable} onChange={(v) => run(propertiesApi.updatePropertyDocument(actorId, property.id, d.id, { public: v }), { title: v ? t('adminB.properties.documents.nowPublic') : t('adminB.properties.documents.nowPrivate') })} />
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (d) => (
        <div className="flex justify-end gap-1">
          <a href={d.url} target="_blank" rel="noreferrer" aria-label={t('common.view')} className="inline-flex">
            <Button size="xs" variant="ghost" iconOnly icon={<ExternalLink />} aria-label={t('common.view')} />
          </a>
          <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} className="text-danger" aria-label={t('common.remove')} disabled={!editable} onClick={() => setRemoveId(d.id)} />
        </div>
      ),
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Section title={t('adminB.properties.documents.list')} subtitle={t('adminB.properties.documents.hint')} padding="sm">
        <Table<PropertyDocument> columns={columns} rows={property.documents} rowKey={(d) => d.id} dense emptyTitle={t('adminB.properties.documents.empty')} emptyDescription={t('adminB.properties.documents.emptyHint')} />
        <div className="flex flex-wrap gap-1 px-1">
          {KINDS.map((k) => (
            <Badge key={k} tone="neutral" size="sm" variant="outline">
              {t(`adminB.properties.documents.kinds.${k}`)}: {fmt.num(property.documents.filter((d) => d.kind === k).length)}
            </Badge>
          ))}
        </div>
      </Section>
      <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Section title={t('adminB.properties.documents.add')}>
          <Input label={t('adminB.properties.documents.title')} value={title} onChange={(e) => setTitle(e.target.value)} disabled={!editable} error={touched && !title.trim() ? t('common.required') : undefined} />
          <Select label={t('adminB.properties.documents.kind')} value={kind} onChange={(v) => setKind(v as PropertyDocument['kind'])} disabled={!editable} options={KINDS.map((k) => ({ value: k, label: t(`adminB.properties.documents.kinds.${k}`) }))} />
          <FileUpload accept=".pdf,image/*" maxSize={450 * 1024} compact value={file} onChange={(f) => setFile(f[0] ?? null)} disabled={!editable} label={t('common.upload')} hint={t('adminB.properties.documents.uploadHint')} />
          <Input label={t('adminB.properties.documents.url')} placeholder="/docs/brochure.pdf" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!editable || !!file} optionalText={t('common.optional')} error={touched && !file && !url.trim() ? t('adminB.properties.documents.fileOrUrl') : undefined} />
          <Checkbox label={t('adminB.properties.documents.publicLabel')} hint={t('adminB.properties.documents.publicHint')} checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} disabled={!editable} />
          <Button icon={<FilePlus />} onClick={add} disabled={!editable}>
            {t('common.add')}
          </Button>
        </Section>
        {!editable && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
      </div>
      <ConfirmModal
        open={removeId !== null}
        onClose={() => setRemoveId(null)}
        danger
        title={t('adminB.properties.documents.removeTitle')}
        description={t('adminB.properties.documents.removeHint')}
        confirmLabel={t('common.remove')}
        onConfirm={() => {
          if (removeId) run(propertiesApi.removePropertyDocument(actorId, property.id, removeId), { title: t('adminB.properties.documents.removed') });
          setRemoveId(null);
        }}
      />
    </div>
  );
}
